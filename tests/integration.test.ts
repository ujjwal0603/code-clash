import { it, expect } from 'vitest'
import { randomUUID } from 'node:crypto'
import { sandbox, wait } from './local'
import { provider } from './provider'
import { hunts } from '../content/private/seed'
import { claim, record } from '../apps/worker/jobs'
import type { DB } from '../packages/db'
it('serializes competing guests, replays, recovery, queue races, leases, quota and Elo', async () => {
  const stub = await provider()
  const app = await sandbox(3024, { ...stub.settings, JUDGE_DAILY_CAP: '16' })
  const { guest, db } = app
  async function transaction<T>(fn: (c: DB) => Promise<T>) {
    const c = await db.connect()
    try {
      await c.query('begin')
      const v = await fn(c)
      await c.query('commit')
      return v
    } catch (e) {
      await c.query('rollback')
      throw e
    } finally {
      c.release()
    }
  }
  try {
    const [a, b, c] = await Promise.all(['Host', 'Friend', 'Other'].map(guest))
    const key = randomUUID()
    const room = await a.call('rooms', { kind: 'bug' }, key)
    const path = 'matches/' + room.matchId
    expect(await a.call('rooms', { kind: 'bug' }, key)).toEqual({ matchId: room.matchId })
    await expect(a.call('rooms', { kind: 'code' }, key)).rejects.toMatchObject({ status: 409 })
    await expect(a.call('rooms', { kind: 'bug' })).rejects.toMatchObject({ status: 409 })
    await expect(a.call('rooms/join', { token: room.token })).rejects.toMatchObject({ status: 409 })
    const race = await Promise.allSettled(
      [b, c].map((p) => p.call('rooms/join', { token: room.token })),
    )
    expect(race.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    const [peer, outsider] = race[0].status === 'fulfilled' ? [b, c] : [c, b]
    await expect(outsider.call(path)).rejects.toMatchObject({ status: 404 })
    for (let i = 0; i < 23; i++)
      await expect(outsider.call('rooms/join', { token: room.token })).rejects.toMatchObject({
        status: 409,
      })
    await expect(outsider.call('rooms/join', { token: room.token })).rejects.toMatchObject({
      status: 429,
    })
    await Promise.all([a, a, peer, peer].map((p) => p.call(path + '/ready', {})))
    const first = await a.call(path)
    expect(first.state).toBe('COUNTDOWN')
    expect(first.endsAt - first.startsAt).toBe(90000)
    expect(first.seats.every((s: { ready: boolean }) => s.ready)).toBe(true)
    expect(first.puzzle).toBeUndefined()
    await db.query("update matches set starts_at=now()-interval '1 second' where id=$1", [
      room.matchId,
    ])
    const snap = await a.call(path)
    const p = hunts.find((h) => h.pub.title === snap.puzzle.title)!
    const patchId = p.pub.options.find((o) => o.id !== p.priv.correctId)!.id
    const answerKey = randomUUID()
    const results = await Promise.all(
      [1, 2].map(() => a.call(path + '/answers', { patchId }, answerKey)),
    )
    expect(results[0]).toEqual(results[1])
    await db.query('update matches set ends_at=clock_timestamp() where id=$1', [room.matchId])
    await expect(peer.call(path + '/answers', { patchId: p.priv.correctId })).rejects.toMatchObject(
      {
        status: 409,
      },
    )
    await app.restart()
    await expect(outsider.call('rooms/join', { token: room.token })).rejects.toMatchObject({
      status: 409,
    })
    expect((await peer.call(path)).state).toBe('FINISHED')
    expect((await a.call(path)).winnerId).toBeNull()
    await a.call('queue', {})
    await Promise.allSettled([b.call('queue', {}), a.call('queue', {}, undefined, 'DELETE')])
    if ((await a.call('me')).state === 'free') await a.call('queue', {})
    for (let i = 0; i < 40 && !(await a.call('me')).matchId; i++) await wait(200)
    const mid = (await a.call('me')).matchId
    expect(mid).toBeTruthy()
    expect((await b.call('me')).matchId).toBe(mid)
    const ranked = 'matches/' + mid
    await Promise.all([a, b].map((p) => p.call(ranked + '/ready', {})))
    expect((await outsider.call('capabilities')).judge).toBe(false)
    await db.query("update matches set starts_at=now()-interval '1 second' where id=$1", [mid])
    const code = { language: 'python3', source: 'scripted input' }
    // Hold the worker out of the claim race until both synthetic leases are checked.
    const control = await db.connect()
    await control.query('select pg_advisory_lock(92444)')
    try {
      const receipt = await a.call(ranked + '/submissions', code)
      await expect(b.call('attempts/' + receipt.attemptId)).rejects.toMatchObject({ status: 404 })
      await control.query('begin')
      const job = await claim(control, 2)
      expect(await claim(control, 2)).toBeUndefined()
      await control.query(
        "update judge_jobs set lease_until=now()-interval '1 second' where attempt_id=$1",
        [job.attempt_id],
      )
      const renewed = await claim(control, 2)
      expect(await record(control, job, { verdict: 'pass' })).toBe(false)
      expect(await record(control, renewed, { verdict: 'wrong' })).toBe(true)
      await control.query('commit')
    } finally {
      await control.query('rollback')
      await control.query('select pg_advisory_unlock(92444)')
      control.release()
    }
    stub.set(3, 'mismatch', 250)
    const r = await b.call(ranked + '/submissions', code)
    for (let i = 0; i < 50 && (await b.call('attempts/' + r.attemptId)).verdict === 'pending'; i++)
      await wait(200)
    expect((await b.call('attempts/' + r.attemptId)).verdict).toBe('wrong')
    const puzzle = (
      await db.query(
        "select coalesce(m.variant->'priv',p.private_spec)->'final'->>'expected' result from puzzles p join matches m on m.puzzle_id=p.id where m.id=$1",
        [mid],
      )
    ).rows[0]
    stub.set(3, puzzle.result)
    await b.call(ranked + '/submissions', code)
    for (let i = 0; i < 50 && (await a.call(ranked)).state !== 'FINISHED'; i++) await wait(200)
    await Promise.all([a, b, a, b].map((p) => p.call(ranked)))
    const ledger = await db.query(
      'select after from rating_events where match_id=$1 order by after',
      [mid],
    )
    expect((await b.call('me')).rating).toBe(1212)
    expect((await b.call('me/matches'))[0].delta).toBe(12)
    expect((await a.call('leaderboard'))[0].rating).toBe(1212)
    expect(ledger.rows.map((x) => x.after)).toEqual([1188, 1212])
    expect((await db.query('select used,reserved from budgets')).rows[0]).toEqual({
      used: 3,
      reserved: 0,
    })
    expect((await db.query('select * from submissions')).rowCount).toBe(0)
    await transaction(async (c) =>
      expect((await c.query('select count(*) n from matches')).rows[0].n).toBe('2'),
    )
  } finally {
    stub.close()
    await app.stop()
  }
}, 120000)
