import { Component, useLayoutEffect, useRef, useState, useEffect, type ReactNode } from 'react'
import {
  ArrowLeft,
  BookOpen,
  CircleHelp,
  History,
  LogOut,
  Trophy,
  UserRound,
  X,
} from 'lucide-react'
import { api, type Player } from './client'
import { tier } from './Rating'
export type Screen = 'home' | 'history' | 'leaderboard' | 'room' | 'daily' | 'preview'

export function jumpTo(id: string) {
  const target = document.getElementById(id)
  target?.focus({ preventScroll: true })
  target?.scrollIntoView({ block: 'start' })
}

export function Header({
  me,
  screen,
  points,
  inRoom,
  busy,
  signin,
  show,
  open,
  logout,
}: {
  me: Player | null
  screen: Screen
  points?: number
  inRoom: boolean
  busy: boolean
  signin: ReactNode
  show: (screen: Screen) => void
  open: (name: string) => void
  logout: () => void
}) {
  return (
    <>
      <button className="skip" onClick={() => jumpTo('content')}>
        Skip to content
      </button>
      <header>
        <nav aria-label="Main">
          <button
            className="brand"
            onClick={() => {
              show(inRoom ? 'room' : 'home')
              window.scrollTo(0, 0)
            }}
          >
            <img src="/mark.svg" alt="" width="38" height="38" />
            CodeClash
          </button>
          <div className="nav">
            {screen === 'home' && (
              <button
                className="navLink"
                aria-label="Practice library"
                onClick={() => jumpTo('practice')}
              >
                <BookOpen />
                <span>Practice</span>
              </button>
            )}
            {me && (
              <>
                <button
                  className="navLink"
                  aria-label="History"
                  title="Match history"
                  aria-current={screen === 'history' ? 'page' : undefined}
                  onClick={() => show('history')}
                >
                  <History />
                  <span>History</span>
                </button>
                <button
                  className="navLink"
                  title="Leaderboard"
                  aria-label="Ranks"
                  aria-current={screen === 'leaderboard' ? 'page' : undefined}
                  onClick={() => show('leaderboard')}
                >
                  <Trophy />
                  <span>Ranks</span>
                </button>
              </>
            )}
            {!inRoom && (
              <button
                className="navLink"
                aria-label="How to play"
                title="How to play"
                onClick={() => open('tour')}
              >
                <CircleHelp />
                <span>How to play</span>
              </button>
            )}
            {!me ? (
              signin || (
                <span className="status">
                  <i /> Guest play
                </span>
              )
            ) : inRoom ? (
              <span className="badge">
                {me.nickname}
                {me.verified && ' · ' + points}
              </span>
            ) : (
              <>
                <button
                  className="badge"
                  aria-label="Account"
                  title="Account"
                  onClick={() => open('account')}
                >
                  <UserRound />
                  <span>
                    {me.nickname}
                    {me.verified && ' · ' + points}
                  </span>
                </button>
                <button
                  className="navLink"
                  title="Log out"
                  aria-label="Log out"
                  disabled={busy}
                  onClick={logout}
                >
                  <LogOut />
                </button>
              </>
            )}
          </div>
        </nav>
      </header>
    </>
  )
}

export function Modal({
  title,
  size = '',
  close,
  children,
}: {
  title: string
  size?: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const modal = ref.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  return (
    <dialog
      className={size}
      aria-labelledby="dialog-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <button className="close" aria-label="Close" onClick={close}>
        <X />
      </button>
      <h2 id="dialog-title">{title}</h2>
      {children}
    </dialog>
  )
}

type Ranking = { nickname: string; rating: number; games: number }
type HistoryRow = {
  kind: string
  bot: boolean
  ranked: boolean
  pace: 'blitz' | 'rapid'
  outcome: string
  delta: number | null
  after: number | null
  reason: string
  finished_at: string
}
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
function Game({ r }: { r: HistoryRow }) {
  const pace = r.pace === 'blitz' ? 'Blitz' : 'Rapid'
  const game = r.bot
    ? 'Bot practice · ' + pace
    : r.kind === 'bug'
      ? 'Bug Hunt'
      : pace + ' Code Duel'
  const detail =
    r.reason === 'forfeit'
      ? ' by forfeit'
      : r.reason === 'disconnect'
        ? ' by disconnect'
        : r.reason === 'abandoned'
          ? ' · Both away'
          : ''
  return (
    <li>
      <div>
        <b>{game}</b>
        <time dateTime={r.finished_at}>{dateFormat.format(new Date(r.finished_at))}</time>
      </div>
      <span className={'outcome ' + r.outcome.toLowerCase()}>
        {r.outcome}
        {detail}
      </span>
      <strong>
        {r.delta != null
          ? (r.delta > 0 ? '+' : '') + r.delta + ' → ' + r.after + ' Elo'
          : r.ranked
            ? 'No change'
            : 'Unrated'}
      </strong>
    </li>
  )
}

export function Board({
  screen,
  pace,
  back,
}: {
  screen: 'history' | 'leaderboard'
  pace: 'blitz' | 'rapid'
  back: () => void
}) {
  const history = screen === 'history'
  const [ladder, choose] = useState(pace)
  const [page, setPage] = useState(0)
  const [list, setList] = useState<Array<Ranking | HistoryRow>>()
  const [failure, error] = useState('')
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let active = true
    error('')
    setList(undefined)
    void api<Array<Ranking | HistoryRow>>(
      (history ? 'me/matches' : 'leaderboard') + '?cursor=' + page + '&pace=' + ladder,
    )
      .then((data) => {
        if (active) setList(data)
      })
      .catch((e) => {
        if (active) error(e.message)
      })
    return () => {
      active = false
    }
  }, [page, ladder, history, attempt])
  const move = (position: number) => {
    setPage(position)
    jumpTo('content')
  }
  return (
    <article className="board">
      <div className="row">
        <button className="back" onClick={back}>
          <ArrowLeft />
          Back
        </button>
        {!history && (
          <div className="paces" role="group" aria-label="Ranking clock">
            {(['rapid', 'blitz'] as const).map((clock) => (
              <button
                key={clock}
                aria-pressed={ladder === clock}
                onClick={() => {
                  choose(clock)
                  setPage(0)
                }}
              >
                {clock === 'blitz' ? 'Blitz' : 'Rapid'}
              </button>
            ))}
          </div>
        )}
      </div>
      <h1>{history ? 'Match history' : (ladder === 'rapid' ? 'Rapid' : 'Blitz') + ' rankings'}</h1>
      {failure ? (
        <p role="alert">
          {failure}
          <button onClick={() => retry((n) => n + 1)}>Retry</button>
        </p>
      ) : !list ? (
        <p role="status">Loading results…</p>
      ) : !list.length ? (
        <p>
          {page
            ? 'You’ve reached the end.'
            : history
              ? 'Complete a duel to see your results here.'
              : 'The first completed ranked duel will open this leaderboard.'}
        </p>
      ) : (
        <ol start={page + 1} aria-label={history ? 'Match results' : 'Ranked players'}>
          {list.map((r, i) =>
            'nickname' in r ? (
              <li key={i}>
                <span className="place">#{page + i + 1}</span>
                <div>
                  <b>{r.nickname}</b>
                  <span>
                    {tier(r.rating)} · {r.games} {r.games === 1 ? 'game' : 'games'}
                    {r.games < 5 ? ' · Provisional' : ''}
                  </span>
                </div>
                <strong>{r.rating} Elo</strong>
              </li>
            ) : (
              <Game key={i} r={r} />
            ),
          )}
        </ol>
      )}
      <div className="actions">
        {page > 0 && (
          <button className="paper" onClick={() => move(page - 50)}>
            Previous
          </button>
        )}
        {list?.length === 50 && (
          <button className="paper" onClick={() => move(page + 50)}>
            Next
          </button>
        )}
      </div>
    </article>
  )
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <section className="recovery">
        <h2>We couldn’t open this screen.</h2>
        <p>The server keeps your match running. Reload to reconnect.</p>
        <button className="primary" onClick={() => location.reload()}>
          Reload CodeClash
        </button>
      </section>
    ) : (
      this.props.children
    )
  }
}
