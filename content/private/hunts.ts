import { createHash } from 'node:crypto'
function id(s: string) {
  const h = createHash('sha256')
    .update('polyglot-hunts-v1/' + s)
    .digest('hex')
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    '4' + h.slice(13, 16),
    'a' + h.slice(17, 20),
    h.slice(20, 32),
  ].join('-')
}
type Challenge = [string, string, string, string[], number, string]
const cpp: Challenge[] = [
  [
    'Vanishing coins',
    'Double every value in a vector of small integers in place. Replace the loop header.',
    'void boost(vector<int>& a) {\n  for (auto x : a)\n    x *= 2;\n}',
    [
      'for (const auto& x : a)',
      'for (auto& x : a)',
      'for (auto x : a)',
      'for (int x = 0; x < a.size(); ++x)',
    ],
    1,
    'A reference aliases each vector element. A copy changes only the loop variable.',
  ],
  [
    'Half time',
    'Return the exact half of any small integer, including odd inputs.',
    'double half(int n) {\n  return n / 2;\n}',
    ['return n % 2;', 'return double(n / 2);', 'return n / 2.0;', 'return n >> 1;'],
    2,
    'A floating-point divisor preserves the fractional part before the result is returned.',
  ],
  [
    'Back of the line',
    'Read the final element of a nonempty vector.',
    'int tail(const vector<int>& a) {\n  return a[a.size()];\n}',
    ['return a.back();', 'return a.front();', 'return a.at(a.size());', 'return a[1];'],
    0,
    'back() accesses the last element. The index size() lies past the end.',
  ],
  [
    'Signal check',
    'Test whether two integers are equal without modifying either value.',
    'bool same(int a, int b) {\n  return a = b;\n}',
    ['return a != b;', 'return a && b;', 'return a <= b;', 'return a == b;'],
    3,
    'A single equals sign assigns. The equality operator compares both operands.',
  ],
]
const java: Challenge[] = [
  [
    'Badge scanner',
    'Check whether two non-null strings contain the same characters.',
    'boolean matches(String a, String b) {\n  return a == b;\n}',
    [
      'return a.contains(b);',
      'return a.equals(b);',
      'return a.length() == b.length();',
      'return a != b;',
    ],
    1,
    'equals compares the sequence of characters. == compares object references.',
  ],
  [
    'Extra lap',
    'Visit every array index exactly once in ascending order. Replace the loop header.',
    'void clear(int[] a) {\n  for (int i=0; i<=a.length; i++)\n    a[i] = 0;\n}',
    [
      'for (int i=1; i<a.length; i++)',
      'for (int i=0; i<a.length-1; i++)',
      'for (int i=0; i<a.length; i++)',
      'for (int i=0; i<=a.length; i+=2)',
    ],
    2,
    'The valid indices run from zero to length minus one. An empty array needs zero iterations.',
  ],
  [
    'Quiet counter',
    'Count all positive values. Replace only the line inside the loop.',
    'int count(int[] a) {\n  int k = 0;\n  for (int x : a)\n    if (x > 0) k = k++;\n  return k;\n}',
    ['if (x >= 0) k++;', 'if (x > 0) k = 1;', 'if (x > 0) k += x;', 'if (x > 0) k++;'],
    3,
    'Post-increment returns the previous value. Assigning that value back undoes the increment.',
  ],
  [
    'Name tag',
    'Return the original string with a single exclamation mark appended. Replace the middle line.',
    'String cheer(String s) {\n  s.concat("!");\n  return s;\n}',
    ['s = s.concat("!");', 's.concat("!!");', 's = "!" + s;', 's = s.trim();'],
    0,
    'Strings are immutable. Store the new string returned by concat.',
  ],
]
export const extraHunts = Object.entries({ cpp, java }).flatMap(([language, tasks]) =>
  tasks.map(([title, prompt, code, choices, right, explanation]) => {
    const options = choices.map((text, i) => ({ id: id(title + i), text }))
    return {
      id: id(title),
      version: 1,
      kind: 'bug',
      pub: { language, title, prompt, code, options },
      priv: { correctId: options[right].id, explanation },
    }
  }),
)
