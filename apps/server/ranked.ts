import { type DB, env, one, tx } from '../../packages/db'
import { check, event, available, make, Fault } from './game'
import { windowFor } from '../../packages/domain/rules'
import { queue, uuid, empty, cursor } from '../../packages/contracts'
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
    await release(c, id, 'cancelled')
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
async function release(c: DB, id: string, reason: string) {
  await c.query(
    "update player_slots set state='free',queued_at=null,heartbeat_at=null where player_id=$1",
    [id],
  )
  await event(c, id, reason)
}
export async function matchmake(): Promise<string[]> {
  return tx(async (c) => {
    const matched: string[] = []
    const stale = await c.query(
      "select player_id from player_slots where state='queued' and heartbeat_at<now()-interval '45 seconds' order by player_id limit 100 for update skip locked",
    )
    for (const r of stale.rows) await release(c, r.player_id, 'expired')
    if (!enabled() || !(await available(c))) return matched
    const q = (
      await c.query(`select p.id,s.pace,s.track,case when s.pace='blitz' then p.blitz_rating else p.rating end rating,extract(epoch from clock_timestamp()-s.queued_at)*1000 wait,
 (select t.player_id from seats a join seats t using(match_id) join matches m on m.id=a.match_id where a.player_id=p.id and t.player_id<>p.id and m.ranked order by m.finished_at desc limit 1) last
 from player_slots s join players p on p.id=s.player_id where s.state='queued' and p.provider_id is not null and s.heartbeat_at>now()-interval '45 seconds' order by s.queued_at,s.player_id limit 80`)
    ).rows
    for (const a of q) {
      const gap = (b: typeof a) => Math.abs(a.rating - b.rating)
      const repeat = (b: typeof a) => Number(a.last === b.id || b.last === a.id)
      const b = q
        .filter(
          (b) =>
            b !== a &&
            a.pace === b.pace &&
            (a.track === 'Mixed' || b.track === 'Mixed' || a.track === b.track) &&
            gap(b) <= Math.min(windowFor(+a.wait), windowFor(+b.wait)),
        )
        .sort((l, r) => repeat(l) - repeat(r) || gap(l) - gap(r) || r.wait - l.wait)[0]
      if (!b) continue
      const ids = [a.id, b.id].sort()
      const rows = await c.query(
        "select player_id,track from player_slots where player_id=any($1) and pace=$2 and state='queued' and heartbeat_at>clock_timestamp()-interval '45 seconds' order by player_id for update",
        [ids, a.pace],
      )
      if (
        rows.rowCount === 2 &&
        rows.rows.every((r) => r.track === (r.player_id === a.id ? a.track : b.track))
      )
        matched.push((await make(c, ids, 'code', true, undefined, undefined, a.pace)).id)
      break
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
    const data = [state, verifier, stamp].join('.')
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
  const [state, verifier, stamp, sig] = cookie.split('.')
  check(
    path === 'auth/github/callback' &&
      sig === sign([state, verifier, stamp].join('.')) &&
      Date.now() - Number(stamp) < 600000,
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
