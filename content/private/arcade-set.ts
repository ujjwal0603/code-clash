import { task, word, list, rand, nums, shuffle } from './edition-format'
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0)
const show = (a: number[]) => a.join(' ')
export const arcadeSet = {
  lc1672: task(
    ['k', 'a'],
    'There are k accounts per customer. List a contains all balances, customer by customer. Print the largest sum owned by a single customer. There are 1 to 15 customers, k is 1 to 10 and balances are 0 to 1000.',
    [
      [2, [2, 4, 1, 9]],
      [1, [0, 0, 0]],
      [3, [1, 2, 3]],
    ],
    (i) => {
      const k = rand(1, 10)
      return [k, nums((i + 1) * k, 0, 1000)]
    },
    (k, a) => Math.max(...list(a.length / k, (j) => sum(a.slice(j * k, j * k + k)))),
    'Each consecutive block of k balances belongs to one person. Compare the block sums.',
  ),
  lc1920: task(
    ['a'],
    'List a is a permutation of the integers 0 through n minus one. Print a[a[i]] for every position i in the original order. Here 1 ≤ n ≤ 150.',
    [[[2, 0, 1]], [[0]], [[1, 0]]],
    (i) => [shuffle(list(1 + i * 9, (j) => j))],
    (a) => show(a.map((x) => a[x])),
    'Use each original value as an index. Write to a new list to avoid overwriting values needed later.',
  ),
  lc209: task(
    ['k', 'a'],
    'Find the shortest nonempty consecutive segment of a whose sum is at least k. Print its length or 0 when no such segment exists. Here k is 1 to 10000 and a has 1 to 160 positive integers up to 100.',
    [
      [7, [2, 3, 1, 2, 4, 3]],
      [8, [2, 1]],
      [1, [2]],
    ],
    (i) => [rand(1, 300), nums(1 + i * 11, 1, 50)],
    (k, a) => {
      let l = 0,
        z = Infinity,
        t = 0
      for (let r = 0; r < a.length; r++) {
        t += a[r]
        while (t >= k) {
          z = Math.min(z, r - l + 1)
          t -= a[l++]
        }
      }
      return isFinite(z) ? z : 0
    },
    'With positive values, extending the right end raises the sum. Shrink from the left as long as the target still holds.',
  ),
  lc1314: task(
    ['k', 'a'],
    'The entries of a are a square grid in row order. For each cell, add all cells whose row and column each differ by at most k, including the cell itself. Print the totals in row order. The side is 1 to 12, k is 0 to 12 and entries are 0 to 100.',
    [
      [1, [1, 2, 3, 4]],
      [0, [9]],
    ],
    (i) => [rand(0, 6), nums((1 + (i % 12)) ** 2, 0, 100)],
    (k, a) => {
      const n = Math.sqrt(a.length)
      return show(
        a.map((_, p) =>
          sum(
            a.filter(
              (_, q) =>
                Math.abs((p % n) - (q % n)) <= k &&
                Math.abs(Math.floor(p / n) - Math.floor(q / n)) <= k,
            ),
          ),
        ),
      )
    },
    'Clip each square to the boundary. A two-dimensional prefix table answers every sum using its four corners.',
  ),
  lc1235: task(
    ['a'],
    'Read a in triples of start time, finish time and reward. Jobs may touch at an endpoint but may never run simultaneously. Print the maximum total reward obtainable. There are 1 to 60 jobs. Times are 0 to 100 with start before finish. Rewards are 1 to 1000.',
    [[[1, 3, 5, 2, 5, 8, 3, 6, 9]], [[0, 1, 4]]],
    (i) => [
      list(2 + 4 * i, () => {
        const l = rand(0, 95)
        return [l, rand(l + 1, 100), rand(1, 1000)]
      }).flat(),
    ],
    (a) => {
      const d = Array<number>(101).fill(0)
      for (let j = 1; j <= 100; j++) {
        d[j] = d[j - 1]
        for (let k = 0; k < a.length; k += 3)
          if (a[k + 1] === j) d[j] = Math.max(d[j], d[a[k]] + a[k + 2])
      }
      return d[100]
    },
    'At every finish time, compare waiting with earning that job’s reward on top of the best profit available at its start.',
  ),
  lc1542: task(
    ['s'],
    'Find the longest contiguous piece of the decimal string s whose characters can be rearranged into a palindrome. Print the length. Leading zeros count and the length of s is 1 to 150.',
    [['3242415'], ['1234'], ['00']],
    (i) => [word(1 + 10 * i, '0123456789')],
    (s) => {
      const first = new Map([[0, -1]])
      let mask = 0,
        z = 0
      for (let j = 0; j < s.length; j++) {
        mask ^= 1 << Number(s[j])
        for (let h = 0; h <= 10; h++)
          z = Math.max(z, j - (first.get(h === 10 ? mask : mask ^ (1 << h)) ?? j))
        if (!first.has(mask)) first.set(mask, j)
      }
      return z
    },
    'Only one frequency may be odd. Store the first index of each prefix parity mask and try masks differing in at most one bit.',
  ),
  cf148A: task(
    ['k', 'a'],
    'There are k numbered dragons from 1 through k. Four positive divisors are given in a. Count how many dragon numbers are divisible by at least one divisor. Here k is 1 to 10000 and each divisor is 1 to 100.',
    [
      [12, [2, 3, 4, 6]],
      [3, [5, 6, 7, 8]],
      [5, [1, 1, 2, 3]],
    ],
    (i) => [rand(1, 1000 + i), nums(4, 1, 25)],
    (k, a) => list(k, (j) => j + 1).filter((x) => a.some((t) => x % t === 0)).length,
    'Check each number once, even if several divisors match.',
  ),
  cf469A: task(
    ['k', 'a', 'b'],
    'Levels are numbered 1 through k. Player A can clear the levels in a, and player B can clear those in b. Print YES if together they cover all levels, or NO otherwise. Here k is 1 to 100 and either list can be empty. Each list holds distinct valid level numbers.',
    [
      [4, [1, 2], [3, 4]],
      [3, [2], [2]],
      [1, [], [1]],
    ],
    (i) => {
      const k = 1 + i * 6,
        x = list(k, (j) => j + 1)
      const a = x.filter(() => rand(0, 1))
      return [k, a, x.filter((j) => (i % 2 ? !a.includes(j) : !!rand(0, 1)))]
    },
    (k, a, b) => (new Set([...a, ...b]).size === k ? 'YES' : 'NO'),
    'Take the union so levels that both players can clear contribute only once.',
  ),
  cf451B: task(
    ['a'],
    'List a has 1 to 140 distinct integers in 1 to 500. Print YES if reversing at most one contiguous segment makes it strictly increasing, or NO otherwise.',
    [[[1, 4, 3, 2, 5]], [[3, 1, 4, 2]], [[8]]],
    (i) => {
      const v = shuffle(list(160, (j) => j + 1)).slice(0, 3 + 9 * i)
      if (i % 2) v.sort((x, y) => x - y)
      return [[v[0], ...v.slice(1).reverse()]]
    },
    (a) => {
      const z = [...a].sort((x, y) => x - y)
      let l = 0,
        r = a.length - 1
      while (l <= r && a[l] === z[l]) l++
      while (r >= l && a[r] === z[r]) r--
      return l > r ||
        a
          .slice(l, r + 1)
          .reverse()
          .every((x, j) => x === z[l + j])
        ? 'YES'
        : 'NO'
    },
    'Compare with a sorted copy. The first and last mismatches must be the endpoints of the reversal.',
  ),
  cf433B: task(
    ['a', 'b'],
    'Read b as triples of type, left and right. Print each inclusive range sum using one-based indices. Type 1 uses a in its input order and type 2 uses a sorted increasingly. There are 1 to 120 values in 1 to 1000 and 1 to 30 valid queries.',
    [
      [
        [4, 1, 3],
        [1, 1, 2, 2, 1, 2],
      ],
      [[2], [1, 1, 1]],
    ],
    (i) => {
      const n = 1 + i * 8
      return [
        nums(n, 1, 1000),
        list(i + 2, () => [rand(1, 2), ...nums(2, 1, n).sort((x, y) => x - y)]).flat(),
      ]
    },
    (a, b) => {
      const sorted = [...a].sort((x, y) => x - y)
      return show(
        list(b.length / 3, (j) => {
          const [t, l, r] = b.slice(3 * j)
          return sum((t === 1 ? a : sorted).slice(l - 1, r))
        }),
      )
    },
    'Keep one prefix sum for each order. Subtract the prefix just before the left boundary.',
  ),
  cf380C: task(
    ['s', 'a'],
    'String s contains 1 to 160 round brackets. Each consecutive pair in a gives the one-based inclusive endpoints of a query. Print the length of the longest balanced bracket subsequence within each range. Letters may be skipped without reordering. There are 1 to 30 valid ranges.',
    [
      ['())(()', [1, 6, 3, 4]],
      ['()', [1, 2]],
    ],
    (i) => {
      const n = i * 10 + 2
      return [word(n, '()'), list(i + 2, () => nums(2, 1, n).sort((l, r) => l - r)).flat()]
    },
    (s, a) =>
      show(
        list(a.length / 2, (j) => {
          let open = 0,
            z = 0
          for (const c of s.slice(a[2 * j] - 1, a[2 * j + 1]))
            if (c === '(') open++
            else if (open) {
              open--
              z += 2
            }
          return z
        }),
      ),
    'Match each closing bracket to one unmatched opening bracket. Larger instances can merge counts in a segment tree.',
  ),
  cf52C: task(
    ['a', 'b'],
    'A circular array a uses zero-based positions. Read b in triples (l,r,v). Walk clockwise from l through r inclusive, wrapping if needed. If v is zero print the range minimum. Otherwise add v to that range permanently. Print all query answers in order. There are 1 to 100 entries in -100 to 100 and 1 to 40 valid operations, at least one query. Values v are in -50 to 50.',
    [
      [
        [2, 7, 3],
        [2, 0, -3, 0, 2, 0],
      ],
      [[5], [0, 0, 0]],
    ],
    (i) => {
      const n = 1 + 5 * i
      return [
        nums(n, -70, 70),
        list(i + 4, (j) => [rand(0, n - 1), rand(0, n - 1), j % 2 ? 0 : rand(-20, 20)]).flat(),
      ]
    },
    (a, b) => {
      const t = [...a],
        out: number[] = []
      for (let j = 0; j < b.length; j += 3) {
        const [l, r, v] = b.slice(j)
        let p = l,
          z = Infinity
        for (;;) {
          t[p] += v
          z = Math.min(z, t[p])
          if (p === r) break
          p = (p + 1) % a.length
        }
        if (!v) out.push(z)
      }
      return show(out)
    },
    'Split a wrapped interval into a suffix and a prefix. Apply additions to both pieces and combine minima when reading.',
  ),
}
