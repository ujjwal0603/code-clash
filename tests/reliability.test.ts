import { createHmac } from 'node:crypto'
import { expect, it, vi } from 'vitest'
import { pairings, type Candidate } from '../packages/domain/rules'
import { oauth } from '../apps/server/ranked'
import { evaluate } from '../apps/worker/wandbox'
import { Judge } from '../apps/worker/judge'
import { dailyCap } from '../apps/worker/limits'
import { sandbox } from './local'
import { provider } from './provider'

it('respects clocks, shared rating windows, repeat opponents, source and batch size', () => {
  const player = (id: string, options: Partial<Candidate> = {}): Candidate => ({
    id,
    rating: 1200,
    pace: 'blitz',
    track: 'Mixed',
    wait: 1000,
    last: null,
    ...options,
  })
  const q = [
    player('a', { track: 'LeetCode', last: 'e', wait: 60000 }),
    player('b', { track: 'Codeforces' }),
    player('c', { pace: 'rapid' }),
    player('d', { rating: 1310 }),
    player('e'),
    player('f', { rating: 1280 }),
  ]
  const ids = (n: number) => pairings(q, n).map(([a, b]) => [a.id, b.id])
  expect(ids(1)).toEqual([['a', 'f']])
  expect(ids(8)).toEqual([
    ['a', 'f'],
    ['b', 'e'],
  ])
  expect(pairings([q[0], q[3]], 1)).toEqual([])
})

it('rejects missing, cross-provider, stale and malformed GitHub flow data before token exchange', async () => {
  const sign = (s: string) => createHmac('sha256', 'localtest').update(s).digest('hex')
  const origin = 'https://play.example.org'
  vi.stubEnv('GITHUB_CLIENT_ID', 'local')
  vi.stubEnv('GITHUB_CLIENT_SECRET', 'test')
  const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(Error('Unexpected request'))
  try {
    const start = await oauth('auth/github/start', '', origin, '', sign)
    const [provider, state, verifier, stamp] = start.flow!.split('.')
    const callback = '/api/v1/auth/github/callback?code=x&state=' + state
    const finish = (cookie: string, url = callback) =>
      oauth('auth/github/callback', url, origin, cookie, sign)
    const flow = (...fields: string[]) => {
      const data = fields.join('.')
      return data + '.' + sign(data)
    }
    for (const invalid of [
      '',
      start.flow + '.extra',
      start.flow!.slice(0, -1) + 'é',
      flow('google', state, verifier, stamp),
      flow(provider, state, '', stamp),
      flow(provider, state, verifier, String(Date.now() - 600_001)),
      flow(provider, state, verifier, String(Date.now() + 600_001)),
    ])
      await expect(finish(invalid)).rejects.toMatchObject({ status: 403 })
    await expect(finish(start.flow!, callback + 'tamper')).rejects.toMatchObject({ status: 403 })
    expect(fetch).not.toHaveBeenCalled()
    fetch
      .mockResolvedValueOnce(Response.json({ access_token: 'test', token_type: 'bearer' }))
      .mockResolvedValueOnce(Response.json({ id: 123, login: 'Tester' }))
    await expect(finish(start.flow!)).resolves.toEqual({ provider: 'github:123', name: 'Tester' })
    expect(fetch).toHaveBeenCalledTimes(2)
  } finally {
    fetch.mockRestore()
    vi.unstubAllEnvs()
  }
})

it('uses validated provider settings and keeps the previous runtimes available during refresh', async () => {
  const stub = await provider()
  try {
    for (const invalid of ['-1', '0', 'Infinity', 'ue', '2147483648', '1.5']) {
      expect(dailyCap({ ...stub.settings, JUDGE_DAILY_CAP: invalid })).toBe(0)
      expect(() => new Judge({ ...stub.settings, JUDGE_MAX_INFLIGHT: invalid })).toThrow()
    }
    const judge = new Judge(stub.settings)
    await judge.check()
    const health = judge.check()
    expect(judge.languages).toContain('cpp')
    await health
    stub.offline()
    await expect(judge.check()).rejects.toThrow()
    expect(judge.languages).toEqual([])
    vi.stubEnv('JUDGE_MODE', 'off')
    const network = vi.spyOn(globalThis, 'fetch').mockRejectedValue(Error('Disabled'))
    await expect(evaluate('example', 'cpp', { input: '1', expected: '1' }, false)).resolves.toEqual(
      { verdict: 'error' },
    )
    expect(network).not.toHaveBeenCalled()
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    stub.close()
  }
})

it('pairs five rooms in one pass, bounds concurrent samples and expires stalled jobs', async () => {
  const stub = await provider()
  stub.set(3, 'abc\0def')
  const app = await sandbox(3062, stub.settings)
  const { db, guest } = app
  try {
    const users = await Promise.all(Array.from({ length: 10 }, (_, i) => guest('Queue' + i)))
    await expect
      .poll(async () => (await users[0].call('capabilities')).ranked, { timeout: 12000 })
      .toBe(true)
    // With only 16 available runs, offer at most one match until that offer is released.
    await db.query('insert into budgets(day,used) values(current_date,144)')
    await db.query(
      "update player_slots set state='queued',queued_at=now(),heartbeat_at=now() where player_id=any($1)",
      [users.slice(0, 4).map((u) => u.id)],
    )
    await expect
      .poll(async () => (await db.query('select id from matches where ranked')).rowCount, {
        timeout: 8000,
      })
      .toBe(1)
    await new Promise((resolve) => setTimeout(resolve, 1150))
    const offer = await db.query('select id from matches where ranked')
    expect(offer.rowCount).toBe(1)
    const holder = (
      await db.query('select player_id from seats where match_id=$1 limit 1', [offer.rows[0].id])
    ).rows[0]
    // Keep the other players out of the queue while the first offer is released.
    await db.query(
      "update player_slots set state='free',queued_at=null,heartbeat_at=null where state='queued'",
    )
    await users
      .find((u) => u.id === holder.player_id)!
      .call('matches/' + offer.rows[0].id + '/cancel', {})
    await db.query('update budgets set used=0 where day=current_date')
    // Publish all seats together to avoid depending on when the one-second matcher ticks.
    await db.query(
      `update player_slots set state='queued',queued_at=now(),heartbeat_at=now()
      where player_id=any($1)`,
      [users.map((u) => u.id)],
    )
    await expect
      .poll(
        async () =>
          (await db.query("select id from matches where ranked and state='WAITING'")).rowCount,
        {
          timeout: 8000,
        },
      )
      .toBe(5)
    const rows = await db.query(
      "select count(distinct xmin::text)::int passes from matches where ranked and state='WAITING'",
    )
    expect(rows.rows[0].passes).toBe(1)
    const paths = await Promise.all(
      users.map(async (u) => 'matches/' + (await u.call('me')).matchId),
    )
    expect(new Set(paths).size).toBe(5)
    await Promise.all(users.map((u, i) => u.call(paths[i] + '/ready', {})))
    await db.query(
      "update matches set starts_at=now()-interval '1 second' where ranked and state='COUNTDOWN'",
    )
    const lock = await db.connect()
    const input = { language: 'cpp', source: 'local-stub-only' }
    try {
      // Pause dispatch so the sample capacity cannot fluctuate during this burst.
      await lock.query('select pg_advisory_lock(92444)')
      const burst = await Promise.allSettled(users.map((u, i) => u.call(paths[i] + '/runs', input)))
      const denied = burst.filter((r) => r.status === 'rejected')
      expect(denied).toHaveLength(2)
      for (const r of denied) expect(r.reason).toMatchObject({ status: 503, message: 'Judge busy' })
      await users[0].call(paths[0] + '/submissions', input)
      const index = burst.findIndex((r) => r.status === 'fulfilled')
      const expired = await db.query(
        `update attempts set received_at=now()-interval '26 seconds'
        where player_id=$1 and type='sample' returning id`,
        [users[index].id],
      )
      await users[index].call(paths[index])
      const cleaned = await db.query(
        `select a.verdict,j.status,s.source from attempts a
        join judge_jobs j on j.attempt_id=a.id left join submissions s on s.attempt_id=a.id
        where a.id=$1`,
        [expired.rows[0].id],
      )
      expect(cleaned.rows).toEqual([{ verdict: 'error', status: 'done', source: null }])
    } finally {
      await lock.query('select pg_advisory_unlock(92444)')
      lock.release()
    }
    await expect
      .poll(async () => (await db.query('select 1 from submissions')).rowCount, { timeout: 18000 })
      .toBe(0)
    expect(
      (
        await db.query("select 1 from attempts where type='sample' and safe_feedback=$1", [
          'abc�def',
        ])
      ).rowCount,
    ).toBe(7)
    expect((await db.query("select safe_feedback from attempts where type='final'")).rows).toEqual([
      { safe_feedback: null },
    ])
    expect(stub.calls).toHaveLength(8)
  } finally {
    stub.close()
    await app.stop()
  }
}, 90000)
