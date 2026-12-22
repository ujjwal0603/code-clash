import { list, nums, rand, shuffle, task, word } from './edition-format'

const size = (i: number) => 1 + i * i
const positive = (n: number) => nums(n, 1, 40)
const queries = (n: number, max: number) => nums(n, 1, max)
const sum = (a: number[]) => a.reduce((total, v) => total + v, 0)
const desc = (a: number[]) => a.sort((x, y) => y - x)
export const contests = {
  cf231A: task(
    ['w'],
    'Each word in w records three votes, one digit per person. A 1 means yes and a 0 means no. Count how many words have a majority of yes votes. There are 1–200 words.',
    [[['101', '010', '111', '100']], [['000', '001']], [['011']], [['111', '111']]],
    (i) => [list(size(i), () => word(3, '01'))],
    (w) => w.filter((x) => x.split('1').length >= 3).length,
    'Count triples containing at least two ones. Each triple contributes at most one.',
  ),
  cf266A: task(
    ['s'],
    'A row of stones uses the colours R, G and B. Remove as few stones as possible so neighbours always have different colours. Print how many stones to remove. The string s has 1–300 letters.',
    [['RRGGBBB'], ['RGBR'], ['G'], ['BBBB'], ['RRGRR']],
    (i) => [word(size(i), 'RGB')],
    (s) => [...s].filter((c, i) => c === s[i - 1]).length,
    'Keep one stone from each run of identical colours. Count every other stone in that run.',
  ),
  cf158A: task(
    ['k', 'a'],
    'Scores in a are sorted from highest to lowest. Count those that are positive and at least as high as the score at place k, counting places from 1. Scores are 0–100 and 1 ≤ k ≤ n ≤ 200.',
    [
      [3, [9, 7, 5, 5, 0]],
      [4, [3, 1, 0, 0]],
      [1, [0]],
      [2, [9, 9, 9]],
      [1, [8, 7]],
    ],
    (i) => [rand(1, size(i)), desc(nums(size(i), 0, 13))],
    (k, a) => a.filter((x) => x > 0 && x >= a[k - 1]).length,
    'Read the cutoff at index k−1. Ties qualify only when the score is positive.',
  ),
  cf580A: task(
    ['a'],
    'Find the longest consecutive run of days on which the daily amount never falls. Equal neighbours keep the run going. Print the length in days. The array a has 1–200 amounts from 1 to 1000.',
    [[[4, 5, 3, 3, 3, 7]], [[8, 6, 1]], [[9]], [[1, 1, 1]]],
    (i) => [positive(size(i))],
    (a) => {
      let best = 1,
        current = 1
      for (let i = 1; i < a.length; i++) {
        current = a[i] >= a[i - 1] ? current + 1 : 1
        best = Math.max(current, best)
      }
      return best
    },
    'Count days since the last decrease and keep the greatest count.',
  ),
  cf160A: task(
    ['a'],
    'Choose coins from a so their total value is strictly greater than the total left behind. Print the fewest coins needed. There are 1–200 coins valued from 1 to 100.',
    [[[3, 3, 3, 3]], [[9, 1, 5]], [[4]], [[8, 8]], [[2, 2, 4]]],
    (i) => [positive(size(i))],
    (a) => {
      const total = sum(a)
      let taken = 0
      return desc(a.slice()).findIndex((x) => 2 * (taken += x) > total) + 1
    },
    'Take coins in descending order until the chosen sum exceeds half of the original total.',
  ),
  cf96A: task(
    ['s'],
    'A binary string s records which of two teams each player belongs to, in field order. Print YES if at least seven consecutive players belong to one team. Otherwise print NO. The length is 1–200.',
    [['0100000001'], ['1111110'], ['0'], ['1111111'], ['010101010']],
    (i) => [word(size(i), '01')],
    (s) => (/0{7}|1{7}/.test(s) ? 'YES' : 'NO'),
    'Track the current run of equal digits. Seven is sufficient.',
  ),
  cf474B: task(
    ['a', 'b'],
    'Pile sizes are in a. Number all items from 1, filling each pile before the next. For each label in b print its 1-based pile number, in query order. There are 1–200 piles of 1–100 items and 1–50 valid labels.',
    [
      [
        [2, 5, 1],
        [1, 2, 3, 7, 8],
      ],
      [[6], [4, 6]],
      [
        [1, 1, 1],
        [3, 1, 2],
      ],
    ],
    (i) => {
      const a = positive(size(i))
      return [a, queries(i + 1, sum(a))]
    },
    (a, b) => {
      let total = 0
      const ends = a.map((x) => (total += x))
      return b.map((x) => ends.findIndex((end) => end >= x) + 1).join(' ')
    },
    'Build cumulative pile sizes and find the first total that reaches each label.',
  ),
  cf455A: task(
    ['a'],
    'Picking an entry worth x earns x points and removes that entry plus every entry worth x−1 or x+1. You may keep playing with what remains. Print the maximum score. The array a has 1–200 values from 1 to 1000.',
    [[[1, 2, 2, 3, 3]], [[5, 5, 4]], [[1]], [[2, 4, 6]], [[7, 8, 9, 10]]],
    (i) => [positive(size(i))],
    (a) => {
      const reward = Array(Math.max(...a) + 1).fill(0)
      for (const v of a) reward[v] += v
      let skip = 0,
        best = 0
      for (const x of reward) [skip, best] = [best, Math.max(best, skip + x)]
      return best
    },
    'Group equal values together. For each value compare skipping it with taking its entire group plus the best score two values back.',
  ),
  cf166A: task(
    ['k', 'a', 'b'],
    'Team i solved a[i] problems with penalty b[i]. Rank more solves first, breaking ties by lower penalty. Count the teams with the same two numbers as the team at position k (1-based). Both arrays have length n, 1 ≤ k ≤ n ≤ 200 and entries are 0–100.',
    [
      [2, [4, 4, 5, 1], [6, 6, 7, 2]],
      [1, [2, 2, 2], [9, 3, 5]],
      [3, [9, 9, 9], [1, 1, 1]],
    ],
    (i) => [rand(1, size(i)), nums(size(i), 0, 6), nums(size(i), 1, 8)],
    (k, a, b) => {
      const row = list(a.length, (i) => i).sort((i, j) => a[j] - a[i] || b[i] - b[j])[k - 1]
      return a.filter((v, i) => v === a[row] && b[i] === b[row]).length
    },
    'Sort the teams by both rank keys. Count all matches to the pair at the chosen position.',
  ),
  cf4C: task(
    ['w'],
    'Process username requests w from left to right. Print OK for a new name. For each repeat print the name with the smallest unused positive integer suffix. Register every assigned name. Each case starts empty and has 1–100 names of 1–12 lowercase letters.',
    [[['ivy', 'ivy', 'ada', 'ivy']], [['cat', 'dog']], [['a', 'a', 'a', 'b', 'b']]],
    (i) => {
      const pool = list(5, () => word(3))
      return [list(i * 5 + 1, () => pool[rand(0, 4)])]
    },
    (w) => {
      const count = new Map<string, number>()
      return w
        .map((s) => {
          const n = count.get(s) ?? 0
          count.set(s, n + 1)
          return n ? s + n : 'OK'
        })
        .join(' ')
    },
    'Remember how often each base name has appeared. Input names have no digits, so generated suffixes never clash with base names.',
  ),
  cf279B: task(
    ['k', 'a'],
    'You have k minutes. Each book takes the corresponding time in a to finish. Read a contiguous stretch starting anywhere. Print the greatest number of whole books you can finish. There are 1–200 books of 1–100 minutes each and 1 ≤ k ≤ 1000.',
    [
      [8, [5, 3, 2, 2, 7]],
      [2, [3, 4]],
      [9, [9]],
      [4, [2, 2, 2]],
    ],
    (i) => [rand(1, 300), positive(size(i))],
    (k, a) => {
      let l = 0,
        total = 0,
        best = 0
      for (const [i, x] of a.entries()) {
        total += x
        while (total > k) total -= a[l++]
        best = Math.max(best, i - l + 1)
      }
      return best
    },
    'Extend the right edge. Remove books at the left until the total fits the budget.',
  ),
  cf474D: task(
    ['k', 'a', 'b'],
    'Make rows by concatenating single red flowers and blocks of exactly k white flowers. For each inclusive length range a[i] to b[i], count distinct rows of those lengths modulo 1000000007. Both arrays contain 1–30 corresponding endpoints with 1 ≤ a[i] ≤ b[i] ≤ 1000 and 1 ≤ k ≤ 50.',
    [
      [2, [1, 2], [2, 3]],
      [1, [1], [3]],
      [7, [2, 7], [4, 7]],
    ],
    (i) => {
      const a = queries(i + 1, 400)
      return [rand(1, 50), a, a.map((x) => x + rand(0, 500))]
    },
    (k, a, b) => {
      const mod = 1000000007,
        d = [1],
        prefix = [0]
      for (let n = 1; n <= Math.max(...b); n++) {
        d.push((d[n - 1] + (d[n - k] ?? 0)) % mod)
        prefix.push((prefix[n - 1] + d[n]) % mod)
      }
      return b.map((x, i) => (prefix[x] - prefix[a[i] - 1] + mod) % mod).join(' ')
    },
    'Build rows by adding a red flower or a block of k white flowers. Use prefix sums of the counts to answer ranges.',
  ),
  cf5C: task(
    ['s'],
    'For a string s of 1–200 round brackets, find the longest contiguous balanced substring. Print its length and the number of starting positions attaining it. If there is no nonempty balanced substring print 0 1.',
    [['()(()'], [')(())()'], ['))('], ['()()'], ['(']],
    (i) => [word(size(i), '()')],
    (s) => {
      let best = 0,
        count = 1
      const stack = [-1]
      for (const [i, c] of [...s].entries()) {
        if (c === '(') {
          stack.push(i)
          continue
        }
        stack.pop()
        if (!stack.length) {
          stack.push(i)
          continue
        }
        const len = i - stack.at(-1)!
        if (len > best) {
          best = len
          count = 1
        } else if (len === best) count++
      }
      return best + ' ' + count
    },
    'Use a stack of unmatched positions with a boundary at −1. Each matched closer gives the longest valid suffix ending there.',
  ),
  cf339D: task(
    ['a', 'b'],
    'Array a has length 2, 4, 8, … or 256. Read b in pairs (1-based position, new value). After each permanent update, report the root of a. To compute it, combine adjacent pairs with bitwise OR, then XOR on the next level, alternating until one value remains. There are 1–30 updates and values are 0–1023.',
    [
      [
        [2, 1, 3, 4],
        [1, 4, 4, 0],
      ],
      [
        [4, 1],
        [2, 2],
      ],
      [
        [1, 1, 2, 2, 3, 3, 4, 4],
        [1, 0, 8, 2],
      ],
    ],
    (i) => {
      const a = nums(2 ** (1 + (i % 8)), 0, 1023)
      return [a, list(i + 1, () => [rand(1, a.length), rand(0, 1023)]).flat()]
    },
    (a, b) => {
      const current = a.slice()
      return list(b.length / 2, (i) => {
        current[b[i * 2] - 1] = b[i * 2 + 1]
        let level = current,
          or = true
        while (level.length > 1) {
          level = list(level.length / 2, (j) =>
            or ? level[2 * j] | level[2 * j + 1] : level[2 * j] ^ level[2 * j + 1],
          )
          or = !or
        }
        return level[0]
      }).join(' ')
    },
    'Think of the entries as leaves. Each update changes a single path to the root. Alternate OR and XOR starting with OR.',
  ),
  cf295B: task(
    ['a', 'b'],
    'Array b is the removal order of m vertices numbered 1 through m. Array a is their m by m directed distance matrix in row order. Print the sum of all ordered shortest path distances just before each removal, using only remaining vertices. There are 1–16 vertices, zero diagonal entries and other weights of 1–100.',
    [
      [
        [0, 7, 2, 4, 0, 1, 6, 3, 0],
        [3, 1, 2],
      ],
      [
        [0, 3, 4, 0],
        [2, 1],
      ],
      [[0], [1]],
    ],
    (i) => {
      const v = i + 2
      return [
        list(v * v, (j) => (j % (v + 1) === 0 ? 0 : rand(1, 100))),
        shuffle(list(v, (j) => j + 1)),
      ]
    },
    (a, b) => {
      const n = b.length,
        d = list(n, (i) => a.slice(i * n, i * n + n)),
        done: number[] = [],
        ans: number[] = []
      for (const v of b.slice().reverse()) {
        const k = v - 1
        done.push(k)
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j])
        ans.unshift(sum(done.map((i) => sum(done.map((j) => d[i][j])))))
      }
      return ans.join(' ')
    },
    'Add vertices in reverse. Relax all distances via the newest vertex, then sum only the active pairs.',
  ),
  cf580D: task(
    ['k', 'a', 'b'],
    'Choose an ordered sequence of k distinct dishes from n dishes. Each chosen dish i scores a[i]. Serving j immediately after i adds b[i*n+j] using zero-based indices. Print the maximum total score. The bonus array has n² values. All scores are 0–100 and 1 ≤ k ≤ n ≤ 10.',
    [
      [2, [4, 8, 2], [0, 1, 9, 0, 0, 0, 1, 3, 0]],
      [1, [7, 6], [0, 9, 8, 0]],
      [1, [0], [0]],
    ],
    (i) => {
      const n = 2 + (i % 9)
      return [rand(1, n), positive(n), nums(n * n, 0, 20)]
    },
    (k, a, b) => {
      const n = a.length,
        memo = new Map<number, number>()
      function go(mask: number, prev: number, left: number): number {
        if (!left) return 0
        const key = mask * 16 + prev + 1
        if (memo.has(key)) return memo.get(key)!
        let best = 0
        for (let j = 0; j < n; j++)
          if (!(mask & (1 << j)))
            best = Math.max(
              best,
              a[j] + (prev < 0 ? 0 : b[prev * n + j]) + go(mask | (1 << j), j, left - 1),
            )
        memo.set(key, best)
        return best
      }
      return go(0, -1, k)
    },
    'Use a bitmask for the chosen dishes and track the last one. Adding a new dish earns its own points and the transition bonus.',
  ),
  cf706C: task(
    ['a', 'w'],
    'You may reverse each word w[i] once at cost a[i]. Keep the words in place. Print the minimum cost to make the list lexicographically nondecreasing, or −1 if impossible. There are 1–100 words of 1–12 lowercase letters and one cost from 0 to 1000 per word.',
    [
      [
        [4, 1],
        ['az', 'by'],
      ],
      [
        [3, 4],
        ['ba', 'ac'],
      ],
      [
        [5, 2],
        ['z', 'a'],
      ],
      [[0], ['c']],
      [
        [4, 7, 2],
        ['be', 'dc', 'cc'],
      ],
    ],
    (i) => {
      const w = list(1 + 5 * i, () => word(rand(2, 6)))
      if (i % 2) w.sort().forEach((s, j) => (w[j] = j % 2 ? s : [...s].reverse().join('')))
      return [positive(w.length), w]
    },
    (a, w) => {
      let prev = ['', ''],
        dp = [0, 0]
      for (const [i, s] of w.entries()) {
        const choices = [s, [...s].reverse().join('')]
        dp = choices.map(
          (v, j) => j * a[i] + Math.min(...prev.map((p, k) => (p <= v ? dp[k] : Infinity))),
        )
        prev = choices
      }
      const best = Math.min(...dp)
      return Number.isFinite(best) ? best : -1
    },
    'Carry two costs for the last word, unchanged and reversed. Extend only from lexicographically compatible choices.',
  ),
  cf20C: task(
    ['k', 'a'],
    'There are k vertices numbered 1 to k. Each triple in a is an undirected edge (u, v, weight). Print the vertices on the shortest path from 1 to k, including both ends, or −1 if unreachable. Every reachable case has a unique shortest path. There are 2–40 vertices and 1–120 edges with weights from 1 to 1000.',
    [
      [4, [1, 4, 9, 1, 2, 1, 2, 3, 2, 3, 4, 1]],
      [3, [1, 2, 4]],
      [2, [1, 2, 9]],
      [5, [1, 3, 1, 3, 5, 9, 1, 4, 2, 4, 5, 1]],
    ],
    (i) => {
      const k = rand(5, 40),
        order = [1, ...shuffle(list(k - 2, (j) => j + 2)), k]
      const count = i % 4 === 0 ? k - 2 : k - 1
      const a = list(count, (j) => [order[j], order[j + 1], rand(1, 8)]).flat()
      for (let j = 0; j < count - 1; j++) a.push(order[j], order[j + 2], rand(17, 45))
      return [k, a]
    },
    (k, a) => {
      const dist = Array(k + 1).fill(Infinity),
        pred = Array(k + 1).fill(0),
        seen = new Set<number>()
      dist[1] = 0
      for (let i = 0; i < k; i++) {
        let u = 0
        for (let j = 1; j <= k; j++) if (!seen.has(j) && dist[j] < dist[u]) u = j
        if (!u) break
        seen.add(u)
        for (let j = 0; j < a.length; j += 3) {
          const v = a[j] === u ? a[j + 1] : a[j + 1] === u ? a[j] : 0
          if (v && dist[u] + a[j + 2] < dist[v]) {
            dist[v] = dist[u] + a[j + 2]
            pred[v] = u
          }
        }
      }
      if (!pred[k]) return '-1'
      const result: number[] = []
      for (let i = k; i; i = pred[i]) result.unshift(i)
      return result.join(' ')
    },
    'Use Dijkstra’s algorithm. Keep the predecessor whenever a shorter route is found, then trace backwards from the destination.',
  ),
}
