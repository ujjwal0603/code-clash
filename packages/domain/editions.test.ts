import { it, expect } from 'vitest'
import { bank, deal } from '../../content/private/editions'
import { interview } from '../../content/private/interview'
import { contests } from '../../content/private/contests'
import { editions } from '../contracts/catalog'
import { botRequest, queue, puzzle } from '../contracts'

it('validates the public samples and final batches for all 36 editions', () => {
  const answers: Record<string, string> = {
    lc1: '1 2\n0 2',
    lc20: 'YES\nNO',
    lc283: '-5 3 1 0 0\n0 0',
    lc121: '8\n0',
    lc704: '2\n-1',
    lc206: '4 -3 2 7\n9',
    lc53: '10\n-2',
    lc3: '5\n1',
    lc200: '3\n2',
    lc300: '4\n1',
    lc322: '2\n-1',
    lc5: 'abba\naba',
    lc42: '9\n0',
    lc84: '8\n15',
    lc4: '3.5\n2.0',
    lc239: '4 9 9\n-3 -1',
    lc44: 'YES\nNO',
    lc76: 'bcaa\n-1',
    cf231A: '2\n0',
    cf266A: '4\n0',
    cf158A: '4\n2',
    cf580A: '4\n1',
    cf160A: '3\n1',
    cf96A: 'YES\nNO',
    cf474B: '1 1 2 2 3\n1 1',
    cf455A: '7\n10',
    cf166A: '2\n1',
    cf4C: 'OK ivy1 OK ivy2\nOK OK',
    cf279B: '3\n0',
    cf474D: '3 5\n14',
    cf5C: '2 2\n6 1',
    cf339D: '2 6\n6',
    cf295B: '21 11 0\n7 0',
    cf580D: '15\n7',
    cf706C: '0\n3',
    cf20C: '1 2 3 4\n-1',
  }
  expect(bank.length).toBe(36)
  expect(new Set(bank.map((b) => b.id)).size).toBe(36)
  for (const source of ['LeetCode', 'Codeforces'])
    for (const level of ['Easy', 'Medium', 'Hard']) {
      expect(editions.filter((e) => e.source === source && e.difficulty === level)).toHaveLength(6)
    }
  for (const item of editions) {
    const { pub, priv } = deal(item.key)
    expect(puzzle.parse(pub)).toEqual(pub)
    expect(priv.sample.expected, item.key).toBe(answers[item.key])
    expect(priv.final.input.split('\n')).toHaveLength(17)
    expect(priv.final.expected.split('\n')).toHaveLength(16)
    expect(priv.final.expected).not.toMatch(/undefined|NaN|Infinity/)
    expect(priv.final.input.length).toBeLessThan(16000)
    expect(JSON.stringify(pub)).not.toContain(priv.explanation)
    expect(pub.starters.cpp).toContain('int main')
    expect(pub.starters.java).toContain('class Main')
    expect(pub.starters.python3).toContain('input()')
  }
})
it('handles repeated letters, ties, negative values, zero-length arrays and unreachable paths', () => {
  expect(
    interview.lc44.fixture([
      ['xyz', '*?*?*?*'],
      ['ae', '?*?*?'],
      ['aa', 'aa*'],
    ]).expected,
  ).toBe('YES\nNO\nYES')
  expect(
    interview.lc76.fixture([
      ['bbcabac', 'aab'],
      ['abbbba', 'ab'],
    ]).expected,
  ).toBe('aba\nab')
  expect(
    interview.lc4.fixture([
      [[], [-5, -2]],
      [[1, 2, 6], []],
    ]).expected,
  ).toBe('-3.5\n2.0')
  expect(interview.lc200.fixture([[['010', '101', '010']]]).expected).toBe('4')
  expect(
    contests.cf20C.fixture([
      [3, [1, 2, 5]],
      [3, [3, 1, 10, 2, 1, 3, 3, 2, 5]],
    ]).expected,
  ).toBe('-1\n1 2 3')
  expect(
    contests.cf706C.fixture([
      [
        [1, 5],
        ['b', 'a'],
      ],
      [
        [1, 2],
        ['ca', 'ba'],
      ],
    ]).expected,
  ).toBe('-1\n1')
  expect(contests.cf5C.fixture([['))(('], ['()(()()']]).expected).toBe('0 1\n4 1')
})
it('keeps the card picker out of the ranked queue', () => {
  expect(queue.parse({})).toEqual({ pace: 'rapid', track: 'Mixed' })
  expect(queue.safeParse({ track: 'Codeforces', edition: 'cf5C' }).success).toBe(false)
  expect(queue.safeParse({ track: 'untrusted' }).success).toBe(false)
  expect(botRequest.safeParse({ pace: 'blitz', edition: 'lc1', fromQueue: true }).success).toBe(
    false,
  )
  expect(botRequest.safeParse({ pace: 'rapid', edition: 'lc1', difficulty: 'Hard' }).success).toBe(
    false,
  )
  expect(botRequest.safeParse({ pace: 'blitz', edition: 'cf0' }).success).toBe(false)
})
