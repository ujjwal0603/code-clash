import { createHttp, limit, clearLimits, logEvent } from './http'
import { identity, newSession, manageAccount, serviceActivity } from './accounts'
import { refreshSessions, cleanup } from './maintenance'
import { progress } from './progress'
import { practice, calendar, syncLinks } from './practice'
import { Server } from 'socket.io'
import { resolve } from 'node:path'
import { pool, env, tx, one, clock, type DB } from '../../packages/db'
import * as s from '../../packages/contracts'
import { check, token, command, lock, advance, available, runtimes, retryAfter } from './game'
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
    new URL(origin).origin !== origin ||
    env.JUDGE_MODE === 'stub' ||
    !env.SESSION_SECRET ||
    env.SESSION_SECRET.length < 32 ||
    env.TEST_IDENTITY)
)
  throw Error('Check production settings')
if (!prod && !env.SESSION_SECRET && !existsSync('.secret'))
  writeFileSync('.secret', token(), { mode: 0o600, flag: 'wx' })
const secret = env.SESSION_SECRET || readFileSync('.secret', 'utf8')
const sign = (v: string) => createHmac('sha256', secret).update(v).digest('hex')
const app = createHttp(prod, wake)
const login = (c: DB, name: string, provider: string | null, old: string) =>
  newSession(c, name, provider, old, sign)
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
let closing = false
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
    if (closing) return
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
      const puzzles = await pool.query(
        "select 1 from puzzles where enabled and kind='bug' and exists(select 1 from migrations where name='009_integrity.sql') limit 1",
      )
      check(puzzles.rowCount, 'Database setup incomplete', 503)
      return { ok: true }
    }
    if (path === 'library' && !write) return calendar()
    if (path === 'practice' && !write) return practice()
    if (path === 'capabilities' && !write) {
      const { judge, languages, delay } = await tx(async (c) => ({
        judge: await available(c),
        languages: await runtimes(c),
        delay: await retryAfter(c),
      }))
      const github = !!(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET)
      return {
        judge,
        github,
        google: googleEnabled() || googleButton(),
        googleButton: googleButton(),
        passkeys: passkeysOn(),
        compiler: compilerName(),
        retryAfter: delay,
        languages,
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
    if (path === 'me' && !write) return identity(k, true)
    const player = await identity(k),
      id = player.id
    if (path === 'logout' && method === 'POST') {
      s.empty.parse(req.body)
      await pool.query('update sessions set revoked_at=now() where token_hash=$1', [k])
      revoke(k)
      res.header('Set-Cookie', setCookie('', 'cc', 0))
      return { ok: true }
    }
    if (path === 'me/account' && method === 'GET') return (await manageAccount(id, k, 'read')).info
    if ((path === 'me/profile' || path === 'me/sessions/revoke') && method === 'POST') {
      limit('settings' + id, 15)
      const result = await manageAccount(
        id,
        k,
        path === 'me/profile' ? 'profile' : 'revoke',
        req.body,
      )
      for (const session of result.revoked) revoke(session)
      if (path === 'me/profile') io.to('p' + id).emit('queue.changed', {})
      return result.info
    }
    if (path === 'ops/status' && method === 'GET') {
      limit('ops' + id, 30)
      return serviceActivity(
        id,
        player.verified,
        () => new Set([...io.sockets.sockets.values()].map((s) => s.data.id)).size,
      )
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
    cacheControl: false,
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
const safe = (fn: () => Promise<unknown>) => {
  let running = false
  return () => {
    if (parked || running) return
    running = true
    void fn()
      .catch(() => logEvent('maintenance.delayed'))
      .finally(() => {
        running = false
      })
  }
}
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
      clearLimits()
      await refreshSessions(io)
      await cleanup()
    }),
    60000,
  ),
]
await app.listen({
  port: Number(env.PORT || 3000),
  host: prod ? '0.0.0.0' : '127.0.0.1',
})
logEvent('server.ready', { mode: prod ? 'production' : 'local', port: Number(env.PORT || 3000) })
void syncLinks()
for (const sig of ['SIGTERM', 'SIGINT'])
  process.once(sig, async () => {
    if (closing) return
    closing = true
    timers.forEach(clearInterval)
    io.close()
    await app.close()
    await pool.end()
  })
