import { useState, useEffect } from 'react'
import { ArrowUpRight, BookOpen, RefreshCw } from 'lucide-react'
import { levelFor, type Difficulty } from '../../packages/contracts'

// Each tutorial introduces a technique. The linked exercise may use different constraints.
const paths: Record<Difficulty, [string, string, string][]> = {
  Easy: [
    ['Two Sum', 'Hash maps', '2sum'],
    ['Valid Parentheses', 'Stack', 'check-for-balanced-parentheses-in-an-expression'],
    ['Move Zeroes', 'Two pointers', 'move-zeroes-end-array'],
    ['Best Time to Buy and Sell Stock', 'Arrays', 'best-time-to-buy-and-sell-stock'],
    ['Binary Search', 'Search', 'what-is-binary-search-algorithm'],
    ['Reverse Linked List', 'Linked lists', 'reverse-a-linked-list'],
  ],
  Medium: [
    ['Maximum Subarray', 'Dynamic programming', 'largest-sum-contiguous-subarray'],
    [
      'Longest Substring Without Repeating Characters',
      'Sliding window',
      'length-of-the-longest-substring-without-repeating-characters',
    ],
    ['Number of Islands', 'Graphs', 'find-the-number-of-islands-using-dfs'],
    ['Longest Increasing Subsequence', 'Sequences', 'longest-increasing-subsequence-dp-3'],
    ['Coin Change', 'Dynamic programming', 'find-minimum-number-of-coins-that-make-a-change'],
    ['Longest Palindromic Substring', 'Strings', 'longest-palindromic-substring'],
  ],
  Hard: [
    ['Trapping Rain Water', 'Two pointers', 'trapping-rain-water'],
    [
      'Largest Rectangle in Histogram',
      'Stack',
      'largest-rectangular-area-in-a-histogram-using-stack',
    ],
    [
      'Median of Two Sorted Arrays',
      'Binary search',
      'median-of-two-sorted-arrays-of-different-sizes',
    ],
    ['Sliding Window Maximum', 'Deque', 'sliding-window-maximum-set-2'],
    ['Wildcard Matching', 'Dynamic programming', 'wildcard-pattern-matching'],
    [
      'Minimum Window Substring',
      'Sliding window',
      'find-the-smallest-window-in-a-string-containing-all-characters-of-another-string',
    ],
  ],
}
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
export function Practice({ rating }: { rating: number }) {
  const [feed, setFeed] = useState<Problem[]>([])
  const [provider, select] = useState<'Guided' | 'Codeforces'>('Guided')
  const [filter, setFilter] = useState<Difficulty | 'Auto'>('Auto')
  const [start, setStart] = useState(0)
  const level = filter === 'Auto' ? levelFor(rating) : filter
  useEffect(() => {
    if (provider !== 'Codeforces') return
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
  const guided = provider === 'Guided'
  const size = guided ? paths[level].length : cf.length
  return (
    <section className="cf" aria-label="Practice library">
      <div className="row">
        <h2>Practice library</h2>
        <button onClick={() => setStart((start + 3) % size)}>
          Next three <RefreshCw size={16} />
        </button>
      </div>
      <p>
        {guided
          ? 'Start with a GeeksforGeeks guide, then solve the related problem on LeetCode.'
          : fetched.length >= 3
            ? 'Rated problems from the Codeforces API.'
            : 'Selected Codeforces problems from the saved collection.'}{' '}
        Practice leaves your Elo unchanged.
      </p>
      <div className="libraryFilters">
        {(['Guided', 'Codeforces'] as const).map((p) => (
          <button
            key={p}
            aria-pressed={provider === p}
            onClick={() => {
              select(p)
              setStart(0)
            }}
          >
            {p === 'Guided' ? 'LeetCode + GFG' : p}
          </button>
        ))}
        <select
          aria-label="Practice difficulty"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as Difficulty | 'Auto')
            setStart(0)
          }}
        >
          <option value="Auto">Auto · {levelFor(rating)}</option>
          {['Easy', 'Medium', 'Hard'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <div>
        {[0, 1, 2].map((i) => {
          const pos = (start + i) % size
          if (!guided) {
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
          const [title, topic, guide] = paths[level][pos]
          return (
            <div key={title} className="studyCard">
              <small>
                {level} · {topic}
              </small>
              <strong>{title}</strong>
              <a {...external} href={'https://www.geeksforgeeks.org/dsa/' + guide + '/'}>
                <BookOpen /> Learn on GFG
              </a>
              <a
                {...external}
                href={
                  'https://leetcode.com/problems/' + title.toLowerCase().replaceAll(' ', '-') + '/'
                }
              >
                Solve on LeetCode <ArrowUpRight />
              </a>
            </div>
          )
        })}
      </div>
    </section>
  )
}
