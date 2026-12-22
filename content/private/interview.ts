import { list, nums, rand, shuffle, task, word } from './edition-format'

const length = (i: number) => [1, 2, 3, 5, 8, 13, 19, 30, 50, 80, 120, 180, 220][i] ?? 250
const array = (i: number) => nums(length(i))
const heights = (i: number) => nums(length(i), 0, 30)
const text = (i: number) => word(length(i))
const increasing = (a: number[]) => a.sort((x, y) => x - y)

export const interview = {
  lc1: task(
    ['k', 'a'],
    'Find the two different entries of a that add up to k. Print their zero-based indices in increasing order. Exactly one pair exists. There are 2–300 values. All integers are between −1000 and 1000.',
    [
      [9, [8, 2, 7, -4]],
      [6, [3, -1, 3]],
      [0, [-4, 4]],
      [-7, [-2, -8, 3, -5]],
    ],
    (i) => {
      const k = rand(-90, 90),
        x = rand(-100, 100)
      const a = [x, k - x]
      // Draw distracting values from both sides of k without creating a second pair.
      const forbidden = new Set(a)
      for (const v of shuffle(list(401, (j) => j - 200))) {
        if (a.length >= length(i) + 2) break
        if (!forbidden.has(v)) {
          a.push(v)
          forbidden.add(k - v)
        }
      }
      return [k, shuffle(a)]
    },
    (k, a) => {
      const seen = new Map<number, number>()
      for (const [i, x] of a.entries()) {
        if (seen.has(k - x)) return seen.get(k - x) + ' ' + i
        seen.set(x, i)
      }
      throw Error('Missing pair')
    },
    'Store a value’s index after checking for its complement. This keeps the two indices distinct.',
  ),
  lc20: task(
    ['s'],
    'A bracket sequence uses only (), [] and {}. Every closing bracket must match the most recent unmatched opening bracket, and no opener may remain. Print YES if the whole sequence is valid, otherwise NO. Length 1–500.',
    [['[{}]()'], ['([)]'], [')'], ['{[()]}'], ['((('], ['()()[]{}']],
    (i) => [
      i % 3 === 0
        ? '('.repeat(length(i)) + '[]' + ')'.repeat(length(i))
        : word(length(i), '[]{}()'),
    ],
    (s) => {
      const stack: string[] = []
      for (const x of s) {
        const n = '([{'.indexOf(x)
        if (n >= 0) stack.push(')]}'[n])
        else if (stack.pop() !== x) return 'NO'
      }
      return stack.length ? 'NO' : 'YES'
    },
    'Push the expected closing bracket for every opener. The stack must be empty at the end.',
  ),
  lc283: task(
    ['a'],
    'Move every zero to the right end of a while keeping the nonzero values in their original order. Print the resulting sequence. Use 1–300 integers, each from −100 to 100.',
    [[[0, -5, 0, 3, 1]], [[0, 0]], [[3]], [[2, 0, -2, 0]]],
    (i) => [array(i).map((x) => (x % 3 === 0 ? 0 : x))],
    (a) => [...a.filter((x) => x !== 0), ...a.filter((x) => x === 0)].join(' '),
    'Write nonzero entries from left to right, then fill the unused positions with zero.',
  ),
  lc121: task(
    ['a'],
    'Each entry of a is a daily price. You may buy once and sell on a later day. Print the largest possible profit, or 0 if no trade is profitable. There are 1–300 days with prices from 0 to 1000.',
    [[[5, 8, 1, 9, 6]], [[9, 7, 2]], [[4]], [[0, 7, 0, 8]], [[9, 9, 9]]],
    (i) => [heights(i)],
    (a) => {
      let low = Infinity,
        best = 0
      for (const x of a) {
        best = Math.max(best, x - low)
        low = Math.min(low, x)
      }
      return best
    },
    'Remember the cheapest price seen so far and test each later day as a sale.',
  ),
  lc704: task(
    ['k', 'a'],
    'Search the strictly increasing array a for k. Print its zero-based index or −1 if absent. Aim for logarithmic time. There are 1–300 values. All numbers lie between −2000 and 2000.',
    [
      [6, [-11, 2, 6, 10]],
      [1, [-2, 4]],
      [0, [0]],
      [-4, [-4, 2]],
      [8, [3, 8]],
    ],
    (i) => {
      const a = increasing([...new Set(nums(length(i), -900, 900))])
      return [i % 2 ? a[rand(0, a.length - 1)] : rand(-900, 900), a]
    },
    (k, a) => a.indexOf(k),
    'Compare k with the middle value, then discard the half that cannot contain it.',
  ),
  lc206: task(
    ['a'],
    'The starter builds a singly linked list with fields val and next from a. Reverse the links starting at head and print the values from the new head to the tail. The list has 1–300 nodes with values from −100 to 100.',
    [[[7, 2, -3, 4]], [[9]], [[1, 1]], [[0, 1, 0, -1]]],
    (i) => [array(i)],
    (a) => a.slice().reverse().join(' '),
    'Save the next node before redirecting its link to the previous node. The final previous node is the new head.',
    true,
  ),
  lc53: task(
    ['a'],
    'Print the greatest sum of a nonempty contiguous segment of a. A segment may contain just one entry. There are 1–300 integers, each from −1000 to 1000.',
    [[[-7, 3, 4, -2, 5, -8]], [[-9, -2, -5]], [[0]], [[5, -9, 7]], [[8, 1, 2]]],
    (i) => [array(i)],
    (a) => {
      let end = 0,
        best = -Infinity
      for (const x of a) {
        end = Math.max(x, end + x)
        best = Math.max(best, end)
      }
      return best
    },
    'At each position restart the segment or extend the previous one, whichever gives a larger sum.',
  ),
  lc3: task(
    ['s'],
    'Find the longest contiguous part of s in which no character occurs twice. Print its length. The string has 1–300 lowercase English letters.',
    [['cabcaef'], ['aaaa'], ['abba'], ['z'], ['tmmzuxt']],
    (i) => [word(length(i), 'abcdefghijkl')],
    (s) => {
      const last = new Map<string, number>()
      let left = 0,
        best = 0
      for (let r = 0; r < s.length; r++) {
        left = Math.max(left, (last.get(s[r]) ?? -1) + 1)
        best = Math.max(best, r - left + 1)
        last.set(s[r], r)
      }
      return best
    },
    'Move the left edge beyond the last occurrence of a repeated letter. Never move it backwards.',
  ),
  lc200: task(
    ['w'],
    'The words in w are the rows of a rectangular map. A 1 is land and a 0 is water. Count islands of land connected through shared sides. Diagonal contact does not connect islands. There are 1–20 rows and 1–20 columns.',
    [
      [['1001', '1100', '0011']],
      [['10', '01']],
      [['0']],
      [['1']],
      [['11011', '11111']],
      [['1', '0', '1']],
    ],
    (i) => {
      const width = rand(1, 20)
      return [list(i + 1, () => word(width, '01'))]
    },
    (w) => {
      const grid = w.map((r) => [...r])
      let count = 0
      function visit(y: number, x: number) {
        if (grid[y]?.[x] !== '1') return
        grid[y][x] = '0'
        visit(y - 1, x)
        visit(y + 1, x)
        visit(y, x - 1)
        visit(y, x + 1)
      }
      grid.forEach((r, y) =>
        r.forEach((v, x) => {
          if (v === '1') {
            count++
            visit(y, x)
          }
        }),
      )
      return count
    },
    'Start one flood fill per unvisited land cell. Mark only its four side neighbours.',
  ),
  lc300: task(
    ['a'],
    'Choose entries of a from left to right. You may skip entries, but each selected value must be strictly greater than the previous one. Print the greatest possible number selected. There are 1–300 integers from −100 to 100.',
    [[[2, 9, 1, 3, 7, 5, 8]], [[4, 4, 4]], [[3, 2, 1]], [[-3, -2, -1]], [[0]]],
    (i) => [array(i)],
    (a) => {
      const d = a.map(() => 1)
      for (let i = 0; i < a.length; i++)
        for (let j = 0; j < i; j++) if (a[j] < a[i]) d[i] = Math.max(d[i], d[j] + 1)
      return Math.max(...d)
    },
    'Track the longest increasing subsequence ending at each index. Equal values cannot extend it.',
  ),
  lc322: task(
    ['k', 'a'],
    'Use any number of coins of each denomination in a to pay exactly k. Print the fewest coins needed or −1 if impossible. The amount is 0–1000. There are 1–30 distinct denominations from 1 to 100.',
    [
      [14, [1, 4, 7]],
      [9, [2, 6]],
      [0, [3]],
      [12, [1, 5, 6]],
      [1, [7]],
    ],
    (i) => [rand(1, 1000), [...new Set(nums(2 + i, 1, 50))]],
    (k, a) => {
      const dp = Array(k + 1).fill(Infinity)
      dp[0] = 0
      for (let i = 1; i <= k; i++)
        for (const x of a) if (i >= x) dp[i] = Math.min(dp[i], 1 + dp[i - x])
      return Number.isFinite(dp[k]) ? dp[k] : -1
    },
    'Start with zero coins for amount zero. For each amount, try every possible last coin.',
  ),
  lc5: task(
    ['s'],
    'Print a longest contiguous substring of s that reads the same forwards and backwards. Break ties by choosing the earliest starting position. The input has 1–300 lowercase English letters.',
    [['cabbad'], ['abacdc'], ['x'], ['abc'], ['aaaaa']],
    (i) => [text(i)],
    (s) => {
      let best = ''
      for (let c = 0; c < s.length; c++)
        for (let even = 0; even <= 1; even++) {
          let l = c,
            r = c + even
          while (l >= 0 && r < s.length && s[l] === s[r]) {
            l--
            r++
          }
          if (r - l - 1 > best.length) best = s.slice(l + 1, r)
        }
      return best
    },
    'Expand around every character and every gap. Update only for a strictly longer palindrome.',
  ),
  lc42: task(
    ['a'],
    'Treat a as unit-width columns on a flat floor. Water drains off the two ends. Print how many units of water remain between the columns after heavy rain. There are 1–300 heights from 0 to 1000.',
    [[[5, 1, 2, 0, 4]], [[0, 1, 2, 3]], [[4, 4]], [[1]], [[3, 0, 2, 0, 3]]],
    (i) => [heights(i)],
    (a) => {
      let left = 0,
        right = 0,
        total = 0,
        l = 0,
        r = a.length - 1
      while (l <= r) {
        if (a[l] <= a[r]) {
          left = Math.max(left, a[l])
          total += left - a[l++]
        } else {
          right = Math.max(right, a[r])
          total += right - a[r--]
        }
      }
      return total
    },
    'Track the highest barrier on each side. Process the lower boundary first to know how much water it holds.',
  ),
  lc84: task(
    ['a'],
    'Bar i has height a[i] and width 1. Print the maximum area of a rectangle supported by one or more consecutive bars. Its height may not exceed the shortest bar in that interval. There are 1–300 heights from 0 to 1000.',
    [[[3, 1, 4, 4, 2]], [[5, 5, 5]], [[0]], [[1, 2, 3, 4]], [[5, 3, 2, 1]]],
    (i) => [heights(i)],
    (a) => {
      let best = 0
      const stack: number[] = []
      for (const [i, v] of [...a, 0].entries()) {
        while (stack.length && a[stack.at(-1)!] > v) {
          const high = a[stack.pop()!]
          best = Math.max(best, high * (i - (stack.at(-1) ?? -1) - 1))
        }
        stack.push(i)
      }
      return best
    },
    'Maintain increasing bar heights on a stack. A shorter bar fixes the right edge of each taller rectangle.',
  ),
  lc4: task(
    ['a', 'b'],
    'The arrays a and b are each sorted in nondecreasing order. Print the median of their combined values with exactly one decimal place. For an even count average the middle two. Each array has 0–300 integers from −1000 to 1000. At least one is nonempty.',
    [
      [
        [1, 8],
        [2, 5],
      ],
      [[2], [1, 7]],
      [[], [-6, -5]],
      [[4], []],
      [
        [1, 1],
        [1, 1],
      ],
    ],
    (i) => [increasing(array(i)), increasing(nums(rand(0, 90)))],
    (a, b) => {
      const arr = increasing([...a, ...b]),
        i = arr.length >> 1
      return ((arr[i] + arr[(arr.length - 1) >> 1]) / 2).toFixed(1)
    },
    'Find the middle of the merged order. Binary searching a partition of the shorter array avoids a full merge.',
  ),
  lc239: task(
    ['k', 'a'],
    'For every consecutive block of k entries in a, print the largest entry. List answers from left to right. There are 1–300 values from −1000 to 1000 and 1 ≤ k ≤ n.',
    [
      [3, [4, 1, 2, 9, 0]],
      [2, [-3, -8, -1]],
      [1, [5, 4]],
      [3, [6, 6, 0]],
    ],
    (i) => [rand(1, length(i)), array(i)],
    (k, a) => list(a.length - k + 1, (i) => Math.max(...a.slice(i, i + k))).join(' '),
    'Keep candidate indices in a deque ordered by decreasing value. Evict expired indices before reading its front.',
  ),
  lc44: task(
    ['s', 'p'],
    'Print YES if pattern p matches all of s, otherwise NO. A question mark matches one letter. An asterisk matches any number of letters, even zero. Other letters match themselves. Both tokens have 1–300 characters and use lowercase English letters plus the two pattern symbols in p.',
    [
      ['paper', 'p*?r'],
      ['ball', 'b?l'],
      ['a', '**'],
      ['abba', 'a**a'],
      ['aa', 'a'],
      ['cab', '*z'],
    ],
    (i) => {
      const s = text(i)
      return [s, i % 2 ? word(i + 1, 'abc?*') : s[0] + '*']
    },
    (s, p) => {
      let d = list(s.length + 1, (i) => i === 0)
      for (const c of p) {
        const next = [c === '*' && d[0]]
        for (let j = 1; j <= s.length; j++)
          next.push(c === '*' ? next[j - 1] || d[j] : d[j - 1] && (c === '?' || c === s[j - 1]))
        d = next
      }
      return d[s.length] ? 'YES' : 'NO'
    },
    'Track matching prefixes. A star can consume nothing or extend its own match by one letter.',
  ),
  lc76: task(
    ['s', 'p'],
    'Print the shortest contiguous part of s containing every letter of p at least as often as it occurs in p. For ties choose the earliest. Print −1 if no such part exists. Each string has 1–300 lowercase English letters.',
    [
      ['bcaacab', 'aab'],
      ['aab', 'aaa'],
      ['aa', 'a'],
      ['bbaacc', 'ac'],
      ['bca', 'ab'],
    ],
    (i) => [text(i), word(i + 1, 'abc')],
    (s, p) => {
      const need = new Map<string, number>()
      for (const c of p) need.set(c, (need.get(c) ?? 0) + 1)
      let left = 0,
        missing = p.length,
        best = ''
      for (let i = 0; i < s.length; i++) {
        const c = s[i],
          n = need.get(c) ?? 0
        if (n > 0) missing--
        need.set(c, n - 1)
        while (!missing) {
          if (!best || i - left + 1 < best.length) best = s.slice(left, i + 1)
          const gone = s[left++],
            x = need.get(gone)! + 1
          need.set(gone, x)
          if (x > 0) missing++
        }
      }
      return best || '-1'
    },
    'Count required letters including duplicates. Shrink each valid window until one required copy is lost.',
  ),
}
