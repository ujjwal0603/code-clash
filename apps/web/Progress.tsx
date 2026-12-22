import { useEffect, useState } from 'react'
import {
  Award,
  Bug,
  CalendarCheck,
  Check,
  ChevronDown,
  Compass,
  Crown,
  Flame,
  Layers,
  LockKeyhole,
  Medal,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react'
import { badges, badgeKeys, type BadgeKey, type Progress } from '../../packages/contracts/progress'
import './progress.css'

const symbols = {
  spark: Zap,
  scout: Bug,
  hattrick: Flame,
  sunrise: Sun,
  week: CalendarCheck,
  explorer: Compass,
  polyglot: Layers,
  crown: Crown,
  legend: Medal,
}
const ink = [
  '#ffdb63',
  '#80e5bf',
  '#ff945b',
  '#ffcf64',
  '#ada5ff',
  '#91dbfc',
  '#ffb0c7',
  '#ffd742',
  '#fb8367',
]
const dateLabel = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

type Result = { owner: string; info: Progress; event: string; unlocked: BadgeKey[] }
export function useProgress(owner: string | undefined, event: string) {
  const [record, set] = useState<Result>()
  const [error, failed] = useState(false)
  useEffect(() => {
    if (!owner) {
      set(undefined)
      failed(false)
      return
    }
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function load() {
      clearTimeout(timer)
      let delay = 45000
      try {
        const res = await fetch('/api/v1/me/progress', { cache: 'no-store', signal: abort.signal })
        if (!res.ok) throw Error('Progress unavailable')
        const info: Progress = await res.json()
        if (abort.signal.aborted) return
        failed(false)
        delay = Math.max(1000, info.refreshInMs + 500)
        set((old) => {
          const previous = old?.owner === owner ? old : undefined
          const unlocked =
            previous && event ? info.earned.filter((k) => !previous.info.earned.includes(k)) : []
          return {
            owner: owner!,
            info,
            event,
            unlocked: previous?.event === event ? previous.unlocked : unlocked,
          }
        })
      } catch {
        if (!abort.signal.aborted) failed(true)
      }
      if (!abort.signal.aborted) timer = setTimeout(load, delay)
    }
    void load()
    const focus = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', focus)
    return () => {
      abort.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', focus)
    }
  }, [owner, event])
  const data = owner && record?.owner === owner ? record : undefined
  return {
    info: data?.info,
    unlocked: data?.event === event ? data.unlocked : [],
    fresh: data?.event === event,
    error,
  }
}
type State = ReturnType<typeof useProgress>

function Emblem({ id, won }: { id: BadgeKey; won: boolean }) {
  const Symbol = symbols[id]
  return (
    <span className={'emblem' + (won ? ' earned' : '')} aria-hidden="true">
      <svg className="crest" viewBox="0 0 54 60" fill="none">
        <path
          d="M11 30h32v27L27 50 11 57z"
          fill={won ? '#6756e7' : '#cdcccb'}
          stroke="#252331"
          strokeWidth="2.3"
        />
        <path
          d="M17 3h20l14 14v19L37 50H17L3 36V17z"
          stroke="#252331"
          strokeWidth="2.5"
          fill={won ? ink[badgeKeys.indexOf(id)] : '#e8e6dd'}
        />
        <path d="M9 23v-4L19 9h12" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <Symbol className="crestSymbol" size={23} />
    </span>
  )
}
function PixelFire() {
  return (
    <svg className="ccFire" aria-hidden="true" viewBox="0 0 24 26" shapeRendering="crispEdges">
      <path fill="#211f2b" d="M10 0h4v3h3v4h2v4h2v3h2v7h-2v2h-3v2H6v-2H3v-2H1v-9h2V8h3v3h2V6h2z" />
      <path fill="#ff692f" d="M12 3h2v3h1v3h2v5h2v2h2v4h-2v2h-3v1H8v-1H5v-2H3v-6h2v2h3v-3h2V8h2z" />
      <path fill="#ffdf55" d="M11 12h2v3h2v3h2v3h-2v2H9v-2H7v-3h2v-2h2z" />
      <path fill="#fffadd" d="M11 18h2v2h1v3h-4v-3h1z" />
    </svg>
  )
}

export function ProgressHub({ state, player }: { state: State; player?: string }) {
  const [expanded, toggle] = useState(false)
  const { info, error } = state
  const done = info?.recent.at(-1)?.solved
  const count = info?.earned.length ?? 0
  return (
    <section className="progressHub" aria-label="Streak and badges">
      <div className="progressStrip">
        <div className="streakIntro">
          <PixelFire />
          <div>
            <strong>
              {info
                ? info.current + '-day streak'
                : player
                  ? error
                    ? 'Progress unavailable'
                    : 'Loading progress…'
                  : 'Start a streak'}
            </strong>
            <span>
              {info
                ? 'Best ' +
                  info.totals.longest +
                  (info.totals.longest === 1 ? ' day · ' : ' days · ') +
                  (done ? 'Today complete' : 'Solve one today')
                : 'One correct solve per day'}
            </span>
          </div>
        </div>
        {info ? (
          <ol className="weekTrail" aria-label="Last seven days, Indian time">
            {info.recent.map(({ date, solved }, i) => {
              const label = dateLabel.format(new Date(date))
              const text = label + (solved ? ' · Solved' : ' · No solve')
              return (
                <li
                  key={date}
                  title={text}
                  aria-label={text}
                  className={(solved ? 'marked ' : '') + (i === 6 ? 'today' : '')}
                >
                  <span>{solved ? <Check size={15} /> : Number(date.slice(-2))}</span>
                  <b>
                    {i === 6
                      ? 'Today'
                      : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][new Date(date).getUTCDay()]}
                  </b>
                </li>
              )
            })}
          </ol>
        ) : (
          <div className="previewBadges" aria-hidden="true">
            {(['spark', 'scout', 'hattrick'] as BadgeKey[]).map((k) => (
              <Emblem key={k} id={k} won />
            ))}
          </div>
        )}
        <button
          type="button"
          aria-controls="my-awards"
          className="showAwards"
          aria-expanded={expanded}
          onClick={() => toggle(!expanded)}
        >
          <Award /> Badges {info ? count + ' / ' + badgeKeys.length : ''}
          <ChevronDown size={18} />
        </button>
      </div>
      <div id="my-awards" hidden={!expanded}>
        <p>
          Fix a bug or pass a final submission in a finished duel. Practice counts. Days reset at
          midnight IST. Your best streak and badges stay with your player.
        </p>
        {player && !info ? (
          <p aria-live="polite">
            {error ? 'Could not load your badges. Retrying shortly.' : 'Loading badges…'}
          </p>
        ) : (
          <div className="awardGrid">
            {badgeKeys.map((id) => {
              const { goal, target, name, metric } = badges[id]
              const won = !!info?.earned.includes(id)
              const achieved = info?.totals[metric] ?? 0
              return (
                <div key={id} className={'awardTile' + (won ? ' won' : '')}>
                  <Emblem id={id} won={won} />
                  <div>
                    <strong>{name}</strong>
                    <span>{goal}</span>
                    <b>
                      {won ? (
                        <>
                          <Check /> Earned
                        </>
                      ) : (
                        <>
                          <LockKeyhole /> {achieved} / {target}
                        </>
                      )}
                    </b>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

export function ProgressResult({ state }: { state: State }) {
  const { info, unlocked, fresh } = state
  if (!fresh || !info) return null
  return (
    <div className="ccReward" aria-live="polite">
      <PixelFire />
      <div>
        <strong>{info.current}-day streak</strong>
        <span>
          {info.recent.at(-1)?.solved
            ? 'Today complete'
            : 'Best ' + info.totals.longest + (info.totals.longest === 1 ? ' day' : ' days')}
        </span>
      </div>
      {unlocked.length > 0 && (
        <div className="newBadges">
          <Sparkles size={18} aria-hidden="true" />
          <b>Unlocked</b>
          {unlocked.map((id) => (
            <span key={id}>
              <Emblem id={id} won />
              {badges[id].name}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
