import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
// Curated problemset.problems metadata. Codeforces hosts the statements and submissions.
const catalog: [number, string, string, number][] = [
  [231, 'A', 'Team', 800],
  [266, 'A', 'Stones on the Table', 800],
  [158, 'A', 'Next Round', 800],
  [580, 'A', 'Kefa and First Steps', 900],
  [160, 'A', 'Twins', 900],
  [96, 'A', 'Football', 900],
  [230, 'A', 'Dragons', 1000],
  [118, 'A', 'String Task', 1000],
  [363, 'B', 'Fence', 1100],
  [706, 'B', 'Interesting drink', 1100],
  [474, 'B', 'Worms', 1200],
  [1352, 'B', 'Same Parity Summands', 1200],
  [455, 'A', 'Boredom', 1500],
]
export function Practice({ rating }: { rating: number }) {
  const [start, setStart] = useState(0)
  const choices = [...catalog].sort(
    (a, b) => Math.abs(a[3] - (rating - 200)) - Math.abs(b[3] - (rating - 200)),
  )
  return (
    <section className="cf">
      <div className="row">
        <h2>Codeforces practice</h2>
        <button onClick={() => setStart((start + 3) % choices.length)}>Next three ↻</button>
      </div>
      <p>Try these on Codeforces between matches. Practice leaves both ratings unchanged.</p>
      <div>
        {[0, 1, 2].map((i) => {
          const [contest, index, name, level] = choices[(start + i) % choices.length]
          return (
            <a
              key={contest + index}
              href={`https://codeforces.com/problemset/problem/${contest}/${index}`}
              target="_blank"
              rel="noreferrer"
            >
              <small>
                {contest}
                {index} · {level}
              </small>
              {name}
              <ArrowUpRight />
            </a>
          )
        })}
      </div>
    </section>
  )
}
