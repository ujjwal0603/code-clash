import { randomInt } from 'node:crypto'

type Fields = { a: number[]; b: number[]; k: number; s: string; p: string; w: string[] }
type Key = keyof Fields
type Input<K extends readonly Key[]> = { -readonly [I in keyof K]: Fields[K[I]] }
const lengthName = { a: 'n', b: 'm', w: 'q' }
export const rand = (low: number, high: number) => randomInt(low, high + 1)
export const list = <T>(count: number, fn: (i: number) => T) =>
  Array.from({ length: count }, (_, i) => fn(i))
export const nums = (n: number, lo = -15, hi = 15) => list(n, () => rand(lo, hi))
export const word = (n: number, letters = 'abcd') =>
  list(n, () => letters[randomInt(letters.length)]).join('')
export function shuffle<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

// Keep the descriptions, input serialisation and starter parsers in sync.
function inputs(keys: readonly Key[], linked: boolean) {
  const py: string[] = [],
    cpp: string[] = [],
    java: string[] = [],
    format: string[] = []
  for (const key of keys) {
    if (key === 'k' || key === 's' || key === 'p') {
      const int = key === 'k'
      format.push(key)
      py.push(key + ' = ' + (int ? 'int(next(row))' : 'next(row)'))
      cpp.push((int ? 'int ' : 'string ') + key + '; cin >> ' + key + ';')
      java.push((int ? 'int ' : 'String ') + key + ' = in.' + (int ? 'nextInt' : 'next') + '();')
    } else {
      const n = lengthName[key],
        words = key === 'w'
      format.push(n + ' followed by ' + n + (words ? ' words' : ' integers') + ' (' + key + ')')
      py.push(
        n + ' = int(next(row))',
        key + ' = [' + (words ? 'next(row)' : 'int(next(row))') + ' for _ in range(' + n + ')]',
      )
      cpp.push(
        'int ' + n + '; cin >> ' + n + ';',
        'vector<' + (words ? 'string' : 'int') + '> ' + key + '(' + n + ');',
        'for (auto &x : ' + key + ') cin >> x;',
      )
      java.push(
        'int ' + n + ' = in.nextInt();',
        (words ? 'String' : 'int') +
          '[] ' +
          key +
          ' = new ' +
          (words ? 'String' : 'int') +
          '[' +
          n +
          '];',
        'for (int i = 0; i < ' +
          n +
          '; i++) ' +
          key +
          '[i] = in.' +
          (words ? 'next' : 'nextInt') +
          '();',
      )
    }
  }
  if (linked) {
    py.push('head = None', 'for x in reversed(a):', '    head = Node(x, head)')
    cpp.push('Node* head = nullptr;', 'for (int i=n-1; i>=0; --i) head = new Node{a[i], head};')
    java.push('Node head = null;', 'for (int i=n-1; i>=0; --i) head = new Node(a[i], head);')
  }
  const block = (lines: string[], size: number) =>
    lines.map((l) => ' '.repeat(size) + l + '\n').join('')
  const python3 =
    (linked
      ? 'class Node:\n    def __init__(self, val, nxt):\n        self.val, self.next = val, nxt\n\n'
      : '') +
    'for _ in range(int(input())):\n    row = iter(input().split())\n' +
    block(py, 4) +
    '    # Print one answer for this case.\n    print(0)'
  const cxx =
    '#include <bits/stdc++.h>\nusing namespace std;\n' +
    (linked ? 'struct Node { int val; Node* next; };\n' : '') +
    '\nint main() {\n    int t; cin >> t;\n    while (t--) {\n' +
    block(cpp, 8) +
    "        // Print one answer for this case.\n        cout << 0 << '\\n';\n    }\n}"
  const j =
    'import java.util.*;\n\nclass Main {\n' +
    (linked
      ? '    static class Node {\n        int val; Node next;\n        Node(int x, Node p) { val = x; next = p; }\n    }\n'
      : '') +
    '    public static void main(String[] args) {\n        Scanner in = new Scanner(System.in);\n        int t = in.nextInt();\n        while (t-- > 0) {\n' +
    block(java, 12) +
    '            // Print one answer for this case.\n            System.out.println(0);\n        }\n    }\n}'
  return {
    parser: { cpp, java, py, description: format.join(', then ') },
    starters: { cpp: cxx, java: j, python3 },
    format:
      'Read T (1–20) first. Each of the next T lines contains ' +
      format.join(', then ') +
      '. Print one line per case. Separate multiple answers with a single space.',
  }
}
export function task<const K extends readonly Key[]>(
  keys: K,
  prompt: string,
  examples: Input<K>[],
  random: (i: number) => Input<K>,
  solve: (...values: Input<K>) => number | string,
  explanation: string,
  linked = false,
) {
  const spec = inputs(keys, linked)
  const fixture = (rows: Input<K>[]) => ({
    input: [
      rows.length,
      ...rows.map((row) =>
        row.flatMap((x) => (Array.isArray(x) ? [x.length, ...x] : [x])).join(' '),
      ),
    ].join('\n'),
    expected: rows.map((row) => solve(...row)).join('\n'),
  })
  return {
    prompt,
    ...spec,
    fixture: (rows: Input<K>[]) => fixture(rows),
    make() {
      const sample = fixture(examples.slice(0, 2))
      const cases = shuffle([...examples, ...list(16 - examples.length, random)])
      return { sample, final: fixture(cases), explanation }
    },
  }
}
