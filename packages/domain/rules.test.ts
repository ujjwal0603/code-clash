import { it, expect } from 'vitest'
import { presence, settle, elo, day, normalize, timely, windowFor } from './rules'
const a = (verdict: string, player_id = 'A', type = 'final') => ({ verdict, player_id, type })
const pass = a('pass', 'B')
it('waits for the earlier final and keeps the grace deadline', () => {
  expect(settle([a('pending'), pass], 5, 50)).toEqual({ state: 'SETTLING', until: 30005 })
  expect(settle([a('pending'), pass], 50, 50, 30005)).toEqual({ state: 'SETTLING', until: 30005 })
  expect(settle([a('pass'), pass], 51, 50, 30005).winner).toBe('A')
  expect(settle([a('pending'), pass], 30005, 50, 30005).state).toBe('VOID')
})
it('ignores samples and irrelevant failures', () => {
  expect(settle([a('wrong'), pass], 2, 10).winner).toBe('B')
  expect(settle([a('error'), pass], 2, 10).state).toBe('VOID')
  expect(settle([a('pass'), a('error', 'B')], 2, 10).winner).toBe('A')
  expect(settle([a('pass', 'A', 'sample'), pass], 2, 10).winner).toBe('B')
  expect(settle([a('wrong')], 2, 10).state).toBe('ACTIVE')
})
it('uses half-open receipt windows and handles late verdicts', () => {
  expect(timely(10, 0, 10)).toBe(false)
  expect(timely(0, 0, 10)).toBe(true)
  expect(settle([], 10, 10)).toEqual({ state: 'FINISHED' })
  expect(settle([pass], 2010, 10, 30010).winner).toBe('B')
})
it('computes IST, Elo and exact output', () => {
  expect(day(Date.parse('2026-01-01T18:30:00Z'))).toBe('2026-01-02')
  expect(day(Date.parse('2026-01-01T18:29:59Z'))).toBe('2026-01-01')
  expect(elo(1200, 1200, 1)).toBe(12)
  expect(elo(1200, 1200, 0.5)).toBe(0)
  expect(windowFor(100000)).toBe(400)
  expect(normalize('a \r\n\r\n')).toBe('a \n')
})
it('keeps the original reconnect deadline, handles two absences and never extends play', () => {
  const a = { id: 'a', online: true, deadline: null }
  const b = { id: 'b', online: false, deadline: null }
  const away = { ...b, deadline: 30010 }
  const unseen = [{ ...a, online: false }, b]
  expect(presence(unseen, 10, 60_000).until).toBe(0)
  expect(presence(unseen, 10, 60_000, true).deadlines).toEqual([30010, 30010])
  expect(presence([a, b], 10, 60_000).deadlines).toEqual([null, 30010])
  expect(presence([a, away], 20, 60_000).deadlines).toEqual([null, 30010])
  expect(presence([a, { ...away, online: true }], 30009, 60_000).until).toBe(0)
  expect(presence([a, { ...away, online: true }], 30010, 60_000).winner).toBe('a')
  expect(presence([a, b], 50, 50).until).toBe(0)
  expect(presence([a, away], 30010, 100).winner).toBe('a')
  const second = { ...a, online: false, deadline: 32000 }
  expect(presence([second, away], 31000, 60_000)).toMatchObject({
    winner: undefined,
    abandoned: false,
  })
  expect(presence([second, away], 32000, 60_000)).toMatchObject({
    winner: undefined,
    abandoned: true,
  })
  expect(presence([{ ...second, online: true }, away], 31000, 60_000).winner).toBe('a')
})
