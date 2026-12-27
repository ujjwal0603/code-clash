import { env, one, pool, tx, type DB } from '../../packages/db'
import { account, operations, updateProfile } from '../../packages/contracts/account'
import { empty, uuid } from '../../packages/contracts'
import { cap, check, token } from './game'

const operators = new Set(
  (env.OPERATOR_IDS || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => uuid.parse(x).toLowerCase()),
)
const roleFor = (id: string, verified: boolean) =>
  verified ? (operators.has(id) ? 'operator' : 'player') : 'guest'

export async function identity(key: string, overview = false) {
  // The profile read uses a single MVCC snapshot for clock, game counts and rating.
  // Every other call verifies only the current session and its player.
  const fields = overview
    ? `,p.nickname,p.rating,p.ranked_games games,p.blitz_rating,p.blitz_games,
     s.expires_at,q.state,q.pace,q.track,q.match_id "matchId",q.queued_at "queuedAt",
     clock_timestamp() "serverNow",stats.*`
    : ''
  const joins = overview
    ? ` join player_slots q on q.player_id=p.id
    cross join lateral (
      select count(*)::int played,count(*) filter(where m.winner_id=p.id)::int wins,
        count(*) filter(where m.winner_id is null)::int draws,
        count(*) filter(where m.ranked and m.winner_id=p.id)::int ranked_wins
      from matches m join seats a on a.match_id=m.id where a.player_id=p.id and m.state='FINISHED'
    ) stats`
    : ''
  const {
    rows: [player],
  } = await pool.query(
    `select p.id,p.provider_id is not null verified ${fields}
      from sessions s join players p on p.id=s.player_id ${joins}
      where s.token_hash=$1 and s.revoked_at is null and s.expires_at>now()`,
    [key],
  )
  check(player, 'Sign in to play', 401)
  return player
}

export async function newSession(
  c: DB,
  name: string,
  provider: string | null,
  old: string,
  sign: (v: string) => string,
) {
  // A returning provider identifies an existing player. It cannot reset a saved display name.
  const p = await one(
    c,
    'insert into players(nickname,provider_id) values($1,$2) on conflict(provider_id) do update set nickname=players.nickname returning id',
    name,
    provider,
  )
  await c.query('insert into player_slots(player_id) values($1) on conflict do nothing', [p.id])
  const v = token()
  await c.query('update sessions set revoked_at=now() where token_hash=$1 and revoked_at is null', [
    old,
  ])
  await c.query('insert into sessions(token_hash,player_id) values($1,$2)', [sign(v), p.id])
  return v
}

export async function manageAccount(
  id: string,
  key: string,
  action: 'read' | 'profile' | 'revoke',
  body?: unknown,
) {
  const rename = action === 'profile' ? updateProfile.parse(body) : null
  if (action === 'revoke') empty.parse(body)
  return tx(async (c) => {
    if (rename) {
      const slot = await one(c, 'select state from player_slots where player_id=$1 for update', id)
      check(slot?.state === 'free', 'Finish your game or leave the queue before changing your name')
    }
    if (action !== 'read') {
      await c.query('select id from players where id=$1 for update', [id])
      check(
        await one(
          c,
          'select 1 from sessions where player_id=$1 and token_hash=$2 and revoked_at is null and expires_at>clock_timestamp() for update',
          id,
          key,
        ),
        'Sign in again',
        401,
      )
    }
    if (rename) await c.query('update players set nickname=$2 where id=$1', [id, rename.nickname])
    const revoked =
      action === 'revoke'
        ? (
            await c.query(
              'update sessions set revoked_at=clock_timestamp() where player_id=$1 and token_hash<>$2 and revoked_at is null and expires_at>now() returning token_hash',
              [id, key],
            )
          ).rows.map((r) => String(r.token_hash))
        : []
    const current = await one(
      c,
      `select p.nickname, split_part(p.provider_id,':',1) as method, s.expires_at,
      slots.state='free' as editable,(select count(*)::int from sessions t where t.player_id=p.id
        and t.revoked_at is null and t.expires_at>now()) as active
      from players p join sessions s on s.player_id=p.id join player_slots slots on slots.player_id=p.id
      where p.id=$1 and s.token_hash=$2 and s.revoked_at is null and s.expires_at>now()`,
      id,
      key,
    )
    check(current, 'Sign in again', 401)
    return {
      revoked,
      info: account.parse({
        nickname: current.nickname,
        canEdit: current.editable,
        role: roleFor(id, !!current.method),
        method: !current.method
          ? 'guest'
          : ['passkey', 'google', 'github'].includes(current.method)
            ? current.method
            : 'verified',
        sessions: current.active,
        expiresAt: current.expires_at.toISOString(),
      }),
    }
  })
}

export async function serviceActivity(id: string, verified: boolean, online: () => number) {
  check(roleFor(id, verified) === 'operator', 'Operator access required', 403)
  const {
    rows: [counts],
  } = await pool.query(`select
    (select count(*)::int from player_slots where state='queued') queued,
    (select count(*)::int from matches where finished_at is null and state in ('ACTIVE','SETTLING')) playing,
    (select count(*)::int from judge_jobs where status!='done') jobs,
    coalesce((select used from budgets where day=current_date),0) used,
    coalesce((select reserved from budgets where day=current_date),0) reserved`)
  return operations.parse({ ...counts, online: online(), limit: Math.floor(cap()) })
}
