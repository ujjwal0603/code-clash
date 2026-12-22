import { it, expect } from 'vitest'
import { buildProgress } from './progress'
import { day } from './rules'
const stats = { solves: 0, bugs: 0, code: 0, daily: 0, languages: 0, rankedWins: 0 }
it('uses midnight in India and counts each solved day once across years', () => {
  const d = Date.parse('2027-01-01T00:00:00+05:30')
  expect(day(d - 1)).toBe('2026-12-31')
  expect(day(d)).toBe('2027-01-01')
  const p = buildProgress(
    day(d),
    ['2026-12-31', '2026-12-30', day(d), day(d)],
    { ...stats, solves: 4 },
    500,
  )
  expect(p.current).toBe(3)
  expect(p.totals.longest).toBe(3)
  expect(p.recent.filter((s) => s.solved)).toHaveLength(3)
  expect(p.earned).toEqual(['spark', 'hattrick'])
})
it('retains earned badges and personal best when a day is missed', () => {
  const days = Array.from({ length: 30 }, (_, i) => day(Date.parse('2024-02-01') + i * 86400000))
  const all = { solves: 33, daily: 9, bugs: 5, languages: 3, code: 14, rankedWins: 1 }
  const before = buildProgress('2024-03-02', days, all, 5)
  expect(before.current).toBe(30)
  expect(before.recent.at(-1)?.solved).toBe(false)
  const after = buildProgress('2024-03-03', days, all, 5)
  expect(after.current).toBe(0)
  expect(after.totals.longest).toBe(30)
  expect(after.earned).toHaveLength(9)
  expect(after.earned).toEqual(before.earned)
  expect(buildProgress('2024-03-03', [...days, '2024-03-03'], all, 5).current).toBe(1)
  expect(buildProgress('2024-03-03', [], stats, 5).earned).toEqual([])
})
