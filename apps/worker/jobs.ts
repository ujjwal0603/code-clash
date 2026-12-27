import { tx, one, type DB } from '../../packages/db'
import { type Judge, type Result } from './judge'
import { inflightLimit } from './limits'
export async function claim(c: DB, limit: number, leaseSeconds = 7) {
  await c.query('select pg_advisory_xact_lock(92444)')
  const { n } = await one(
    c,
    `select count(*)::int n from judge_jobs where dispatched_at>clock_timestamp()-interval '25 seconds' and (status!='done' or last_error_class='uncertain')`,
  )
  const job = await one(
    c,
    `select j.*,a.match_id,a.language,a.type,a.received_at,s.source,coalesce(m.variant->'priv',p.private_spec)->a.type fixture from judge_jobs j
 join attempts a on a.id=j.attempt_id join submissions s on s.attempt_id=a.id join matches m on m.id=a.match_id join puzzles p on p.id=m.puzzle_id and p.version=m.puzzle_version
 where j.status!='done' and a.verdict='pending' and j.available_at<=clock_timestamp() and (j.lease_until is null or j.lease_until<clock_timestamp())
 and (j.dispatched_at is not null or $1) and a.received_at>clock_timestamp()-interval '25 seconds' and m.finished_at is null
 order by j.dispatched_at is not null desc,a.type='final' desc,j.available_at limit 1 for update of m,j skip locked`,
    n < limit,
  )
  if (!job) return
  if (!job.dispatched_at) {
    const m = await one(
      c,
      'update matches set reserved=reserved-1 where id=$1 and reserved>0 and finished_at is null returning budget_day',
      job.match_id,
    )
    if (!m) throw Error('No reservation')
    await c.query('update budgets set reserved=reserved-1,used=used+1 where day=$1', [m.budget_day])
  }
  await c.query(
    `update judge_jobs set lease_generation=lease_generation+1,lease_until=clock_timestamp()+$2*interval '1 second',status='running',dispatched_at=coalesce(dispatched_at,clock_timestamp()) where attempt_id=$1`,
    [job.attempt_id, leaseSeconds],
  )
  job.lease_generation++
  return job
}
export async function record(c: DB, job: Record<string, any>, result: Result, provider?: string) {
  const m = await one(c, 'select * from matches where id=$1 for update', job.match_id)
  if (!m || m.finished_at) return false
  const done = result.verdict !== 'pending'
  const delay = Math.min(2600, 240 * 2 ** Math.min(job.retries, 4)) + Math.random() * 160
  const ok = await one(
    c,
    `update judge_jobs set status=$3,lease_until=null,available_at=clock_timestamp()+$4*interval '1 millisecond',provider_token=$5,retries=retries+1,last_error_class=$6
 where attempt_id=$1 and lease_generation=$2 and lease_until>clock_timestamp() and status='running' returning attempt_id`,
    job.attempt_id,
    job.lease_generation,
    done ? 'done' : 'queued',
    delay,
    done ? null : provider || job.provider_token,
    result.verdict === 'error' ? 'uncertain' : null,
  )
  if (!ok) return false
  if (done) {
    // Text columns cannot store a zero byte. Sanitize sample feedback only
    // after comparing the unmodified program output with the reference.
    const feedback = job.type === 'sample' ? result.feedback?.replaceAll('\0', '�') : null
    await c.query(
      `update attempts set verdict=case when received_at+interval '25 seconds'<=clock_timestamp() then 'error' else $2 end,safe_feedback=$3 where id=$1 and verdict='pending'`,
      [job.attempt_id, result.verdict, feedback],
    )
    await c.query('delete from submissions where attempt_id=$1', [job.attempt_id])
    await c.query('update matches set dirty=true where id=$1', [job.match_id])
  }
  return true
}
export async function work(judge: Judge) {
  const job = await tx((c) => claim(c, inflightLimit(judge.settings)))
  if (!job) return false
  let result: Result = { verdict: 'pending' },
    provider: string | undefined
  try {
    if (job.provider_token)
      result = await judge.poll(job.provider_token, job.fixture.expected, job.type === 'sample')
    else if (job.dispatched_at) result = { verdict: 'error' }
    else provider = await judge.create(job.source, job.fixture.input, job.language)
  } catch {
    result = { verdict: job.provider_token ? 'pending' : 'error' }
  }
  await tx((c) => record(c, job, result, provider))
  return true
}
