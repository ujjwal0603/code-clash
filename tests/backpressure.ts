import { sandbox, wait } from './local'
import { provider } from './provider'
const stub = await provider()
stub.set(3, 'scripted wrong answer', 700)
const app = await sandbox(3028, stub.settings)
try {
  const rooms = await Promise.all(
    Array.from({ length: 10 }, async (_, i) => {
      const a = await app.guest('A_' + i),
        b = await app.guest('B_' + i)
      const { matchId, token } = await a.call('rooms', { kind: 'code' })
      await b.call('rooms/join', { token })
      const path = 'matches/' + matchId
      await Promise.all([a, b].map((p) => p.call(path + '/ready', {})))
      return { a, path }
    }),
  )
  await wait(3200)
  const start = Date.now()
  await Promise.all(
    rooms.map(({ a, path }) =>
      a.call(path + '/submissions', { language: 'python3', source: 'scripted verdict only' }),
    ),
  )
  let peak = 0
  for (let i = 0; i < 320; i++) {
    const { pending, inflight } = (
      await app.db.query(
        "select count(*) filter(where status!='done')::int pending,count(*) filter(where dispatched_at is not null and status!='done')::int inflight from judge_jobs",
      )
    ).rows[0]
    peak = Math.max(peak, inflight)
    if (!pending) break
    await wait(100)
  }
  const results = (
    await app.db
      .query(`select count(*) filter(where verdict='wrong')::int resolved,count(*) filter(where verdict='error')::int errors,
 percentile_cont(array[0.5,0.95]) within group(order by extract(epoch from dispatched_at-received_at)) queue_seconds,
 (select count(*) from matches where state='VOID') voids from attempts a join judge_jobs j on a.id=j.attempt_id`)
  ).rows[0]
  console.log(
    JSON.stringify({ elapsed: Date.now() - start, peak, calls: stub.calls.length, ...results }),
  )
  if (peak > 2 || results.resolved !== 10 || stub.calls.length !== 10) process.exitCode = 1
} finally {
  stub.close()
  await app.stop()
}
