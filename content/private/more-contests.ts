import { list, nums, rand, shuffle, task, word } from './edition-format'
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0)
const asc = (a: number, b: number) => a - b
const len = (i: number) => 1 + i * i
function ranges(n: number, count: number) {
  return list(count, () => {
    const l = rand(1, n)
    return [l, rand(l, n)]
  }).flat()
}
export const moreContests = {
  cf4A: task(
    ['k'],
    'Can a fruit weighing k units be divided into exactly two positive even integer weights? Print YES or NO. The weight is 1 to 1000.',
    [[2], [14], [3], [4]],
    (i) => [rand(1, 1000 - i)],
    (k) => (k > 2 && k % 2 === 0 ? 'YES' : 'NO'),
    'Both parts must weigh at least two and their total must be even.',
  ),
  cf71A: task(
    ['s'],
    'If the lowercase word s is longer than ten letters, replace all characters between its endpoints with their count. Otherwise print the original word. The input length is 1 to 200.',
    [['development'], ['studio'], ['abcdefghij'], ['x']],
    (i) => [word(len(i))],
    (s) => (s.length <= 10 ? s : s[0] + (s.length - 2) + s.at(-1)),
    'Use the first and last characters with the length minus two between them.',
  ),
  cf50A: task(
    ['a'],
    'The two entries of a are the height and width of a rectangular board in cells. How many nonoverlapping 1 by 2 tiles can fit entirely inside, allowing rotation? Print the maximum. Dimensions are 1 to 1000.',
    [[[3, 5]], [[6, 2]], [[1, 1]], [[1, 11]]],
    (i) => [[rand(1, 500), i + 1]],
    (a) => Math.floor((a[0] * a[1]) / 2),
    'Cover pairs of cells in rows, then pair any leftover column vertically.',
  ),
  cf282A: task(
    ['w'],
    'Start X at zero. Execute the commands in w from left to right. ++X and X++ add one. --X and X-- subtract one. Print the ending value of X after 1 to 100 commands.',
    [[['++X', 'X--', '--X']], [['X++', '++X']], [['--X', '++X']]],
    (i) => [list(1 + 6 * i, () => ['++X', 'X++', '--X', 'X--'][rand(0, 3)])],
    (w) => sum(w.map((c) => (c[1] === '+' ? 1 : -1))),
    'The middle character determines the effect of every command.',
  ),
  cf112A: task(
    ['s', 'p'],
    'Compare s with p in alphabetical order, ignoring case. Print -1 if s comes first, 1 if p comes first or 0 if equal. Both words contain the same number of English letters, from 1 to 160.',
    [
      ['Ice', 'iCE'],
      ['owl', 'ape'],
      ['AB', 'zz'],
    ],
    (i) => {
      const s = word(i * 10 + 1, 'bCaD')
      return [s, i % 3 ? word(s.length, 'abcd') : s.toUpperCase()]
    },
    (s, p) => {
      const a = s.toLowerCase(),
        b = p.toLowerCase()
      return a < b ? -1 : a > b ? 1 : 0
    },
    'Normalise the case and locate the first position where the words differ.',
  ),
  cf339A: task(
    ['s'],
    'The token s is a sum of 1 to 100 single digits from 1 to 3 separated by plus signs. Rearrange its terms in nondecreasing order and print the expression including the plus signs.',
    [['3+1+2+1'], ['2'], ['1+1+1']],
    (i) => [list(i * 6 + 1, () => rand(1, 3)).join('+')],
    (s) => s.split('+').sort().join('+'),
    'Count or sort the digits, then join them with plus signs.',
  ),
  cf116A: task(
    ['a', 'b'],
    'The tram begins empty. At each stop i, a[i] passengers leave before b[i] board. Print the minimum capacity that holds everyone at all times. Arrays have equal lengths from 2 to 100. Counts are 0 to 200. Trips are valid and end empty.',
    [
      [
        [0, 1, 5],
        [4, 2, 0],
      ],
      [
        [0, 3],
        [3, 0],
      ],
      [
        [0, 0],
        [0, 0],
      ],
    ],
    (i) => {
      const a = [0],
        b = [rand(1, 10)]
      let n = b[0]
      for (let j = 0; j < i; j++) {
        const off = rand(0, n),
          on = rand(0, 10)
        a.push(off)
        b.push(on)
        n += on - off
      }
      return [
        [...a, n],
        [...b, 0],
      ]
    },
    (a, b) => {
      let n = 0
      return Math.max(...a.map((x, j) => (n += b[j] - x)))
    },
    'Track the number aboard after each stop. The maximum determines capacity.',
  ),
  cf344A: task(
    ['w'],
    'Each magnet in w has orientation 01 or 10. A group is a maximal run of equal orientations. Print the number of groups in this row of 1 to 100 magnets.',
    [[['10', '10', '01', '10']], [['01', '01']], [['01']]],
    (i) => [list(1 + 6 * i, () => (rand(0, 1) ? '01' : '10'))],
    (w) => w.filter((x, j) => x !== w[j - 1]).length,
    'The first magnet starts a group. Every change in orientation starts another.',
  ),
  cf617A: task(
    ['k'],
    'Starting at zero, move forward by any integer from 1 to 5 each turn. Print the fewest moves needed to reach k exactly. The destination is between 1 and 1000000.',
    [[16], [25], [1], [5]],
    (i) => [rand(1, 1000000 - i)],
    (k) => Math.ceil(k / 5),
    'Take as many full strides of five as possible, then one final partial stride if needed.',
  ),
  cf271A: task(
    ['k'],
    'Print the first year strictly after k whose four decimal digits are all different. The year k is between 1000 and 9000.',
    [[1987], [2013], [8999], [1000]],
    (i) => [rand(1000 + i, 9000)],
    (k) => {
      do {
        k++
      } while (new Set(String(k)).size < 4)
      return k
    },
    'Increment the year before checking how many distinct digits it contains.',
  ),
  cf363B: task(
    ['k', 'a'],
    'Find the k consecutive planks in a with minimum total height. Print their first 1-based starting index, choosing the leftmost on ties. Heights are 1 to 100 and 1 ≤ k ≤ n ≤ 200.',
    [
      [2, [3, 1, 2, 8]],
      [2, [1, 1, 1]],
      [1, [1]],
    ],
    (i) => [rand(1, len(i)), nums(len(i), 1, 100)],
    (k, a) => {
      let s = sum(a.slice(0, k)),
        best = s,
        index = 1
      for (let j = k; j < a.length; j++) {
        s += a[j] - a[j - k]
        if (s < best) {
          best = s
          index = j - k + 2
        }
      }
      return index
    },
    'Slide a window of k planks. Update the answer only for a strictly lower sum.',
  ),
  cf230A: task(
    ['k', 'a', 'b'],
    'Your initial strength is k. Defeat all dragons in any order. To defeat dragon i your strength must exceed a[i], then it increases by b[i]. Print YES if possible, otherwise NO. Both arrays have length 1 to 150. All values are 0 to 1000.',
    [
      [3, [5, 2], [0, 4]],
      [7, [7], [4]],
      [1, [0], [0]],
    ],
    (i) => [rand(1, 30), nums(i * 10 + 1, 1, 70), nums(i * 10 + 1, 0, 10)],
    (k, a, b) => {
      const order = list(a.length, (j) => j).sort((i, j) => a[i] - a[j])
      for (const j of order) {
        if (k <= a[j]) return 'NO'
        k += b[j]
      }
      return 'YES'
    },
    'Face the weakest remaining dragon first. Every reward is nonnegative.',
  ),
  cf706B: task(
    ['a', 'b'],
    'Shop prices are in a. For each budget in b, count shops where one drink costs at most the budget. Print the counts in budget order. Each array has 1 to 150 entries between 1 and 1000.',
    [
      [
        [2, 8, 2, 7],
        [1, 2, 8],
      ],
      [[5], [4, 5]],
      [[1, 2], [2]],
    ],
    (i) => [nums(10 * i + 1, 1, 100), nums(i + 1, 1, 120)],
    (a, b) => b.map((x) => a.filter((v) => v <= x).length).join(' '),
    'Sort prices once. The index of the first price above budget gives the count.',
  ),
  cf977C: task(
    ['k', 'a'],
    'Find the smallest positive integer x with exactly k entries of a at most x. Print -1 if no such x exists. The array has 1 to 200 positive integers up to 1000 and 0 ≤ k ≤ n.',
    [
      [2, [1, 4, 4, 7]],
      [2, [9, 3, 5]],
      [0, [2, 3]],
      [0, [1]],
      [1, [2]],
    ],
    (i) => [rand(0, len(i)), nums(len(i), 1, 20)],
    (k, a) => {
      const sorted = a.slice().sort(asc),
        x = k ? sorted[k - 1] : 1
      return k < a.length && sorted[k] <= x ? -1 : x
    },
    'Try the kth smallest value, or 1 when k is zero. Check whether the next entry also qualifies.',
  ),
  cf489C: task(
    ['a'],
    'The entries of a are the desired digit count and digit sum. Print the smallest and largest decimal numbers satisfying both. Disallow leading zeros except for zero itself. Print -1 -1 if impossible. Length is 1 to 25 and sum is 0 to 240.',
    [[[2, 10]], [[3, 1]], [[1, 0]], [[4, 0]], [[2, 22]]],
    (i) => [[i + 1, rand(0, 10 * (i + 1))]],
    (a) => {
      const [n, x] = a
      if (x > 9 * n || (!x && n > 1)) return '-1 -1'
      function build(min: boolean) {
        let s = x,
          out = ''
        for (let j = 0; j < n; j++) {
          const d = min ? Math.max(j === 0 && n > 1 ? 1 : 0, s - 9 * (n - j - 1)) : Math.min(9, s)
          out += d
          s -= d
        }
        return out
      }
      return build(true) + ' ' + build(false)
    },
    'Choose each digit greedily while leaving enough capacity in the remaining positions.',
  ),
  cf550A: task(
    ['s'],
    'Can s contain both AB and BA at positions that share no characters? They can appear in either order. Print YES or NO. The input is a string of 1 to 200 uppercase letters.',
    [['ABA'], ['BABAB'], ['A'], ['ABBA']],
    (i) => [word(len(i), 'ABC')],
    (s) => {
      const check = (x: string, y: string) =>
        s.indexOf(x) >= 0 && s.lastIndexOf(y) >= s.indexOf(x) + 2
      return check('AB', 'BA') || check('BA', 'AB') ? 'YES' : 'NO'
    },
    'For each ordering, take the earliest first pair and the latest second pair.',
  ),
  cf492B: task(
    ['k', 'a'],
    'Lamps at the integer positions a must illuminate the full street from 0 to k. All lamps have the same radius. Print the smallest radius with exactly one decimal place. There are 1 to 200 lamps in the street and 1 ≤ k ≤ 1000.',
    [
      [10, [1, 6, 9]],
      [8, [2, 4]],
      [9, [0, 9]],
      [1, [1]],
    ],
    (i) => {
      const k = rand(3, 1000)
      return [k, nums(len(i), 0, k)]
    },
    (k, a) => {
      const v = a.slice().sort(asc)
      let r = Math.max(v[0], k - v[v.length - 1])
      for (let j = 1; j < v.length; j++) r = Math.max(r, (v[j] - v[j - 1]) / 2)
      return r.toFixed(1)
    },
    'Cover the entire distance at either endpoint and half the gap between neighbouring lamps.',
  ),
  cf230B: task(
    ['a'],
    'For each integer in a print YES if it has exactly three positive divisors, otherwise NO. There are 1 to 100 entries between 1 and 1000000000.',
    [[[4, 9, 16, 1]], [[25, 100, 7]], [[49]]],
    (i) => [nums(2 * i + 1, 1, 3000).map((v, j) => (j % 2 ? v : v * v))],
    (a) =>
      a
        .map((x) => {
          const r = Math.sqrt(x)
          if (!Number.isInteger(r) || r < 2) return 'NO'
          for (let i = 2; i * i <= r; i++) if (r % i === 0) return 'NO'
          return 'YES'
        })
        .join(' '),
    'Exactly three divisors means the number must be the square of a prime.',
  ),
  cf313B: task(
    ['s', 'a'],
    'String s contains dots and hashes. Read a as consecutive pairs of 1-based inclusive indices l and r. For each range count equal adjacent pairs fully inside it, allowing overlap. There are 1 to 200 characters and 1 to 60 valid ranges with l ≤ r.',
    [
      ['..###.', [1, 6, 3, 5, 2, 2]],
      ['.#.#', [1, 4]],
      ['#', [1, 1]],
    ],
    (i) => {
      const s = word(len(i), '.#')
      return [s, ranges(s.length, i + 1)]
    },
    (s, a) => {
      const d = [0]
      for (let i = 1; i < s.length; i++) d.push(d[i - 1] + Number(s[i] === s[i - 1]))
      return list(a.length / 2, (j) => d[a[2 * j + 1] - 1] - d[a[2 * j] - 1]).join(' ')
    },
    'Prefix counts of equal neighbouring pairs let each query exclude pairs that cross its left edge.',
  ),
  cf545C: task(
    ['a', 'b'],
    'Trees stand at strictly increasing positions a, with corresponding heights b. Leave each tree standing or fell it left or right by its height. The occupied closed intervals, including standing points, must not touch. Print the maximum number felled. There are 1 to 100 trees. Positions and heights are 1 to 2000.',
    [
      [
        [1, 2, 4, 9],
        [1, 2, 2, 1],
      ],
      [
        [2, 3, 4],
        [4, 4, 4],
      ],
      [[3], [1]],
    ],
    (i) => {
      let x = 0
      return [nums(6 * i + 1, 1, 12).map((d) => (x += d)), nums(6 * i + 1, 1, 15)]
    },
    (a, b) => {
      let end = -Infinity,
        c = 0
      for (const [i, x] of a.entries()) {
        if (x - b[i] > end) {
          end = x
          c++
        } else if (x + b[i] < (a[i + 1] ?? Infinity)) {
          end = x + b[i]
          c++
        } else end = x
      }
      return c
    },
    'Prefer falling left whenever the previous occupied interval allows it. Otherwise fall right if the next trunk is clear.',
  ),
  cf580C: task(
    ['k', 'a', 'b'],
    'Array a marks tree vertices 1 through n with 1 for a cat and 0 otherwise. Root at 1. Array b gives the parent of each vertex from 2 through n in order. Count leaves whose path from the root never has more than k consecutive cats. Here 2 ≤ n ≤ 150, 0 ≤ k ≤ n and parents have smaller indices.',
    [
      [1, [1, 0, 1, 1, 0], [1, 1, 2, 3]],
      [0, [0, 1, 0], [1, 1]],
      [1, [1, 1], [1]],
    ],
    (i) => {
      const n = 2 + 9 * i
      return [rand(0, 3), nums(n, 0, 1), list(n - 1, (j) => rand(1, j + 1))]
    },
    (k, a, b) => {
      const parents = new Set(b)
      let count = 0
      for (let i = 0; i < a.length; i++) {
        if (parents.has(i + 1)) continue
        let streak = 0,
          worst = 0
        for (let j = i; j >= 0; j = j ? b[j - 1] - 1 : -1) {
          streak = a[j] ? streak + 1 : 0
          worst = Math.max(worst, streak)
        }
        if (worst <= k) count++
      }
      return count
    },
    'Traverse from the root and reset the current streak at each safe vertex. Stop exploring a path as soon as the limit is exceeded.',
  ),
  cf327A: task(
    ['a'],
    'Flip exactly one nonempty contiguous part of a binary array a, changing zeros to ones and ones to zeros. Print the maximum possible number of ones after the flip. There are 1 to 200 entries.',
    [[[1, 0, 0, 1]], [[1, 1, 1]], [[0]], [[1]]],
    (i) => [nums(len(i), 0, 1)],
    (a) => {
      let best = -Infinity,
        current = 0
      for (const v of a) {
        current = Math.max(current, 0) + (v ? -1 : 1)
        best = Math.max(best, current)
      }
      return sum(a) + best
    },
    'Assign +1 to a zero and -1 to a one. The best nonempty segment is the gain from the mandatory flip.',
  ),
  cf276C: task(
    ['a', 'b'],
    'Rearrange a once before answering all range sums. Read b as pairs of inclusive 1-based endpoints. Print the largest possible total of all range sums. There are 1 to 150 positive values up to 1000 and 1 to 60 valid ranges.',
    [
      [
        [2, 7, 4],
        [1, 2, 2, 3],
      ],
      [
        [4, 9],
        [1, 1],
      ],
      [[1], [1, 1]],
    ],
    (i) => [nums(i * 10 + 1, 1, 1000), ranges(i * 10 + 1, i + 1)],
    (a, b) => {
      const count = Array(a.length).fill(0)
      for (let j = 0; j < b.length; j += 2) for (let t = b[j] - 1; t < b[j + 1]; t++) count[t]++
      count.sort(asc)
      return sum(
        a
          .slice()
          .sort(asc)
          .map((v, i) => v * count[i]),
      )
    },
    'Use a difference array to count how often each position occurs. Place large values at the most frequent positions.',
  ),
  cf1360C: task(
    ['a'],
    'Can all values of a be paired so each pair has equal parity or differs by exactly one? Print YES or NO. The length is even from 2 to 150. Values are 1 to 100.',
    [[[2, 4, 6, 7]], [[2, 4, 6, 11]], [[9, 11]], [[1, 2]]],
    (i) => [nums(2 + 8 * i, 1, 100)],
    (a) => {
      const x = new Set(a)
      return a.filter((v) => v % 2).length % 2 === 0 || a.some((v) => x.has(v + 1)) ? 'YES' : 'NO'
    },
    'If both parity counts are odd, you must first remove a pair of consecutive values.',
  ),
  cf25C: task(
    ['a', 'b'],
    'Array a is a symmetric all-pairs shortest distance matrix in row order. Its length is n = v² for 2 to 12 cities. The diagonal is zero. Read b as 1-based triples (city, city, length) adding undirected roads permanently. After each addition print the sum of shortest distances over unordered pairs. There are 1 to 12 roads. Positive lengths and initial off-diagonal distances are at most 1000.',
    [
      [
        [0, 4, 8, 4, 0, 4, 8, 4, 0],
        [1, 3, 1, 2, 3, 2],
      ],
      [
        [0, 5, 5, 0],
        [1, 2, 7],
      ],
      [
        [0, 10, 10, 0],
        [1, 2, 4],
      ],
    ],
    (i) => {
      const v = 2 + (i % 11)
      return [
        list(v * v, (j) => Math.abs((j % v) - Math.floor(j / v)) * 10),
        list(1 + (i % 10), () => {
          const x = rand(1, v)
          return [x, (x % v) + 1, rand(1, 25)]
        }).flat(),
      ]
    },
    (a, b) => {
      const v = Math.sqrt(a.length)
      let d = list(v, (i) => a.slice(i * v, i * v + v))
      return list(b.length / 3, (t) => {
        const x = b[t * 3] - 1,
          y = b[t * 3 + 1] - 1,
          w = b[t * 3 + 2]
        d = d.map((r, i) =>
          r.map((z, j) => Math.min(z, d[i][x] + w + d[y][j], d[i][y] + w + d[x][j])),
        )
        return sum(d.map(sum)) / 2
      }).join(' ')
    },
    'A new shortest path either avoids the latest road or crosses it once in one of the two directions.',
  ),
  cf61E: task(
    ['a'],
    'Count triples of indices i < j < k in a whose values strictly decrease. All 1 to 250 values are distinct integers from 1 to 1000.',
    [[[5, 3, 1, 2]], [[9, 8, 7, 6]], [[1, 2]]],
    (i) => [shuffle(list(1 + 15 * i, (j) => j + 1))],
    (a) => {
      let count = 0
      for (let j = 1; j < a.length - 1; j++)
        count +=
          a.slice(0, j).filter((x) => x > a[j]).length *
          a.slice(j + 1).filter((x) => x < a[j]).length
      return count
    },
    'For each middle entry multiply the number of greater values on its left by the number of smaller values to its right.',
  ),
  cf448C: task(
    ['a'],
    'Unit-width planks with heights a stand side by side. A brush stroke covers either a vertical run on one plank or a continuous horizontal run at one height. Overpainting is allowed. Print the minimum strokes needed. There are 1 to 150 positive heights up to 200.',
    [[[2, 2, 1, 2, 1]], [[8, 8, 8]], [[1, 1, 1]], [[20]]],
    (i) => [nums(1 + 10 * i, 1, 16)],
    (a) => {
      function cost(v: number[], h: number): number {
        if (!v.length) return 0
        const m = Math.min(...v)
        let start = 0,
          s = m - h
        for (let i = 0; i <= v.length; i++)
          if (i === v.length || v[i] === m) {
            s += cost(v.slice(start, i), m)
            start = i + 1
          }
        return Math.min(v.length, s)
      }
      return cost(a, 0)
    },
    'Compare painting every plank vertically with painting across the shared height then solving each taller section.',
  ),
  cf118D: task(
    ['a'],
    'The four entries of a give the number of red pieces, number of blue pieces, maximum red run and maximum blue run. Count distinct rows using every piece without exceeding either limit. Print the answer modulo 100000000. Both counts are 1 to 40 and both limits are 1 to 10.',
    [[[2, 1, 1, 2]], [[2, 2, 2, 2]], [[5, 1, 1, 1]]],
    (i) => [[i + 1, rand(1, 30), rand(1, 8), rand(1, 8)]],
    (a) => {
      const [r, b, x, y] = a,
        mod = 100000000
      const red = list(r + 1, () => Array(b + 1).fill(0)),
        blue = list(r + 1, () => Array(b + 1).fill(0))
      red[0][0] = blue[0][0] = 1
      for (let i = 0; i <= r; i++)
        for (let j = 0; j <= b; j++) {
          for (let k = 1; k <= Math.min(i, x); k++) red[i][j] = (red[i][j] + blue[i - k][j]) % mod
          for (let k = 1; k <= Math.min(j, y); k++) blue[i][j] = (blue[i][j] + red[i][j - k]) % mod
        }
      return (red[r][b] + blue[r][b]) % mod
    },
    'Classify rows by their final colour and the length of their last run.',
  ),
  cf474F: task(
    ['a', 'b'],
    'Read b as pairs of 1-based inclusive endpoints in a. For each range count entries whose value does not divide every value in that range. There are 1 to 180 positive integers up to 1000 and 1 to 50 valid ranges.',
    [
      [
        [2, 4, 6, 3],
        [1, 3, 2, 4],
      ],
      [
        [4, 4],
        [1, 2],
      ],
      [
        [6, 10],
        [1, 2],
      ],
    ],
    (i) => [nums(10 * i + 1, 1, 30), ranges(10 * i + 1, i + 1)],
    (a, b) =>
      list(b.length / 2, (i) => {
        const v = a.slice(b[2 * i] - 1, b[2 * i + 1]),
          min = Math.min(...v)
        return v.every((x) => x % min === 0) ? v.filter((x) => x !== min).length : v.length
      }).join(' '),
    'Only the minimum can divide every entry. If it divides them all, exclude every copy of it.',
  ),
  cf466C: task(
    ['a'],
    'Count ways to divide a into exactly three consecutive nonempty segments with equal sums. Different cut positions count separately. There are 1 to 250 integers between -1000 and 1000.',
    [[[1, 2, 3, 0, 3]], [[0, 0, 0, 0]], [[1, 2]], [[1, 1, 1]]],
    (i) => [nums(1 + 15 * i, -3, 3)],
    (a) => {
      const t = sum(a) / 3
      if (!Number.isInteger(t)) return 0
      let s = 0,
        n = 0,
        ans = 0
      for (let j = 0; j < a.length - 1; j++) {
        s += a[j]
        if (s === 2 * t) ans += n
        if (s === t) n++
      }
      return ans
    },
    'At each possible second cut count earlier prefixes equal to one third of the total. Test the second cut first when the total is zero.',
  ),
  cf414B: task(
    ['a'],
    'The two entries of a are a limit and a sequence length. Count sequences of that length using positive numbers up to the limit, where each number divides the next. Repetition is allowed. Print the count modulo 1000000007. The limit is 1 to 150 and the length is 1 to 50.',
    [[[3, 2]], [[2, 3]], [[1, 10]]],
    (i) => [[rand(1, 150), i + 1]],
    (a) => {
      const [n, k] = a
      let d = Array(n + 1).fill(1)
      d[0] = 0
      for (let t = 1; t < k; t++) {
        const r = Array(n + 1).fill(0)
        for (let j = 1; j <= n; j++)
          for (let x = j; x <= n; x += j) r[x] = (r[x] + d[j]) % 1000000007
        d = r
      }
      return sum(d) % 1000000007
    },
    'For each possible final value distribute its count to all multiples when extending the sequence.',
  ),
  cf459D: task(
    ['a'],
    'For each i let L[i] count occurrences of a[i] from the start through i. Let R[i] count occurrences from i through the end. Count index pairs i < j with L[i] > R[j]. There are 1 to 240 integers from 1 to 100.',
    [[[1, 2, 1, 2]], [[3, 3, 3, 3]], [[1, 2, 3]], [[1]]],
    (i) => [nums(i * 15 + 1, 1, 9)],
    (a) => {
      const counts = (v: number[]) => {
        const m = new Map<number, number>()
        return v.map((x) => {
          const n = (m.get(x) ?? 0) + 1
          m.set(x, n)
          return n
        })
      }
      const r = counts(a.slice().reverse()).reverse()
      return sum(counts(a).map((x, j) => r.slice(j + 1).filter((y) => y < x).length))
    },
    'Compute occurrence numbers from both ends. Scan suffix frequencies with a Fenwick tree to count smaller right values.',
  ),
  cf431C: task(
    ['a'],
    'The entries of a are a target, largest step k and required threshold d. Count ordered sequences of steps from 1 to k summing to the target, with at least one step of size d or greater. Print modulo 1000000007. The target is 1 to 150 and 1 ≤ d ≤ k ≤ 50.',
    [[[4, 2, 2]], [[3, 3, 3]], [[3, 2, 1]]],
    (i) => {
      const k = rand(1, 25)
      return [[i * 10 + 1, k, rand(1, k)]]
    },
    (a) => {
      const [n, k, d] = a,
        mod = 1000000007
      function ways(cap: number) {
        const v = [1]
        for (let j = 1; j <= n; j++) v.push(sum(v.slice(Math.max(0, j - cap))) % mod)
        return v[n]
      }
      return (ways(k) - ways(d - 1) + mod) % mod
    },
    'Count unrestricted sequences and subtract those using only steps smaller than d.',
  ),
  cf427C: task(
    ['a', 'b'],
    'Vertex costs for a directed network numbered 1 through n are in a. Read b as ordered pairs of endpoints of directed edges. Each strongly connected component must have one checkpoint. Print the minimum total cost and the number of ways to attain it modulo 1000000007. There are 1 to 40 vertices, 0 to 120 edges and costs from 1 to 100.',
    [
      [
        [2, 2, 3],
        [1, 2, 2, 1, 2, 3],
      ],
      [
        [5, 1],
        [1, 2, 2, 1],
      ],
      [[8], []],
    ],
    (i) => {
      const n = 2 + 2 * i
      return [
        nums(n, 1, 8),
        list(2 * n, () => {
          const x = rand(1, n)
          return [x, ((x - 1 + rand(1, n - 1)) % n) + 1]
        }).flat(),
      ]
    },
    (a, b) => {
      const n = a.length,
        d = list(n, (i) => list(n, (j) => i === j))
      for (let j = 0; j < b.length; j += 2) d[b[j] - 1][b[j + 1] - 1] = true
      for (let k = 0; k < n; k++)
        for (let i = 0; i < n; i++) if (d[i][k]) for (let j = 0; j < n; j++) d[i][j] ||= d[k][j]
      let cost = 0,
        count = 1
      const visited = new Set<number>()
      for (let i = 0; i < n; i++)
        if (!visited.has(i)) {
          const group = a.filter((_, j) => {
            if (d[i][j] && d[j][i]) {
              visited.add(j)
              return true
            }
            return false
          })
          const min = Math.min(...group)
          cost += min
          count = (count * group.filter((x) => x === min).length) % 1000000007
        }
      return cost + ' ' + count
    },
    'Group vertices that reach each other. Sum component minima and multiply their frequencies.',
  ),
  cf467C: task(
    ['k', 'a', 'b'],
    'Select exactly k nonoverlapping consecutive blocks from a. Each block has the same length, the only entry of b. Maximise the sum of the selected entries. Print that sum. There are 1 to 150 nonnegative values up to 1000. Both k and block length are positive and their product fits in n.',
    [
      [2, [4, 5, 1, 3, 6], [2]],
      [1, [4, 7, 5], [2]],
      [2, [1, 2], [1]],
    ],
    (i) => {
      const n = 5 + 9 * i,
        m = rand(1, 5)
      return [rand(1, Math.floor(n / m)), nums(n, 0, 1000), [m]]
    },
    (k, a, b) => {
      const m = b[0],
        n = a.length,
        p = [0]
      for (const v of a) p.push(p.at(-1)! + v)
      let d = Array(n + 1).fill(0)
      for (let t = 1; t <= k; t++) {
        const r = Array(n + 1).fill(-Infinity)
        for (let j = t * m; j <= n; j++) r[j] = Math.max(r[j - 1], d[j - m] + p[j] - p[j - m])
        d = r
      }
      return d[n]
    },
    'For each prefix skip its last entry or take the last block and combine with the best shorter prefix.',
  ),
  cf607B: task(
    ['a'],
    'In one move delete any nonempty contiguous palindrome from a. The remaining entries close up immediately. Print the minimum moves to remove every entry. There are 1 to 45 numbers from 1 to 100.',
    [[[1, 2, 1, 3]], [[1, 2, 3, 2, 1]], [[1]], [[2, 2, 1, 1]]],
    (i) => [nums(3 * i + 1, 1, 5)],
    (a) => {
      const n = a.length,
        d = list(n, () => Array(n).fill(0))
      for (let l = n - 1; l >= 0; l--) {
        d[l][l] = 1
        for (let r = l + 1; r < n; r++) {
          d[l][r] = a[l] === a[r] ? Math.max(1, d[l + 1][r - 1]) : n
          for (let j = l; j < r; j++) d[l][r] = Math.min(d[l][r], d[l][j] + d[j + 1][r])
        }
      }
      return d[0][n - 1]
    },
    'Use interval DP. Split at every boundary or, for equal ends, include them in the last removal of the interior.',
  ),
}
