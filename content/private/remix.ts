import { shuffle } from './edition-format'
import type { releases } from './releases'
type Component = (typeof releases)[keyof typeof releases]
type Batch = { input: string; expected: string }
function mix(a: Batch, b: Batch, perPart: number) {
  const rows = [a, b].flatMap((part, i) => {
    const answers = part.expected.split('\n')
    return part.input
      .split('\n')
      .slice(1, perPart + 1)
      .map((line, j) => [String(i + 1) + ' ' + line, answers[j]])
  })
  if (perPart > 1) shuffle(rows)
  return {
    input: [rows.length, ...rows.map((r) => r[0])].join('\n'),
    expected: rows.map((r) => r[1]).join('\n'),
  }
}
// All three starters are built from the same input descriptions used in the single tasks.
export function remix(a: Component, b: Component) {
  const block = (lines: string[], indent: number) =>
    lines.map((l) => ' '.repeat(indent) + l).join('\n')
  const cpp = (part: Component) => block([...part.parser.cpp, "cout << 0 << '\\n';"], 12)
  const java = (part: Component) => block([...part.parser.java, 'System.out.println(0);'], 16)
  const py = (part: Component) => block([...part.parser.py, 'print(0)'], 8)
  const starters = {
    cpp: `#include <bits/stdc++.h>
using namespace std;
int main(){
    int t; cin >> t;
    while(t--){
        int part; cin >> part;
        if(part == 1){
${cpp(a)}
        }else{
${cpp(b)}
        }
    }
}`,
    java: `import java.util.*;
class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int t = in.nextInt();
        while (t-- > 0) {
            int part = in.nextInt();
            if (part == 1) {
${java(a)}
            } else {
${java(b)}
            }
        }
    }
}`,
    python3: `for _ in range(int(input())):
    row = iter(input().split())
    part = int(next(row))
    if part == 1:
${py(a)}
    else:
${py(b)}`,
  }
  return {
    starters,
    format:
      'Read T first. Each case starts with a part number. After 1 read ' +
      a.parser.description +
      '. After 2 read ' +
      b.parser.description +
      '. Print one line per case, with spaces between multiple values.',
    prompt: 'Write one program for both parts.\n\n1. ' + a.prompt + '\n\n2. ' + b.prompt,
    make() {
      const x = a.make(),
        y = b.make()
      return {
        sample: mix(x.sample, y.sample, 1),
        final: mix(x.final, y.final, 8),
        explanation: 'Part 1. ' + x.explanation + ' Part 2. ' + y.explanation,
      }
    },
  }
}
