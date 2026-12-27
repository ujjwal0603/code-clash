import { type DB, env, one, tx } from '../../packages/db'
import { timingSafeEqual } from 'node:crypto'
import { check, event, available, make, Fault, hash, cap } from './game'
import { pairings, type Candidate } from '../../packages/domain/rules'
import { queue, uuid, empty, cursor, pace } from '../../packages/contracts'
import { sources } from '../../packages/contracts/catalog'
import * as oauthClient from 'oauth4webapi'
import { passkeysOn, googleButton } from './signin'
import { googleEnabled } from './google'
export const enabled = () =>
  env.ENABLE_RANKED === 'true' &&
  !!(
    googleEnabled() ||
    googleButton() ||
    passkeysOn() ||
    (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) ||
    (env.NODE_ENV === 'test' && env.TEST_IDENTITY === '1')
  )
export async function extras(
  c: DB,
  id: string,
  path: string,
  method: string,
  body: unknown,
  query: unknown,
) {
  if (path === 'queue') {
    const slot = await one(
      c,
      'select state,queued_at,pace,track from player_slots where player_id=$1 for update',
      id,
    )
    if (method === 'GET') return slot
    if (method === 'POST') {
      const { pace, track } = queue.parse(body)
      check(enabled() && (await available(c)), 'Ranked offline', 503)
      check(
        await one(c, 'select id from players where id=$1 and provider_id is not null', id),
        'Verified sign-in required',
        403,
      )
      check(slot.state === 'free', 'Already playing')
      await c.query(
        "update player_slots set state='queued',pace=$2,track=$3,queued_at=clock_timestamp(),heartbeat_at=clock_timestamp() where player_id=$1",
        [id, pace, track],
      )
      await event(c, id, 'queued')
      return { state: 'queued' }
    }
    empty.parse(body)
    check(slot.state === 'queued', 'Already paired or expired')
    await release(c, [id], 'cancelled')
    return { state: 'free' }
  }
  if (path.startsWith('attempts/')) {
    const a = await one(
      c,
      "select id,verdict,safe_feedback feedback from attempts where id=$1 and player_id=$2 and type!='patch'",
      uuid.parse(path.split('/')[1]),
      id,
    )
    check(a, 'Not found', 404)
    return a
  }
  const { cursor: offset, pace } = cursor.parse(query)
  if (path === 'leaderboard')
    return (
      await c.query(
        pace === 'blitz'
          ? 'select nickname,blitz_rating rating,blitz_games games from players where blitz_games>0 and provider_id is not null order by blitz_rating desc,blitz_games desc,id limit 50 offset $1'
          : 'select nickname,rating,ranked_games games from players where ranked_games>0 and provider_id is not null order by rating desc,ranked_games desc,id limit 50 offset $1',
        [offset],
      )
    ).rows
  return (
    await c.query(
      `select m.kind,m.ranked,m.reason,m.bot_ms is not null bot,m.pace,m.finished_at,r.delta,r.after,case when m.state='VOID' then 'Void' when m.winner_id is null then 'Draw' when m.winner_id=$1 then 'Win' else 'Loss' end outcome from seats s join matches m on m.id=s.match_id left join rating_events r on r.match_id=m.id and r.player_id=s.player_id where s.player_id=$1 and m.state in ('FINISHED','VOID') order by m.finished_at desc,m.id limit 50 offset $2`,
      [id, offset],
    )
  ).rows
}
async function release(c: DB, ids: string[], reason: string) {
  await c.query(
    "update player_slots set state='free',queued_at=null,heartbeat_at=null where player_id=any($1)",
    [ids],
  )
  await c.query('insert into pilot_events(actor,event) select unnest($1::text[]), $2', [
    ids.map(hash),
    reason,
  ])
}

// A busy clock or problem source cannot crowd out the other queues. Limit both
// the search and the number of rooms created while the transaction holds locks.
const perQueue = 80
const roomsPerPass = 8
export async function matchmake(): Promise<string[]> {
  return tx(async (c) => {
    const matched: string[] = []
    if (!(await one(c, 'select pg_try_advisory_xact_lock(92446) acquired')).acquired) return matched
    const stale = await c.query(
      "select player_id from player_slots where state='queued' and heartbeat_at<=now()-interval '45 seconds' order by player_id limit 100 for update skip locked",
    )
    if (stale.rowCount)
      await release(
        c,
        stale.rows.map((r) => r.player_id),
        'expired',
      )
    if (!enabled()) return matched
    const { rows: candidates } = await c.query<Candidate & { stamp: string }>(
      `select p.id,s.pace,s.track,s.queued_at::text stamp,
        case when s.pace='blitz' then p.blitz_rating else p.rating end rating,
        (extract(epoch from now()-s.queued_at)*1000)::float8 wait,
        (select t.player_id from seats a join seats t using(match_id) join matches m on m.id=a.match_id
          where a.player_id=p.id and t.player_id<>p.id and m.ranked
          order by m.finished_at desc,m.id limit 1) last
       from unnest($1::text[]) clocks(pace) cross join unnest($2::text[]) tracks(track)
       cross join lateral (
         select player_id,pace,track,queued_at from player_slots
         where state='queued' and pace=clocks.pace and track=tracks.track
         and heartbeat_at>now()-interval '45 seconds'
         order by queued_at,player_id limit $3
       ) s join players p on p.id=s.player_id
       where p.provider_id is not null order by s.queued_at,s.player_id`,
      [pace.options, sources, perQueue],
    )
    const pairs = pairings(candidates, roomsPerPass)
    if (!pairs.length || !(await available(c))) return matched
    // Room offers should fit today's remaining runs. The ready transaction
    // still makes the authoritative reservation, including races with practice.
    const { open } = await one(
      c,
      `select greatest(0, ($1::int - coalesce(
      (select used+reserved from budgets where day=current_date),0))/16 -
      (select count(*) from matches where ranked and state='WAITING' and finished_at is null))::int as open`,
      cap(),
    )
    for (const [a, b] of pairs.slice(0, open)) {
      const ids = [a.id, b.id].sort()
      // Match the exact queue entries, including microseconds. A cancelled and
      // re-entered search must start with a fresh rating window.
      const rows = await c.query(
        `select player_id,track,queued_at::text stamp from player_slots where player_id=any($1)
         and pace=$2 and state='queued' and heartbeat_at>clock_timestamp()-interval '45 seconds'
         order by player_id for update skip locked`,
        [ids, a.pace],
      )
      if (
        rows.rowCount === 2 &&
        rows.rows.every((r) => {
          const entry = r.player_id === a.id ? a : b
          return r.track === entry.track && r.stamp === entry.stamp
        })
      )
        matched.push((await make(c, ids, 'code', true, undefined, undefined, a.pace)).id)
    }
    return matched
  })
}
export async function oauth(
  path: string,
  url: string,
  origin: string,
  cookie: string,
  sign: (s: string) => string,
) {
  const client_id = env.GITHUB_CLIENT_ID,
    secret = env.GITHUB_CLIENT_SECRET
  check(client_id && secret, 'GitHub offline', 503)
  const as = {
    issuer: 'https://github.com',
    token_endpoint: 'https://github.com/login/oauth/access_token',
  }
  const client = { client_id },
    redirect_uri = origin + '/api/v1/auth/github/callback'
  if (path === 'auth/github/start') {
    const state = oauthClient.generateRandomState(),
      verifier = oauthClient.generateRandomCodeVerifier(),
      stamp = String(Date.now())
    const data = ['github', state, verifier, stamp].join('.')
    const args = new URLSearchParams({
      client_id,
      state,
      redirect_uri,
      code_challenge: await oauthClient.calculatePKCECodeChallenge(verifier),
      code_challenge_method: 'S256',
    })
    return {
      flow: data + '.' + sign(data),
      redirect: 'https://github.com/login/oauth/authorize?' + args,
    }
  }
  const [provider, state, verifier, stamp, sig, ...extra] = cookie.split('.')
  const expected = sign([provider, state, verifier, stamp].join('.'))
  const age = Date.now() - Number(stamp)
  check(
    path === 'auth/github/callback' &&
      provider === 'github' &&
      !extra.length &&
      !!state &&
      !!verifier &&
      !!sig &&
      /^\d{13}$/.test(stamp) &&
      Buffer.byteLength(sig) === Buffer.byteLength(expected) &&
      timingSafeEqual(Buffer.from(expected), Buffer.from(sig)) &&
      age >= 0 &&
      age < 600000,
    'Sign-in expired',
    403,
  )
  try {
    const params = oauthClient.validateAuthResponse(as, client, new URL(url, origin), state)
    const response = await oauthClient.authorizationCodeGrantRequest(
      as,
      client,
      oauthClient.ClientSecretPost(secret),
      params,
      redirect_uri,
      verifier,
      { signal: AbortSignal.timeout(8000) },
    )
    const tokens = await oauthClient.processAuthorizationCodeResponse(as, client, response)
    const profile = await fetch('https://api.github.com/user', {
      headers: { Authorization: 'Bearer ' + tokens.access_token, 'User-Agent': 'codeclash' },
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    })
    const data = await profile.json()
    check(profile.ok && Number.isSafeInteger(data.id) && typeof data.login === 'string')
    return { name: data.login.slice(0, 20).padEnd(3, '_'), provider: 'github:' + data.id }
  } catch {
    throw new Fault(403, 'GitHub sign-in failed')
  }
}
