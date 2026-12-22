import { useState, useEffect } from 'react'
import { ArrowRight, ArrowUpRight, RefreshCw } from 'lucide-react'
import { levelFor, type Difficulty } from '../../packages/contracts'
import { editions, labelFor, type Edition } from '../../packages/contracts/catalog'

type Problem = {
  contestId: number
  index: string
  name: string
  rating: number
  topic: string
  level: Difficulty
}
const fallback: [number, string, string, number][] = [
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

  [166, 'A', 'Rank List', 1200],
  [4, 'C', 'Registration System', 1300],
  [706, 'C', 'Hard problem', 1600],
  [20, 'C', 'Dijkstra?', 1900],
  [339, 'D', 'Xenia and Bit Operations', 1700],
  [580, 'D', 'Kefa and Dishes', 1800],
  [5, 'C', 'Longest Regular Bracket Sequence', 1900],
  [295, 'B', 'Greg and Graph', 1700],
]
const saved: Problem[] = fallback.map(([contestId, index, name, rating]) => ({
  contestId,
  index,
  name,
  rating,
  topic: 'Practice',
  level: rating < 1200 ? 'Easy' : rating < 1600 ? 'Medium' : 'Hard',
}))
const external = { target: '_blank', rel: 'noreferrer' }

type Progress = { key: string; solved: boolean }
type Props = {
  player?: string
  rating: number
  disabled: boolean
  onSolve: (edition: Edition) => void
}
export function Practice({ player, rating, disabled, onSolve }: Props) {
  const [query, search] = useState('')
  const [fresh, onlyFresh] = useState(false)
  const [history, remember] = useState<Progress[] | undefined>(player ? undefined : [])
  useEffect(() => {
    if (!player) return
    const controller = new AbortController()
    void fetch('/api/v1/me/library', { signal: controller.signal, cache: 'no-store' })
      .then(async (res) => {
        if (res.ok) {
          const entries = await res.json()
          if (Array.isArray(entries)) remember(entries)
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [player])
  const [feed, setFeed] = useState<Problem[]>([])
  const [provider, select] = useState<'LeetCode' | 'Codeforces' | 'Extra links'>('LeetCode')
  const [filter, setFilter] = useState<Difficulty | 'Auto'>('Auto')
  const [start, setStart] = useState(0)
  const level = filter === 'Auto' ? levelFor(rating) : filter
  useEffect(() => {
    if (provider !== 'Extra links') return
    const controller = new AbortController()
    void fetch('/api/v1/practice', { signal: controller.signal })
      .then((res) => res.json())
      .then((v) => {
        if (Array.isArray(v.items)) setFeed(v.items)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [provider])
  const fetched = feed.filter((p) => p.level === level)
  const target = Math.max(800, rating - 200)
  const cf = (fetched.length >= 3 ? fetched : saved.filter((p) => p.level === level)).sort(
    (a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target),
  )

  const extra = provider === 'Extra links'
  const progress = new Map(history?.map((p, i) => [p.key, { solved: p.solved, order: i }]))
  const pool = editions.filter((p) => p.source === provider && p.difficulty === level)
  const remaining = pool.filter((c) => !progress.has(c.key)).length
  const term = query.trim().toLowerCase()
  const cards = pool
    .filter(
      (c) =>
        (!fresh || !progress.has(c.key)) &&
        [c.title, c.topic, c.key, labelFor(c)].some((v) => v.toLowerCase().includes(term)),
    )
    .sort((a, b) => (progress.get(a.key)?.order ?? -1) - (progress.get(b.key)?.order ?? -1))
  const size = extra ? cf.length : cards.length
  const offset = start >= size ? 0 : start
  return (
    <section className="cf" aria-label="Practice library">
      <div className="row">
        <h2>Practice library</h2>
        <div className="browsePages">
          <span>
            {size ? offset + 1 : 0}–{Math.min(offset + 3, size)} of {size}
          </span>
          <button
            disabled={size <= 3}
            onClick={() => setStart(offset + 3 >= size ? 0 : offset + 3)}
          >
            Next three <RefreshCw size={16} />
          </button>
        </div>
      </div>
      <p>
        {extra
          ? 'Additional Codeforces links open externally. Choose a source tab to solve inside CodeClash.'
          : `${editions.length} playable problems. Practise against Tempo Bot without changing Elo. Ranked duels favour unseen questions.`}
      </p>
      <div className="libraryFilters">
        {(['LeetCode', 'Codeforces', 'Extra links'] as const).map((p) => (
          <button
            key={p}
            aria-pressed={provider === p}
            onClick={() => {
              select(p)
              search('')
              onlyFresh(false)
              setStart(0)
            }}
          >
            {p}
            {p === 'Extra links' && <ArrowUpRight size={15} />}
          </button>
        ))}
        <select
          aria-label="Practice difficulty"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as Difficulty | 'Auto')
            search('')
            onlyFresh(false)
            setStart(0)
          }}
        >
          <option value="Auto">Auto · {levelFor(rating)}</option>
          {['Easy', 'Medium', 'Hard'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      {!extra && (
        <div className="poolTools">
          <input
            type="search"
            value={query}
            placeholder="Search title, topic or number"
            aria-label="Search practice problems"
            onChange={(e) => {
              search(e.target.value)
              setStart(0)
            }}
          />
          {player && history && (
            <>
              <span>
                {pool.length - remaining} of {pool.length} tried ·{' '}
                {pool.filter((c) => progress.get(c.key)?.solved).length} solved
              </span>
              <button
                aria-pressed={fresh}
                onClick={() => {
                  onlyFresh(!fresh)
                  setStart(0)
                }}
              >
                Unplayed ({remaining})
              </button>
            </>
          )}
        </div>
      )}
      <div>
        {!size && (
          <div className="emptyPool">
            {!remaining && fresh
              ? 'You’ve tried every problem in this set.'
              : 'No matches in this source and level.'}{' '}
            <button
              onClick={() => {
                search('')
                onlyFresh(false)
                setStart(0)
              }}
            >
              Show all
            </button>
          </div>
        )}
        {[0, 1, 2].map((i) => {
          const pos = offset + i
          if (pos >= size) return null
          if (extra) {
            const p = cf[pos]
            return (
              <a
                key={p.contestId + p.index}
                {...external}
                href={`https://codeforces.com/problemset/problem/${p.contestId}/${p.index}`}
              >
                <small>
                  {p.contestId}
                  {p.index} · {p.rating}
                </small>
                {p.name}
                <span>{p.topic}</span>
                <ArrowUpRight />
              </a>
            )
          }

          const card = cards[pos]
          return (
            <div key={card.key} className="studyCard">
              <small>
                {labelFor(card)} · {level}
                {progress.has(card.key) && (
                  <b className="playedState">
                    {progress.get(card.key)?.solved ? 'Solved' : 'Tried'}
                  </b>
                )}
              </small>
              <strong>{card.title}</strong>
              <span>{card.topic}</span>
              <div className="cardActions">
                <button className="paper" disabled={disabled} onClick={() => onSolve(card)}>
                  Solve here <ArrowRight size={16} />
                </button>
                {card.guide && (
                  <a {...external} href={'https://www.geeksforgeeks.org/dsa/' + card.guide + '/'}>
                    GFG guide <ArrowUpRight />
                  </a>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
