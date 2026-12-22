import { expect, it, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { recipes, generate } from '../content/private/challenges'
import { levelFor } from '../packages/contracts'
import { readFeed } from '../apps/server/practice'
import { evaluate } from '../apps/worker/wandbox'
import { sandbox, wait } from './local'
import { provider } from './provider'
import { chooseCode } from '../apps/server/selection'

async function checkRotations(db: import('pg').Pool, ids: string[]) {
  const client = await db.connect()
  try {
    await client.query('begin')
    for (const rating of [1200, 1400, 1700]) {
      await client.query('update players set rating=$1 where id=any($2)', [rating, ids])
      for (const track of ['LeetCode', 'Codeforces', 'Mixed'] as const) {
        await client.query('savepoint series')
        const size = track === 'Mixed' ? 52 : 26
        const recent: string[] = []
        for (let round = 0; round < 2; round++) {
          const seen = new Set<string>()
          for (let i = 0; i < size; i++) {
            const pick = await chooseCode(client, ids, 'rapid', undefined, { ranked: true, track })
            if (!pick) throw Error('Missing ' + track + ' problem')
            expect(pick.variant.pub.difficulty).toBe(levelFor(rating))
            expect(seen.has(pick.id)).toBe(false)
            expect(recent.slice(-4)).not.toContain(pick.id)
            seen.add(pick.id)
            recent.push(pick.id)
            const {
              rows: [match],
            } = await client.query(
              `insert into matches(kind,ranked,puzzle_id,puzzle_version,ready_deadline,pace,state,starts_at,finished_at)
                values ('code',true,$1,$2,now(),'rapid','FINISHED',clock_timestamp()-interval '1 second',clock_timestamp()) returning id`,
              [pick.id, pick.version],
            )
            await client.query(
              'insert into seats(match_id,player_id,seat_no) values($1,$2,1),($1,$3,2)',
              [match.id, ...ids],
            )
          }
          expect(seen.size).toBe(size)
        }
        // Split history between opponents. The one jointly unseen task must be selected.
        await client.query(
          `delete from seats s using matches m where m.id=s.match_id and m.state='FINISHED' and m.ranked
          and (m.puzzle_id=$1 or (s.player_id=$2)=(m.puzzle_id=any($3)))`,
          [recent[0], ids[0], recent.slice(1, size / 2)],
        )
        expect(
          (await chooseCode(client, ids, 'rapid', undefined, { ranked: true, track }))?.id,
        ).toBe(recent[0])
        await client.query('rollback to savepoint series')
        await client.query('release savepoint series')
      }
    }
  } finally {
    await client.query('rollback')
    client.release()
  }
}

it('generates well formed cases and independent checks for hard problems', () => {
  expect([1299, 1300, 1599, 1600].map(levelFor)).toEqual(['Easy', 'Medium', 'Medium', 'Hard'])
  expect(new Set(recipes.map((r) => r[0])).size).toBe(18)
  for (const [title, difficulty, , , solve] of recipes) {
    const low = generate(title, (n) => n - 1),
      high = generate(title, () => 0)
    expect(low.pub.prompt).not.toBe(high.pub.prompt)
    expect(low.pub.difficulty).toBe(difficulty)
    expect(low.priv.final.expected.split('\n')).toHaveLength(16)
    expect(low.priv.final.input.split('\n')).toHaveLength(17)
    expect(low.priv.final.expected).not.toMatch(/NaN|undefined|Infinity/)
    expect(low.pub.example).toContain(low.priv.sample.expected)
    if (difficulty !== 'Hard') continue
    for (const a of [[0], [5, -2, 8, -3, 7], [0, -1, -1, 0, 1, 5, -4], [2, 2, 2, 3, -10, 0]]) {
      for (const k of [2, 3, 5]) {
        const parts = a.flatMap((_, i) => a.slice(i).map((_, j) => a.slice(i, i + j + 1)))
        const sum = (a: number[]) => a.reduce((s, v) => s + v, 0)
        let count = 0
        if (title === 'Loop tickets') count = parts.filter((x) => sum(x) % k === 0).length
        if (title === 'Spectrum') count = parts.filter((x) => new Set(x).size === k).length
        if (title === 'Rush hour')
          count = Math.min(...parts.filter((x) => sum(x) >= k).map((x) => x.length))
        if (title === 'Climbing route')
          for (let m = 1; m < 1 << a.length; m++) {
            const b = a.filter((_, j) => m & (1 << j))
            if (b.every((v, j) => !j || v - b[j - 1] >= k)) count = Math.max(count, b.length)
          }
        if (title === 'Cargo lanes') {
          count = Infinity
          for (let mask = 0; mask < 1 << (a.length - 1); mask++) {
            const bins = [0]
            for (const [i, v] of a.entries()) {
              if (i > 0 && mask & (1 << (i - 1))) bins.push(0)
              bins[bins.length - 1] += Math.abs(v)
            }
            if (bins.length <= k) count = Math.min(count, Math.max(...bins))
          }
        }
        if (title === 'Linked signals') {
          for (let i = 0; i < a.length; i++) {
            let j = i
            for (let hop = 1; hop <= a.length; hop++) {
              j = (j + Math.abs(a[j]) + k) % a.length
              if (i === j) {
                count = Math.max(count, hop)
                break
              }
            }
          }
        }
        expect(solve(a, k), title).toBe(Number.isFinite(count) ? count : -1)
      }
    }
  }
})
it('limits Codeforces recommendations to rated programming tasks', () => {
  const base = {
    type: 'PROGRAMMING',
    contestId: 100,
    index: 'A',
    rating: 800,
    name: 'Hello',
    tags: ['math'],
  }
  expect(
    readFeed({
      status: 'OK',
      result: {
        problems: [
          base,
          base,
          { ...base, name: 'Danger', index: '../../' },
          { ...base, name: 'Next', rating: 1800 },
          { ...base, name: 'Game', tags: ['interactive'] },
        ],
      },
    }).map((p) => p.level),
  ).toEqual(['Easy', 'Hard'])
})
it('routes Python only to the supported runner and keeps answers private', async () => {
  vi.stubEnv('JUDGE_MODE', 'onlinecompiler')
  vi.stubEnv('ONLINECOMPILER_KEY', 'test-only')
  const fetcher = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ exit_code: 0, status: 'success', output: '42\n' }))
  try {
    const r = await evaluate('print(6*7)', 'python3', { input: '1', expected: '42' }, false)
    expect(r.verdict).toBe('pass')
    expect(r.feedback).toBeUndefined()
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
      compiler: 'python-3.14',
      code: 'print(6*7)',
      input: '1',
    })
  } finally {
    fetcher.mockRestore()
    vi.unstubAllEnvs()
  }
})
it('atomically starts practice, honours earlier pending code and keeps bot results out of Elo', async () => {
  const stub = await provider()
  const app = await sandbox(3057, stub.settings)
  const { guest, db } = app
  try {
    for (
      let n = 0;
      n < 65 && !(await (await fetch(app.origin + '/api/v1/capabilities')).json()).judge;
      n++
    )
      await wait(150)
    const a = await guest('Ada'),
      b = await guest('Bin')
    const puzzle = await a.call('daily')
    expect((await b.call('daily')).puzzle).toEqual(puzzle.puzzle)
    expect(await a.call('me/progress')).toMatchObject({ current: 0, earned: [] })
    const {
      rows: [solution],
    } = await db.query(
      `select p.private_spec->>'correctId' as patch from daily_puzzles d
      join puzzles p on d.puzzle_id=p.id and d.version=p.version where d.day=$1`,
      [puzzle.day],
    )
    const answer = { day: puzzle.day, patchId: solution.patch }
    await a.call('daily/answers', answer)
    await expect(a.call('daily/answers', answer)).rejects.toMatchObject({ status: 409 })
    expect((await a.call('daily')).answer.patch_id).toBe(answer.patchId)
    expect((await b.call('daily')).answer).toBeUndefined()
    expect(await a.call('me/progress')).toMatchObject({
      current: 1,
      earned: ['spark'],
      totals: { bugs: 1, daily: 1, solves: 1 },
    })
    expect(await b.call('me/progress')).toMatchObject({ current: 0, earned: [] })
    await b.call('daily/answers', {
      day: puzzle.day,
      patchId: puzzle.puzzle.options.find((x: { id: string }) => x.id !== solution.patch).id,
    })
    expect(await b.call('me/progress')).toMatchObject({ current: 0, earned: [] })
    const firstDay = await a.call('library')
    expect(firstDay).toMatchObject({
      singles: 156,
      added: 48,
      remixes: 0,
      elapsed: 0,
      picks: ['lc1480', 'cf791A'],
    })
    expect(firstDay.refreshInMs).toBeGreaterThan(0)
    expect(firstDay.refreshInMs).toBeLessThanOrEqual(86400000)
    await expect(a.call('rooms/bot', { pace: 'rapid', edition: 'lc58' })).rejects.toMatchObject({
      status: 404,
    })
    expect((await a.call('me')).state).toBe('free')
    await db.query('update players set blitz_rating=1700,rating=1100 where id=$1', [a.id])
    await a.call('queue', { pace: 'blitz', track: 'Codeforces' })
    const key = randomUUID()
    const bot = { pace: 'blitz', fromQueue: true }
    await expect(a.call('rooms/bot', bot, key)).rejects.toMatchObject({ status: 409 })
    await expect(a.call('rooms/bot', { ...bot, difficulty: 'Easy' })).rejects.toMatchObject({
      status: 400,
    })
    expect((await a.call('me')).state).toBe('queued')
    await db.query(
      "update player_slots set queued_at=clock_timestamp()-interval '60 seconds' where player_id=$1",
      [a.id],
    )
    const first = await a.call('rooms/bot', bot, key)
    expect(await a.call('rooms/bot', bot, key)).toEqual(first)
    const path = 'matches/' + first.matchId
    expect((await a.call('me')).state).toBe('matched')
    const m = await a.call(path)
    expect(m.ranked).toBe(false)
    expect(m.botMs).toBeGreaterThan(0)
    expect(m.seats[1]).toMatchObject({ ready: true, rating: 1700 })
    expect(m.botRating).toBe(1700)
    expect(m.botMs).toBe(112000)
    expect(m.puzzle).toBeUndefined()
    await a.call(path + '/ready', {})
    const activate = async (mid: string) =>
      db.query("update matches set starts_at=clock_timestamp()-interval '2 seconds' where id=$1", [
        mid,
      ])
    await activate(first.matchId)
    const active = await a.call(path)
    expect(active.puzzle.difficulty).toBe('Hard')
    expect(active.puzzle.edition).toMatch(/^cf/)
    expect(await a.call('me/library')).toEqual([])
    expect(active.explanation).toBeUndefined()
    expect(active.puzzle).toEqual((await a.call(path)).puzzle)
    const { priv } = (
      await db.query("select variant->'priv' priv from matches where id=$1", [first.matchId])
    ).rows[0]
    expect(JSON.stringify(active)).not.toContain(JSON.stringify(priv.final.input))
    stub.set(3, priv.final.expected, 1000)
    await a.call(path + '/submissions', { source: 'synthetic', language: 'python3' })
    await db.query(
      "update matches set starts_at=clock_timestamp()-bot_ms*interval '1 millisecond' where id=$1",
      [first.matchId],
    )
    expect((await a.call(path)).state).toBe('SETTLING')
    for (let n = 0; n < 55 && (await a.call(path)).state !== 'FINISHED'; n++) await wait(200)
    expect((await a.call(path)).winnerId).toBe(a.id)
    expect((await a.call('me')).blitz_rating).toBe(1700)
    expect(await a.call('me/progress')).toMatchObject({
      current: 1,
      earned: ['spark'],
      totals: { solves: 2, bugs: 1, daily: 1, code: 1, languages: 1 },
    })
    expect((await b.call('me/progress')).totals.solves).toBe(0)
    expect(await a.call('me/library')).toEqual([{ key: active.puzzle.edition, solved: true }])
    expect(await b.call('me/library')).toEqual([])
    const second = await a.call('rooms/bot', { pace: 'rapid' })
    const path2 = 'matches/' + second.matchId
    await a.call(path2 + '/ready', {})
    await activate(second.matchId)
    expect((await a.call(path2)).puzzle.difficulty).toBe('Easy')
    await db.query(
      "update matches set starts_at=clock_timestamp()-bot_ms*interval '1 millisecond' where id=$1",
      [second.matchId],
    )
    const ended = await a.call(path2)
    expect(ended.state).toBe('FINISHED')
    expect(ended.winnerId).toBe(ended.seats[1].id)
    expect((await a.call('me/matches'))[0].bot).toBe(true)
    expect((await db.query('select * from rating_events')).rowCount).toBe(0)
    expect((await a.call('me')).state).toBe('free')
    await db.query('update players set rating=1400 where id=any($1)', [[a.id, b.id]])
    await Promise.all([
      a.call('queue', { pace: 'rapid', track: 'LeetCode' }),
      b.call('queue', { pace: 'rapid', track: 'Codeforces' }),
    ])
    await wait(1400)
    expect((await a.call('me')).state).toBe('queued')
    expect((await b.call('me')).track).toBe('Codeforces')
    await b.call('queue', {}, undefined, 'DELETE')
    await b.call('queue', { pace: 'rapid', track: 'Mixed' })
    for (let n = 0; n < 35 && !(await a.call('me')).matchId; n++) await wait(150)
    const id = (await a.call('me')).matchId
    expect(id).toBeTruthy()
    await expect(a.call('rooms/bot', { fromQueue: true, pace: 'rapid' })).rejects.toMatchObject({
      status: 409,
    })
    expect((await b.call('me')).matchId).toBe(id)
    const paired = 'matches/' + id
    await Promise.all([a.call(paired + '/ready', {}), b.call(paired + '/ready', {})])
    await activate(id)
    const h = await a.call(paired)
    expect(h.puzzle.difficulty).toBe('Medium')
    expect(h.puzzle.edition).toMatch(/^lc/)
    expect(h.puzzle.format).toContain('Read T')
    expect(h.puzzle.starters.python3).toContain('input()')
    expect(h.explanation).toBeUndefined()
    expect((await b.call(paired)).puzzle).toEqual(h.puzzle)
    expect(h.ranked).toBe(true)
    await checkRotations(db, [a.id, b.id])
    for (const elapsed of [1, 2, 42, 43, 407, 408]) {
      await db.query(
        "update release_calendar set launched=(now() at time zone 'Asia/Kolkata')::date-$1::int",
        [elapsed],
      )
      const page = await a.call('library')
      expect(page.singles).toBe(Math.min(240, 156 + 2 * elapsed))
      expect(page.remixes).toBe(2 * Math.max(0, Math.min(elapsed, 407) - 42))
      expect(page.added).toBe(elapsed === 408 ? 0 : 2)
      expect(page.picks).toHaveLength(2)
      const c = await db.connect()
      try {
        for (const edition of page.picks) {
          const pick = await chooseCode(c, [a.id], 'rapid', undefined, { edition })
          expect(pick?.variant.pub.edition).toBe(edition)
          if (!pick || !('priv' in pick.variant)) throw Error('Missing generated tests')
          expect(pick.variant.priv.final.expected.split('\n')).toHaveLength(16)
        }
        if (elapsed === 1)
          expect(
            await chooseCode(c, [a.id], 'rapid', undefined, { edition: 'lc189' }),
          ).toBeUndefined()
      } finally {
        c.release()
      }
    }
  } finally {
    stub.close()
    await app.stop()
  }
}, 90000)
