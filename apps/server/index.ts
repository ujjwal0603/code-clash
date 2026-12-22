import Fastify from 'fastify'
import { progress } from './progress'
import { practice, calendar, syncLinks } from './practice'
import { Server } from 'socket.io'
import { resolve } from 'node:path'
import { ZodError } from 'zod'
import { pool, env, tx, one, clock, type DB } from '../../packages/db'
import * as s from '../../packages/contracts'
import {
  Fault,
  check,
  token,
  command,
  lock,
  advance,
  available,
  runtimes,
  retryAfter,
} from './game'
import { createHmac } from 'node:crypto'
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { googleEnabled, googleLogin } from './google'
import { extras, matchmake, oauth, enabled } from './ranked'
import { pump, compilerName } from '../worker/wandbox'
import { challenge, authenticate, passkeysOn, googleButton } from './signin'
const prod = env.NODE_ENV === 'production',
  origin =
    env.PUBLIC_ORIGIN ||
    env.RENDER_EXTERNAL_URL ||
    (env.RAILWAY_PUBLIC_DOMAIN ? 'https://' + env.RAILWAY_PUBLIC_DOMAIN : 'http://localhost:5173')
if (
  prod &&
  (!origin.startsWith('https://') ||
    !env.SESSION_SECRET ||
    env.SESSION_SECRET.length < 32 ||
    env.TEST_IDENTITY)
)
  throw Error('Check production settings')
if (!prod && !env.SESSION_SECRET && !existsSync('.secret'))
  writeFileSync('.secret', token(), { mode: 0o600, flag: 'wx' })
const secret = env.SESSION_SECRET || readFileSync('.secret', 'utf8')
const sign = (v: string) => createHmac('sha256', secret).update(v).digest('hex')
const app = Fastify({ bodyLimit: 210000, logger: false })
const io = new Server(app.server, {
  maxHttpBufferSize: 2048,
  allowRequest: (req, cb) => cb(null, req.headers.origin === origin),
})
// A single Railway instance with no standalone worker can park its database timers between games.
const canPark =
  prod &&
  !!env.RAILWAY_PUBLIC_DOMAIN &&
  ['off', 'onlinecompiler', 'wandbox'].includes(env.JUDGE_MODE || 'off')
let parked = false
let nextIdleCheck = Date.now() + 60000
function wake() {
  parked = false
  nextIdleCheck = Date.now() + 60000
}
const cookie = (v = '', key = 'cc') =>
  v
    .split(/;\s*/)
    .find((p) => p.startsWith(key + '='))
    ?.slice(key.length + 1) || ''
const setCookie = (v: string, key = 'cc', ttl = 1209600) =>
  key + '=' + v + '; Path=/; SameSite=Lax; HttpOnly; Max-Age=' + ttl + (prod ? '; Secure' : '')
const limits = new Map<string, { count: number; until: number }>()
function limit(k: string, n: number) {
  let val = limits.get(k)
  if (!val || val.until < Date.now()) limits.set(k, (val = { count: 0, until: Date.now() + 60000 }))
  check(++val.count <= n, 'Try again in one minute', 429)
}
async function identity(key: string) {
  const p = (
    await pool.query(
      `select p.id,p.nickname,p.rating,p.ranked_games games,p.blitz_rating,p.blitz_games,p.provider_id is not null verified,s.expires_at from sessions s join players p on p.id=s.player_id where token_hash=$1 and revoked_at is null and expires_at>now()`,
      [key],
    )
  ).rows[0]
  check(p, 'Sign in to play', 401)
  return p
}
async function login(c: DB, name: string, provider: string | null, old: string) {
  const p = await one(
    c,
    `insert into players(nickname,provider_id) values($1,$2) on conflict(provider_id) do update set nickname=case when players.provider_id like 'google:%' then players.nickname else excluded.nickname end returning id`,
    name,
    provider,
  )
  await c.query('insert into player_slots(player_id) values($1) on conflict do nothing', [p.id])
  const v = token()
  await c.query('update sessions set revoked_at=now() where token_hash=$1', [old])
  await c.query('insert into sessions(token_hash,player_id) values($1,$2)', [sign(v), p.id])
  return v
}
function revoke(k: string) {
  io.to('s' + k).emit('session.revoked', {})
  io.in('s' + k).disconnectSockets(true)
}
const online = (id: string) => io.sockets.adapter.rooms.has('p' + id)
async function notify(mid: string, found = false) {
  const rows = await pool.query(
    'select player_id,id "matchId",version,state,successor from matches join seats on match_id=id where id=$1',
    [mid],
  )
  for (const { player_id, successor, ...hint } of rows.rows)
    io.to('p' + player_id).emit(found ? 'match.found' : 'match.changed', hint)
}
io.use(async (socket, next) => {
  try {
    const k = sign(cookie(socket.request.headers.cookie))
    limit('socket' + k, 90)
    const p = await identity(k)
    socket.data = { id: p.id, k }
    next()
  } catch {
    next(Error('Unauthorized'))
  }
})
// Use all authenticated sockets for a player. Closing one of several tabs or
// reconnecting during a refresh must not surrender the other tab's game.
async function refreshPresence(id: string, disconnected: boolean) {
  const mid = await tx(async (c) => {
    const slot = await one(c, 'select match_id from player_slots where player_id=$1', id)
    if (!slot?.match_id) return
    const m = await lock(c, slot.match_id)
    if (!m || m.finished_at || m.bot_ms) return
    await advance(c, m, await clock(c), online, disconnected)
    return m.id
  })
  if (mid) await notify(mid)
}
io.on('connection', (socket) => {
  const { id, k } = socket.data
  socket.join(['p' + id, 's' + k])
  const refresh = () => {
    wake()
    void refreshPresence(id, !socket.connected).catch(() =>
      console.warn('Presence update deferred'),
    )
  }
  refresh()
  socket.on('disconnect', refresh)
  socket.use(async (_, next) => {
    try {
      limit('messages' + k, 180)
      await identity(k)
      next()
    } catch {
      socket.disconnect()
    }
  })
  socket.on(
    'queue.heartbeat',
    () =>
      void pool
        .query(
          "update player_slots set heartbeat_at=clock_timestamp() where player_id=$1 and state='queued'",
          [id],
        )
        .catch(() => {}),
  )
  socket.on('match.subscribe', async (mid, cb) => {
    try {
      if (
        s.uuid.safeParse(mid).success &&
        (await pool.query('select 1 from seats where match_id=$1 and player_id=$2', [mid, id]))
          .rowCount
      ) {
        await socket.join('m' + mid)
        if (typeof cb === 'function') cb(true)
        await notify(mid)
      }
    } catch {
      socket.disconnect()
    }
  })
  socket.on('match.unsubscribe', (mid) => {
    if (s.uuid.safeParse(mid).success) socket.leave('m' + mid)
  })
})
app.addHook('onRequest', async (req, res) => {
  res
    .header('X-Content-Type-Options', 'nosniff')
    .header('Referrer-Policy', googleButton() ? 'strict-origin' : 'no-referrer')
    .header(
      'Content-Security-Policy',
      (googleButton()
        ? "img-src 'self' data:; script-src 'self' https://accounts.google.com/gsi/client; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/; "
        : '') +
        "default-src 'self'; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    )
  if (req.url.startsWith('/api/')) res.header('Cache-Control', 'no-store')
})
app.addHook('onResponse', async (req) => {
  if (req.url.startsWith('/api/') && !req.url.startsWith('/api/v1/health/')) wake()
})
app.setErrorHandler((err: Error, _req, res) => {
  const status =
    err instanceof Fault ? err.status : err instanceof ZodError || 'statusCode' in err ? 400 : 503
  if (status === 429) res.header('Retry-After', '60')
  if (status === 503) console.warn('API unavailable', err.name, (err as { code?: string }).code)
  res.code(status).send({
    code: (
      {
        400: 'INVALID',
        401: 'UNAUTHORIZED',
        403: 'FORBIDDEN',
        404: 'NOT_FOUND',
        409: 'CONFLICT',
        429: 'LIMIT',
        503: 'UNAVAILABLE',
      } as Record<number, string>
    )[status],
    message:
      err instanceof Fault
        ? err.message
        : status === 400
          ? 'Check the request fields'
          : 'Service unavailable',
  })
})
app.route({
  method: ['GET', 'POST', 'DELETE'],
  url: '/api/v1/*',
  handler: async (req, res) => {
    const path = (req.params as { '*': string })['*'],
      method = req.method,
      write = method !== 'GET'
    const k = sign(cookie(req.headers.cookie))
    if (!write) limit('read' + req.ip, 12000)
    if (write) {
      check(
        req.headers.origin === origin && req.headers['x-codeclash'] === '1',
        'Invalid origin',
        403,
      )
      limit('ip' + req.ip, 2400)
    }
    if (path === 'health/live' && !write) return { ok: true }
    if (path === 'health/ready' && !write) {
      const puzzles = await pool.query("select 1 from puzzles where enabled and kind='bug' limit 1")
      check(puzzles.rowCount, 'No playable puzzles loaded', 503)
      return { ok: true }
    }
    if (path === 'library' && !write) return calendar()
    if (path === 'practice' && !write) return practice()
    if (path === 'capabilities' && !write) {
      const judge = await tx(available),
        github = !!(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET)
      return {
        judge,
        github,
        google: googleEnabled() || googleButton(),
        googleButton: googleButton(),
        passkeys: passkeysOn(),
        compiler: compilerName(),
        retryAfter: await tx(retryAfter),
        languages: await tx(runtimes),
        ranked: judge && enabled(),
      }
    }
    if (path === 'auth/challenge' && method === 'POST') {
      limit('challenge' + req.ip, 120)
      const c = await challenge(req.body, origin)
      res.header('Set-Cookie', setCookie(c.key, 'challenge', 300))
      return c.options
    }
    if (path === 'auth/verify' && method === 'POST') {
      limit('verify' + req.ip, 120)
      const auth = await authenticate(
        cookie(req.headers.cookie, 'challenge'),
        req.body,
        origin,
        sign,
      )
      const v = await tx((c) => login(c, auth.name, auth.provider, k))
      revoke(k)
      res.header('Set-Cookie', [setCookie(v), setCookie('', 'challenge', 0)])
      return { ok: true }
    }
    if (path === 'guests' && method === 'POST') {
      limit('guest' + req.ip, 180)
      const { nickname } = s.guest.parse(req.body)
      const v = await tx((c) =>
        login(
          c,
          nickname,
          env.NODE_ENV === 'test' && env.TEST_IDENTITY === '1' ? 'test:' + token() : null,
          k,
        ),
      )
      revoke(k)
      res.header('Set-Cookie', setCookie(v))
      return { ok: true }
    }
    if (/^auth\/(google|github)\/(start|callback)$/.test(path) && !write) {
      limit('auth' + req.ip, 80)
      const loginFn = path.startsWith('auth/google/') ? googleLogin : oauth
      const auth = await loginFn(path, req.url, origin, cookie(req.headers.cookie, 'flow'), sign)
      if (auth.redirect && auth.flow)
        return res.header('Set-Cookie', setCookie(auth.flow, 'flow', 600)).redirect(auth.redirect)
      const v = await tx((c) => login(c, auth.name!, auth.provider!, k))
      revoke(k)
      return res.header('Set-Cookie', [setCookie(v), setCookie('', 'flow', 0)]).redirect('/')
    }
    const player = await identity(k),
      id = player.id
    if (path === 'logout' && method === 'POST') {
      s.empty.parse(req.body)
      await pool.query('update sessions set revoked_at=now() where token_hash=$1', [k])
      revoke(k)
      res.header('Set-Cookie', setCookie('', 'cc', 0))
      return { ok: true }
    }
    if (path === 'me/progress' && method === 'GET') return progress(id)
    if (path === 'me/library' && method === 'GET') {
      // Only reveal editions from this player's completed or ended sessions.
      const { rows } = await pool.query(
        `select p.public_spec->>'edition' as key,
        bool_or(exists(select 1 from attempts a where a.match_id=m.id and a.player_id=$1
          and a.type='final' and a.verdict='pass')) as solved
        from seats s join matches m on m.id=s.match_id
        join puzzles p on p.id=m.puzzle_id and p.version=m.puzzle_version
        where s.player_id=$1 and m.kind='code' and m.finished_at>=m.starts_at and p.public_spec ? 'edition'
        group by p.public_spec->>'edition' order by max(m.finished_at) asc`,
        [id],
      )
      return rows
    }
    if (path === 'me' && !write) {
      const slot = (
        await pool.query(
          'select state,pace,track,match_id "matchId",queued_at "queuedAt",clock_timestamp() "serverNow" from player_slots where player_id=$1',
          [id],
        )
      ).rows[0]
      const stats = (
        await pool.query(
          `select count(*)::int played,count(*) filter(where m.winner_id=$1)::int wins,count(*) filter(where m.winner_id is null)::int draws, count(*) filter(where m.ranked and m.winner_id=$1)::int ranked_wins from matches m join seats s on s.match_id=m.id where s.player_id=$1 and m.state='FINISHED'`,
          [id],
        )
      ).rows[0]
      return { ...player, ...slot, ...stats }
    }
    const game = write
      ? /^(rooms(\/bot|\/join|\/[^/]+\/invite)?|matches\/[^/]+\/(ready|cancel|forfeit|answers|rematch|runs|submissions)|daily\/answers)$/.test(
          path,
        )
      : /^(matches\/[^/]+|daily)$/.test(path)
    check(
      (game && method !== 'DELETE') ||
        path === 'queue' ||
        (!write && /^(me\/matches|leaderboard|attempts\/[^/]+)$/.test(path)),
      'Not found',
      404,
    )
    const key = write ? s.uuid.parse(req.headers['idempotency-key']) : ''
    const digest = sign(JSON.stringify(req.body ?? null)),
      op = method + path
    if (write) {
      limit('actor' + id, 120)
      limit(path.split('/').at(-1) + id, path === 'rooms/join' ? 24 : 70)
    }
    const result = await tx(async (c) => {
      if (write) {
        await c.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [id + key])
        const existing = await one(
          c,
          'select * from command_receipts where player_id=$1 and key=$2',
          id,
          key,
        )
        if (existing) {
          check(existing.request_digest === digest && existing.operation === op, 'Key already used')
          return existing.safe_response
        }
      }
      const result = game
        ? await command(c, id, path, req.body, key, online)
        : await extras(c, id, path, method, req.body, req.query)
      if (write) {
        const safe = { ...result, token: undefined }
        await c.query(
          'insert into command_receipts(player_id,key,operation,request_digest,safe_response) values($1,$2,$3,$4,$5)',
          [id, key, op, digest, safe],
        )
      }
      return result
    })
    if (write && result.matchId)
      void notify(result.matchId).catch(() => console.warn('Snapshot hint deferred'))
    if (write && (path === 'queue' || path === 'rooms/bot'))
      io.to('p' + id).emit('queue.changed', {})
    if (/\/(runs|submissions)$/.test(path)) res.code(202)
    return result
  },
})
if (prod)
  await app.register((await import('@fastify/static')).default, {
    root: resolve('apps/web/dist'),
  })
async function notifyAttempts(mid: string) {
  const attempts = await pool.query(
    "select player_id,id from attempts where match_id=$1 and type!='patch' and verdict!='pending'",
    [mid],
  )
  for (const a of attempts.rows)
    io.to('p' + a.player_id).emit('attempt.updated', { attemptId: a.id })
}
let busy = false
async function sweep() {
  if (busy) return
  busy = true
  try {
    if (canPark && !io.sockets.sockets.size && Date.now() >= nextIdleCheck) {
      const pending = await pool.query(
        "select 1 from matches where finished_at is null union all select 1 from player_slots where state='queued' limit 1",
      )
      // A new request or socket may have arrived during the query.
      if (!pending.rowCount && !io.sockets.sockets.size && Date.now() >= nextIdleCheck) {
        parked = true
        return
      }
      if (pending.rowCount) wake()
    }
    if (
      compilerName() &&
      (
        await pool.query(
          "select 1 from judge_jobs where status!='done' and (lease_until is null or lease_until<now()) limit 1",
        )
      ).rowCount
    )
      pump()
    const due = await pool.query(
      `select id,kind from matches where finished_at is null and (
        dirty or case state
          when 'WAITING' then ready_deadline
          when 'COUNTDOWN' then starts_at
          when 'ACTIVE' then coalesce(starts_at+bot_ms*interval '1 millisecond',ends_at)
          else settle_until end <= clock_timestamp()
        or (state='ACTIVE' and clock_timestamp() >= (select max(reconnect_by) from seats where match_id=matches.id))
        or exists(select 1 from attempts a where match_id=matches.id and verdict='pending' and received_at<now()-interval '25 seconds')
      ) limit 100`,
    )
    for (const { id, kind } of due.rows) {
      await tx(async (c) => {
        const m = await lock(c, id)
        await advance(c, m, await clock(c), online)
      })
      await notify(id)
      if (kind === 'code') await notifyAttempts(id)
    }
  } finally {
    busy = false
  }
}
const safe = (fn: () => Promise<unknown>) => () =>
  !parked && void fn().catch(() => console.warn('Maintenance delayed'))
const timers = [
  setInterval(() => {
    void syncLinks()
  }, 15 * 60_000),
  setInterval(safe(sweep), 250),
  setInterval(
    safe(async () => {
      for (const id of await matchmake()) await notify(id, true)
    }),
    1000,
  ),
  setInterval(
    safe(async () => {
      for (const [k, v] of limits) if (v.until < Date.now()) limits.delete(k)
      for (const socket of io.sockets.sockets.values())
        try {
          await identity(socket.data.k)
        } catch {
          socket.disconnect()
        }
      await pool.query(`delete from sign_in_challenges where expires_at<now();delete from invites where expires_at<now();delete from command_receipts where expires_at<now();delete from sessions where expires_at<now() or revoked_at is not null;update judge_jobs set status='done',lease_until=null,provider_token=null,lease_generation=lease_generation+1 where status!='done' and attempt_id in (select id from attempts where verdict!='pending');delete from submissions where expires_at<now() or attempt_id in (select id from attempts where verdict!='pending');
 with old as (delete from pilot_events where at<now()-interval '30 days' returning at,event) insert into event_totals select at::date,event,count(*) from old group by 1,2 on conflict(day,event) do update set total=event_totals.total+excluded.total`)
    }),
    60000,
  ),
]
await app.listen({
  port: Number(env.PORT || 3000),
  host: prod ? '0.0.0.0' : '127.0.0.1',
})
console.log('CodeClash', origin)
void syncLinks()
for (const sig of ['SIGTERM', 'SIGINT'])
  process.once(sig, async () => {
    timers.forEach(clearInterval)
    io.close()
    await app.close()
    await pool.end()
  })
