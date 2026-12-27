import { randomBytes, createHash } from 'node:crypto'
import { type DB, one, clock, env } from '../../packages/db'
import { presence, settle, hunt, elo, timely, day } from '../../packages/domain/rules'
import * as schema from '../../packages/contracts'
import { botId, chooseCode, targetMs } from './selection'
import { compilerName } from '../worker/wandbox'
import { dailyCap } from '../worker/limits'
export class Fault extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export function check(
  condition: unknown,
  msg = 'Action unavailable',
  status = 409,
): asserts condition {
  if (!condition) throw new Fault(status, msg)
}
export const token = () => randomBytes(32).toString('base64url')
export const hash = (s: string) => createHash('sha256').update(s).digest('hex')
export const event = (
  c: DB,
  id: string,
  name: string,
  mid?: string,
  mode?: string,
  outcome?: string,
) =>
  c.query('insert into pilot_events(actor,event,match_id,mode,outcome) values($1,$2,$3,$4,$5)', [
    hash(id),
    name,
    mid,
    mode,
    outcome,
  ])
export const cap = () => dailyCap(env)
export async function runtimes(c: DB): Promise<schema.Language[]> {
  if (compilerName() === 'OnlineCompiler.io') return ['cpp', 'java', 'python3']
  if (compilerName()) return ['cpp', 'java']
  if (!['remote', 'stub'].includes(env.JUDGE_MODE || '')) return []
  const row = await one(
    c,
    "select languages from provider_health where ok and checked>now()-interval '40 seconds'",
  )
  return schema.language.array().parse(row?.languages ?? [])
}
// Single web replica. Do not start new duels during a compiler outage.
export async function retryAfter(c: DB) {
  if (!compilerName()) return 0
  const recent = await one(
    c,
    `select greatest(0,ceil(extract(epoch from max(received_at) + interval '2 minutes' - now())))::int seconds from attempts where verdict='error' and type in ('sample','final') and received_at > now()-interval '2 minutes'`,
  )
  return recent?.seconds ?? 0
}
export async function available(c: DB) {
  if (await retryAfter(c)) return false
  if (compilerName())
    return !!(await one(
      c,
      'select 1 where coalesce((select used+reserved from budgets where day=current_date),0)+16<=$1',
      cap(),
    ))
  if (!['remote', 'stub'].includes(env.JUDGE_MODE || '') || cap() < 16) return false
  return !!(await one(
    c,
    `select 1 from provider_health where ok and cardinality(languages)>0 and checked>now()-interval '40 seconds' and coalesce((select used+reserved from budgets where day=current_date),0)+16<=$1`,
    cap(),
  ))
}
export async function slots(c: DB, ids: string[], expected = 'free') {
  const r = await c.query(
    'select * from player_slots where player_id=any($1) order by player_id for update',
    [ids],
  )
  check(
    r.rows.length === ids.length && r.rows.every((s) => s.state === expected),
    'Player already in a room or queue',
  )
  return r.rows
}
async function chooseHunt(c: DB, ids: string[], language: schema.Language, last?: string) {
  return one(
    c,
    `with recent as (
      select m.puzzle_id,max(m.finished_at) played from seats s join matches m on m.id=s.match_id
      where s.player_id=any($1) and m.kind='bug' and m.state='FINISHED' group by m.puzzle_id
    )
    select p.id,p.version from puzzles p left join recent r on r.puzzle_id=p.id
    where p.enabled and p.kind='bug' and coalesce(p.public_spec->>'language','python3')=$2
    order by (p.id=$3) asc,r.played asc nulls first,random() limit 1`,
    ids,
    language,
    last ?? null,
  )
}
export async function make(
  c: DB,
  ids: string[],
  kind: string,
  ranked = false,
  last?: string,
  huntLanguage: schema.Language = 'python3',
  pace: schema.Pace = 'rapid',
  bot?: {
    fromQueue: boolean
    difficulty?: schema.Difficulty
    edition?: string
  },
) {
  const held = await slots(c, ids, ranked || bot?.fromQueue ? 'queued' : 'free')
  if (bot) {
    check(!ranked && kind === 'code' && ids.length === 1)
    if (bot.fromQueue) {
      const now = await clock(c)
      check(held[0].pace === pace && now - +held[0].heartbeat_at < 45_000, 'Queue changed')
      check(
        now - +held[0].queued_at >= schema.queueBotSeconds * 1000,
        'Keep searching for one minute before switching to practice',
      )
    }
  }
  // The matcher checked provider availability once for its batch. Each room
  // checks again before reserving its shared budget when both seats are ready.
  if (kind === 'code' && !ranked) check(await available(c), 'Judge unavailable or quota full', 503)
  // Use the locked slots for both ranked matching and a switch to a timed rival.
  const track =
    ranked || bot?.fromQueue ? (held.find((h) => h.track !== 'Mixed')?.track ?? 'Mixed') : undefined
  const puzzle =
    kind === 'code'
      ? await chooseCode(c, ids, pace, last, {
          difficulty: bot?.difficulty,
          track,
          ranked,
          edition: bot?.edition,
        })
      : await chooseHunt(c, ids, huntLanguage, last)
  if (bot?.edition) check(puzzle, 'This problem is not available yet', 404)
  check(puzzle, 'No puzzles loaded', 503)
  const botRating = bot?.fromQueue ? puzzle.rating : null
  const m = await one(
    c,
    `insert into matches(kind,ranked,puzzle_id,puzzle_version,ready_deadline,hunt_language,pace,variant,bot_ms,bot_rating) values($1,$2,$3,$4,clock_timestamp()+$5::interval,$6,$7,$8,$9,$10) returning *`,
    kind,
    ranked,
    puzzle.id,
    puzzle.version,
    ranked ? '30 seconds' : '10 minutes',
    huntLanguage,
    pace,
    puzzle.variant ?? null,
    bot ? targetMs(pace, puzzle.variant.pub.difficulty, botRating ?? undefined) : null,
    botRating,
  )
  if (bot)
    await c.query('insert into seats(match_id,player_id,seat_no,ready) values($1,$2,2,true)', [
      m.id,
      botId,
    ])
  // The slots were locked in player-id order above. Seat order is draw order.
  await c.query(
    `with seated as (
      insert into seats(match_id,player_id,seat_no)
      select $1,player_id,n from unnest($2::uuid[]) with ordinality as draw(player_id,n)
      returning player_id
    ) update player_slots set state='matched',match_id=$1,queued_at=null,heartbeat_at=null
      where player_id in (select player_id from seated)`,
    [m.id, ids],
  )
  if (ranked) for (const id of ids) await event(c, id, 'paired', m.id)
  return m
}
async function invite(c: DB, m: Row, id: string) {
  const secret = token()
  await c.query(
    `with revoked as (delete from invites where match_id=$2),
    issued as (insert into invites(token_hash,match_id,expires_at) values($1,$2,$3)
      returning token_hash,match_id)
    insert into pilot_events(actor,event,match_id,mode)
      select $4,'issued',match_id,token_hash from issued`,
    [hash(secret), m.id, m.ready_deadline, hash(id)],
  )
  return { matchId: m.id, token: secret }
}
type Row = Record<string, any>
export const lock = (c: DB, mid: string) =>
  one(c, 'select * from matches where id=$1 for update', mid)
const players = async (c: DB, mid: string) =>
  (
    await c.query('select player_id from seats where match_id=$1 order by player_id', [mid])
  ).rows.map((x) => String(x.player_id))
export async function finish(
  c: DB,
  m: Row,
  state: string,
  winner?: string,
  cause?: 'forfeit' | 'disconnect' | 'abandoned',
) {
  if (m.finished_at) return
  const reason = cause ?? (winner ? 'correct' : state === 'FINISHED' ? 'draw' : state)
  if (m.kind === 'bug') {
    // A bug match has no remote jobs, reservations or rating effects. Release both seats in the same write.
    const row = await one(
      c,
      `with locked as materialized (select player_id from player_slots where match_id=$1 order by player_id for update),
 released as (update player_slots set state='free',match_id=null where player_id in (select player_id from locked)),
 terminal as (insert into pilot_events(event,match_id,mode,outcome) values('terminal',$1,'bug',$2))
 update matches set state=$2,winner_id=$3,finished_at=clock_timestamp(),reason=$4,version=version+1,dirty=false where id=$1 returning *`,
      m.id,
      state,
      winner,
      reason,
    )
    Object.assign(m, row)
    return
  }
  const ids = (await players(c, m.id)).filter((id) => id !== botId)
  const held = await slots(c, ids, 'matched')
  check(
    held.every((s) => s.match_id === m.id),
    'Match seats changed',
  )
  if (m.ranked && state === 'FINISHED') {
    const [a, b] = (
      await c.query('select * from players where id=any($1) order by id for update', [ids])
    ).rows
    const blitz = m.pace === 'blitz'
    if (blitz) {
      a.rating = a.blitz_rating
      b.rating = b.blitz_rating
    }
    const delta = elo(a.rating, b.rating, winner ? (winner === a.id ? 1 : 0) : 0.5)
    for (const p of [a, b]) {
      const d = p === a ? delta : -delta
      await c.query('insert into rating_events values($1,$2,$3,$4,$5)', [
        m.id,
        p.id,
        p.rating,
        d,
        p.rating + d,
      ])
      await c.query(
        blitz
          ? 'update players set blitz_rating=blitz_rating+$1,blitz_games=blitz_games+1 where id=$2'
          : 'update players set rating=rating+$1,ranked_games=ranked_games+1 where id=$2',
        [d, p.id],
      )
    }
  }
  await c.query("update player_slots set state='free',match_id=null where match_id=$1", [m.id])
  if (m.reserved)
    await c.query('update budgets set reserved=reserved-$1 where day=$2', [
      m.reserved,
      m.budget_day,
    ])
  await c.query("update attempts set verdict='cancelled' where match_id=$1 and verdict='pending'", [
    m.id,
  ])
  await c.query(
    "update judge_jobs set last_error_class=case when dispatched_at is not null and status!='done' then 'uncertain' else last_error_class end,status='done',provider_token=null,lease_until=null,lease_generation=lease_generation+1 where attempt_id in (select id from attempts where match_id=$1)",
    [m.id],
  )
  await c.query(
    'delete from submissions where attempt_id in (select id from attempts where match_id=$1)',
    [m.id],
  )
  Object.assign(
    m,
    await one(
      c,
      `update matches set state=$2,winner_id=$3,finished_at=clock_timestamp(),reason=$4,version=version+1,dirty=false,reserved=0 where id=$1 returning *`,
      m.id,
      state,
      winner,
      reason,
    ),
  )
  await event(c, ids[0], 'terminal', m.id, m.kind, state)
}
export async function advance(
  c: DB,
  m: Row,
  now: number,
  online: (id: string) => boolean,
  disconnected = false,
) {
  if (m.finished_at) return
  if (m.state === 'WAITING') {
    if (now >= +m.ready_deadline) await finish(c, m, 'CANCELLED')
    return
  }
  if (now < +m.starts_at) return
  if (m.kind === 'code' && m.next_seq > 1)
    await c.query(
      `with expired as (
         update attempts set verdict='error' where match_id=$1 and verdict='pending'
           and received_at<=clock_timestamp()-interval '25 seconds' returning id
       ), closed as (
         update judge_jobs set status='done',lease_until=null,provider_token=null,
           lease_generation=lease_generation+1,
           last_error_class=case when dispatched_at is not null then 'uncertain' end
         where attempt_id in (select id from expired)
       )
       delete from submissions where attempt_id in (select id from expired)`,
      [m.id],
    )
  const rows = (
    await c.query('select type,player_id,verdict from attempts where match_id=$1 order by seq', [
      m.id,
    ])
  ).rows
  // A timed bot finishes after any human submissions received before its target.
  if (m.bot_ms && now >= +m.starts_at + m.bot_ms)
    rows.push({ type: 'final', player_id: botId, verdict: 'pass' })
  let result =
    m.kind === 'bug'
      ? hunt(rows, now, +m.ends_at)
      : settle(rows, now, +m.ends_at, +m.settle_until || undefined)
  // Accepted answers and pending judge decisions take precedence. A disconnect
  // in the final seconds can delay a draw, but never enables a late answer.
  const timedDraw = result.state === 'FINISHED' && !result.winner && now >= +m.ends_at
  if (!m.bot_ms && (result.state === 'ACTIVE' || timedDraw)) {
    const { rows: seats } = await c.query(
      'select player_id, reconnect_by from seats where match_id=$1 order by seat_no',
      [m.id],
    )
    const state = seats.map((s) => ({
      id: s.player_id,
      online: online(s.player_id),
      deadline: s.reconnect_by?.getTime() ?? null,
    }))
    const next = presence(state, now, +m.ends_at, disconnected)
    if (next.winner) return finish(c, m, 'FINISHED', next.winner, 'disconnect')
    if (next.abandoned) return finish(c, m, 'VOID', undefined, 'abandoned')
    for (const [i, deadline] of next.deadlines.entries()) {
      if (deadline === state[i].deadline) continue
      await c.query('update seats set reconnect_by=$3 where match_id=$1 and player_id=$2', [
        m.id,
        state[i].id,
        deadline == null ? null : new Date(deadline),
      ])
      m.dirty = true
    }
    if (timedDraw && next.until > now) result = { state: 'SETTLING', until: next.until }
  }
  if (['FINISHED', 'VOID'].includes(result.state)) return finish(c, m, result.state, result.winner)
  if (m.state !== result.state || m.dirty || +m.settle_until !== (result.until ?? 0))
    Object.assign(
      m,
      await one(
        c,
        `update matches set state=$2,version=version+1,settle_until=$3,dirty=false where id=$1 returning *`,
        m.id,
        result.state,
        result.until ? new Date(result.until) : null,
      ),
    )
}
export async function snapshot(c: DB, m: Row, id: string, online: (id: string) => boolean) {
  const seats = (
    await c.query(
      `select p.id,p.nickname,coalesce(r.after,case when (select pace from matches where id=$1)='blitz' then p.blitz_rating else p.rating end) rating,s.ready,s.rematch_vote voted,s.seat_no seat,s.reconnect_by,r.delta,
 exists(select 1 from attempts a where a.match_id=s.match_id and a.player_id=s.player_id and type!='sample') submitted
 from seats s join players p on p.id=s.player_id left join rating_events r using(match_id,player_id) where s.match_id=$1 order by seat_no`,
      [m.id],
    )
  ).rows
  const done = m.state === 'FINISHED'
  const p =
    m.starts_at && m.state !== 'COUNTDOWN' && m.state !== 'CANCELLED'
      ? await one(
          c,
          `select public_spec,case when $3 then private_spec->>'explanation' end explanation,case when $3 then private_spec->>'correctId' end correct from puzzles where id=$1 and version=$2`,
          m.puzzle_id,
          m.puzzle_version,
          done,
        )
      : null
  const attempts = (
    await c.query(
      `select id,type,language,case when type='patch' and not $3 then 'locked' else verdict end verdict,safe_feedback feedback,patch_id "patchId" from attempts where player_id=$1 and match_id=$2 order by seq`,
      [id, m.id, done],
    )
  ).rows
  return schema.snapshot.parse({
    botMs: m.bot_ms,
    botRating: m.bot_rating,
    reason: m.reason,
    huntLanguage: m.hunt_language,
    pace: m.pace,
    elapsedMs:
      done && m.winner_id === botId
        ? m.bot_ms
        : done && m.winner_id && m.reason === 'correct'
          ? Number(
              (
                await one(
                  c,
                  "select greatest(0,extract(epoch from (received_at-$2::timestamptz))*1000) ms from attempts where match_id=$1 and verdict='pass' and type!='sample' and player_id=$3 order by seq limit 1",
                  m.id,
                  m.starts_at,
                  m.winner_id,
                )
              )?.ms ?? 0,
            )
          : null,
    languages: m.kind === 'code' ? await runtimes(c) : [],
    id: m.id,
    kind: m.kind,
    ranked: m.ranked,
    state: m.state,
    version: m.version,
    serverNow: await clock(c),
    startsAt: m.starts_at?.getTime() ?? null,
    endsAt: m.ends_at?.getTime() ?? null,
    deadline: +m.ready_deadline,
    winnerId: m.winner_id,
    next: m.successor,
    puzzle: p ? (m.variant?.pub ?? p.public_spec) : undefined,
    correctId: p?.correct ?? undefined,
    explanation: done ? (m.variant?.priv?.explanation ?? p?.explanation) : undefined,
    seats: seats.map((s) => ({
      ...s,
      rating: s.id === botId && m.bot_rating != null ? m.bot_rating : s.rating,
      connected: s.id === botId || online(s.id),
      reconnectBy: !m.finished_at ? (s.reconnect_by?.getTime() ?? null) : null,
    })),
    attempts,
  })
}
async function daily(c: DB, id: string, body: unknown) {
  const today = day(await clock(c))
  await c.query(
    `insert into daily_puzzles
      select $1,p.id,p.version from puzzles p
      left join (select puzzle_id,max(day) played from daily_puzzles group by puzzle_id) d on d.puzzle_id=p.id
      where p.enabled and p.kind='bug'
        and not exists(select 1 from daily_puzzles where day=$1)
      order by d.played asc nulls first,md5(p.id::text||$1::date::text) limit 1 on conflict do nothing`,
    [today],
  )
  const p = await one(
    c,
    `select p.public_spec,p.private_spec->>'correctId' correct,p.private_spec->>'explanation' explanation from daily_puzzles d join puzzles p on p.id=d.puzzle_id and p.version=d.version where d.day=$1`,
    today,
  )
  check(p, 'No daily available', 503)
  if (body) {
    const a = schema.dailyAnswer.parse(body)
    check(a.day === today, 'New daily available')
    check(
      p.public_spec.options.some((o: { id: string }) => o.id === a.patchId),
      'Unknown patch',
      400,
    )
    check(
      (
        await c.query(
          'insert into daily_attempts(day,player_id,patch_id,correct) values($1,$2,$3,$4) on conflict do nothing',
          [today, id, a.patchId, a.patchId === p.correct],
        )
      ).rowCount,
      'Already answered',
    )
  }
  const answer = await one(
    c,
    'select patch_id,correct from daily_attempts where day=$1 and player_id=$2',
    today,
    id,
  )
  return {
    day: today,
    puzzle: p.public_spec,
    ...(answer && { answer, correctId: p.correct, explanation: p.explanation }),
  }
}
export async function command(
  c: DB,
  id: string,
  path: string,
  body: unknown,
  key: string,
  online: (id: string) => boolean,
) {
  if (path === 'daily' || path === 'daily/answers')
    return daily(c, id, path === 'daily' ? null : body)
  if (path === 'rooms/bot') {
    const { pace, fromQueue, difficulty, edition } = schema.botRequest.parse(body)
    const trial = await make(c, [id], 'code', false, undefined, 'python3', pace, {
      fromQueue,
      difficulty,
      edition,
    })
    return { matchId: trial.id }
  }
  if (path === 'rooms') {
    const data = schema.create.parse(body)
    return invite(
      c,
      await make(
        c,
        [id],
        data.kind,
        false,
        undefined,
        data.kind === 'bug' ? data.language : undefined,
        data.kind === 'code' ? data.pace : 'rapid',
      ),
      id,
    )
  }
  const [, mid, action] = path.split('/')
  const joining = path === 'rooms/join'
  const digest = joining ? hash(schema.join.parse(body).token) : ''
  const target = joining
    ? (await one(c, 'select match_id from invites where token_hash=$1', digest))?.match_id
    : schema.uuid.parse(mid)
  check(target, 'Invite expired or used', 409)
  // Read the seat in a fresh snapshot after any wait for the match lock.
  const m = await lock(c, target)
  // This statement runs after the lock wait. Both ready flags and the clock
  // therefore reflect the preceding command even for simultaneous requests.
  const { rows: occupants } = await c.query(
    'select player_id,seat_no,ready,clock_timestamp() as observed from seats where match_id=$1 order by seat_no',
    [target],
  )
  const seat = occupants.find((s) => s.player_id === id)
  check(m && (joining || seat), 'Room not found', 404)
  const now = +occupants[0].observed
  await advance(c, m, now, online)
  if (!action && !joining) return snapshot(c, m, id, online)
  if (joining) {
    check(!seat && m.state === 'WAITING', 'Invite expired or used')
    await slots(c, [id])
    check(
      (
        await c.query(
          'update invites set claimed_by=$2,claimed_at=clock_timestamp() where token_hash=$1 and claimed_by is null and expires_at>clock_timestamp()',
          [digest, id],
        )
      ).rowCount,
      'Invite expired or used',
    )
    await c.query(
      `with seated as (insert into seats(match_id,player_id,seat_no) values($1,$2,2) returning player_id)
       update player_slots set state='matched',match_id=$1 where player_id in (select player_id from seated)`,
      [target, id],
    )
    const participants = [...occupants.map((s) => s.player_id), id]
    const choice =
      m.kind === 'code'
        ? await chooseCode(c, participants, m.pace)
        : await chooseHunt(c, participants, m.hunt_language)
    check(choice, 'No puzzles loaded', 503)
    await c.query('update matches set puzzle_id=$2,puzzle_version=$3,variant=$4 where id=$1', [
      target,
      choice.id,
      choice.version,
      choice.variant ?? null,
    ])
    await event(c, id, 'claimed', target, digest)
  } else if (action === 'invite') {
    schema.empty.parse(body)
    check(seat.seat_no === 1 && m.state === 'WAITING' && (await players(c, target)).length === 1)
    return invite(c, m, id)
  } else if (action === 'cancel') {
    schema.empty.parse(body)
    check(['WAITING', 'COUNTDOWN'].includes(m.state) || (m.bot_ms && m.state === 'ACTIVE'))
    await finish(c, m, 'CANCELLED')
  } else if (action === 'forfeit') {
    schema.empty.parse(body)
    check(m.state === 'ACTIVE' && !m.bot_ms, 'Only a live multiplayer duel can be forfeited')
    const rival = (await players(c, target)).find((p) => p !== id)
    check(rival)
    await finish(c, m, 'FINISHED', rival, 'forfeit')
  } else if (action === 'ready') {
    schema.empty.parse(body)
    if (seat.ready) return { matchId: target }
    check(m.state === 'WAITING')
    await c.query('update seats set ready=true where match_id=$1 and player_id=$2', [target, id])
    if (occupants.length === 2 && occupants.some((s) => s.player_id !== id && s.ready)) {
      if (m.kind === 'code') {
        check(await available(c), 'Judge unavailable', 503)
        await c.query('insert into budgets(day) values(current_date) on conflict do nothing')
        check(
          (
            await c.query(
              'update budgets set reserved=reserved+16 where day=current_date and used+reserved+16<=$1',
              [cap()],
            )
          ).rowCount,
          'Quota exhausted',
          503,
        )
        await c.query('update matches set reserved=16,budget_day=current_date where id=$1', [
          target,
        ])
      }
      // Budget contention can delay readiness. Both players get the full countdown.
      const duration = m.kind === 'bug' ? 90_000 : m.pace === 'blitz' ? 180_000 : 600_000
      await c.query(
        `update matches set state='COUNTDOWN',starts_at=t,ends_at=t+$2*interval '1 millisecond',
         version=version+1 from (select date_trunc('milliseconds',clock_timestamp())+interval '3 seconds' t) timer where id=$1`,
        [target, duration],
      )
      return { matchId: target }
    }
  } else if (action === 'rematch') {
    schema.empty.parse(body)
    check(!m.ranked && !m.bot_ms && ['FINISHED', 'VOID'].includes(m.state) && !m.successor)

    await slots(c, [id])
    await c.query('update seats set rematch_vote=true where match_id=$1 and player_id=$2', [
      target,
      id,
    ])
    if (!(await one(c, 'select 1 from seats where match_id=$1 and not rematch_vote', target))) {
      const next = await make(
        c,
        await players(c, target),
        m.kind,
        false,
        m.puzzle_id,
        m.hunt_language,
        m.pace,
      )
      await c.query('update matches set successor=$2 where id=$1', [target, next.id])
      await event(c, id, 'rematch', target)
    }
  } else {
    check(m.state === 'ACTIVE' && timely(now, +m.starts_at, +m.ends_at), 'Round closed')
    check(!m.bot_ms || now < +m.starts_at + m.bot_ms, 'Bot target reached')
    const type = action === 'answers' ? 'patch' : action === 'runs' ? 'sample' : 'final'
    check((type === 'patch') === (m.kind === 'bug'), 'Wrong mode', 400)
    const mine = (
      await c.query('select verdict from attempts where match_id=$1 and player_id=$2 and type=$3', [
        target,
        id,
        type,
      ])
    ).rows
    check(
      mine.length < (type === 'patch' ? 1 : type === 'sample' ? 5 : 3) &&
        !mine.some((x) => x.verdict === 'pending'),
      'Attempt locked or limit reached',
    )
    let patch: string | undefined,
      source,
      language: schema.Language | undefined,
      verdict = 'pending'
    if (type === 'patch') {
      patch = schema.answer.parse(body).patchId
      const p = await one(
        c,
        'select public_spec,private_spec from puzzles where id=$1 and version=$2',
        m.puzzle_id,
        m.puzzle_version,
      )
      check(
        p.public_spec.options.some((o: { id: string }) => o.id === patch),
        'Unknown patch',
        400,
      )
      verdict = p.private_spec.correctId === patch ? 'pass' : 'wrong'
    } else {
      const submission = schema.source.parse(body)
      source = submission.source
      language = submission.language
      check((await runtimes(c)).includes(language), 'That compiler is currently offline', 503)
      if (type === 'sample') {
        // Admission spans different matches. Serialize this check through the
        // enqueue commit so a burst cannot fill all remaining sample slots twice.
        // Final submissions remain eligible even when the sample queue is full.
        await c.query('select pg_advisory_xact_lock(92445)')
        check(
          !(await one(c, "select 1 from judge_jobs where status!='done' offset 7 limit 1")),
          'Judge busy',
          503,
        )
      }
    }
    const a = await one(
      c,
      'insert into attempts(match_id,player_id,request_id,seq,type,patch_id,received_at,verdict,language) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id',
      target,
      id,
      key,
      m.next_seq,
      type,
      patch,
      new Date(now),
      verdict,
      language,
    )
    if (source) {
      await c.query('insert into submissions(attempt_id,source) values($1,$2)', [a.id, source])
      await c.query('insert into judge_jobs(attempt_id) values($1)', [a.id])
    }
    await c.query('update matches set next_seq=next_seq+1,version=version+1 where id=$1', [target])
    if (type === 'patch') m.dirty = true
    await advance(c, m, now, online)
    return {
      matchId: target,
      attemptId: a.id,
      seq: m.next_seq,
      status: source ? 'pending' : 'locked',
    }
  }
  await c.query('update matches set version=version+1 where id=$1', [target])
  return { matchId: target }
}
