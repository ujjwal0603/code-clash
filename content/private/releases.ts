import { list, nums, rand, shuffle, task, word } from './edition-format'
const n = (i: number) => 1 + 8 * i
const sum = (a: number[]) => a.reduce((s, t) => s + t, 0)
const asc = (x: number, y: number) => x - y
const rev = (s: string) => [...s].reverse().join('')
const mirror = (s: string) => s + rev(s)
const yes = (b: boolean) => (b ? 'YES' : 'NO')
const show = (a: (number | string)[]) => a.join(' ')
const uniq = (n: number, a: number, b: number) => shuffle(list(b - a + 1, (i) => a + i)).slice(0, n)
const tree = (n: number) => [n, ...list(n - 1, (i) => rand(1, i + 1))]
const mod = 1000000007

export const releases = {
  lc1480: task(
    ['a'],
    'Print the sum through each position of a, from left to right. The list has 1 to 150 integers from -50 to 50.',
    [[[2, -1, 4]], [[0, 0]], [[5]]],
    (i) => [nums(n(i), -50, 50)],
    (a) => {
      let s = 0
      return show(a.map((x) => (s += x)))
    },
    'Keep one running total and emit it after adding each number.',
  ),
  lc9: task(
    ['k'],
    'Print YES if the decimal form of k reads identically in both directions. Print NO otherwise. Include a minus sign in the comparison. The magnitude is at most one billion.',
    [[121], [-22], [10], [0]],
    (i) => [i % 2 ? rand(-100000, 100000) : Number(mirror(String(rand(1, 9999))))],
    (k) => yes(String(k) === rev(String(k))),
    'Compare digits at opposite ends of the decimal representation.',
  ),
  lc344: task(
    ['s'],
    'Print the characters of s in reverse order. The token has 1 to 150 English letters.',
    [['orbit'], ['a'], ['aba']],
    (i) => [word(n(i), 'aBXzo')],
    (s) => rev(s),
    'Swap the outer letters and move both indices inward.',
  ),
  lc136: task(
    ['a'],
    'One value occurs once and all others occur twice. Identify the unpaired value. There are 1 to 151 integers, each from -200 to 200.',
    [[[6, 3, 2, 6, 3]], [[-9]], [[0, 5, 5]]],
    (i) => {
      const x = uniq(2 + 4 * i, -100, 100)
      return [shuffle([...x, ...x.slice(1)])]
    },
    (a) => a.reduce((x, y) => x ^ y),
    'XOR cancels a pair of identical values.',
  ),
  lc412: task(
    ['k'],
    'Print tokens for 1 through k. Replace multiples of 3 by Fizz and multiples of 5 by Buzz. Use FizzBuzz for multiples of both. Here 1 ≤ k ≤ 100.',
    [[5], [1], [15]],
    () => [rand(1, 100)],
    (k) =>
      show(
        list(k, (j) => ((j + 1) % 3 ? '' : 'Fizz') + ((j + 1) % 5 ? '' : 'Buzz') || String(j + 1)),
      ),
    'Append the two words independently and use the number if neither applies.',
  ),
  lc69: task(
    ['k'],
    'Print the greatest integer whose square is at most k. Input k is between 0 and 2000000000 inclusive.',
    [[27], [49], [0], [1]],
    (i) => [i % 2 ? rand(0, 2000000000) : rand(1, 44000) ** 2],
    (k) => Math.floor(Math.sqrt(k)),
    'Binary search on the root. Use 64-bit multiplication when comparing squares.',
  ),
  lc58: task(
    ['s'],
    'Underscores represent spaces. Print the length of the last nonempty run of letters. The token has 1 to 150 characters and at least one lowercase letter.',
    [['code_now__'], ['__x'], ['hello']],
    (i) => [word(n(i), 'ab__c') + 'a' + '_'.repeat(i % 4)],
    (s) => s.split('_').filter(Boolean).at(-1)!.length,
    'Skip trailing spaces before counting letters backwards.',
  ),
  lc349: task(
    ['a', 'b'],
    'List the distinct values found in both arrays in increasing order. Print NONE if the intersection is empty. Each array contains 1 to 150 integers between -50 and 50.',
    [
      [
        [2, 9, 2, -3],
        [-3, 2, 4],
      ],
      [[3], [8]],
      [[0, 0], [0]],
    ],
    (i) => [nums(n(i)), nums(n(i) + 2)],
    (a, b) => show([...new Set(a)].filter((x) => b.includes(x)).sort(asc)) || 'NONE',
    'Intersect two sets and sort the keys that survive.',
  ),
  lc383: task(
    ['s', 'p'],
    'Can s be assembled using each letter position from p at most once? Print YES or NO. Both words contain 1 to 150 lowercase letters.',
    [
      ['aab', 'abba'],
      ['aaa', 'aa'],
      ['g', 'g'],
    ],
    (i) => {
      const s = word(n(i))
      return [s, i % 2 ? shuffle([...s, 'x']).join('') : word(n(i))]
    },
    (s, p) => yes([...s].every((c) => s.split(c).length <= p.split(c).length)),
    'Count the available letters, then consume one per required character.',
  ),
  lc485: task(
    ['a'],
    'Find the length of the longest continuous stretch of ones. The 1 to 150 entries are all zero or one.',
    [[[1, 0, 1, 1]], [[0, 0]], [[1]]],
    (i) => [nums(n(i), 0, 1)],
    (a) =>
      Math.max(
        ...a
          .join('')
          .split('0')
          .map((s) => s.length),
      ),
    'Reset a length counter at every zero and keep its maximum.',
  ),
  lc231: task(
    ['k'],
    'Print YES if k is 2 raised to a nonnegative integer power, otherwise NO. The range is -1000000000 to 1000000000.',
    [[64], [12], [0], [1]],
    (i) => [i % 2 ? rand(-1000, 10000) : 2 ** rand(0, 29)],
    (k) => yes(k > 0 && (k & (k - 1)) === 0),
    'For a positive integer, clearing the lowest set bit must leave zero.',
  ),
  lc66: task(
    ['a'],
    'The digits in a encode a nonnegative integer, most significant first, with no unnecessary leading zeros. Add one and print the resulting digits separated by spaces. There are 1 to 120 digits.',
    [[[9, 9]], [[4, 2]], [[0]]],
    (i) => [[rand(1, 9), ...nums(4 * i, 0, 9), ...Array<number>(i).fill(9)]],
    (a) => show([...String(BigInt(a.join('')) + 1n)]),
    'Carry one from the last digit leftwards and prepend a digit if needed.',
  ),
  lc905: task(
    ['a'],
    'Move even values ahead of odd values while preserving the order within each group. Print the entire result. There are 1 to 150 integers from 0 to 100.',
    [[[3, 4, 2, 1]], [[5]], [[0, 1]]],
    (i) => [nums(n(i), 0, 100)],
    (a) => show([...a.filter((x) => !(x % 2)), ...a.filter((x) => x % 2)]),
    'Visit the input once for each parity.',
  ),
  lc509: task(
    ['k'],
    'Let F(0)=0 and F(1)=1. Each later term is the sum of the previous two. Print F(k) for 0 ≤ k ≤ 45.',
    [[7], [0], [1], [45]],
    () => [rand(0, 45)],
    (k) => {
      let x = 0,
        y = 1
      for (let j = 0; j < k; j++) [x, y] = [y, x + y]
      return x
    },
    'Carry the last two terms forward without storing the full sequence.',
  ),
  lc2682: task(
    ['k', 'a'],
    'Players 1 to n sit clockwise. Array a lists their numbers in order. Player 1 starts with the ball. On turn j, starting at 1, pass it j times k positions clockwise. Stop at the first repeated receiver. Print players never visited in increasing order, or NONE. Both n and k are 1 to 100.',
    [
      [2, [1, 2, 3, 4, 5]],
      [1, [1]],
      [2, [1, 2]],
    ],
    (i) => [rand(1, 99), list(1 + 6 * i, (j) => j + 1)],
    (k, a) => {
      let t = 0,
        j = 1
      const seen = new Set<number>()
      while (!seen.has(t)) {
        seen.add(t)
        t = (t + j++ * k) % a.length
      }
      return show(a.filter((x) => !seen.has(x - 1))) || 'NONE'
    },
    'A visited set detects the first repeated player. Wrap indices modulo n.',
  ),
  lc724: task(
    ['a'],
    'Print the earliest zero-based index with equal sums strictly to its left and right. Print -1 if none exists. There are 1 to 150 integers from -30 to 30.',
    [[[1, 7, 1]], [[1, 2]], [[0]]],
    (i) => {
      const x = nums(i + 1)
      return [i % 2 ? [...x, 3, ...x] : nums(n(i))]
    },
    (a) => {
      const total = sum(a)
      let left = 0
      return a.findIndex((x) => {
        const ok = left * 2 + x === total
        left += x
        return ok
      })
    },
    'Subtract the current number and running prefix from the total for the right sum.',
  ),
  lc326: task(
    ['k'],
    'Does k equal 3 raised to a nonnegative integer power? Print YES or NO for -1000000000 ≤ k ≤ 2000000000.',
    [[81], [6], [0], [1]],
    (i) => [i % 2 ? 3 ** rand(0, 19) : rand(-50, 999)],
    (k) => {
      while (k > 1 && k % 3 === 0) k /= 3
      return yes(k === 1)
    },
    'Divide positive multiples by three until one or a nonmultiple remains.',
  ),
  lc1512: task(
    ['a'],
    'Count pairs of indices i < j with a[i] equal to a[j]. The list contains 1 to 150 integers from 1 to 100.',
    [[[1, 1, 2, 1, 2]], [[4]], [[1, 2, 3]]],
    (i) => [nums(n(i), 1, 10)],
    (a) => {
      const m = new Map<number, number>()
      let z = 0
      for (const x of a) {
        const v = m.get(x) ?? 0
        z += v
        m.set(x, v + 1)
      }
      return z
    },
    'Each new entry adds one pair with each earlier copy.',
  ),
  lc389: task(
    ['s', 'p'],
    'The word p is a permutation of s with exactly one extra letter. Print that extra letter. The 1 to 140 letters in s and all letters in p are lowercase English.',
    [
      ['abc', 'cbda'],
      ['xy', 'xyx'],
      ['e', 'ee'],
    ],
    (i) => {
      const s = word(n(i))
      return [s, shuffle([...s, word(1)]).join('')]
    },
    (s, p) => [...p].find((c) => p.split(c).length > s.split(c).length)!,
    'Subtract character counts to find the single surplus.',
  ),
  lc28: task(
    ['s', 'p'],
    'Print the zero-based index where p first appears as a contiguous substring of s. Print -1 for no match. Both tokens contain 1 to 150 lowercase letters.',
    [
      ['cababc', 'ab'],
      ['aa', 'b'],
      ['a', 'a'],
    ],
    (i) => {
      const s = word(n(i))
      return [s, i % 2 ? s.slice(i, 2 * i + 1) : word(i + 2)]
    },
    (s, p) => s.indexOf(p),
    'Test starting positions in order and stop at the first full match.',
  ),
  cf791A: task(
    ['a'],
    'Two weights in a grow yearly. The first triples and the second doubles. Count full years until the first is strictly greater. Both start between 1 and 100 with the first no heavier.',
    [[[4, 7]], [[5, 5]], [[1, 100]]],
    () => [nums(2, 1, 100).sort(asc)],
    (a) => {
      let [x, y] = a,
        t = 0
      while (x <= y) {
        x *= 3
        y *= 2
        t++
      }
      return t
    },
    'Simulate until the strict inequality holds.',
  ),
  cf263A: task(
    ['a'],
    'An array of 25 bits encodes a 5 by 5 matrix row by row. A single one must reach the center. A move swaps adjacent rows or adjacent columns. Print the minimum moves.',
    [
      [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
      [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
    ],
    () => [shuffle([1, ...list(24, () => 0)])],
    (a) => {
      const t = a.indexOf(1)
      return Math.abs(Math.floor(t / 5) - 2) + Math.abs((t % 5) - 2)
    },
    'Horizontal and vertical distances add independently.',
  ),
  cf236A: task(
    ['s'],
    'Count distinct letters in a lowercase username of length 1 to 150. Print CHAT WITH HER! for an even count or IGNORE HIM! for an odd count.',
    [['aba'], ['ace'], ['x']],
    (i) => [word(n(i), 'abcdefghi')],
    (s) => (new Set(s).size % 2 ? 'IGNORE HIM!' : 'CHAT WITH HER!'),
    'A set counts each distinct symbol exactly once.',
  ),
  cf59A: task(
    ['s'],
    'Choose all lowercase or all uppercase to change as few characters as possible. Resolve ties in favour of lowercase. Print the resulting token. The length is 1 to 150 English letters.',
    [['hELp'], ['DOGs'], ['a']],
    (i) => [word(n(i), 'bABc')],
    (s) => (s.replace(/[^A-Z]/g, '').length * 2 > s.length ? s.toUpperCase() : s.toLowerCase()),
    'Count uppercase letters to decide which case is in the majority.',
  ),
  cf546A: task(
    ['a'],
    'The three entries of a are base price, available cash and quantity. Item j costs j times the base price for j starting at 1. Print the amount to borrow, or 0 if affordable. All inputs are 1 to 1000.',
    [[[3, 17, 4]], [[5, 8, 1]], [[1, 1, 1]]],
    () => [[rand(1, 100), rand(1, 1000), rand(1, 20)]],
    (a) => Math.max(0, (a[0] * a[2] * (a[2] + 1)) / 2 - a[1]),
    'Use the sum of the first quantity positive integers.',
  ),
  cf677A: task(
    ['k', 'a'],
    'A walker of height at most k needs one lane. Taller walkers bend and occupy two lanes. Find the total width for everyone in a walking side by side. Heights and k are 1 to 200. There are 1 to 150 walkers.',
    [
      [4, [2, 6, 4]],
      [1, [3]],
      [5, [5]],
    ],
    (i) => [rand(1, 120), nums(n(i), 1, 160)],
    (k, a) => a.length + a.filter((x) => x > k).length,
    'Start with one lane per walker and add a lane per tall walker.',
  ),
  cf41A: task(
    ['s', 'p'],
    'Print YES if p is s spelled backwards and NO otherwise. Both words have 1 to 150 lowercase letters.',
    [
      ['dog', 'god'],
      ['can', 'can'],
      ['a', 'a'],
    ],
    (i) => {
      const t = word(n(i))
      return [t, i % 2 ? rev(t) : word(n(i))]
    },
    (s, p) => yes(rev(s) === p),
    'Reverse the first word and compare all letters.',
  ),
  cf110A: task(
    ['s'],
    'A decimal token s contains 1 to 100 digits. Count positions holding 4 or 7. Print YES if this positive count itself uses only digits 4 and 7. Otherwise print NO.',
    [['4774'], ['1234'], ['0']],
    (i) => [i % 2 ? word(4, '47') + word(i + 1, '123') : word(i * 6 + 1, '0247')],
    (s) => yes(/^[47]+$/.test(String(s.replace(/[^47]/g, '').length))),
    'Check the digits of the count in a second pass.',
  ),
  cf734A: task(
    ['s'],
    'Each A is an Anton win and each D a Danik win. For the 1 to 150 games print Anton, Danik or Friendship according to who won more, with Friendship for a tie.',
    [['AAD'], ['AD'], ['DD']],
    (i) => [word(4 * i + 4, 'AD')],
    (s) => {
      const z = s.split('A').length - 1
      return 2 * z === s.length ? 'Friendship' : 2 * z > s.length ? 'Anton' : 'Danik'
    },
    'Compare twice the number of A wins with all games.',
  ),
  cf705A: task(
    ['k'],
    'Write k clauses separated by the word that. Odd clauses are I hate and even clauses are I love. Append it after the last clause. Use one space between words. Here 1 ≤ k ≤ 20.',
    [[1], [2], [3]],
    () => [rand(1, 20)],
    (k) => list(k, (j) => (j % 2 ? 'I love' : 'I hate')).join(' that ') + ' it',
    'Join alternating clauses and add the final word once.',
  ),
  cf1030A: task(
    ['a'],
    'Each reviewer submits 0 for easy or 1 for hard. Report HARD if at least one reviewer says hard. Otherwise print EASY. There are 1 to 150 responses.',
    [[[0, 1, 0]], [[0]], [[1]]],
    (i) => [nums(n(i), 0, i % 3 ? 1 : 0)],
    (a) => (a.includes(1) ? 'HARD' : 'EASY'),
    'The first one settles the decision.',
  ),
  cf1328A: task(
    ['a'],
    'The two positive integers in a are x and y. Find the fewest increments of x by one needed for y to divide x. Each number is at most a billion.',
    [[[10, 4]], [[12, 6]], [[1, 7]]],
    () => [nums(2, 1, 1000000000)],
    (a) => (a[1] - (a[0] % a[1])) % a[1],
    'Take the distance to the next multiple modulo the divisor.',
  ),
  cf467A: task(
    ['a', 'b'],
    'Room i has a[i] people and capacity b[i]. Count rooms with at least two spare beds. There are 1 to 100 rooms with 0 ≤ a[i] ≤ b[i] ≤ 200.',
    [
      [
        [1, 3, 5],
        [3, 4, 9],
      ],
      [[2], [2]],
      [[0], [2]],
    ],
    (i) => {
      const x = nums(1 + 6 * i, 0, 100)
      return [x, x.map((v) => v + rand(0, 4))]
    },
    (a, b) => a.filter((x, j) => b[j] - x >= 2).length,
    'Subtract current occupancy from capacity for each room.',
  ),
  cf1167A: task(
    ['s'],
    'Delete digits from s without reordering those kept. Print YES if exactly eleven digits starting with 8 can remain, otherwise NO. The token contains 1 to 150 digits.',
    [['81234567890'], ['12345678901'], ['8']],
    (i) => [word(1 + 4 * i, '0123456789')],
    (s) => yes(s.length >= 11 && s.slice(0, s.length - 10).includes('8')),
    'The first chosen 8 needs ten later digits.',
  ),
  cf977A: task(
    ['k', 'a'],
    'Start at the only value of a. Repeat k times. A trailing zero means divide by ten, otherwise subtract one. Print the result. Values are 1 to a billion, k is 1 to 30 and the result stays positive.',
    [
      [4, [512]],
      [1, [10]],
      [2, [100]],
    ],
    () => [rand(1, 5), [rand(1000000, 100000000)]],
    (k, a) => {
      let x = a[0]
      while (k-- > 0) x = x % 10 ? x - 1 : x / 10
      return x
    },
    'Check the last digit using remainder ten at each step.',
  ),
  cf136A: task(
    ['a'],
    'Person i gave a gift to a[i] for i starting at 1. The recipients form a permutation of 1 through n. For each recipient from 1 to n print who gave their gift. Here 1 ≤ n ≤ 150.',
    [[[2, 3, 1]], [[1]], [[2, 1]]],
    (i) => [shuffle(list(n(i), (j) => j + 1))],
    (a) => show(a.map((_, i) => a.indexOf(i + 1) + 1)),
    'Place each giver into the answer slot of the corresponding recipient.',
  ),
  cf520A: task(
    ['s'],
    'Does the word use all 26 letters of the English alphabet, ignoring case? Print YES or NO. The input has 1 to 150 letters.',
    [['abcdefghijklmnopqrstuvwxyz'], ['CodeClash'], ['a']],
    (i) => [shuffle([...(i % 2 ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : ''), ...word(n(i))]).join('')],
    (s) => yes(new Set(s.toLowerCase()).size === 26),
    'Normalize the case before counting distinct symbols.',
  ),
  cf266B: task(
    ['k', 's'],
    'Every second, all adjacent BG pairs in the queue change to GB simultaneously. Print the queue after k seconds. The string has 1 to 120 letters B or G and 1 ≤ k ≤ 100.',
    [
      [1, 'BBGG'],
      [2, 'BGG'],
      [1, 'B'],
    ],
    (i) => [rand(1, 45), word(n(i), 'BG')],
    (k, s) => {
      while (k-- > 0) s = s.replaceAll('BG', 'GB')
      return s
    },
    'Use a fresh string per second to avoid moving a person twice.',
  ),
  cf1335A: task(
    ['k'],
    'Distribute exactly k identical candies between two people. Each gets at least one and the first receives strictly more. Count the possibilities for 1 ≤ k ≤ 1000000000.',
    [[7], [4], [1], [2]],
    () => [rand(1, 1000000000)],
    (k) => Math.floor((k - 1) / 2),
    'The second share can be any positive integer strictly below half.',
  ),
  cf443A: task(
    ['s'],
    'The token encodes a collection between braces, with lowercase letters separated by commas and no spaces. Count distinct letters. At most 100 letters are given and {} is allowed.',
    [['{a,a,b}'], ['{}'], ['{z}']],
    (i) => ['{' + [...word(2 + 5 * i, 'abclmn')].join(',') + '}'],
    (s) => new Set(s.replace(/[^a-z]/g, '')).size,
    'Ignore braces and commas before collecting distinct letters.',
  ),
  lc347: task(
    ['k', 'a'],
    'Print k distinct values with the largest frequencies. Order by decreasing frequency, then increasing value. There are 1 to 150 entries in -100 to 100 and 1 ≤ k ≤ distinct count.',
    [
      [2, [4, 1, 4, 2, 2]],
      [1, [3, 3, -3]],
    ],
    (i) => {
      const a = nums(n(i))
      return [rand(1, new Set(a).size), a]
    },
    (k, a) => {
      const f = (x: number) => a.filter((y) => x === y).length
      return show([...new Set(a)].sort((x, y) => f(y) - f(x) || x - y).slice(0, k))
    },
    'Sort distinct keys using their frequency and a numeric tie breaker.',
  ),
  lc128: task(
    ['a'],
    'Find the longest run of consecutive integers present in a, in any order. Duplicates do not extend a run. There are 1 to 150 integers in -100 to 100.',
    [[[4, 2, 8, 3, 3]], [[9]], [[-1, 0, 1]]],
    (i) => [nums(n(i), -35, 35)],
    (a) => {
      const z = new Set(a)
      let r = 0
      for (const x of z)
        if (!z.has(x - 1)) {
          let j = x
          while (z.has(j)) j++
          r = Math.max(r, j - x)
        }
      return r
    },
    'Extend only runs whose predecessor is absent from the set.',
  ),
  lc75: task(
    ['a'],
    'Arrange a in place in ascending order. Each entry is 0, 1 or 2. Print all 1 to 150 values. Try to solve it with a single scan and no library sort.',
    [[[2, 1, 0, 2]], [[0]], [[1, 1]]],
    (i) => [nums(n(i), 0, 2)],
    (a) => show([...a].sort(asc)),
    'Use a left boundary for zeros and a right boundary for twos.',
  ),
  lc36: task(
    ['w'],
    'Nine strings of nine digits represent a board. Ignore zeros. Print YES if each nonzero digit occurs at most once per row, column and aligned 3 by 3 box. Otherwise print NO. A completion is not required.',
    [
      [
        [
          '000000000',
          '000000000',
          '000000000',
          '000000000',
          '000000000',
          '000000000',
          '000000000',
          '000000000',
          '000000000',
        ],
      ],
      [
        [
          '110000000',
          '000000000',
          '000000000',
          '000000000',
          '000000000',
          '000000000',
          '000000000',
          '000000000',
          '000000000',
        ],
      ],
    ],
    (i) => [
      list(9, (r) =>
        list(9, (c) =>
          rand(0, 1) ? 0 : i % 2 ? ((r * 3 + Math.floor(r / 3) + c) % 9) + 1 : rand(1, 9),
        ).join(''),
      ),
    ],
    (w) => {
      const keys = new Set<string>()
      for (let r = 0; r < 9; r++)
        for (let c = 0; c < 9; c++) {
          const d = w[r][c]
          if (d === '0') continue
          for (const tag of ['r' + r, 'c' + c, 'b' + (Math.floor(r / 3) * 3 + Math.floor(c / 3))]) {
            const t = tag + d
            if (keys.has(t)) return 'NO'
            keys.add(t)
          }
        }
      return 'YES'
    },
    'A digit claims one row, column and box. Reject a repeated claim.',
  ),
  lc152: task(
    ['a'],
    'Print the largest product of a nonempty contiguous slice. There are 1 to 18 values in -4 to 4. Use 64-bit arithmetic.',
    [[[-2, 3, -4]], [[-2, 0, -3]], [[-1]]],
    (i) => [nums(i + 1, -4, 4)],
    (a) => {
      let z = -Infinity,
        p = 1,
        q = 1
      for (const x of a) {
        ;[p, q] = [Math.max(x, p * x, q * x), Math.min(x, p * x, q * x)]
        z = Math.max(z, p)
      }
      return z
    },
    'Store both extreme products ending here since a negative factor swaps their roles.',
  ),
  lc34: task(
    ['k', 'a'],
    'For a sorted nondecreasing list a, locate the first and last occurrence of k. Print both zero-based positions or -1 -1 if absent. There are 1 to 150 entries. All values and k are in -50 to 50.',
    [
      [2, [1, 2, 2, 4]],
      [0, [1, 3]],
      [3, [3]],
    ],
    (i) => [rand(-13, 13), nums(n(i), -12, 12).sort(asc)],
    (k, a) => show([a.indexOf(k), a.lastIndexOf(k)]),
    'Find the lower bounds of k and k+1. Check for an empty interval.',
  ),
  lc189: task(
    ['k', 'a'],
    'Rotate the array to the right by k positions and print it. Here 0 ≤ k ≤ 1000000000 and there are 1 to 150 integers in -100 to 100.',
    [
      [2, [1, 2, 3, 4]],
      [5, [1, 2]],
      [0, [1]],
    ],
    (i) => [rand(0, 1000000000), nums(n(i))],
    (k, a) => show(a.map((_, j) => a[(j + a.length - (k % a.length)) % a.length])),
    'Reduce the shift modulo the array length and move the suffix to the front.',
  ),
  lc122: task(
    ['a'],
    'Prices are listed in time order. Start with no shares. You can hold one share, sell it and trade again. Print the maximum total profit ending with no shares. There are 1 to 150 prices in 0 to 1000.',
    [[[4, 6, 1, 5]], [[4, 3, 2]], [[1]]],
    (i) => [nums(n(i), 0, 1000)],
    (a) => sum(a.slice(1).map((x, j) => Math.max(0, x - a[j]))),
    'Collect each positive price change. Adjacent climbs combine into one trade.',
  ),
  lc45: task(
    ['a'],
    'Start at index zero and jump forward up to a[i] places from position i. Print the minimum jumps needed to reach the last index or -1 if impossible. There are 1 to 150 entries in 0 to 50.',
    [[[2, 3, 1, 1, 4]], [[1, 0, 1]], [[0]]],
    (i) => [nums(n(i), 0, i % 2 ? 3 : 8)],
    (a) => {
      const d = a.map(() => Infinity)
      d[0] = 0
      for (let j = 0; j < a.length; j++)
        for (let h = 1; h <= a[j] && h + j < a.length; h++) d[j + h] = Math.min(d[j + h], d[j] + 1)
      return Number.isFinite(d.at(-1)) ? d.at(-1)! : -1
    },
    'Process all reachable indices one jump layer at a time.',
  ),
  lc91: task(
    ['s'],
    'Digits encode letters with codes 1 through 26. Count ways to split s into valid codes without leading zeros. A zero cannot stand alone. The token contains 1 to 40 digits.',
    [['226'], ['06'], ['10']],
    (i) => [word(1 + 3 * i, '012123456')],
    (s) => {
      let x = 0,
        y = 1
      for (let j = 0; j < s.length; j++) {
        const v = Number(s.slice(j - 1, j + 1))
        ;[x, y] = [y, (s[j] === '0' ? 0 : y) + (v >= 10 && v <= 26 ? x : 0)]
      }
      return y
    },
    'Combine valid one-digit and two-digit endings.',
  ),
  lc139: task(
    ['s', 'w'],
    'Can s be built by concatenating words from w, reusing words if needed? Print YES or NO. All words are lowercase. The text length is 1 to 120 and there are 1 to 30 words of lengths 1 to 10.',
    [
      ['roadmap', ['road', 'map']],
      ['abaa', ['ab', 'b']],
      ['aa', ['a']],
    ],
    (i) => {
      const w = list(3 + i, () => word(rand(1, 5)))
      return [i % 2 ? w.slice(0, 5).join('') : word(3 + i * 4), w]
    },
    (s, w) => {
      const p = new Set([0])
      for (let j = 1; j <= s.length; j++)
        if (w.some((t) => p.has(j - t.length) && s.slice(j - t.length, j) === t)) p.add(j)
      return yes(p.has(s.length))
    },
    'A reachable prefix can extend by any matching dictionary word.',
  ),
  lc56: task(
    ['a', 'b'],
    'The closed intervals [a[i],b[i]] can overlap. Merge touching or overlapping intervals and print their endpoints in increasing order as a flat list. There are 1 to 100 intervals with -100 ≤ a[i] ≤ b[i] ≤ 120.',
    [
      [
        [6, 1, 2],
        [7, 3, 4],
      ],
      [
        [1, 2],
        [2, 3],
      ],
      [[0], [0]],
    ],
    (i) => {
      const x = nums(1 + 4 * i, -100, 100)
      return [x, x.map((t) => t + rand(0, 9))]
    },
    (a, b) => {
      const out: number[] = []
      for (const [l, r] of a.map((t, j) => [t, b[j]]).sort((x, y) => x[0] - y[0]))
        if (!out.length || l > out.at(-1)!) out.push(l, r)
        else out[out.length - 1] = Math.max(out.at(-1)!, r)
      return show(out)
    },
    'Sort by start and extend the last merged interval when it touches the next one.',
  ),
  lc567: task(
    ['s', 'p'],
    'Print YES if any contiguous segment of s is a permutation of p, otherwise NO. Each word has 1 to 150 lowercase letters.',
    [
      ['maple', 'pla'],
      ['map', 'amz'],
      ['a', 'a'],
    ],
    (i) => {
      const s = word(n(i))
      return [s, i % 2 ? shuffle([...s.slice(0, i + 1)]).join('') : word(i + 2)]
    },
    (s, p) =>
      yes(
        [...s].some(
          (_, i) => [...s.slice(i, i + p.length)].sort().join('') === [...p].sort().join(''),
        ),
      ),
    'Maintain counts over a window of the pattern length.',
  ),
  lc647: task(
    ['s'],
    'Count nonempty contiguous substrings of s which read the same in reverse. Equal text at different positions counts separately. The length is 1 to 120 lowercase letters.',
    [['aaa'], ['abc'], ['abba']],
    (i) => [word(n(i))],
    (s) => {
      let ans = 0
      for (let i = 0; i < 2 * s.length - 1; i++)
        for (let l = i >> 1, r = (i + 1) >> 1; l >= 0 && r < s.length && s[l] === s[r]; l--, r++)
          ans++
      return ans
    },
    'Expand around every letter and every gap as a potential center.',
  ),
  lc134: task(
    ['a', 'b'],
    'In a circle of stations, collect a[i] fuel and spend b[i] to reach the next one. Start empty. Print the first zero-based start that completes the circuit or -1. The arrays have equal length 1 to 120 and entries 0 to 100.',
    [
      [
        [1, 4, 1],
        [3, 1, 2],
      ],
      [[2], [3]],
      [[0], [0]],
    ],
    (i) => [nums(n(i), 0, 10), nums(n(i), 0, 10)],
    (a, b) => {
      let s = 0,
        k = 0
      for (let j = 0; j < a.length; j++) {
        s += a[j] - b[j]
        if (s < 0) {
          k = j + 1
          s = 0
        }
      }
      return sum(a) < sum(b) ? -1 : k
    },
    'After the fuel first goes negative, discard every start through that station.',
  ),
  lc221: task(
    ['w'],
    'In a rectangular binary grid w, find the area of the largest square containing only ones. Each dimension is 1 to 20.',
    [[['110', '111']], [['0']], [['1']]],
    (i) => [list(i + 1, () => word(1 + i, '0111'))],
    (w) => {
      let best = 0
      const d = w.map((t) => [...t].map(Number))
      for (let r = 0; r < d.length; r++)
        for (let c = 0; c < d[r].length; c++) {
          if (r && c && d[r][c]) d[r][c] += Math.min(d[r - 1][c], d[r][c - 1], d[r - 1][c - 1])
          best = Math.max(best, d[r][c])
        }
      return best * best
    },
    'The largest square ending at a one extends the smallest of its three neighbouring squares.',
  ),
  lc518: task(
    ['k', 'a'],
    'Count unordered ways of paying k with unlimited copies of the distinct coin values in a. Here 0 ≤ k ≤ 100, and 1 to 10 coin values range from 1 to 30. A zero amount has one empty payment.',
    [
      [5, [1, 2, 5]],
      [3, [2]],
      [0, [4]],
    ],
    (i) => [rand(0, 100), uniq(1 + (i % 10), 1, 30)],
    (k, a) => {
      const z = Array<number>(k + 1).fill(0)
      z[0] = 1
      for (const t of a) for (let j = t; j <= k; j++) z[j] += z[j - t]
      return z[k]
    },
    'Process each coin type once and update amounts upwards to permit reuse.',
  ),
  lc416: task(
    ['a'],
    'Can every item in a be assigned to one of two groups so their sums agree? Print YES or NO. There are 1 to 90 positive integers of at most 100.',
    [[[1, 5, 11, 5]], [[1, 2, 4]], [[3]]],
    (i) => [nums(1 + 5 * i, 1, 65)],
    (a) => {
      let bits = 1n
      for (const x of a) bits |= bits << BigInt(x)
      return yes(sum(a) % 2 === 0 && !!((bits >> BigInt(sum(a) / 2)) & 1n))
    },
    'Only even totals can work. Track reachable sums up to half of the total.',
  ),
  lc875: task(
    ['k', 'a'],
    'Pile sizes are in a. Each hour remove up to v bananas from a single pile. Print the smallest positive integer v that empties the piles in at most k hours. There are 1 to 120 piles of 1 to 1000 bananas and n ≤ k ≤ 1000.',
    [
      [8, [3, 6, 7, 11]],
      [2, [4, 9]],
      [10, [3]],
    ],
    (i) => [rand(n(i), 500), nums(n(i), 1, 1000)],
    (k, a) => {
      let l = 1,
        r = Math.max(...a)
      while (l < r) {
        const m = (l + r) >> 1
        if (sum(a.map((x) => Math.ceil(x / m))) <= k) r = m
        else l = m + 1
      }
      return l
    },
    'A faster speed never increases the hours required. Search for the first feasible value.',
  ),
  lc287: task(
    ['a'],
    'An array of length n+1 contains values from 1 through n. Exactly one distinct value occurs multiple times. Print it. Input n is 1 to 120.',
    [[[1, 3, 4, 2, 2]], [[1, 1]], [[2, 2, 2]]],
    (i) => [shuffle([...list(n(i), (j) => j + 1), rand(1, n(i))])],
    (a) => a.find((x, j) => a.indexOf(x) < j)!,
    'Following each value as the next index leads to a cycle whose entry is the duplicate.',
  ),
  cf118A: task(
    ['s'],
    'Lowercase s, remove a, e, i, o, u and y, then place a dot before each remaining letter. Print -1 if none remain. The length is 1 to 120 English letters.',
    [['Code'], ['Ay'], ['q']],
    (i) => [word(n(i), 'XeLaTy')],
    (s) =>
      s
        .toLowerCase()
        .replace(/[aeiouy]/g, '')
        .replace(/./g, '.$&') || '-1',
    'Filter vowels after case conversion and emit a dot with each consonant.',
  ),
  cf1352B: task(
    ['a'],
    'The entries are n and k. Can n be written as a sum of exactly k positive integers all having the same parity? Print YES or NO. Both values are 1 to 1000000.',
    [[[8, 3]], [[7, 2]], [[2, 3]]],
    () => [nums(2, 1, 1000000)],
    (a) => {
      const [n, k] = a
      return yes((n >= k && (n - k) % 2 === 0) || (n >= 2 * k && n % 2 === 0))
    },
    'Try all ones or all twos. The excess must be even.',
  ),
  cf1352C: task(
    ['a'],
    'The two values are n and k. In increasing order of positive integers excluding multiples of n, print entry k using one-based indexing. Here 2 ≤ n ≤ 1000 and 1 ≤ k ≤ 1000000.',
    [[[3, 7]], [[2, 4]], [[5, 1]]],
    () => [[rand(2, 1000), rand(1, 1000000)]],
    (a) => a[1] + Math.floor((a[1] - 1) / (a[0] - 1)),
    'Every block of n integers contributes n minus one accepted numbers.',
  ),
  cf58A: task(
    ['s'],
    'Can deleting zero or more letters of s leave hello without changing the order? Print YES or NO. The token has 1 to 150 lowercase letters.',
    [['ahhelllllo'], ['helo'], ['hello']],
    (i) => [i % 2 ? 'h' + word(i) + 'ell' + word(i) + 'o' : word(n(i), 'helx')],
    (s) => yes(/h.*e.*l.*l.*o/.test(s)),
    'Advance the target pointer each time its next letter appears.',
  ),
  cf158B: task(
    ['a'],
    'Each group has 1 to 4 riders. Find the minimum number of four-seat cars needed when groups cannot be split. There are 1 to 150 groups.',
    [[[1, 2, 4, 3, 3]], [[2, 2]], [[1]]],
    (i) => [nums(n(i), 1, 4)],
    (a) => {
      const [x, y, z, t] = [1, 2, 3, 4].map((c) => a.filter((v) => v === c).length)
      return t + z + Math.ceil(y / 2) + Math.ceil(Math.max(0, x - z - 2 * (y % 2)) / 4)
    },
    'Seat groups of three with singles, pair the twos and use the spare seats for singles.',
  ),
  cf25A: task(
    ['a'],
    'All except one number share a parity. Print the one-based position of the exception. There are 3 to 150 positive integers no larger than 1000.',
    [[[2, 4, 7, 8]], [[2, 1, 3]]],
    (i) => {
      const p = i % 2
      return [shuffle([...nums(2 + i * 6, 1, 99).map((x) => 2 * x + p), 3 - p])]
    },
    (a) => a.findIndex((x) => x % 2 !== Number(sum(a.slice(0, 3).map((t) => t % 2)) >= 2)) + 1,
    'The first three values suffice to establish the majority parity.',
  ),
  cf456A: task(
    ['a', 'b'],
    'Price a[i] and quality b[i] describe each laptop. Print Happy Alex if a cheaper laptop has strictly higher quality than a more expensive one. Otherwise print Poor Alex. Prices are distinct. There are 1 to 100 laptops and values are 1 to 500.',
    [
      [
        [1, 2],
        [2, 1],
      ],
      [
        [3, 1],
        [8, 7],
      ],
    ],
    (i) => {
      const x = uniq(1 + i * 6, 1, 500)
      return [x, i % 2 ? x : nums(x.length, 1, 500)]
    },
    (a, b) =>
      a.some((x, i) => a.some((y, j) => x < y && b[i] > b[j])) ? 'Happy Alex' : 'Poor Alex',
    'Sort by price and test for a decrease in quality.',
  ),
  cf466A: task(
    ['a'],
    'The four entries are required rides n, bundle size m, single fare x and bundle fare y. Buy at least n rides using any mixture of singles and bundles. Print the smallest cost. All four values lie in 1 to 1000.',
    [[[7, 3, 2, 5]], [[2, 3, 1, 8]]],
    () => [nums(4, 1, 120)],
    (a) => {
      const [n, m, x, y] = a
      return Math.min(n * x, Math.ceil(n / m) * y, Math.floor(n / m) * y + (n % m) * x)
    },
    'Compare all singles, complete bundles with a remainder, and rounding up to another bundle.',
  ),
  cf1352D: task(
    ['a'],
    'Alice takes from the left and Bob from the right, alternating from Alice. In each move eat the fewest remaining candies with sum strictly larger than the previous move, or all remaining if impossible. The previous sum starts at zero. Print moves, Alice total and Bob total. There are 1 to 120 weights of 1 to 100.',
    [[[1, 2, 3]], [[7]]],
    (i) => [nums(n(i), 1, 100)],
    (a) => {
      let l = 0,
        r = a.length - 1,
        m = 0,
        s = 0
      const t = [0, 0]
      while (l <= r) {
        let x = 0
        while (l <= r && x <= s) x += m % 2 ? a[r--] : a[l++]
        t[m++ % 2] += x
        s = x
      }
      return show([m, ...t])
    },
    'Move two indices inward, keeping the last move total separately.',
  ),
  cf1360B: task(
    ['a'],
    'Divide the athletes into two nonempty teams. Minimise the absolute gap between the strongest member of the first team and weakest of the second. Print the gap. There are 2 to 150 strengths between 1 and 1000.',
    [[[6, 2, 7]], [[4, 4]]],
    (i) => [nums(n(i) + 1, 1, 500)],
    (a) => {
      const x = [...a].sort(asc)
      return Math.min(...x.slice(1).map((v, i) => v - x[i]))
    },
    'Split the sorted list across its smallest adjacent difference.',
  ),
  cf1360D: task(
    ['a'],
    'The inputs are n shovels and a limit k on pack size. Pick one integer pack size from 1 to k. Print the fewest identical packs that supply exactly n shovels. Both inputs are 1 to 1000000.',
    [[[12, 5]], [[7, 4]]],
    () => [[rand(1, 1000000), rand(1, 1000)]],
    (a) => {
      const [n, k] = a
      let d = 1
      for (let j = 1; j * j <= n; j++)
        if (n % j === 0) {
          if (j <= k) d = Math.max(d, j)
          if (n / j <= k) d = Math.max(d, n / j)
        }
      return n / d
    },
    'Check both divisors of each factor pair up to the square root.',
  ),
  cf479A: task(
    ['a'],
    'Insert plus or multiplication between three positive integers in their given order. Parentheses are allowed. Print the largest attainable value. Each input lies between 1 and 100.',
    [[[1, 2, 3]], [[2, 2, 2]]],
    () => [nums(3, 1, 35)],
    (a) => {
      const [x, y, z] = a
      return Math.max(x + y + z, x * y * z, (x + y) * z, x * (y + z), x * y + z, x + y * z)
    },
    'Enumerate both bracket placements and both choices of operator.',
  ),
  cf479B: task(
    ['k', 'a'],
    'One move transfers a unit from one tower to another. After at most k moves, minimise the difference between tallest and shortest tower. Print only this minimum. There are 1 to 100 heights of 1 to 100 and 0 ≤ k ≤ 100.',
    [
      [1, [1, 5]],
      [5, [2, 2, 3]],
      [0, [2, 4]],
    ],
    (i) => [rand(0, 100), nums(i * 5 + 2, 1, 100)],
    (k, a) => {
      const t = [...a]
      while (k-- > 0) {
        const x = t.indexOf(Math.min(...t)),
          y = t.indexOf(Math.max(...t))
        if (t[y] - t[x] < 2) break
        t[x]++
        t[y]--
      }
      return Math.max(...t) - Math.min(...t)
    },
    'Transfer from a maximum to a minimum while the difference is at least two.',
  ),
  cf405A: task(
    ['a'],
    'Columns contain a[i] unit cubes stacked on the floor. Gravity rotates to the right. Cubes slide horizontally until blocked, keeping their original rows. Print the final column heights from left to right. There are 1 to 150 columns of height 1 to 100.',
    [[[4, 1, 3]], [[2]]],
    (i) => [nums(n(i), 1, 100)],
    (a) => show([...a].sort(asc)),
    'Rows pack against the right boundary, producing the sorted multiset of heights.',
  ),
  cf580B: task(
    ['k', 'a', 'b'],
    'Friend i has wealth a[i] and contributes b[i] points. Select a group whose largest and smallest wealth differ by strictly less than k. Print the maximum total points. There are 1 to 120 friends. All values including k lie in 1 to 1000.',
    [
      [3, [1, 3, 4], [5, 4, 9]],
      [1, [3, 3], [1, 2]],
    ],
    (i) => [rand(1, 15), nums(n(i), 1, 80), nums(n(i), 1, 100)],
    (k, a, b) => Math.max(...a.map((x) => sum(b.filter((_, i) => a[i] >= x && a[i] - x < k)))),
    'Sort by wealth and keep the sum of a valid sliding window.',
  ),
  cf1324A: task(
    ['a'],
    'A move adds two units to one column. Can all columns reach the same height after any number of moves? Print YES or NO. There are 1 to 150 heights from 0 to 500.',
    [[[2, 4, 8]], [[1, 4]]],
    (i) => [nums(n(i), 0, 100).map((x) => (i % 2 ? 2 * x + 1 : x))],
    (a) => yes(a.every((x) => x % 2 === a[0] % 2)),
    'Adding two preserves parity. Equal parity permits raising every column to the maximum.',
  ),
  cf1324B: task(
    ['a'],
    'Print YES if some subsequence of length at least three is a palindrome. Otherwise print NO. A subsequence can skip entries. The array has 1 to 150 values from 1 to 150.',
    [[[1, 4, 2, 1]], [[2, 2, 3]]],
    (i) => [nums(n(i), 1, i % 2 ? 150 : 12)],
    (a) => yes(a.some((x, j) => j - a.indexOf(x) >= 2)),
    'Any two equal entries with a position between them give a palindrome of length three.',
  ),
  cf1324C: task(
    ['s'],
    'A frog starts just before a row of L and R cells and must reach the position just after it. Each jump has length 1 to d. Jump right from the start or an R and left from an L. Print the smallest sufficient d. The length is 1 to 150.',
    [['RLLR'], ['RR'], ['L']],
    (i) => [word(n(i), 'LR')],
    (s) => 1 + Math.max(...s.split('R').map((x) => x.length)),
    'Jump over each full run of L cells from the previous right-facing cell.',
  ),
  cf1324D: task(
    ['a', 'b'],
    'Count index pairs i < j where a[i]+a[j] is strictly larger than b[i]+b[j]. Both arrays have length 1 to 120 and entries from 1 to 1000.',
    [
      [
        [4, 1, 5],
        [2, 3, 2],
      ],
      [[1], [5]],
    ],
    (i) => [nums(n(i), 1, 99), nums(n(i), 1, 99)],
    (a, b) => {
      const d = a.map((x, j) => x - b[j])
      return sum(d.map((x, j) => d.slice(j + 1).filter((v) => v + x > 0).length))
    },
    'Sort the differences and count pairs whose sum is positive.',
  ),
  cf489B: task(
    ['a', 'b'],
    'Two teams have skill lists a and b. Form as many cross-team pairs as possible with absolute skill gap at most one. Each person can join one pair. Print the maximum count. Each team has 1 to 120 skills from 1 to 100.',
    [
      [
        [1, 4, 6],
        [2, 5],
      ],
      [[1], [4]],
    ],
    (i) => [nums(n(i), 1, 80), nums(2 + i * 5, 1, 80)],
    (a, b) => {
      const x = [...a].sort(asc),
        y = [...b].sort(asc)
      let p = 0,
        q = 0,
        t = 0
      while (p < x.length && q < y.length)
        if (x[p] < y[q] - 1) p++
        else if (y[q] < x[p] - 1) q++
        else {
          p++
          q++
          t++
        }
      return t
    },
    'Sort both teams. Match compatible lowest skills or skip the smaller one.',
  ),
  lc32: task(
    ['s'],
    'Print the maximum length of a contiguous balanced segment of the bracket string s. Use 0 if none exists. There are 1 to 150 round brackets.',
    [[')()())'], ['((('], ['(())']],
    (i) => [word(n(i), '()')],
    (s) => {
      const st = [-1]
      let z = 0
      for (let j = 0; j < s.length; j++)
        if (s[j] === '(') st.push(j)
        else {
          st.pop()
          if (!st.length) st.push(j)
          else z = Math.max(z, j - st.at(-1)!)
        }
      return z
    },
    'Keep open positions above a sentinel for the last unmatched closing bracket.',
  ),
  lc132: task(
    ['s'],
    'Cut s into contiguous palindrome blocks. Minimise the number of cuts and print it. The 1 to 110 letters are lowercase.',
    [['aab'], ['aba'], ['cab']],
    (i) => [word(n(i))],
    (s) => {
      const d = [-1]
      for (let j = 1; j <= s.length; j++) {
        d[j] = j - 1
        for (let h = 0; h < j; h++)
          if (rev(s.slice(h, j)) === s.slice(h, j)) d[j] = Math.min(d[j], d[h] + 1)
      }
      return d[s.length]
    },
    'Precompute palindrome ranges. Minimise prefix cuts over the last palindromic block.',
  ),
  lc51: task(
    ['k'],
    'Count placements of k nonattacking queens on a k by k board. Each queen attacks along its row, column and diagonals. Count rotations separately. Here 1 ≤ k ≤ 9. Print just the count.',
    [[4], [3], [1], [8]],
    () => [rand(1, 9)],
    (k) => {
      const f = (col: number[]): number =>
        col.length === k
          ? 1
          : sum(
              list(k, (c) =>
                col.every((v, j) => c !== v && Math.abs(v - c) !== col.length - j)
                  ? f([...col, c])
                  : 0,
              ),
            )
      return f([])
    },
    'Place one queen per row. Backtrack if a column or diagonal is already occupied.',
  ),
  lc828: task(
    ['s'],
    'For each nonempty contiguous substring count letters occurring exactly once in it. Print the sum over all start and end positions. The word has 1 to 120 uppercase letters.',
    [['ABC'], ['ABA'], ['A']],
    (i) => [word(n(i), 'ABCDE')],
    (s) => {
      let t = 0
      for (let j = 0; j < s.length; j++) {
        let r = s.indexOf(s[j], j + 1)
        if (r < 0) r = s.length
        t += (j - s.slice(0, j).lastIndexOf(s[j])) * (r - j)
      }
      return t
    },
    'For each letter position multiply the choices for both boundaries before its neighbours reappear.',
  ),
  lc315: task(
    ['a'],
    'For each index, count strictly smaller entries to its right. Print one count per position. The 1 to 140 integers lie in -1000 to 1000.',
    [[[5, 2, 6, 1]], [[2, 2]]],
    (i) => [nums(n(i))],
    (a) => show(a.map((x, j) => a.slice(j + 1).filter((y) => y < x).length)),
    'Scan right to left with a frequency tree or count across merge boundaries.',
  ),
  lc214: task(
    ['s'],
    'Add as few characters as possible before s so that the entire result is a palindrome. Print the resulting word. The input has 1 to 120 lowercase letters.',
    [['abb'], ['racecar'], ['abcd']],
    (i) => [word(n(i))],
    (s) => {
      let j = s.length
      while (s.slice(0, j) !== rev(s.slice(0, j))) j--
      return rev(s.slice(j)) + s
    },
    'Keep the longest palindrome prefix. Reverse the remaining suffix and prepend it.',
  ),
  lc2392: task(
    ['k', 'a', 'b'],
    'Determine if numbers 1 to k can occupy different cells of a k by k grid exactly once each. Consecutive pairs in a require the first number above the second. Pairs in b require the first to its left. Print YES if feasible, otherwise NO. Here 2 ≤ k ≤ 40, with 1 to 50 pairs of different numbers in each list.',
    [
      [3, [1, 2], [2, 1]],
      [2, [1, 2, 2, 1], [1, 2]],
    ],
    (i) => {
      const k = 3 + i
      const edges = () => list(2 + i, () => uniq(2, 1, k)).flat()
      return [k, edges(), edges()]
    },
    (k, a, b) => {
      function ok(v: number[]) {
        const z = list(k, () => 0),
          g = list(k, (): number[] => [])
        for (let j = 0; j < v.length; j += 2) {
          g[v[j] - 1].push(v[j + 1] - 1)
          z[v[j + 1] - 1]++
        }
        const q = z.flatMap((x, i) => (x ? [] : [i]))
        for (const x of q) for (const y of g[x]) if (!--z[y]) q.push(y)
        return q.length === k
      }
      return yes(ok(a) && ok(b))
    },
    'Independently topologically sort the row and column constraints. Both graphs must be acyclic.',
  ),
  lc330: task(
    ['k', 'a'],
    'Add as few positive integers as possible to a so that every number 1 through k is a subset sum. Each entry is usable once per sum. Print the number added. The sorted list has 1 to 120 values in 1 to 1000. The target k is 1 to 1000000000.',
    [
      [6, [1, 3]],
      [7, [1, 2, 4]],
      [1, [2]],
    ],
    (i) => [rand(1, 1000000), nums(n(i), 1, 500).sort(asc)],
    (k, a) => {
      let miss = 1,
        j = 0,
        t = 0
      while (miss <= k)
        if (a[j] <= miss) miss += a[j++]
        else {
          miss *= 2
          t++
        }
      return t
    },
    'If the next number exceeds the first uncovered sum, adding that sum doubles coverage.',
  ),
  lc403: task(
    ['a'],
    'Stone positions are strictly increasing, starting at zero. Jump exactly one unit first. After a jump d, choose a positive jump of d-1, d or d+1 and land on a stone. Print YES if the final stone is reachable, otherwise NO. There are 2 to 100 stones at positions up to 10000.',
    [[[0, 1, 3, 5, 6, 8, 12, 17]], [[0, 2]], [[0, 1]]],
    (i) => {
      let x = 0
      return [[0, 1, ...list(3 + i * 4, () => 1 + (x += rand(1, 3)))]]
    },
    (a) => {
      const g = new Map(a.map((x) => [x, new Set<number>()]))
      g.get(0)!.add(0)
      for (const x of a)
        for (const d of g.get(x)!)
          for (const h of [d - 1, d, d + 1]) if (h > 0) g.get(x + h)?.add(h)
      return yes(g.get(a.at(-1)!)!.size > 0)
    },
    'At each stone save the set of jump sizes that can reach it.',
  ),
  lc154: task(
    ['a'],
    'A nondecreasing array was rotated by any amount. Repeated elements are allowed. Print the smallest value. Aim for logarithmic work when values are distinct. There are 1 to 150 values in -100 to 100.',
    [[[2, 2, 0, 1, 2]], [[3, 3]], [[5]]],
    (i) => {
      const x = nums(n(i)).sort(asc),
        j = rand(0, x.length - 1)
      return [[...x.slice(j), ...x.slice(0, j)]]
    },
    (a) => Math.min(...a),
    'Compare the middle and last entries. On equality it is safe to discard one copy at the right.',
  ),
  lc420: task(
    ['s'],
    'A valid password has length 6 to 20, at least one digit, one uppercase and one lowercase letter, and no three equal consecutive characters. Print the minimum insertions, deletions or replacements needed. The input contains 1 to 60 English letters or digits.',
    [['a'], ['Good123'], ['aaaaaa'], ['aaaaaaaaaaaaaaaaaaaaaa']],
    (i) => [word(1 + 4 * i, i % 2 ? 'aaaab' : 'Abb04')],
    (s) => {
      const miss = [/[a-z]/, /[A-Z]/, /\d/].filter((r) => !r.test(s)).length
      if (s.length < 6) return Math.max(miss, 6 - s.length)
      const runs = Array.from(s.matchAll(/(.)\1{2,}/g), (m) => m[0].length)
      const del = Math.max(0, s.length - 20)
      let left = del
      for (const r of [0, 1, 2])
        for (let j = 0; j < runs.length; j++)
          while (runs[j] >= 3 && runs[j] % 3 === r && left >= r + 1) {
            left -= r + 1
            runs[j] -= r + 1
          }
      return del + Math.max(miss, sum(runs.map((x) => Math.floor(x / 3))))
    },
    'Prioritise deletions in long runs by length modulo three. Replacements can also cover missing classes.',
  ),
  lc233: task(
    ['k'],
    'Across all decimal integers from 0 through k inclusive, print the total number of occurrences of digit 1. Here 0 ≤ k ≤ 1000000000.',
    [[13], [0], [11]],
    () => [rand(1, 1000000000)],
    (k) => {
      let t = 0
      for (let h = 1; h <= k; h *= 10)
        t += Math.floor(k / (10 * h)) * h + Math.max(0, Math.min(h, (k % (10 * h)) - h + 1))
      return t
    },
    'For each decimal place count full cycles and then the partial cycle. Use 64-bit intermediates.',
  ),
  lc1354: task(
    ['a'],
    'Start with a list of ones of the same length as a. Replace one entry by the current sum of all entries per step. Print YES if a is reachable or NO otherwise. The input has 1 to 60 integers from 1 to 1000000.',
    [[[9, 3, 5]], [[1, 1, 1, 2]], [[1]]],
    (i) => [i % 2 ? [1, rand(1, 9999)] : nums(i + 2, 1, 1000)],
    (a) => {
      const v = [...a]
      while (true) {
        const x = Math.max(...v),
          y = sum(v) - x
        if (x === 1 || y === 1) return 'YES'
        if (!y || x <= y || x % y === 0) return 'NO'
        v[v.indexOf(x)] = x % y
      }
    },
    'Undo the largest entry. A remainder skips consecutive updates of the same index.',
  ),
  lc862: task(
    ['k', 'a'],
    'Print the length of the shortest nonempty contiguous segment with sum at least k, or -1 if there is none. The 1 to 120 entries are in -100 to 100 and k is 1 to 1000.',
    [
      [3, [2, -1, 2]],
      [9, [3, -1, 2]],
    ],
    (i) => [rand(1, 150), nums(n(i), -30, 40)],
    (k, a) => {
      let t = Infinity
      for (let j = 0; j < a.length; j++) {
        let s = 0
        for (let h = j; h < a.length; h++)
          if ((s += a[h]) >= k) {
            t = Math.min(t, h - j + 1)
            break
          }
      }
      return Number.isFinite(t) ? t : -1
    },
    'Maintain increasing prefix sums in a deque, retiring valid starts from the front.',
  ),
  lc1220: task(
    ['k'],
    'Count length k words using a e i o u. The allowed next letters for a, e, i, o and u respectively are e, ai, aeou, iu and a. Any starting letter is allowed. Print the result modulo 1000000007 for 1 ≤ k ≤ 1000.',
    [[1], [2], [5]],
    () => [rand(1, 1000)],
    (k) => {
      let v = [1, 1, 1, 1, 1]
      while (--k) {
        const [a, e, i, o, u] = v
        v = [e + i + u, a + i, e + o, i, i + o].map((x) => x % mod)
      }
      return sum(v) % mod
    },
    'Keep one count per final vowel and propagate to allowed successors.',
  ),
  lc458: task(
    ['a'],
    'Array a gives the bucket count, minutes until poison acts and available minutes. One bucket is poisoned. Testers may sample any mixtures each round. A poisoned tester dies at round end and cannot test again. Print the minimum testers needed to guarantee identification. There are 1 to 1000000 buckets and time values satisfy 1 ≤ delay ≤ available ≤ 1000.',
    [[[1000, 15, 60]], [[1, 1, 1]], [[4, 1, 1]]],
    () => [[rand(1, 1000000), 10, rand(10, 200)]],
    (a) => {
      let t = 0,
        p = 1
      while (p < a[0]) {
        p *= 1 + Math.floor(a[2] / a[1])
        t++
      }
      return t
    },
    'Each tester reports one of rounds plus one possible states including survival. Multiply until coverage is sufficient.',
  ),
  lc1547: task(
    ['k', 'a'],
    'A stick runs from 0 to k. Cut once at every distinct internal coordinate in a. A cut costs the length of the piece it divides. Print the minimum total. There are 1 to 30 cuts and 2 ≤ k ≤ 1000.',
    [
      [7, [1, 3, 4, 5]],
      [8, [3]],
    ],
    (i) => [100, uniq(i + 1, 1, 99)],
    (k, a) => {
      const x = [0, ...a, k].sort(asc),
        d = x.map(() => x.map(() => 0))
      for (let h = 2; h < x.length; h++)
        for (let l = 0; l + h < x.length; l++) {
          const r = l + h
          d[l][r] = x[r] - x[l] + Math.min(...list(h - 1, (j) => d[l][l + j + 1] + d[l + j + 1][r]))
        }
      return d[0].at(-1)!
    },
    'Try every first cut inside each interval and add the two optimal remaining costs.',
  ),
  lc600: task(
    ['k'],
    'Count integers from zero through k whose binary representation has no adjacent ones. Print the count for 0 ≤ k ≤ 1000000000.',
    [[5], [0], [3]],
    () => [rand(1, 1000000000)],
    (k) => {
      const d = [1, 2]
      for (let j = 2; j <= 30; j++) d[j] = d[j - 1] + d[j - 2]
      let z = 0,
        p = false
      for (let j = 30; j >= 0; j--)
        if (k & (1 << j)) {
          z += d[j]
          if (p) return z
          p = true
        } else p = false
      return z + 1
    },
    'Use Fibonacci counts for free suffixes whenever a set bit can be lowered to zero.',
  ),
  lc1402: task(
    ['a'],
    'Choose any subset of dishes and order it. The jth served dish contributes j times its value, starting at 1. Print the largest total. Serving none is allowed. There are 1 to 120 values in -100 to 100.',
    [[[-1, -8, 0, 5, -9]], [[-2, -1]]],
    (i) => [nums(n(i), -60, 45)],
    (a) => {
      let z = 0,
        p = 0
      for (const x of [...a].sort((x, y) => y - x)) {
        p += x
        if (p <= 0) break
        z += p
      }
      return z
    },
    'Add dishes from largest to smallest at the front while the resulting sum is positive.',
  ),
  lc164: task(
    ['a'],
    'Print the greatest difference between consecutive values after sorting, or 0 for a single value. Aim for linear time using buckets. There are 1 to 120 integers from 0 to 1000000.',
    [[[3, 6, 9, 1]], [[7]], [[2, 2]]],
    (i) => [nums(n(i), 0, 1000000)],
    (a) => {
      const v = [...a].sort(asc)
      return Math.max(0, ...v.slice(1).map((x, j) => x - v[j]))
    },
    'Buckets narrower than the average gap let you compare successive occupied bucket endpoints.',
  ),
  cf363D: task(
    ['k', 'a', 'b'],
    'Students have personal budgets a, bicycle prices are b, and a shared subsidy of k can be split freely. Each student rents at most one bicycle and each bicycle is used once. Print the maximum number of rentals and the minimum total personal payment achieving it. Both lists contain 1 to 120 values in 1 to 1000 and 0 ≤ k ≤ 10000.',
    [
      [5, [5, 2], [4, 7]],
      [0, [2], [5]],
    ],
    (i) => [rand(0, 200), nums(n(i), 1, 100), nums(3 + i * 6, 1, 150)],
    (k, a, b) => {
      const x = [...a].sort(asc),
        y = [...b].sort(asc)
      let j = Math.min(x.length, y.length)
      while (j > 0 && sum(y.slice(0, j).map((t, h) => Math.max(0, t - x[x.length - j + h]))) > k)
        j--
      return show([j, Math.max(0, sum(y.slice(0, j)) - k)])
    },
    'Match the cheapest bikes to the wealthiest students in order. Test whether the deficits fit the subsidy.',
  ),
  cf545D: task(
    ['a'],
    'People have service times a. A person is satisfied if time spent waiting before their own service does not exceed their service time. Reorder the queue and print the largest possible number satisfied. There are 1 to 120 times from 1 to 1000000.',
    [[[2, 2, 2, 6]], [[5]]],
    (i) => [nums(n(i), 1, 100000)],
    (a) => {
      let time = 0,
        z = 0
      for (const x of [...a].sort(asc))
        if (time <= x) {
          time += x
          z++
        }
      return z
    },
    'Take eligible short services first. Move skipped people to the end.',
  ),
  cf455B: task(
    ['k', 'w'],
    'In each game, players alternately append a letter so the result stays a prefix of some word in w, starting from empty. A player unable to move loses and starts the next game. Winning game k decides the match. Print First or Second for the optimal winner relative to the initial starter. There are 1 to 30 lowercase words of length 1 to 12 and 1 ≤ k ≤ 1000.',
    [
      [1, ['a']],
      [2, ['a']],
      [1, ['ab']],
    ],
    (i) => [rand(1, 1000), list(3 + i, () => word(rand(1, 10)))],
    (k, w) => {
      const solve = (s: string, end: boolean): boolean => {
        const moves = new Set(
          w.filter((t) => t.startsWith(s) && t.length > s.length).map((t) => t[s.length]),
        )
        return moves.size ? [...moves].some((c) => !solve(s + c, end)) : end
      }
      return solve('', false) && (solve('', true) || k % 2) ? 'First' : 'Second'
    },
    'Compute whether the starter can force a win or force a loss in the prefix tree. If only winning is possible, parity decides.',
  ),
  cf455C: task(
    ['a', 'b'],
    'Array a encodes two separate trees. Its first number gives the first tree size, followed by the parent of each vertex from 2 onward. Array b does the same for the second tree. Parents have smaller positive indices. Join the trees by one edge of your choice. Print the smallest possible diameter in edges. Each tree has 1 to 80 vertices.',
    [
      [
        [2, 1],
        [2, 1],
      ],
      [[1], [1]],
    ],
    (i) => [tree(i * 4 + 1), tree(i * 3 + 2)],
    (a, b) => {
      const diameter = (x: number[]) => {
        const d = x.map(() => 0)
        let z = 0
        for (let j = x.length - 1; j > 0; j--) {
          const p = x[j] - 1
          z = Math.max(z, d[j] + d[p] + 1)
          d[p] = Math.max(d[p], d[j] + 1)
        }
        return z
      }
      const l = diameter(a),
        r = diameter(b)
      return Math.max(l, r, 1 + Math.ceil(l / 2) + Math.ceil(r / 2))
    },
    'Connect tree centers. The longest path either stays inside a tree or crosses both radii and the new edge.',
  ),
  cf431D: task(
    ['a'],
    'The numbers m and k are in a. Find the smallest positive n such that exactly m integers x satisfying n < x ≤ 2n have k set bits in binary. Search n up to 5000 and print -1 if none qualify. Here 1 ≤ m ≤ 100 and 1 ≤ k ≤ 12.',
    [[[1, 1]], [[1, 2]], [[2, 1]]],
    () => [[rand(1, 100), rand(2, 12)]],
    (a) => {
      let z = 0
      const bit = (v: number) => Number(v.toString(2).split('1').length - 1 === a[1])
      for (let j = 1; j <= 5000; j++) {
        z += bit(2 * j - 1) + bit(2 * j) - bit(j)
        if (z === a[0]) return j
      }
      return -1
    },
    'Doubling preserves bit count. Each increase of n therefore adds only the qualifying odd endpoint.',
  ),
  cf276D: task(
    ['a'],
    'The two entries give the inclusive interval L to R. Choose any two numbers in it, allowing equality. Print the largest bitwise XOR possible. Here 0 ≤ L ≤ R ≤ 1000000000.',
    [[[8, 12]], [[3, 3]], [[0, 1]]],
    () => [nums(2, 0, 1000000000).sort(asc)],
    (a) => {
      let x = a[0] ^ a[1],
        z = 0
      while (x) {
        z = 2 * z + 1
        x >>= 1
      }
      return z
    },
    'Above the highest differing bit all choices agree. Every lower bit can differ.',
  ),
  cf414C: task(
    ['a', 'b'],
    'Array a has length 2 to the power n for 1 ≤ n ≤ 7. For each q in b, reverse each consecutive block of size 2 to the power q, keeping previous changes. Print the inversion count after each operation. An inversion has i < j and a[i] > a[j]. Values are 1 to 100. There are 1 to 12 operations with 0 ≤ q ≤ n.',
    [
      [
        [1, 2, 3, 4],
        [1, 2],
      ],
      [[2, 2], [0]],
    ],
    (i) => {
      const n = 1 + (i % 7)
      return [nums(2 ** n, 1, 99), nums(1 + (i % 12), 0, n)]
    },
    (a, b) => {
      let x = [...a]
      return show(
        b.map((t) => {
          const d = 2 ** t
          x = list(x.length / d, (j) => x.slice(j * d, (j + 1) * d).reverse()).flat()
          return sum(x.map((v, j) => x.slice(j + 1).filter((y) => y < v).length))
        }),
      )
    },
    'A reversal flips comparisons at each merge level within the block. Small inputs also permit direct counting.',
  ),
  cf466D: task(
    ['k', 'a'],
    'Raise every height in a to k by adding one on chosen contiguous intervals. No two chosen intervals may have the same start or the same end. Count different interval sets modulo 1000000007. Entries are 0 to k, with 1 ≤ k ≤ 50 and 1 to 100 entries.',
    [
      [2, [1, 1]],
      [3, [1]],
      [1, [1]],
    ],
    (i) => {
      const k = 10
      return [k, list(6 + i, (j) => k - Math.min(j + 1, 6 + i - j, rand(1, 3)))]
    },
    (k, a) => {
      let d = [1]
      for (const t of a) {
        const h = k - t,
          next = Array<number>(k + 1).fill(0)
        next[h] = ((d[h] ?? 0) + (d[h - 1] ?? 0)) % mod
        if (h) next[h - 1] = (h * next[h]) % mod
        d = next
      }
      return d[0]
    },
    'At each position there must be exactly k minus height active intervals. Open at most one, then close none or choose one to close.',
  ),
  cf339C: task(
    ['k', 's'],
    'A ten-bit string s lists which weights 1 through 10 are available with unlimited copies. Alternate sides on a balance starting at equality. Each added weight must make its side strictly heavier and must differ from the previous weight. Print YES if k moves are possible or NO otherwise. Here 1 ≤ k ≤ 100.',
    [
      [2, '1100000000'],
      [2, '1000000000'],
    ],
    () => [rand(1, 100), word(10, '001')],
    (k, s) => {
      let states = new Set([0])
      while (k-- && states.size) {
        const t = new Set<number>()
        for (const u of states)
          for (let j = 1; j <= 10; j++)
            if (s[j - 1] === '1' && j !== u % 11 && j > Math.floor(u / 11))
              t.add((j - Math.floor(u / 11)) * 11 + j)
        states = t
      }
      return yes(states.size > 0)
    },
    'Track the absolute difference and the last weight after each number of turns.',
  ),
  cf607A: task(
    ['a', 'b'],
    'Beacons occupy distinct positions a[i] with powers b[i]. You may first delete a suffix in position order. Then activate surviving beacons from right to left. Each activated beacon destroys all lower positions within its power, including the exact boundary. Print the fewest total deletions including the suffix. There are 1 to 100 positions in 1 to 1000 with power 1 to 200.',
    [
      [
        [1, 4, 6],
        [1, 2, 2],
      ],
      [[2], [3]],
    ],
    (i) => [uniq(1 + i * 5, 1, 1000), nums(1 + i * 5, 1, 200)],
    (a, b) => {
      const z = a.map((t, i) => [t, b[i]]).sort((x, y) => x[0] - y[0]),
        d: number[] = []
      for (const [x, p] of z) {
        let j = d.length - 1
        while (j >= 0 && z[j][0] >= x - p) j--
        d.push(1 + (d[j] ?? 0))
      }
      return a.length - Math.max(...d)
    },
    'For each rightmost survivor, jump to the last position below its blast range and extend that survivor count.',
  ),
  cf492C: task(
    ['a', 'b'],
    'The first two entries of a are the score cap and target average. Remaining entries are current scores. Each corresponding b[i] gives the cost per additional point for that score. Reach at least the target average at minimum total cost. Print the cost. There are 1 to 100 exams, target and scores are between zero and cap, cap and costs are 1 to 1000.',
    [
      [
        [5, 4, 2, 3],
        [2, 1],
      ],
      [[5, 2, 3], [9]],
    ],
    (i) => [[100, rand(30, 90), ...nums(i + 2, 0, 100)], nums(i + 2, 1, 99)],
    (a, b) => {
      const [cap, avg, ...x] = a
      let d = Math.max(0, avg * x.length - sum(x)),
        z = 0
      for (const [c, h] of b.map((t, i) => [t, cap - x[i]]).sort((l, r) => l[0] - r[0])) {
        const v = Math.min(h, d)
        d -= v
        z += c * v
      }
      return z
    },
    'Buy the missing points from the cheapest exams until their caps bind.',
  ),
  cf492D: task(
    ['a', 'b'],
    'Vanya strikes x times a second and Vova y times, evenly spaced with first hits at 1/x and 1/y. These rates are the two entries of a. For each requested one-based hit number in b print Vanya, Vova or Both. A tie consumes two consecutive hits, both labelled Both. Rates are 1 to 100, queries 1 to 1000000 and there are 1 to 80 queries.',
    [
      [
        [2, 1],
        [1, 2, 3, 4],
      ],
      [[1, 1], [7]],
    ],
    (i) => [nums(2, 1, 99), nums(i + 1, 1, 1000000)],
    (a, b) => {
      const [x, y] = a,
        t: string[] = []
      let i = y,
        j = x
      while (t.length < x + y) {
        if (i === j) {
          t.push('Both', 'Both')
          i += y
          j += x
        } else if (i < j) {
          t.push('Vanya')
          i += y
        } else {
          t.push('Vova')
          j += x
        }
      }
      return show(b.map((h) => t[(h - 1) % t.length]))
    },
    'Scale one second into x times y ticks and reuse the repeating sequence.',
  ),
  cf706D: task(
    ['a', 'b'],
    'Begin with one zero. Array a gives commands and b corresponding values. Command 1 inserts a value, 2 removes one existing copy and 3 asks for the maximum XOR of b[i] with any stored value. Print the answers in order. At least one query occurs and the collection stays nonempty. There are at most 120 commands, with values from 0 to 1000000.',
    [
      [
        [1, 3, 2, 3],
        [7, 1, 7, 2],
      ],
      [[3], [0]],
    ],
    (i) => {
      const t = nums(i + 1, 1, 999)
      return [
        [...t.map(() => 1), 3, 2, 3],
        [...t, 42, t[0], 55],
      ]
    },
    (a, b) => {
      const m = [0],
        out: number[] = []
      a.forEach((x, j) => {
        if (x === 1) m.push(b[j])
        else if (x === 2) m.splice(m.indexOf(b[j]), 1)
        else out.push(Math.max(...m.map((v) => v ^ b[j])))
      })
      return show(out)
    },
    'A bitwise trie with multiplicities can prefer the opposite bit at each level.',
  ),
  cf546D: task(
    ['a'],
    'Two integers x and y satisfy 0 ≤ y ≤ x ≤ 10000. Count all prime factors of x! divided by y!, including repetitions. Print the count.',
    [[[5, 3]], [[7, 7]], [[2, 0]]],
    () => [nums(2, 0, 5000).sort((x, y) => y - x)],
    (a) => {
      let z = 0
      for (let j = a[1] + 1; j <= a[0]; j++) {
        let x = j
        for (let f = 2; f * f <= x; f++)
          while (x % f === 0) {
            x /= f
            z++
          }
        if (x > 1) z++
      }
      return z
    },
    'Precompute prime factor counts and subtract prefix sums for the two factorials.',
  ),
  cf1352E: task(
    ['a'],
    'An index qualifies when its value equals the sum of a contiguous block of at least two entries anywhere in a. Count all qualifying indices, including duplicate values. There are 1 to 140 positive entries from 1 to 150.',
    [[[1, 2, 3, 3, 6]], [[1, 1]]],
    (i) => [nums(n(i), 1, 80)],
    (a) => {
      const z = new Set<number>()
      for (let j = 0; j < a.length; j++) {
        let t = a[j]
        for (let h = j + 1; h < a.length; h++) z.add((t += a[h]))
      }
      return a.filter((x) => z.has(x)).length
    },
    'Collect all sums with at least two terms and then check every position.',
  ),
  cf1352F: task(
    ['a'],
    'The entries give counts of adjacent pairs containing zero, one or two ones, respectively. Print YES if a binary string can have exactly those counts and NO otherwise. A string of length one is permitted. Each count is 0 to 100.',
    [[[1, 0, 1]], [[2, 2, 2]], [[0, 0, 0]]],
    (i) => [[rand(0, 10), i % 3, rand(0, 10)]],
    (a) => yes(a[1] !== 0 || a[0] === 0 || a[2] === 0),
    'Transitions permit runs of both digits. Without a transition all characters must agree.',
  ),
  cf1360E: task(
    ['w'],
    'An n by n grid starts empty. A shot travels right from a row’s left edge or down from a column’s top edge. It occupies the last empty cell before another occupied cell or the boundary. Print YES if the target binary grid can be formed or NO otherwise. Ones are occupied and 1 ≤ n ≤ 18.',
    [[['10', '00']], [['11', '01']], [['1']]],
    (i) => [
      list(i + 1, (r) => (i % 2 ? '0'.repeat(i - r) + '1'.repeat(r + 1) : word(i + 1, '01'))),
    ],
    (w) =>
      yes(
        w.every(
          (s, r) =>
            r === w.length - 1 ||
            [...s].every(
              (x, c) => x === '0' || c === s.length - 1 || s[c + 1] === '1' || w[r + 1][c] === '1',
            ),
        ),
      ),
    'Every inner occupied cell needs a supporting neighbour below or to the right. Build from the far corner.',
  ),
  cf479C: task(
    ['a', 'b'],
    'Exam i may be taken on day a[i] or earlier day b[i]. Process exams in ascending a order, breaking ties by ascending b. Taken days must be nondecreasing. Print the earliest possible final day. There are 1 to 120 exams with 1 ≤ b[i] ≤ a[i] ≤ 1000.',
    [
      [
        [6, 4, 8],
        [1, 3, 7],
      ],
      [[8], [4]],
    ],
    (i) => {
      const a = nums(n(i), 1, 1000)
      return [a, a.map((x) => rand(1, x))]
    },
    (a, b) => {
      let d = 0
      for (const [x, y] of a.map((t, i) => [t, b[i]]).sort((l, r) => l[0] - r[0] || l[1] - r[1]))
        d = y >= d ? y : x
      return d
    },
    'Choose the earlier day whenever it respects the preceding choice.',
  ),
  cf1352G: task(
    ['k'],
    'Count permutations of 1 through k for which neighbouring entries always differ in absolute value by 2, 3 or 4. Count both orders of a reversal separately when different. Print the exact count. Here 1 ≤ k ≤ 11.',
    [[4], [3], [1]],
    () => [rand(1, 11)],
    (k) => {
      const dp = list(1 << k, () => list(k, () => 0))
      for (let j = 0; j < k; j++) dp[1 << j][j] = 1
      for (let mask = 1; mask < dp.length; mask++)
        for (let j = 0; j < k; j++)
          if (dp[mask][j])
            for (let h = 0; h < k; h++)
              if (!(mask & (1 << h)) && Math.abs(h - j) >= 2 && Math.abs(h - j) <= 4)
                dp[mask | (1 << h)][h] += dp[mask][j]
      return sum(dp.at(-1)!)
    },
    'Index a table by the used numbers and the last value, extending to legal unused neighbours.',
  ),
  cf1360F: task(
    ['w'],
    'Can one lowercase word differ in at most one position from each word of w? Print YES or NO. There are 1 to 20 equal-length lowercase words, each with 1 to 16 letters.',
    [[['abc', 'abb', 'aac']], [['aaa', 'bbb']]],
    (i) => {
      const t = word(i + 1)
      return [
        list(i + 2, () => {
          const j = rand(0, i)
          return i % 2 ? t.slice(0, j) + word(1) + t.slice(j + 1) : word(i + 1)
        }),
      ]
    },
    (w) => {
      const s = w[0]
      for (let j = 0; j < s.length; j++)
        for (const c of new Set(w.map((x) => x[j]))) {
          const t = s.slice(0, j) + c + s.slice(j + 1)
          if (w.every((x) => [...x].filter((v, h) => v !== t[h]).length <= 1)) return 'YES'
        }
      return 'NO'
    },
    'Enumerate every possible single-position change of the first word using letters observed in that column.',
  ),
}
