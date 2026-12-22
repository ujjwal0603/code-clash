import { useEffect, useRef, useState } from 'react'
import { basicSetup, EditorView } from 'codemirror'
import { python } from '@codemirror/lang-python'
import { cpp } from '@codemirror/lang-cpp'
import { java } from '@codemirror/lang-java'
import { oneDark } from '@codemirror/theme-one-dark'
import { allCards as editions, labelFor } from '../../packages/contracts/catalog'
import { languageNames, type Language, type Match, language } from '../../packages/contracts'

const starter = {
  cpp: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    int t;
    cin >> t;
    while (t--) {
        int n;
        cin >> n;
        vector<int> a(n);
        for (int &x : a) cin >> x;
        // Replace 0 with your answer.
        cout << 0 << '\\n';
    }
}`,
  java: `import java.util.Scanner;

class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int t = in.nextInt();
        while (t-- > 0) {
            int n = in.nextInt();
            int[] a = new int[n];
            for (int i = 0; i < n; i++)
                a[i] = in.nextInt();
            // Replace 0 with your answer.
            System.out.println(0);
        }
    }
}`,
  python3: `for _ in range(int(input())):
    n, *a = map(int, input().split())
    print(0)`,
}
const tutorial = {
  title: 'Practice · Signal boost',
  prompt:
    'For each array, print the sum of its positive numbers. The first line gives T, the number of test cases. Each following line starts with n and contains n space-separated integers.',
  example: 'Input\n2\n4 3 -1 2 0\n3 -2 -4 -6\nOutput\n5\n0',
  code: starter.python3,
}
type Props = {
  m: Match
  compiler?: string
  player: string
  busy: boolean
  send: (path: string, source: string, lang: Language) => void
}
function Verdicts({ m }: { m: Match }) {
  return (
    <section className="judgePanel" aria-label="Judge results" aria-live="polite">
      <h3>Judge results</h3>
      {!m.attempts.length && (
        <p>Run the sample to see your output. Submit to check the private cases.</p>
      )}
      {m.attempts
        .slice()
        .reverse()
        .map((a) => (
          <div key={a.id} className={'verdict ' + a.verdict}>
            <div>
              <b>
                {a.type} · {a.verdict}
              </b>{' '}
              {a.language && languageNames[a.language]}
            </div>
            {a.verdict === 'error' && (
              <p>
                The judge couldn’t run your program. A failed final check voids the match without
                changing Elo.
              </p>
            )}
            {a.verdict === 'wrong' && a.type === 'final' && (
              <p>Your output differed on at least one test. Check edge cases and spacing.</p>
            )}
            {a.type === 'sample' && a.feedback != null && (
              <>
                <small>
                  {a.verdict === 'runtime' || a.verdict === 'compile'
                    ? 'Compiler message'
                    : 'Your output'}
                </small>
                <pre>{a.feedback || '(empty)'}</pre>
              </>
            )}
          </div>
        ))}
    </section>
  )
}
export default function Editor(props: Props | { m?: never }) {
  const m = props.m
  if (m && ['FINISHED', 'VOID'].includes(m.state)) {
    const key = 'draft:' + props.player + ':' + m.id + ':final'
    let last: { id: string; language: Language; source: string } | undefined
    try {
      last = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    } catch {
      /* Older tabs have no saved submission. */
    }
    const item = editions.find((e) => e.key === m.puzzle?.edition)
    return (
      <div className="duel review">
        <div>
          <span className="topic">
            {item ? labelFor(item) + ' · ' : ''}
            {m.puzzle?.difficulty}
          </span>
          <h2>{m.puzzle?.title}</h2>
          <p>{m.puzzle?.prompt}</p>
          {item?.guide && m.state === 'FINISHED' && (
            <a
              className="guideLink"
              target="_blank"
              rel="noreferrer"
              href={'https://www.geeksforgeeks.org/dsa/' + item.guide + '/'}
            >
              Review the technique on GFG ↗
            </a>
          )}
          <Verdicts m={m} />
        </div>
        {last && m.attempts.some((a) => a.id === last?.id && a.type === 'final') && (
          <div>
            <h3>Your last submission · {languageNames[last.language]}</h3>
            <pre>{last.source}</pre>
          </div>
        )}
      </div>
    )
  }
  return <Workspace {...props} />
}
function Workspace(props: Props | { m?: never }) {
  const { m } = props
  const item = editions.find((e) => e.key === m?.puzzle?.edition)
  const starters = m?.puzzle?.starters
  const puzzle = m?.puzzle ?? tutorial
  const prefix = ['draft', m ? props.player : 'preview', m?.id ?? 'sample', puzzle.title].join(':')
  const supported = m ? m.languages : language.options
  const [lang, select] = useState<Language>(() => {
    const saved = sessionStorage.getItem(prefix) as Language
    return supported.includes(saved) ? saved : (supported[0] ?? 'cpp')
  })
  const [size, setSize] = useState(0)
  const [blocked, showBlocked] = useState(false)
  const box = useRef<HTMLDivElement>(null),
    editor = useRef<EditorView | null>(null)
  const key = prefix + ':' + lang
  useEffect(() => {
    showBlocked(false)
    sessionStorage.setItem(prefix, lang)
    const doc =
      sessionStorage.getItem(key) ??
      starters?.[lang] ??
      (lang === 'python3' ? puzzle.code : starter[lang])
    setSize(new TextEncoder().encode(doc).length)
    const view = new EditorView({
      parent: box.current!,
      doc,
      extensions: [
        basicSetup,
        { cpp, java, python3: python }[lang](),
        oneDark,
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': languageNames[lang] + ' source' }),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) {
            const text = u.state.doc.toString()
            setSize(new TextEncoder().encode(text).length)
            sessionStorage.setItem(key, text)
          }
        }),
      ],
    })
    editor.current = view
    // Capture before CodeMirror's own clipboard/drop handlers. Do not read clipboard contents.
    const host = box.current!
    const handlers = [
      'paste',
      'cut',
      'copy',
      'drop',
      'dragstart',
      'dragover',
      'beforeinput',
      'keydown',
    ]
    let reset: ReturnType<typeof setTimeout>
    const guard = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        const key = e.key.toLowerCase()
        if (
          !((e.ctrlKey || e.metaKey) && ['c', 'x', 'v', 'insert'].includes(key)) &&
          !(e.shiftKey && ['insert', 'delete'].includes(key))
        )
          return
      }
      if (e instanceof InputEvent && !/Paste|Drop|Cut|Drag/.test(e.inputType)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.type === 'dragover') return
      showBlocked(true)
      clearTimeout(reset)
      reset = setTimeout(() => showBlocked(false), 2300)
    }
    handlers.forEach((name) => host.addEventListener(name, guard, true))
    return () => {
      handlers.forEach((name) => host.removeEventListener(name, guard, true))
      clearTimeout(reset)
      view.destroy()
    }
  }, [prefix, key, lang, puzzle.code])
  const disabled = !supported.includes(lang) || size > 32768 || !size
  return (
    <>
      <div className="duel">
        <div>
          {m?.puzzle?.difficulty && (
            <span className="topic">
              {item ? labelFor(item) + (item.pair ? '' : ' · CodeClash edition') : m.puzzle.topic} ·{' '}
              {m.puzzle.difficulty}
            </span>
          )}
          <h2>{puzzle.title}</h2>
          <p style={{ whiteSpace: 'pre-line' }}>{puzzle.prompt}</p>
          {m?.puzzle?.format && (
            <>
              <h3>Input &amp; output</h3>
              <p>{m.puzzle.format}</p>
            </>
          )}
          <h3>Sample</h3>
          <pre>{puzzle.example}</pre>
          {m && (
            <p className="fineprint">
              The first correct submission wins. Sample runs do not count. A judge failure can void
              the match.
            </p>
          )}
          {m ? (
            <p className="fineprint">
              Run and Submit send source to {props.compiler || 'the external judge'}. Keep secrets
              out of your code.
            </p>
          ) : (
            <p className="fineprint">
              Editor preview only. Your drafts stay in this tab. Switch languages to see each
              starter. Running code requires an active judge.
            </p>
          )}
        </div>
        <div>
          <div className="row">
            <label>
              Language
              <select value={lang} onChange={(e) => select(language.parse(e.target.value))}>
                {language.options.map((l) => (
                  <option key={l} value={l} disabled={!supported.includes(l)}>
                    {languageNames[l]}
                    {!supported.includes(l) ? ' · offline' : ''}
                  </option>
                ))}
              </select>
            </label>
            <small>{(size / 1024).toFixed(1)} / 32 KiB</small>
          </div>
          <div className="source" ref={box} />
          <div className={blocked ? 'typingRule blocked' : 'typingRule'} aria-live="polite">
            {blocked
              ? 'Action blocked. Type your solution in the editor.'
              : 'Type your solution here. Copy, cut, paste and drop are disabled.'}
          </div>
          {disabled && (
            <p>
              {!supported.includes(lang)
                ? 'Compiler unavailable. Choose another language.'
                : size
                  ? 'Shorten your code to 32 KiB.'
                  : 'Enter some code first.'}
            </p>
          )}
          {m && (
            <div className="actions">
              {['sample', 'final'].map((type) => {
                const attempts = m.attempts.filter((a) => a.type === type),
                  pending = attempts.some((a) => a.verdict === 'pending'),
                  sample = type === 'sample',
                  left = (sample ? 5 : 3) - attempts.length
                return (
                  <button
                    key={type}
                    className={sample ? 'paper' : 'primary'}
                    disabled={
                      props.busy || pending || left <= 0 || m.state !== 'ACTIVE' || disabled
                    }
                    onClick={() =>
                      props.send(
                        sample ? 'runs' : 'submissions',
                        editor.current!.state.doc.toString(),
                        lang,
                      )
                    }
                  >
                    {pending ? 'Judging…' : sample ? 'Run sample' : 'Submit'} ({left} left)
                  </button>
                )
              })}
            </div>
          )}
          {m && <Verdicts m={m} />}
        </div>
      </div>
    </>
  )
}
