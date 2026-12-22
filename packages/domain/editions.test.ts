import { it, expect } from 'vitest'
import { bank, deal } from '../../content/private/editions'
import { interview } from '../../content/private/interview'
import { contests } from '../../content/private/contests'
import { editions } from '../contracts/catalog'
import { botRequest, queue, puzzle } from '../contracts'

it('validates the public samples and final batches for all 108 editions', () => {
  const answers: Record<string, string> = {
    lc217: 'YES\nNO',
    lc242: 'YES\nNO',
    lc268: '3\n0',
    lc70: '5\n21',
    lc14: 'fla\n-1',
    lc125: 'YES\nNO',
    lc169: '3\n-4',
    lc338: '0 1 1 2 1\n0 1',
    lc35: '2\n1',
    lc387: '4\n-1',
    lc202: 'YES\nNO',
    lc13: '42\n1904',
    lc11: '10\n6',
    lc15: '2\n1',
    lc33: '3\n-1',
    lc55: 'YES\nNO',
    lc62: '10\n1',
    lc72: '3\n0',
    lc198: '14\n13',
    lc215: '6\n-7',
    lc238: '-3 -2 6\n28 0 0',
    lc560: '3\n6',
    lc739: '1 3 1 1 0\n0 0 0',
    lc1143: '3\n0',
    lc10: 'YES\nNO',
    lc41: '2\n1',
    lc85: '6\n0',
    lc115: '3\n6',
    lc135: '5\n4',
    lc312: '9\n35',
    lc354: '3\n1',
    lc410: '10\n7',
    lc493: '2\n0',
    lc629: '2\n6',
    lc871: '2\n-1',
    lc123: '9\n0',
    cf4A: 'NO\nYES',
    cf71A: 'd9t\nstudio',
    cf50A: '7\n6',
    cf282A: '-1\n2',
    cf112A: '0\n1',
    cf339A: '1+1+2+3\n2',
    cf116A: '5\n3',
    cf344A: '3\n1',
    cf617A: '4\n5',
    cf271A: '2013\n2014',
    cf363B: '2\n1',
    cf230A: 'YES\nNO',
    cf706B: '0 2 4\n0 1',
    cf977C: '-1\n5',
    cf489C: '19 91\n100 100',
    cf550A: 'NO\nYES',
    cf492B: '2.5\n4.0',
    cf230B: 'YES YES NO NO\nYES NO NO',
    cf313B: '3 2 0\n0',
    cf545C: '3\n2',
    cf580C: '1\n1',
    cf327A: '4\n2',
    cf276C: '20\n9',
    cf1360C: 'YES\nNO',
    cf25C: '9 6\n5',
    cf61E: '2\n4',
    cf448C: '3\n3',
    cf118D: '1\n6',
    cf474F: '2 3\n0',
    cf466C: '2\n3',
    cf414B: '5\n4',
    cf459D: '1\n2',
    cf431C: '4\n1',
    cf427C: '5 2\n1 1',
    cf467C: '18\n12',
    cf607B: '2\n1',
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
  expect(bank.length).toBe(108)
  expect(new Set(bank.map((p) => p.pub.prompt)).size).toBe(108)
  expect(new Set(bank.map((p) => p.pub.title)).size).toBe(108)
  expect(new Set(bank.map((b) => b.id)).size).toBe(108)
  for (const source of ['LeetCode', 'Codeforces'])
    for (const level of ['Easy', 'Medium', 'Hard']) {
      expect(editions.filter((e) => e.source === source && e.difficulty === level)).toHaveLength(18)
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
