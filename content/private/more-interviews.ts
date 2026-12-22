import { list, nums, rand, shuffle, task, word } from './edition-format'
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0)
const asc = (a: number, b: number) => a - b
const len = (i: number) => 1 + i * i
const text = (i: number) => word(len(i), 'abcdef')
function roman(k: number) {
  const parts: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ]
  let out = ''
  for (const [d, s] of parts)
    while (k >= d) {
      out += s
      k -= d
    }
  return out
}
export const moreInterviews = {
  lc217: task(
    ['a'],
    'Does any integer appear more than once in a? Print YES or NO. There are 1 to 200 values in the range -500 to 500.',
    [[[9, 3, 6, 9]], [[2, -3, 3]], [[0]], [[4, 4]]],
    (i) => [nums(len(i), -200, 200)],
    (a) => (new Set(a).size < a.length ? 'YES' : 'NO'),
    'Compare the number of distinct keys with the length of the list.',
  ),
  lc242: task(
    ['s', 'p'],
    'Can rearranging all letters of s produce p? Print YES or NO. Each word has 1 to 200 lowercase English letters.',
    [
      ['arc', 'car'],
      ['pep', 'pee'],
      ['xy', 'xyz'],
      ['t', 't'],
    ],
    (i) => {
      const s = text(i)
      return [s, i % 2 ? word(s.length) : shuffle([...s]).join('')]
    },
    (s, p) => ([...s].sort().join('') === [...p].sort().join('') ? 'YES' : 'NO'),
    'Count the copies of each letter in both words.',
  ),
  lc268: task(
    ['a'],
    'The n distinct entries of a come from 0 through n inclusive. Print the one absent number. The length is 1 to 200.',
    [[[4, 2, 0, 1]], [[1]], [[0]], [[0, 1, 2]]],
    (i) => {
      const a = shuffle(list(len(i) + 1, (j) => j))
      return [a.slice(1)]
    },
    (a) => (a.length * (a.length + 1)) / 2 - sum(a),
    'Subtract the observed sum from the sum of the full range.',
  ),
  lc70: task(
    ['k'],
    'A staircase is k steps high. Take one or two steps per move. Count ordered ways to reach the top exactly. The height is 1 to 40.',
    [[4], [7], [1], [2], [40]],
    (i) => [rand(1, 40 - i)],
    (k) => {
      let x = 1,
        y = 1
      for (let j = 1; j < k; j++) [x, y] = [y, x + y]
      return y
    },
    'Classify each route by the size of its last move.',
  ),
  lc14: task(
    ['w'],
    'Print the longest starting string shared by every word in w, or -1 if the first letters differ. Each of the 1 to 30 lowercase words has 1 to 40 letters.',
    [[['flame', 'flask', 'flash']], [['rain', 'sun']], [['one']], [['tap', 'tape']]],
    (i) => {
      const p = word(i % 6)
      return [list(i + 2, () => p + word(rand(1, 25)))]
    },
    (w) => {
      let p = w[0]
      for (const x of w) while (!x.startsWith(p)) p = p.slice(0, -1)
      return p || '-1'
    },
    'Start with one complete word and shorten the prefix until every word starts with it.',
  ),
  lc125: task(
    ['s'],
    'Remove punctuation from s and ignore letter case. Print YES if the remaining sequence reads the same backwards, otherwise NO. The token has 1 to 400 ASCII letters, digits or punctuation. An empty remainder is valid.',
    [['R_a-Dar'], ['Ab9a'], ['!'], ['a1a']],
    (i) => {
      const s = word(len(i), 'abc1BC_!')
      return [i % 2 ? s : s + [...s].reverse().join('')]
    },
    (s) => {
      const v = s.toLowerCase().replace(/[^a-z0-9]/g, '')
      return v === [...v].reverse().join('') ? 'YES' : 'NO'
    },
    'Move inward from each end, skipping punctuation and comparing normalised characters.',
  ),
  lc169: task(
    ['a'],
    'One value occurs in more than half of a. Print that value. The array contains 1 to 200 entries from -100 to 100.',
    [[[3, 1, 3, 3, 0]], [[-4, -4, 6]], [[0]]],
    (i) => {
      const n = len(i),
        m = (n >> 1) + 1
      return [shuffle([...Array(m).fill(rand(-50, 50)), ...nums(n - m)])]
    },
    (a) => {
      let count = 0,
        candidate = 0
      for (const v of a) {
        if (!count) candidate = v
        count += candidate === v ? 1 : -1
      }
      return candidate
    },
    'Cancel pairs of unequal entries. A strict majority must survive.',
  ),
  lc338: task(
    ['k'],
    'For every integer from 0 through k, in order, print the number of ones in its binary representation. The limit k is 0 to 200.',
    [[4], [1], [0], [8]],
    (i) => [rand(i, 200)],
    (k) => list(k + 1, (x) => x.toString(2).split('1').length - 1).join(' '),
    'Halving removes the final bit. Reuse the smaller answer and add the discarded bit.',
  ),
  lc35: task(
    ['k', 'a'],
    'Find the first zero-based position at which k could be inserted in the strictly increasing list a without breaking order. Use the existing index if present. There are 1 to 200 numbers. All integers lie between -500 and 500.',
    [
      [3, [1, 2, 5, 9]],
      [8, [2, 8, 9]],
      [-9, [-1, 0]],
      [12, [7]],
    ],
    (i) => [rand(-100, 100), [...new Set(nums(len(i), -100, 100))].sort(asc)],
    (k, a) => a.filter((x) => x < k).length,
    'Binary search for the first entry at least k. If all are smaller, use n.',
  ),
  lc387: task(
    ['s'],
    'Find the first letter in s that occurs exactly once. Print its zero-based position or -1 if no such letter exists. The word contains 1 to 200 lowercase letters.',
    [['doodle'], ['papa'], ['a'], ['ttggb']],
    (i) => [text(i) + (i % 2 ? 'z' : '')],
    (s) => [...s].findIndex((c) => s.indexOf(c) === s.lastIndexOf(c)),
    'Build frequencies, then scan the original order for the first count of one.',
  ),
  lc202: task(
    ['k'],
    'Replace k by the sum of the squares of its decimal digits, repeatedly. Print YES if the process reaches 1 and NO if it enters another cycle. The initial k is 1 to 1000000.',
    [[19], [2], [1], [100]],
    (i) => [rand(1, 1000000 - i)],
    (k) => {
      const seen = new Set<number>()
      while (!seen.has(k) && k !== 1) {
        seen.add(k)
        k = sum([...String(k)].map((d) => Number(d) ** 2))
      }
      return k === 1 ? 'YES' : 'NO'
    },
    'A repeated state means that all subsequent values will also repeat.',
  ),
  lc13: task(
    ['s'],
    'Convert a canonical uppercase Roman numeral s to decimal. I, V, X, L, C, D and M stand for 1, 5, 10, 50, 100, 500 and 1000. A smaller symbol just before a larger one subtracts its value. The result is 1 to 3999.',
    [['XLII'], ['MCMIV'], ['III'], ['CDXCIX']],
    (i) => [roman(rand(1, 3999 - i))],
    (s) => {
      const vals = [1, 5, 10, 50, 100, 500, 1000],
        v = [...s].map((c) => vals['IVXLCDM'.indexOf(c)])
      return sum(v.map((x, i) => (x < v[i + 1] ? -x : x)))
    },
    'Inspect the next symbol before choosing whether to add or subtract the current value.',
  ),
  lc11: task(
    ['a'],
    'At horizontal position i stands a wall of height a[i]. Pick two walls i < j. Print the maximum of (j-i) times the shorter height. There are 2 to 200 heights from 0 to 1000.',
    [[[2, 8, 1, 5]], [[3, 1, 4]], [[0, 4]], [[8, 8, 8]]],
    (i) => [nums(Math.max(2, len(i)), 0, 100)],
    (a) => {
      let l = 0,
        r = a.length - 1,
        best = 0
      while (l < r) {
        best = Math.max(best, (r - l) * Math.min(a[l], a[r]))
        if (a[l] <= a[r]) l++
        else r--
      }
      return best
    },
    'Moving only the taller wall cannot improve the current area. Move the shorter one.',
  ),
  lc15: task(
    ['a'],
    'Count distinct value triples whose sum is zero. Use three different indices. Different orderings of the same values count once. There are 3 to 200 integers in a between -100 and 100.',
    [[[-2, 0, 2, -1, 1, 2]], [[0, 0, 0, 0]], [[2, 2, 1]], [[-1, -1, 2]]],
    (i) => [nums(len(i) + 2, -25, 25)],
    (a) => {
      const v = a.slice().sort(asc)
      let n = 0
      for (let i = 0; i < v.length - 2; i++) {
        if (i && v[i] === v[i - 1]) continue
        let l = i + 1,
          r = v.length - 1
        while (l < r) {
          const x = v[i] + v[l] + v[r]
          if (x < 0) l++
          else if (x > 0) r--
          else {
            n++
            const old = v[l]
            while (l < r && v[l] === old) l++
            r--
          }
        }
      }
      return n
    },
    'Sort the values and fix each distinct first value. Use two pointers for the remaining pair and skip duplicates.',
  ),
  lc33: task(
    ['k', 'a'],
    'A strictly increasing array was rotated by some number of places. Print the zero-based position of k in the resulting array a, or -1 if absent. Aim for logarithmic time. There are 1 to 200 values, and all numbers are between -1000 and 1000.',
    [
      [2, [6, 9, 1, 2, 3]],
      [7, [4, 5, 1]],
      [2, [2]],
      [1, [1, 2, 3]],
    ],
    (i) => {
      const v = [...new Set(nums(len(i), -150, 150))].sort(asc),
        j = rand(0, v.length - 1)
      return [i % 2 ? 500 : v[rand(0, v.length - 1)], [...v.slice(j), ...v.slice(0, j)]]
    },
    (k, a) => a.indexOf(k),
    'One side of each binary search split is sorted. Use its endpoints to choose a side.',
  ),
  lc55: task(
    ['a'],
    'Starting at index 0, jump forward at most a[i] places from index i. Print YES if the last index is reachable and NO otherwise. There are 1 to 200 entries from 0 to 100.',
    [[[2, 0, 2, 0, 1]], [[1, 0, 4]], [[0]], [[3, 0, 0, 0]]],
    (i) => [nums(len(i), 0, i % 2 ? 2 : 6)],
    (a) => {
      let end = 0
      for (let j = 0; j <= end && j < a.length; j++) end = Math.max(end, j + a[j])
      return end >= a.length - 1 ? 'YES' : 'NO'
    },
    'Maintain the furthest reachable position and stop when the next index is beyond it.',
  ),
  lc62: task(
    ['a'],
    'The two entries of a are the numbers of rows and columns in a grid. Starting in the top left cell, move only one cell right or down. Count paths to the bottom right cell. Both dimensions are 1 to 16.',
    [[[3, 4]], [[1, 8]], [[1, 1]], [[16, 16]]],
    (i) => [[rand(1, 16), i + 1]],
    (a) => {
      const d = Array(a[1]).fill(1)
      for (let r = 1; r < a[0]; r++) for (let c = 1; c < a[1]; c++) d[c] += d[c - 1]
      return d.at(-1)
    },
    'Each interior cell receives all paths from above and from the left.',
  ),
  lc72: task(
    ['s', 'p'],
    'Turn s into p using the fewest single-letter insertions, deletions or replacements. Print the number of edits. Each word has 1 to 150 lowercase English letters.',
    [
      ['garden', 'guard'],
      ['boat', 'boat'],
      ['x', 'xyz'],
      ['abcd', 'z'],
    ],
    (i) => [word(i * 9 + 1), word(i * 6 + 2)],
    (s, p) => {
      let d = list(p.length + 1, (i) => i)
      for (const [i, c] of [...s].entries()) {
        const r = [i + 1]
        for (let j = 1; j <= p.length; j++)
          r.push(Math.min(1 + d[j], 1 + r[j - 1], d[j - 1] + Number(c !== p[j - 1])))
        d = r
      }
      return d[p.length]
    },
    'For each pair of prefixes try removing a letter, inserting one or aligning the final two letters.',
  ),
  lc198: task(
    ['a'],
    'Choose nonadjacent houses in a straight street. Each house i holds a[i] coins. Print the greatest total you can take. There are 1 to 200 amounts between 0 and 1000.',
    [[[2, 5, 8, 1, 4]], [[4, 4, 9]], [[0]], [[0, 8, 0, 7]]],
    (i) => [nums(len(i), 0, 100)],
    (a) => {
      let prev = 0,
        best = 0
      for (const x of a) [prev, best] = [best, Math.max(best, prev + x)]
      return best
    },
    'Compare the best total that skips this house with taking it after skipping its neighbour.',
  ),
  lc215: task(
    ['k', 'a'],
    'Print the kth largest entry of a, counting duplicates as separate positions. The rank is 1-based. There are 1 to 200 integers from -1000 to 1000 and k is at most n.',
    [
      [2, [4, 1, 6, 6, 3]],
      [3, [-4, -1, -7]],
      [1, [8]],
    ],
    (i) => [rand(1, len(i)), nums(len(i))],
    (k, a) => a.slice().sort(asc)[a.length - k],
    'A min-heap of size k keeps the largest k values. Its minimum is the answer.',
  ),
  lc238: task(
    ['a'],
    'For every index i of a, print the product of all entries except a[i]. Keep the original index order. Try to avoid division. There are 2 to 16 values between -3 and 3.',
    [[[2, 3, -1]], [[0, 4, 7]], [[0, 0]], [[3, 3]]],
    (i) => [nums(i + 2, -3, 3)],
    (a) => {
      const out: number[] = []
      let m = 1
      for (const x of a) {
        out.push(m)
        m *= x
      }
      m = 1
      for (let j = a.length - 1; j >= 0; j--) {
        out[j] *= m
        m *= a[j]
      }
      return out.join(' ')
    },
    'Multiply the prefix strictly before each index by the suffix strictly after it.',
  ),
  lc560: task(
    ['k', 'a'],
    'Count nonempty contiguous intervals of a whose elements sum to k. Different endpoints count separately. There are 1 to 200 entries. All integers lie between -100 and 100.',
    [
      [3, [1, 2, 1, 2]],
      [0, [0, 0, 0]],
      [-2, [-2, 1, -1]],
      [1, [2]],
    ],
    (i) => [rand(-8, 8), nums(len(i), -4, 4)],
    (k, a) => {
      const seen = new Map([[0, 1]])
      let total = 0,
        count = 0
      for (const x of a) {
        total += x
        count += seen.get(total - k) ?? 0
        seen.set(total, 1 + (seen.get(total) ?? 0))
      }
      return count
    },
    'Count earlier prefix sums equal to the current prefix minus k. Include the empty prefix.',
  ),
  lc739: task(
    ['a'],
    'For every daily temperature in a, print the number of days until the next strictly warmer day. Print 0 if no later day is warmer. There are 1 to 200 temperatures from 0 to 100.',
    [[[4, 6, 5, 6, 9]], [[7, 7, 5]], [[1]]],
    (i) => [nums(len(i), 0, 100)],
    (a) => {
      const stack: number[] = [],
        d = Array(a.length).fill(0)
      for (const [i, x] of a.entries()) {
        while (stack.length && a[stack.at(-1)!] < x) {
          const j = stack.pop()!
          d[j] = i - j
        }
        stack.push(i)
      }
      return d.join(' ')
    },
    'A stack stores the indices waiting for warmer days. Pop all cooler entries when a warmer day arrives.',
  ),
  lc1143: task(
    ['s', 'p'],
    'Find the maximum length of a word obtainable from both s and p by deleting letters without reordering the rest. Each word contains 1 to 150 lowercase English letters.',
    [
      ['orbit', 'robot'],
      ['abc', 'xyz'],
      ['a', 'a'],
      ['aaaa', 'aa'],
    ],
    (i) => [word(1 + 9 * i), word(2 + 6 * i)],
    (s, p) => {
      let d = Array(p.length + 1).fill(0)
      for (const c of s) {
        const row = [0]
        for (let j = 1; j <= p.length; j++)
          row.push(c === p[j - 1] ? d[j - 1] + 1 : Math.max(d[j], row[j - 1]))
        d = row
      }
      return d[p.length]
    },
    'Align equal final letters. For a mismatch try dropping the final letter of either prefix.',
  ),
  lc10: task(
    ['s', 'p'],
    'Print YES if the entire lowercase word s matches pattern p and NO otherwise. A dot matches one letter. A star following a letter or dot repeats it zero or more times. Stars never start the pattern or touch another star. Both lengths are 1 to 150.',
    [
      ['abba', 'ab*a'],
      ['abc', 'a.c*d'],
      ['a', 'b*a'],
      ['abc', '.*'],
      ['ab', 'a*'],
    ],
    (i) => {
      const s = word(1 + i * 5)
      return [
        s,
        i % 2 ? s[0] + '.*' : list(i + 1, () => word(1, 'ab.') + (rand(0, 1) ? '*' : '')).join(''),
      ]
    },
    (s, p) => {
      let d = list(s.length + 1, (i) => i === 0)
      for (let j = 0; j < p.length; j++) {
        const c = p[j],
          star = p[j + 1] === '*'
        if (star) j++
        const r = [star && d[0]]
        for (let t = 1; t <= s.length; t++) {
          const hit = c === '.' || c === s[t - 1]
          r.push(star ? d[t] || (hit && r[t - 1]) : hit && d[t - 1])
        }
        d = r
      }
      return d[s.length] ? 'YES' : 'NO'
    },
    'Process one pattern token at a time. A repeated token either matches zero copies or extends a previous match.',
  ),
  lc41: task(
    ['a'],
    'Print the smallest strictly positive integer missing from the unsorted array a. Aim for linear time and constant extra space. There are 1 to 200 entries between -500 and 500.',
    [[[3, 1, -2, 4]], [[0, 2, 2]], [[1, 2, 3]], [[1]]],
    (i) => [shuffle([...list(i * 3, (j) => j + 1), ...nums(len(i), -25, 70)])],
    (a) => {
      const set = new Set(a)
      let v = 1
      while (set.has(v)) v++
      return v
    },
    'The answer is at most n+1. Place each in-range value x at index x-1, ignoring duplicates.',
  ),
  lc85: task(
    ['w'],
    'A binary matrix is given as equal length strings in w. Print the largest area of a rectangle of ones made of consecutive rows and columns. Print 0 for an all-zero matrix. Both dimensions are 1 to 24.',
    [[['1011', '1111', '0111']], [['00', '00']], [['1']], [['101']]],
    (i) => {
      const width = rand(1, 24)
      return [list(2 * i + 1, () => word(width, '011'))]
    },
    (w) => {
      let best = 0
      const h = Array(w[0].length).fill(0)
      for (const row of w) {
        for (let j = 0; j < h.length; j++) {
          h[j] = row[j] === '0' ? 0 : h[j] + 1
          let v = h[j]
          for (let l = j; l >= 0; l--) {
            v = Math.min(v, h[l])
            best = Math.max(best, v * (j - l + 1))
          }
        }
      }
      return best
    },
    'Treat each row as the base of a histogram of consecutive ones above it. Solve each histogram with a stack.',
  ),
  lc115: task(
    ['s', 'p'],
    'Count ways to delete letters from s to obtain p. Different retained index sets count separately. Both words contain 1 to 35 lowercase letters. Use a 64-bit answer.',
    [
      ['banana', 'ban'],
      ['aaaa', 'aa'],
      ['a', 'bb'],
      ['zz', 'zz'],
    ],
    (i) => [word(2 * i + 1, 'abc'), word(1 + Math.floor(i / 2), 'abc')],
    (s, p) => {
      const dp = Array(p.length + 1).fill(0)
      dp[0] = 1
      for (const c of s) for (let j = p.length; j > 0; j--) if (c === p[j - 1]) dp[j] += dp[j - 1]
      return dp[p.length]
    },
    'Count matched prefixes of the target. Update lengths in reverse so a letter cannot be used twice.',
  ),
  lc135: task(
    ['a'],
    'Students stand in a row with scores a. Give everyone at least one sweet. A student scoring higher than a neighbour must receive more sweets than that neighbour. Print the minimum total. There are 1 to 200 scores from 0 to 100.',
    [[[1, 0, 2]], [[4, 4, 1]], [[8]], [[1, 2, 3, 1]]],
    (i) => [nums(len(i), 0, 12)],
    (a) => {
      const b = a.map(() => 1)
      for (let i = 1; i < a.length; i++) if (a[i] > a[i - 1]) b[i] = b[i - 1] + 1
      for (let i = a.length - 2; i >= 0; i--)
        if (a[i] > a[i + 1]) b[i] = Math.max(b[i], b[i + 1] + 1)
      return sum(b)
    },
    'Meet each left constraint in a forward scan and each right constraint in a backward scan.',
  ),
  lc312: task(
    ['a'],
    'Remove every balloon in a, one at a time. Each removal earns its value times the two nearest remaining values on either side. Use 1 for a missing neighbour. Maximise the total. There are 1 to 35 values from 0 to 20.',
    [[[2, 3]], [[3, 1, 5]], [[0]], [[1, 1, 1]]],
    (i) => [nums(i * 2 + 1, 0, 12)],
    (a) => {
      const v = [1, ...a, 1],
        n = v.length,
        d = list(n, () => Array(n).fill(0))
      for (let l = n - 3; l >= 0; l--)
        for (let r = l + 2; r < n; r++)
          for (let j = l + 1; j < r; j++)
            d[l][r] = Math.max(d[l][r], d[l][j] + d[j][r] + v[l] * v[j] * v[r])
      return d[0][n - 1]
    },
    'Choose the last balloon removed inside an interval. The two outer neighbours then have fixed values.',
  ),
  lc354: task(
    ['a', 'b'],
    'Envelope i has width a[i] and height b[i]. Nest envelopes in any order, with both dimensions strictly increasing. Rotation is forbidden. Print the longest chain. Both arrays have the same length from 1 to 160 and dimensions are 1 to 100.',
    [
      [
        [5, 6, 6, 2],
        [4, 4, 7, 3],
      ],
      [
        [3, 3, 3],
        [2, 3, 4],
      ],
      [[1], [1]],
    ],
    (i) => [nums(i * 10 + 1, 1, 20), nums(i * 10 + 1, 1, 20)],
    (a, b) => {
      const order = list(a.length, (i) => i).sort((x, y) => a[x] - a[y])
      const d = a.map(() => 1)
      for (const i of order)
        for (const j of order) if (a[j] < a[i] && b[j] < b[i]) d[i] = Math.max(d[i], 1 + d[j])
      return Math.max(...d)
    },
    'Sort widths ascending and equal widths by descending height, then find a strictly increasing sequence of heights.',
  ),
  lc410: task(
    ['k', 'a'],
    'Partition a into exactly k nonempty contiguous parts. Minimise the largest part sum and print it. The 1 to 200 entries are from 0 to 1000 and 1 ≤ k ≤ n.',
    [
      [2, [3, 4, 9, 1]],
      [3, [4, 3, 7]],
      [1, [0, 0]],
      [1, [9, 4]],
    ],
    (i) => [rand(1, len(i)), nums(len(i), 0, 100)],
    (k, a) => {
      let lo = Math.max(...a),
        hi = sum(a)
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        let bins = 1,
          s = 0
        for (const x of a) {
          if (s + x > mid) {
            bins++
            s = 0
          }
          s += x
        }
        if (bins > k) lo = mid + 1
        else hi = mid
      }
      return lo
    },
    'Binary search a maximum allowed sum. Pack each part greedily to count the fewest parts needed.',
  ),
  lc493: task(
    ['a'],
    'Count ordered index pairs i < j in a for which a[i] is strictly greater than twice a[j]. There are 1 to 200 integers from -1000000 to 1000000.',
    [[[5, 1, 2, 3]], [[1, 2, 3, 4]], [[-3, -3]], [[2, 1]]],
    (i) => [nums(len(i), -500, 500)],
    (a) => a.reduce((s, x, i) => s + a.slice(i + 1).filter((y) => x > 2 * y).length, 0),
    'Count cross-half pairs while merging sorted halves. Use a separate pointer for the doubled comparison.',
  ),
  lc629: task(
    ['a'],
    'The two entries of a are n and k. Count permutations of 1 through n with exactly k inversions modulo 1000000007. An inversion is a larger entry before a smaller one. Use 1 ≤ n ≤ 60 and 0 ≤ k ≤ 300.',
    [[[3, 1]], [[4, 3]], [[1, 0]], [[2, 2]]],
    (i) => [[rand(2, 55), i * i]],
    (a) => {
      const [n, k] = a
      let d = Array(k + 1).fill(0)
      d[0] = 1
      for (let i = 1; i <= n; i++) {
        let total = 0
        const r = []
        for (let j = 0; j <= k; j++) {
          total = (total + d[j] - (d[j - i] ?? 0) + 1000000007) % 1000000007
          r.push(total)
        }
        d = r
      }
      return d[k]
    },
    'Inserting the largest value contributes between zero and n-1 new inversions. Sum a sliding window of previous counts.',
  ),
  lc871: task(
    ['k', 'a'],
    'Reach distance k using one fuel unit per unit travelled. The first entry of a gives initial fuel. Remaining entries are pairs of station position and available fuel, sorted by position. Take all fuel at a stop with unlimited tank space. Print the minimum stops or -1. Target 1 to 1000, up to 60 distinct stations before k and fuel amounts 0 to 1000.',
    [
      [12, [5, 3, 6, 7, 7]],
      [20, [2, 3, 30]],
      [5, [5]],
      [4, [2, 2, 2]],
    ],
    (i) => [100, [rand(1, 70), ...list(i + 1, (j) => [6 * (j + 1), rand(0, 35)]).flat()]],
    (k, a) => {
      const reach = [a[0]]
      for (let j = 1; j < a.length; j += 2)
        for (let t = reach.length - 1; t >= 0; t--)
          if (reach[t] >= a[j]) reach[t + 1] = Math.max(reach[t + 1] ?? 0, reach[t] + a[j + 1])
      return reach.findIndex((r) => r >= k)
    },
    'Keep a max-heap of fuel at stations already within reach. Use the largest reserve whenever the next point is out of reach.',
  ),
  lc123: task(
    ['a'],
    'Daily prices are in a. Complete at most two trades. Each trade buys once and sells on a later day, and you must sell before buying again. Print the highest total profit, allowing no trades. There are 1 to 200 prices from 0 to 1000.',
    [[[3, 7, 1, 6]], [[5, 4, 3]], [[1]], [[1, 4, 2, 3, 1, 7]]],
    (i) => [nums(len(i), 0, 100)],
    (a) => {
      let b1 = -Infinity,
        s1 = 0,
        b2 = -Infinity,
        s2 = 0
      for (const x of a) {
        s2 = Math.max(s2, b2 + x)
        b2 = Math.max(b2, s1 - x)
        s1 = Math.max(s1, b1 + x)
        b1 = Math.max(b1, -x)
      }
      return Math.max(s1, s2)
    },
    'Track the best balances after each of the four possible actions, updating later stages before earlier ones.',
  ),
}
