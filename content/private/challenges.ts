import { randomInt } from 'node:crypto'
import { bank } from './editions'
import { id } from './seed'
import type { Difficulty } from '../../packages/contracts'

type Recipe = [string, Difficulty, string, string, (a: number[], k: number) => number, string]
export const recipes: Recipe[] = [
  [
    'Heat alert',
    'Easy',
    'Counting',
    'Count the readings strictly greater than K.',
    (a, k) => a.filter((v) => v > k).length,
    'Visit each reading once. Equality does not trigger an alert.',
  ],
  [
    'Bright tiles',
    'Easy',
    'Arithmetic',
    'Sum all values divisible by K. Include negative multiples.',
    (a, k) => a.reduce((s, v) => s + (v % k === 0 ? v : 0), 0),
    'Test the remainder against zero, then add the original value.',
  ],
  [
    'Quiet streak',
    'Easy',
    'Streaks',
    'Find the longest consecutive run of values with absolute value at most K. Return 0 if none qualify.',
    (a, k) => {
      let b = 0,
        s = 0
      for (const x of a) {
        s = Math.abs(x) <= k ? s + 1 : 0
        b = Math.max(b, s)
      }
      return b
    },
    'Keep a running streak, resetting it to zero outside the permitted range.',
  ],
  [
    'Step counter',
    'Easy',
    'Simulation',
    'Count adjacent pairs whose absolute difference is at least K. Pairs can overlap.',
    (a, k) => a.slice(1).filter((v, i) => Math.abs(v - a[i]) >= k).length,
    'Start at the second item and compare it with the previous one.',
  ],
  [
    'Battery gauge',
    'Easy',
    'Prefix sums',
    'Start with a charge of K. Add readings from left to right. Return the first 1-based position where the charge becomes negative, or 0 if it never does.',
    (a, k) => {
      let s = k
      return a.findIndex((x) => (s += x) < 0) + 1
    },
    'Stop when the running charge first drops below zero.',
  ],
  [
    'Ribbon ends',
    'Easy',
    'Two pointers',
    'For each mirrored pair of positions, count it once if the two values differ by at most K in absolute value. Ignore the middle item of an odd length array.',
    (a, k) =>
      a.slice(0, Math.floor(a.length / 2)).filter((v, i) => Math.abs(v - a[a.length - 1 - i]) <= k)
        .length,
    'Compare the ends and move both pointers inward until they meet.',
  ],
  [
    'Night bus',
    'Medium',
    'Sliding window',
    'Return the largest sum of exactly K consecutive values. Print 0 if the array is shorter than K.',
    (a, k) => {
      if (a.length < k) return 0
      let b = -Infinity,
        s = 0
      for (const [i, v] of a.entries()) {
        s += v
        if (i >= k) s -= a[i - k]
        if (i >= k - 1) b = Math.max(b, s)
      }
      return b
    },
    'Add one incoming value and remove one outgoing value. A full window may be negative.',
  ],
  [
    'Echo pairs',
    'Medium',
    'Hash maps',
    'Count index pairs i < j whose values sum to K. Equal values at different indices count separately.',
    (a, k) => {
      let b = 0
      const f = new Map<number, number>()
      for (const v of a) {
        b += f.get(k - v) ?? 0
        f.set(v, 1 + (f.get(v) ?? 0))
      }
      return b
    },
    'Before storing a new value, count all earlier occurrences of its complement.',
  ],
  [
    'Cabin keys',
    'Medium',
    'Sorting',
    'Choose exactly K entries. Minimise the difference between the largest and smallest chosen values. Print -1 if fewer than K entries exist.',
    (a, k) => {
      const b = a.slice().sort((x, y) => x - y)
      return a.length < k ? -1 : Math.min(...b.slice(k - 1).map((x, i) => x - b[i]))
    },
    'Sort the array and test every block of K neighbours.',
  ],
  [
    'Signal gap',
    'Medium',
    'Greedy',
    'Choose as many entries as possible such that every two chosen values differ by at least K in absolute value. Return the count.',
    (a, k) => {
      let n = 0,
        last = -Infinity
      for (const x of a.slice().sort((x, y) => x - y))
        if (x - last >= k) {
          last = x
          n++
        }
      return n
    },
    'Sort first. Taking the smallest eligible value leaves the most room for later choices.',
  ],
  [
    'Modulo train',
    'Medium',
    'Prefix sums',
    'Count nonempty prefixes whose sum is divisible by K.',
    (a, k) => {
      let sum = 0
      return a.filter((v) => (sum += v) % k === 0).length
    },
    'Track a running sum. Count each position where the remainder is zero.',
  ],
  [
    'Relay stations',
    'Medium',
    'Dynamic programming',
    'Maximise the sum of a subset of entries whose indices are at least K apart. Picking no entries is allowed.',
    (a, k) => {
      const d = [0]
      a.forEach((x, i) => d.push(Math.max(d[i], x + d[Math.max(0, i + 1 - k)])))
      return d[a.length]
    },
    'For each prefix, either skip its last element or take it plus the best compatible earlier prefix.',
  ],
  [
    'Loop tickets',
    'Hard',
    'Prefix sums',
    'Count nonempty contiguous subarrays with sum divisible by K. Different start or end indices count separately.',
    (a, k) => {
      let s = 0,
        n = 0
      const f = Array(k).fill(0)
      f[0] = 1
      for (const v of a) {
        s = (((s + v) % k) + k) % k
        n += f[s]++
      }
      return n
    },
    'Normalise negative remainders. Equal prefix remainders delimit a valid segment. Include the empty prefix.',
  ],
  [
    'Spectrum',
    'Hard',
    'Sliding window',
    'Count contiguous subarrays containing exactly K distinct values. Occurrences at different positions count separately.',
    (a, k) => {
      function atMost(n: number) {
        const f = new Map<number, number>()
        let l = 0,
          count = 0
        for (const [r, x] of a.entries()) {
          f.set(x, (f.get(x) ?? 0) + 1)
          while (f.size > n) {
            const v = a[l++],
              left = f.get(v)! - 1
            if (left) f.set(v, left)
            else f.delete(v)
          }
          count += r - l + 1
        }
        return count
      }
      return atMost(k) - atMost(k - 1)
    },
    'Subtract the number of windows with at most K minus one distinct values from the count with at most K.',
  ],
  [
    'Climbing route',
    'Hard',
    'Subsequences',
    'Find the longest subsequence in which every chosen value is at least K greater than the previous chosen value. Preserve index order. Skips are allowed.',
    (a, k) => {
      const ends: number[] = []
      for (const x of a) {
        let l = 0,
          r = ends.length
        while (l < r) {
          const m = (l + r) >> 1
          if (ends[m] <= x - k) l = m + 1
          else r = m
        }
        ends[l] = Math.min(ends[l] ?? Infinity, x)
      }
      return ends.length
    },
    'Keep the smallest tail for each length. Binary search for the longest tail at most the current value minus K.',
  ],
  [
    'Rush hour',
    'Hard',
    'Monotonic queue',
    'Find the shortest nonempty contiguous subarray with sum at least K. Values may be negative. Print -1 if none exists.',
    (a, k) => {
      const prefix = [0],
        q = [0]
      let head = 0,
        b = a.length + 1
      for (let i = 1; i <= a.length; i++) {
        const s = prefix[i - 1] + a[i - 1]
        prefix.push(s)
        while (head < q.length && s - prefix[q[head]] >= k) b = Math.min(b, i - q[head++])
        while (head < q.length && prefix[q[q.length - 1]] >= s) q.pop()
        q.push(i)
      }
      return b > a.length ? -1 : b
    },
    'Maintain increasing prefix sums in a deque. Pop feasible starts from the front and dominated starts from the back.',
  ],
  [
    'Cargo lanes',
    'Hard',
    'Binary search',
    'Use the absolute value of each entry as a parcel weight. Split the list into at most K nonempty contiguous groups. Minimise the largest group sum.',
    (a, k) => {
      const w = a.map(Math.abs)
      let l = Math.max(...w),
        r = w.reduce((s, v) => s + v, 0)
      while (l < r) {
        const b = Math.floor((l + r) / 2)
        let n = 1,
          s = 0
        for (const v of w) {
          if (s + v > b) {
            n++
            s = 0
          }
          s += v
        }
        if (n <= k) r = b
        else l = b + 1
      }
      return l
    },
    'Binary search the capacity. Fill each group greedily to check whether the capacity fits K groups.',
  ],
  [
    'Linked signals',
    'Hard',
    'Graphs',
    'At index i (zero based), draw one directed edge to (i + abs(a[i]) + K) modulo n. Return the length of the longest directed cycle. A self-loop has length 1.',
    (a, k) => {
      const seen = Array(a.length).fill(0)
      let time = 1,
        b = 0
      for (let i = 0; i < a.length; i++) {
        let j = i
        const start = time
        while (!seen[j]) {
          seen[j] = time++
          j = (j + Math.abs(a[j]) + k) % a.length
        }
        if (seen[j] >= start) b = Math.max(b, time - seen[j])
      }
      return b
    },
    'Use discovery times. A repeat inside the current walk closes a cycle, while a visit to an older walk does not.',
  ],
]
const code = 'for _ in range(int(input())):\n    n, *a = map(int, input().split())\n    print(0)'
export const templates = [
  ...bank,
  ...recipes.map(([title, difficulty, topic, prompt]) => ({
    id: id('recipe/' + title),
    kind: 'code',
    version: 1,
    pub: { title, difficulty, topic, prompt, code },
    priv: { template: title },
  })),
]
export function generate(title: string, rand: (n: number) => number = randomInt) {
  const recipe = recipes.find((r) => r[0] === title)
  if (!recipe) throw Error('Unknown challenge template')
  const [, difficulty, topic, goal, solve, explanation] = recipe
  const k = 2 + rand(7)
  const array = (n: number, limit: number) =>
    Array.from({ length: n }, () => rand(limit * 2 + 1) - limit)
  const sampleRows = [array(k + 2, 9), [k, k, 0, -k, 1, -1, k + 1, k - 1]]
  const cases = [
    ...sampleRows,
    [0],
    [-k],
    [k],
    [k + 1, -k - 2, k, 1],
    Array(k).fill(0),
    Array(k + 1).fill(k),
    [100000, -100000, 100000],
    Array.from({ length: 24 }, (_, i) => i - 12),
    array(k - 1, 6),
    array(14, 8).map((x) => -Math.abs(x)),
    array(45, 3),
    array(100, 17),
    array(250, 100000),
    array(1000, 15),
  ]
  const fixture = (rows: number[][]) => ({
    input: [String(rows.length), ...rows.map((a) => [a.length, ...a].join(' '))].join('\n'),
    expected: rows.map((a) => solve(a, k)).join('\n'),
  })
  const sample = fixture(sampleRows)
  return {
    pub: {
      title,
      topic,
      difficulty,
      code,
      prompt:
        'K = ' +
        k +
        '. ' +
        goal +
        ' Input starts with T (1 to 20). Each case is a line with n (1 to 1000) followed by n integers from -100000 to 100000. K is fixed above and is not in the input. Print one integer per line.',
      example: 'Input\n' + sample.input + '\nOutput\n' + sample.expected,
    },
    priv: { sample, final: fixture(cases), explanation },
  }
}
