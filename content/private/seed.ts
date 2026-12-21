import { createHash } from 'node:crypto'
export function id(s: string) {
  const h = createHash('sha256')
    .update('pilot-demo/' + s)
    .digest('hex')
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    '4' + h.slice(13, 16),
    'a' + h.slice(17, 20),
    h.slice(20, 32),
  ].join('-')
}
const bugs: [string, string, string, string[], number, string][] = [
  [
    'Last train',
    'Return the last item of any nonempty list. Replace the return line.',
    'def last(a):\n    return a[len(a)]',
    ['return a[0]', 'return a[-1]', 'return a[1]', 'return len(a)'],
    1,
    'Python counts backward from the end with negative indices. The last index is also len(a) − 1.',
  ],
  [
    'Even split',
    'Count even integers including zero. Replace the condition.',
    'def count(a):\n    return sum(1 for x in a if x % 2)',
    ['x > 0', 'x // 2 == 0', 'x % 2 == 0', 'x % 2 == 1'],
    2,
    'An even number has remainder zero. A bare remainder tests true for odd numbers.',
  ],
  [
    'Mirror check',
    'Test whether a string reads the same in reverse. Replace the slice.',
    'def mirror(s):\n    return s == s[1:]',
    ['s[::-1]', 's[:1]', 's[-1:]', 's[::1]'],
    0,
    'A step of −1 traverses the whole string backward.',
  ],
  [
    'After hours',
    'Return the hour after adding n nonnegative hours to a 24-hour clock.',
    'def shift(h, n):\n    return h + n % 24',
    ['return (h + n) // 24', 'return h % 24 + n', 'return (h + n) % 12', 'return (h + n) % 24'],
    3,
    'Wrap the entire sum at 24. Modulo runs before addition without parentheses.',
  ],
  [
    'Cold snap',
    'Find the maximum of a nonempty integer list, even when every value is negative. Replace the initializer.',
    'def peak(a):\n    best = 0\n    for x in a:\n        best = max(best, x)\n    return best',
    ['best = len(a)', 'best = a[0]', 'best = -1', 'best = abs(a[0])'],
    1,
    'An actual member is a valid starting candidate for every nonempty list.',
  ],
  [
    'Ticket tally',
    'Count every letter. Replace the update so new letters start at one.',
    'def tally(s):\n    d = {}\n    for c in s:\n        d[c] += 1\n    return d',
    ['d[c] = d.get(c, 0) + 1', 'd[c] = 1', 'd[c] = d.get(c, 1) + 1', 'd[c] = len(d)'],
    0,
    'get supplies zero for missing keys and keeps the old count on repeats.',
  ],
  [
    'First light',
    'Return the index of the first positive integer or −1. Change the loop header.',
    'def first(a):\n    for i in range(1, len(a)):\n        if a[i] > 0:\n            return i\n    return -1',
    [
      'for i in range(len(a)+1):',
      'for i in a:',
      'for i in range(len(a)):',
      'for i in range(len(a)-1):',
    ],
    2,
    'range(len(a)) includes index zero and stops before the length.',
  ],
  [
    'No echoes',
    'Return distinct hashable values in first-seen order. Replace the condition.',
    'def unique(a):\n    out = []\n    for x in a:\n        if x in out:\n            out.append(x)\n    return out',
    ['if x:', 'if not out:', 'if x in a:', 'if x not in out:'],
    3,
    'Append only values absent from the accumulated list.',
  ],
  [
    'Split bill',
    'Round a nonnegative total up to whole groups of size k, where k > 0.',
    'def groups(n, k):\n    return n // k',
    ['return (n + k - 1) // k', 'return n // k + 1', 'return n % k', 'return (n - 1) // k'],
    0,
    'Adding k − 1 before floor division rounds up only when a partial group exists.',
  ],
  [
    'Quiet spaces',
    'Remove whitespace only from both ends. Keep all internal spacing.',
    'def clean(s):\n    return s.replace(" ", "")',
    ['return s.lstrip()', 'return s.strip()', 'return s.rstrip()', 'return " ".join(s.split())'],
    1,
    'strip trims both boundaries and leaves characters between them alone.',
  ],
  [
    'Rolling sum',
    'Return cumulative sums. Replace the update line.',
    'def scan(a):\n    total = 0\n    out = []\n    for x in a:\n        total =+ x\n        out.append(total)\n    return out',
    ['total -= x', 'total = x', 'total += x', 'total *= x'],
    2,
    '=+ assigns the signed value. += adds to the previous total.',
  ],
  [
    'Left lane',
    'Count entries strictly below x in a sorted list. Replace the condition.',
    'def below(a, x):\n    lo, hi = 0, len(a)\n    while lo < hi:\n        m = (lo + hi) // 2\n        if a[m] <= x:\n            lo = m + 1\n        else:\n            hi = m\n    return lo',
    ['if a[m] >= x:', 'if a[m] == x:', 'if a[m] > x:', 'if a[m] < x:'],
    3,
    'Keep equality in the upper half update to find the first equal or greater element, even with duplicates.',
  ],
]
export const hunts = bugs.map(([title, prompt, code, choices, right, explanation]) => {
  const options = choices.map((text, i) => ({ text, id: id(title + i) }))
  return {
    id: id(title),
    version: 1,
    kind: 'bug',
    pub: { title, prompt, code, options },
    priv: { correctId: options[right].id, explanation, sentinel: 'CC_PRIVATE_8ZQ' },
  }
})
export const tasks: [string, string, (a: number[]) => number, string][] = [
  [
    'Solo signal',
    'Print the first zero-based index of a value occurring exactly once, or -1.',
    (a) => a.findIndex((x) => a.indexOf(x) === a.lastIndexOf(x)),
    'next((i for i,x in enumerate(a) if a.count(x)==1),-1)',
  ],
  [
    'High tide',
    'Print the number of entries strictly above the arithmetic mean.',
    (a) => a.filter((x) => x * a.length > a.reduce((s, y) => s + y, 0)).length,
    'sum(x*n>sum(a) for x in a)',
  ],
  [
    'Twin tickets',
    'Print the number of pairs of equal entries at adjacent indices. Overlaps count.',
    (a) => a.filter((x, i) => x === a[i - 1]).length,
    'sum(x==y for x,y in zip(a,a[1:]))',
  ],
  [
    'Frequency peak',
    'Print the highest frequency among the values.',
    (a) => Math.max(...a.map((x) => a.filter((y) => y === x).length)),
    'max(map(a.count,set(a)))',
  ],
  [
    'Biggest step',
    'Print the largest absolute difference of adjacent values, or 0 for one item.',
    (a) => Math.max(0, ...a.slice(1).map((x, i) => Math.abs(x - a[i]))),
    'max([0]+[abs(x-y) for x,y in zip(a,a[1:])])',
  ],
  [
    'Clean slate',
    'Print the number of nonempty prefixes with sum zero.',
    (a) => a.filter((_, i) => a.slice(0, i + 1).reduce((s, x) => s + x, 0) === 0).length,
    'sum(sum(a[:i])==0 for i in range(1,n+1))',
  ],
  [
    'Uphill stretch',
    'Find the maximum length of a consecutive segment that never decreases. Equal neighbors may stay together.',
    (a) => {
      let streak = 1,
        best = 1
      for (let i = 1; i < a.length; i++) {
        streak = a[i] >= a[i - 1] ? streak + 1 : 1
        best = Math.max(best, streak)
      }
      return best
    },
    'max(j-i for i in range(n) for j in range(i+1,n+1) if all(a[k]>=a[k-1] for k in range(i+1,j)))',
  ],
  [
    'Majority vault',
    'Each entry is worth its absolute value in coins. Take as few entries as possible to own strictly more than half the value. Print the count or 0 if all entries are zero.',
    (a) => {
      const b = a.map(Math.abs).sort((x, y) => y - x)
      let rest = b.reduce((s, v) => s + v, 0)
      return b.findIndex((v) => (rest -= 2 * v) < 0) + 1
    },
    'next((i for i in range(1,n+1) if sum(sorted(map(abs,a),reverse=True)[:i])*2>sum(map(abs,a))),0)',
  ],
  [
    'Lasting charge',
    'Print the largest sum of any nonempty contiguous segment of the array. If all entries are negative, the best segment still needs one entry.',
    (a) => {
      let best = a[0],
        end = a[0]
      for (const x of a.slice(1)) {
        end = Math.max(x, end + x)
        best = Math.max(best, end)
      }
      return best
    },
    'max(sum(a[i:j]) for i in range(n) for j in range(i+1,n+1))',
  ],
  [
    'Balance point',
    'Print the first zero-based index whose left and right sides have the same sum. Exclude that index itself. An empty side sums to 0. Print -1 if no such index exists.',
    (a) =>
      a.findIndex(
        (_, i) =>
          a.slice(0, i).reduce((s, x) => s + x, 0) === a.slice(i + 1).reduce((s, x) => s + x, 0),
      ),
    'next((i for i in range(n) if sum(a[:i])==sum(a[i+1:])), -1)',
  ],
]
const cases = [
  [2, 8, 2, 5],
  [0],
  [-5, -5],
  [-1, 1, 2, -2],
  [3, 3, 3, 3],
  [-3, -2, -3, 5],
  [100000, -100000],
  Array.from({ length: 1000 }, (_, i) => (i % 9) - 4),
]
const input = (rows: number[][]) =>
  [rows.length, ...rows.map((a) => [a.length, ...a].join(' '))].join('\n')
const code = 'for _ in range(int(input())):\n    n, *a = map(int, input().split())\n    print(0)'
export const duels = tasks.map(([title, goal, solve, expr]) => {
  const sample = {
    input: input(cases.slice(0, 2)),
    expected: cases.slice(0, 2).map(solve).join('\n'),
  }
  return {
    id: id(title),
    version: 1,
    kind: 'code',
    pub: {
      title,
      prompt:
        goal +
        ' First line T (1–20). Each of T lines has n (1–1000), then n space-separated integers from −100000 to 100000. One integer per output line. Only one trailing newline is ignored. CRLF is accepted.',
      code,
      example: 'Input\n' + sample.input + '\nOutput\n' + sample.expected,
    },
    priv: {
      sample,
      final: { input: input(cases), expected: cases.map(solve).join('\n') },
      reference: code.replace('print(0)', 'print(' + expr + ')'),
      wrong: code,
      explanation: goal,
    },
  }
})
export const data = [...hunts, ...duels]
