import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { io, type Socket } from 'socket.io-client'
import {
  Bot,
  Flag,
  WifiOff,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Copy,
  Gamepad2,
  Link2,
  LockKeyhole,
  LogOut,
  Medal,
  RotateCw,
  Share2,
  Sun,
  Trophy,
  Users,
  Terminal,
  X,
  History,
} from 'lucide-react'
import {
  language,
  languageNames,
  levelFor,
  queueBotSeconds,
  reconnectSeconds,
  type Difficulty,
  type Language,
  snapshot,
  type Match,
  type Puzzle,
} from '../../packages/contracts'
import { sources, type Track, type Edition } from '../../packages/contracts/catalog'
import Art from './Art'
import { ProgressHub, ProgressResult, useProgress } from './Progress'
import { Practice } from './Practice'
const SignIn = React.lazy(() => import('./SignIn'))
import './style.css'
import './arcade.css'
import { Rating, tier } from './Rating'
type Player = {
  id: string
  nickname: string
  verified: boolean
  rating: number
  games: number
  blitz_rating: number
  blitz_games: number
  pace: 'blitz' | 'rapid'
  played: number
  wins: number
  draws: number
  ranked_wins: number
  state: string
  matchId: string | null
  serverNow: string
  queuedAt: string | null
  track: Track
}
type Daily = {
  day: string
  puzzle: Puzzle
  answer?: { correct: boolean; patch_id: string }
  explanation?: string
  correctId?: string
}
type Caps = {
  passkeys?: boolean
  googleButton?: boolean
  compiler?: string
  retryAfter?: number
  google: boolean
  languages: Language[]
  judge: boolean
  github: boolean
  ranked: boolean
}
const pending = location.hash.slice(1)
if (pending) {
  delete sessionStorage.room
  sessionStorage.invite = pending
  history.replaceState(null, '', '/')
}
const key = () =>
  crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
    (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16),
  )
async function api(
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET',
  requestId = key(),
): Promise<any> {
  const request = () =>
    fetch('/api/v1/' + path, {
      method,
      headers: body
        ? { 'Content-Type': 'application/json', 'Idempotency-Key': requestId, 'X-CodeClash': '1' }
        : {},
      body: body ? JSON.stringify(body) : undefined,
    })
  const res = await request().catch(() => request())
  const data = await res.json()
  if (!res.ok) {
    if (res.status === 401 && (path !== 'me' || sessionStorage.active)) {
      delete sessionStorage.active
      expired()
    }
    throw Error(data.message)
  }
  return data
}
function expired() {
  const invite = sessionStorage.invite
  sessionStorage.clear()
  if (invite) sessionStorage.invite = invite
  location.reload()
}
const Editor = React.lazy(() => import('./Editor'))
function App() {
  const [me, user] = useState<Player | null>(null),
    [caps, cap] = useState<Caps>({
      google: false,
      languages: [],
      judge: false,
      github: false,
      ranked: false,
    })
  const [pace, choosePace] = useState<'blitz' | 'rapid'>(
    sessionStorage.pace === 'blitz' ? 'blitz' : 'rapid',
  )
  const points = pace === 'blitz' ? me?.blitz_rating : me?.rating
  const games = pace === 'blitz' ? me?.blitz_games : me?.games
  const [card, chooseCard] = useState<Edition>()
  const [track, setTrack] = useState<Track>(
    () => sources.find((t) => t === sessionStorage.track) ?? 'Mixed',
  )
  const [botLevel, chooseLevel] = useState<Difficulty | 'Auto'>('Auto')
  const mode = pace === 'blitz' ? 'Blitz' : 'Rapid'
  useEffect(() => {
    if (!caps.retryAfter) return
    const timer = setTimeout(
      () =>
        void api('capabilities')
          .then(cap)
          .catch(() => {}),
      (caps.retryAfter + 1) * 1000,
    )
    return () => clearTimeout(timer)
  }, [caps])
  const [huntLang, setHuntLang] = useState<Language>('python3')
  const [match, setMatch] = useState<Match>(),
    [daily, setDaily] = useState<Daily>(),
    [screen, show] = useState('home')
  const [name, rename] = useState(''),
    [link, setLink] = useState(sessionStorage.invite || ''),
    [dialog, open] = useState('')
  const [err, error] = useState(''),
    [busy, loading] = useState(false),
    [toast, msg] = useState(''),
    [online, connect] = useState(false)
  const [now, tick] = useState(Date.now()),
    offset = useRef(Date.now() - performance.now()),
    current = useRef(''),
    socket = useRef<Socket | null>(null)
  const [list, rows] = useState<any[]>([]),
    [page, setPage] = useState(0)
  const [invite, setInvite] = useState(''),
    [loaded, init] = useState(false)
  const act = async (fn: () => Promise<unknown>) => {
    if (busy) return
    loading(true)
    error('')
    try {
      await fn()
    } catch (e) {
      error((e as Error).message)
      if (current.current) void sync(current.current)
    } finally {
      loading(false)
    }
  }
  async function sync(id: string) {
    if (!id) return
    const start = performance.now()
    try {
      const m = snapshot.parse(await api('matches/' + id))
      if (current.current !== id) return
      if (m.next) return enter(m.next)
      offset.current = m.serverNow - (start + performance.now()) / 2
      tick(performance.now() + offset.current)
      if (m.kind === 'code') {
        choosePace(m.pace)
        sessionStorage.pace = m.pace
      }
      setMatch((old) => (old && old.id === id && old.version > m.version ? old : m))
    } catch (e) {
      error((e as Error).message)
    }
  }
  function enter(id: string) {
    if (current.current !== id) {
      if (current.current) socket.current?.emit('match.unsubscribe', current.current)
      current.current = id
      sessionStorage.room = id
      setMatch(undefined)
      socket.current?.emit('match.subscribe', id)
    }
    show('room')
    open('')
    void sync(id)
  }
  async function restore() {
    const u: Player = await api('me')
    user(u)
    if (u.state === 'queued') {
      offset.current = Date.parse(u.serverNow) - performance.now()
      tick(Date.parse(u.serverNow))
      choosePace(u.pace)
      setTrack(u.track)
      sessionStorage.track = u.track
    }
    sessionStorage.active = '1'
    if (u.matchId && u.matchId !== current.current) enter(u.matchId)
    else if (!current.current && sessionStorage.room) enter(sessionStorage.room)
    else if (current.current) void sync(current.current)
    return u
  }
  useEffect(() => {
    void api('capabilities')
      .then(cap)
      .catch(() => error('Cannot reach the server'))
    void restore()
      .catch(() => {
        delete sessionStorage.room
        for (const k of Object.keys(sessionStorage))
          if (k.startsWith('draft:')) sessionStorage.removeItem(k)
      })
      .finally(() => {
        init(true)
        if (sessionStorage.invite) open('join')
      })
    const timer = setInterval(() => tick(performance.now() + offset.current), 200)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!me) return
    const s = io({ transports: ['websocket'] })
    socket.current = s
    let debounce: ReturnType<typeof setTimeout>
    s.on('connect', () => {
      connect(true)
      if (current.current) s.emit('match.subscribe', current.current)
      void restore().catch(() => {})
    })
    s.on('disconnect', () => connect(false))
    s.on('session.revoked', expired)
    s.on('attempt.updated', () => {
      if (current.current) void sync(current.current)
    })
    s.on('match.changed', (hint) => {
      if (hint.matchId !== current.current) return
      clearTimeout(debounce)
      debounce = setTimeout(() => void sync(hint.matchId), 40)
    })
    for (const e of ['queue.changed', 'match.found']) s.on(e, () => void restore().catch(() => {}))
    const focus = () => {
      void restore().catch(() => {})
      void api('capabilities')
        .then(cap)
        .catch(() => {})
    }
    window.addEventListener('focus', focus)
    const timer = setInterval(
      () => {
        if (!document.hidden && !terminal.current) focus()
        s.emit('queue.heartbeat')
      },
      11000 + Math.random() * 2000,
    )
    return () => {
      clearInterval(timer)
      clearTimeout(debounce)
      window.removeEventListener('focus', focus)
      s.disconnect()
    }
  }, [me?.id])
  const terminal = useRef(false)
  const phase = match?.state,
    live = phase === 'ACTIVE',
    waiting = phase === 'WAITING',
    done = ['FINISHED', 'VOID', 'CANCELLED'].includes(phase || '')
  terminal.current = done && !match?.seats.some((s) => s.voted)
  const due = waiting
    ? match?.deadline
    : phase === 'COUNTDOWN'
      ? match?.startsAt
      : live
        ? match?.botMs && match.startsAt
          ? match.startsAt + match.botMs
          : match?.endsAt
        : null
  const left = Math.max(0, Math.ceil(((due || 0) - now) / 1000))
  useEffect(() => {
    if (due && left === 0) void sync(current.current)
  }, [due, left])
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => msg(''), 2400)
      return () => clearTimeout(t)
    }
  }, [toast])
  const home = () => {
    if (current.current) socket.current?.emit('match.unsubscribe', current.current)
    delete sessionStorage.room
    current.current = ''
    setMatch(undefined)
    show('home')
    error('')
    void restore().catch(() => {})
  }
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      msg('Copied to clipboard')
    } catch {
      window.prompt('Copy this text', text)
    }
  }
  const share = (mode: string, outcome: string) =>
    copy(mode + ' · ' + outcome + ' · ' + location.origin)
  async function play(action: string) {
    if (!me) {
      if (!name.trim().match(/^[A-Za-z0-9_-]{3,20}$/))
        throw Error('Choose a nickname with 3–20 letters, digits, _ or -')
      await api('guests', { nickname: name.trim() })
      await restore()
    }
    if (action === 'join') {
      const r = await api('rooms/join', { token: link.trim().split('#').pop() })
      delete sessionStorage.invite
      setLink('')
      enter(r.matchId)
    }
    if (action === 'bug' || action === 'code') {
      const r = await api(
        'rooms',
        action === 'bug' ? { kind: action, language: huntLang } : { kind: action, pace },
      )
      setInvite(r.token || '')
      enter(r.matchId)
    }
    if (action === 'daily') {
      setDaily(await api('daily'))
      show('daily')
      open('')
    }
    if (action === 'bot' || action === 'edition' || action === 'fallback') {
      const fromQueue = action === 'fallback'
      try {
        const r = await api('rooms/bot', {
          pace: fromQueue ? me?.pace : pace,
          fromQueue,
          ...(action === 'edition'
            ? { edition: card!.key }
            : !fromQueue && botLevel !== 'Auto'
              ? { difficulty: botLevel }
              : {}),
        })
        enter(r.matchId)
      } catch (e) {
        if (fromQueue) await restore()
        throw e
      }
    }
    if (action === 'queue') {
      await api('queue', { pace, track })
      sessionStorage.track = track
      home()
    }
  }
  async function send(action: string, body = {}) {
    const r = await api('matches/' + current.current + '/' + action, body)
    if (r.token) setInvite(r.token)
    if (action === 'submissions' && r.attemptId && me && match) {
      try {
        sessionStorage.setItem(
          'draft:' + me.id + ':' + match.id + ':final',
          JSON.stringify({ ...body, id: r.attemptId }),
        )
      } catch {
        /* The server has the submission even if local storage is full. */
      }
    }
    await sync(current.current)
  }
  const nick = !me && (
    <label>
      Nickname
      <input
        autoComplete="off"
        value={name}
        maxLength={20}
        placeholder="Pick your player name"
        onChange={(e) => rename(e.target.value)}
      />
    </label>
  )
  const progressEvent =
    screen === 'daily' && daily?.answer
      ? 'daily/' + daily.day
      : screen === 'room' && match?.state === 'FINISHED'
        ? 'duel/' + match.id
        : ''
  const progress = useProgress(me?.id, progressEvent)
  const mine = match?.seats.find((s) => s.id === me?.id)
  // A finished match can arrive before the account refresh, especially on the winning tab.
  const badgePoints =
    match?.ranked && match.pace === pace && mine?.delta != null ? mine.rating : points
  const rival = match?.seats.find((s) => s.id !== me?.id)
  const returnBy = rival?.reconnectBy
  const reconnectLeft = Math.max(0, Math.ceil(((returnBy ?? 0) - now) / 1000))
  const offerRating = me?.pace === 'blitz' ? me.blitz_rating : me?.rating
  useEffect(() => {
    if (returnBy && !reconnectLeft && online) void sync(current.current)
  }, [returnBy, reconnectLeft, online])
  useEffect(() => {
    if (!live && dialog === 'forfeit') open('')
  }, [live, dialog])
  const wait = me?.queuedAt ? Math.max(0, Math.floor((now - Date.parse(me.queuedAt)) / 1000)) : 0
  const listPage = async (which: string, n = 0) => {
    rows(
      await api(
        (which === 'history' ? 'me/matches' : 'leaderboard') + '?cursor=' + n + '&pace=' + pace,
      ),
    )
    setPage(n)
    show(which)
  }
  const signin =
    caps.googleButton || caps.passkeys ? (
      <button
        type="button"
        className="paper"
        onClick={() => {
          error('')
          open('signin')
        }}
      >
        {caps.googleButton ? 'Sign in with Google' : 'Sign in'}
      </button>
    ) : caps.google ? (
      <a href="/api/v1/auth/google/start">Sign in with Google</a>
    ) : caps.github ? (
      <a href="/api/v1/auth/github/start">Sign in with GitHub</a>
    ) : null
  const action = (a: string) => void act(() => play(a))
  return (
    <>
      <header>
        <nav>
          <button
            className="brand"
            onClick={() => {
              if (current.current) show('room')
              else show('home')
            }}
          >
            <img src="/mark.svg" />
            CodeClash
          </button>
          <div className="nav">
            {me && (
              <>
                <button title="Match history" onClick={() => void act(() => listPage('history'))}>
                  <History />
                  <span>History</span>
                </button>
                <button title="Leaderboard" onClick={() => void act(() => listPage('leaderboard'))}>
                  <Trophy />
                  <span>Ranks</span>
                </button>
                <b className="badge">
                  {me.nickname}
                  {me.verified ? ' · ' + badgePoints : ''}
                </b>
                {!current.current && (
                  <button
                    aria-label="Log out"
                    onClick={() =>
                      void act(async () => {
                        await api('logout', {})
                        expired()
                      })
                    }
                  >
                    <LogOut />
                  </button>
                )}
              </>
            )}
            {!me && (
              <>
                {signin || (
                  <span className="status">
                    <i />
                    Guest play
                  </span>
                )}
              </>
            )}
            {!current.current && (
              <button className="help" onClick={() => open('tour')}>
                How to play
              </button>
            )}
          </div>
        </nav>
      </header>
      <main>
        {toast && <div role="status">{toast}</div>}
        {err && !dialog && (
          <div role="alert">
            {err}
            <button aria-label="Dismiss" onClick={() => error('')}>
              <X />
            </button>
          </div>
        )}
        {me && !online && (
          <p>
            {live && !match?.botMs
              ? 'Connection lost. Reconnecting… Return within ' +
                reconnectSeconds +
                ' seconds to avoid a loss.'
              : 'Reconnecting to live updates…'}
          </p>
        )}
        {current.current && screen !== 'room' && (
          <button className="primary" onClick={() => show('room')}>
            Return to room <ArrowRight />
          </button>
        )}
        {me?.state === 'queued' && !current.current && (
          <div className="queue">
            <div className="queueSummary">
              <strong>
                {me.pace === 'blitz' ? 'Blitz' : 'Rapid'} · {me.track} · Finding a rival ·{' '}
                {Math.floor(wait / 60)}:{String(wait % 60).padStart(2, '0')}
              </strong>
              <span>Cancel anytime without losing Elo.</span>
            </div>
            {wait >= queueBotSeconds ? (
              <button className="paper" disabled={busy} onClick={() => action('fallback')}>
                <Bot /> Switch to bot · {offerRating} Elo level · Unrated
              </button>
            ) : (
              <span>Bot available in {queueBotSeconds - wait}s</span>
            )}
            {wait >= 30 && screen !== 'daily' && (
              <button onClick={() => action('daily')}>Play daily</button>
            )}
            <button
              onClick={() =>
                void act(async () => {
                  try {
                    await api('queue', {}, 'DELETE')
                  } finally {
                    await restore()
                  }
                })
              }
            >
              Cancel search
            </button>
            {wait >= 90 && (
              <button
                onClick={() =>
                  void act(async () => {
                    await api('queue', {}, 'DELETE')
                    await play('bug')
                  })
                }
              >
                Invite a friend instead
              </button>
            )}
          </div>
        )}
        {screen === 'home' && (
          <>
            <div className="heading">
              <div>
                <small>
                  <span className="square" /> THE ARCADE
                </small>
                <h1>{me ? 'Welcome, ' + me.nickname : 'Pick your challenge'}</h1>
              </div>
              <button
                className="paper"
                onClick={() => {
                  error('')
                  open('join')
                }}
              >
                <Link2 />
                Join with link
              </button>
            </div>
            {me && (
              <div className="career">
                <b>
                  {me.verified
                    ? mode + ' · ' + tier(points!) + ' · ' + points + ' Elo'
                    : 'Guest record'}
                </b>
                <span>
                  {me.played} played · {me.wins} wins · {me.draws} draws ·{' '}
                  {me.played - me.wins - me.draws} losses
                </span>
                {me.verified ? (
                  <span>
                    {me.ranked_wins} ranked wins ·{' '}
                    {games! < 5 ? games + ' / 5 placements' : 'Rated'}
                  </span>
                ) : (
                  signin
                )}
              </div>
            )}
            <ProgressHub state={progress} player={me?.id} key={me?.id ?? 'preview'} />
            <section className="hero">
              <div className="heroCopy">
                <div className="tags">
                  <b>
                    <Users /> 1 VS 1
                  </b>
                  <b>
                    <Clock3 /> 90 SEC
                  </b>
                </div>
                <h2>Bug Hunt</h2>
                <p>
                  One broken snippet. Four possible fixes.
                  <br />
                  Beat your friend to the right patch.
                </p>
                <div className="languageBar" role="group" aria-label="Bug Hunt language">
                  {language.options.map((l) => (
                    <button key={l} aria-pressed={huntLang === l} onClick={() => setHuntLang(l)}>
                      {languageNames[l]}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    action('bug')
                  }}
                >
                  {nick}
                  <button className="primary" disabled={!loaded || busy || me?.state === 'queued'}>
                    Invite a friend <ArrowRight />
                  </button>
                </form>
              </div>
              <Art />
            </section>
            {caps.judge && (
              <div className="paces">
                <b>Code Duel clock</b>
                {(['blitz', 'rapid'] as const).map((p) => (
                  <button
                    key={p}
                    aria-pressed={p === pace}
                    disabled={me?.state === 'queued'}
                    onClick={() => {
                      choosePace(p)
                      sessionStorage.pace = p
                    }}
                  >
                    {p === 'blitz' ? 'Blitz · 3 min' : 'Rapid · 10 min'}
                    {me?.verified ? ' · ' + (p === 'blitz' ? me.blitz_rating : me.rating) : ''}
                  </button>
                ))}
              </div>
            )}
            <div className="tiles">
              <button
                className="tile daily"
                disabled={!loaded || busy}
                onClick={() => (me ? action('daily') : open('daily'))}
              >
                <span className="icon">
                  <Sun />
                </span>
                <span>
                  <small>SOLO · DAILY</small>
                  <strong>Daily Bug</strong>
                  <em>One try · Resets at midnight IST</em>
                </span>
                <ArrowUpRight />
              </button>
              <button
                className="tile"
                onClick={() => (caps.judge ? (me ? action('code') : open('code')) : open('locked'))}
              >
                <span className="icon purple">
                  <Terminal />
                </span>
                <span>
                  <small>
                    {caps.judge
                      ? caps.languages.map((l) => languageNames[l]).join(' / ')
                      : 'C++ / Java / Python'}{' '}
                    · {pace === 'blitz' ? 3 : 10} MIN
                  </small>
                  <strong>Code Duel</strong>
                  <em>
                    {caps.retryAfter
                      ? 'Compiler recovering · duels paused'
                      : caps.judge
                        ? 'Write code against a friend.'
                        : 'Isolated judge offline'}
                  </em>
                </span>
                {caps.judge ? <ArrowUpRight /> : <LockKeyhole />}
              </button>
            </div>
            <section className="rank">
              <Medal />
              <strong>Ranked {mode}</strong>
              <button className="ratingLink" onClick={() => open('rating')}>
                {me?.verified ? points + ' Elo' : 'Explore Elo'} <ArrowUpRight />
              </button>
              <select
                aria-label="Ranked problem source"
                disabled={me?.state === 'queued' || busy}
                value={track}
                onChange={(e) => setTrack(e.target.value as Track)}
              >
                {sources.map((s) => (
                  <option key={s} value={s}>
                    {s === 'Mixed' ? 'LeetCode + Codeforces' : s}
                  </option>
                ))}
              </select>
              <p>
                {caps.ranked
                  ? me?.verified
                    ? levelFor(points ?? 1200) + ' · First correct answer wins'
                    : 'Sign in to join the queue'
                  : !caps.judge
                    ? 'Ranked duels need an active judge.'
                    : 'Ranked queue is paused.'}
              </p>
              {caps.ranked && me?.verified ? (
                <button onClick={() => action('queue')} disabled={me.state === 'queued'}>
                  Find rival
                </button>
              ) : signin && !me?.verified && caps.ranked ? (
                signin
              ) : (
                <LockKeyhole />
              )}
            </section>
            {caps.judge && me?.state !== 'queued' && (
              <section className="botStrip">
                <span className="botFace">
                  <Bot aria-hidden="true" />
                </span>
                <div>
                  <strong>Race Tempo Bot</strong>
                  <p>A timed practice duel · {mode} · No Elo changes</p>
                </div>
                <select
                  aria-label="Bot difficulty"
                  value={botLevel}
                  onChange={(e) => chooseLevel(e.target.value as Difficulty | 'Auto')}
                >
                  <option value="Auto">Auto · {levelFor(points ?? 1200)}</option>
                  {['Easy', 'Medium', 'Hard'].map((level) => (
                    <option key={level}>{level}</option>
                  ))}
                </select>
                <button
                  className="primary"
                  disabled={!loaded || busy}
                  onClick={() => (me ? action('bot') : open('bot'))}
                >
                  Play bot <ArrowRight />
                </button>
              </section>
            )}
            <Practice
              key={me?.id ?? 'visitor'}
              player={me?.id}
              rating={points ?? 1200}
              disabled={busy || !loaded || me?.state === 'queued'}
              onSolve={(selected) => {
                chooseCard(selected)
                open(caps.judge ? 'edition' : 'locked')
              }}
            />
            <footer>
              <Gamepad2 />{' '}
              {me?.verified
                ? 'All languages share a ladder. Blitz and Rapid each have their own Elo.'
                : 'Clearing cookies ends access to a guest profile.'}
              <a className="privacy" href="/privacy.html">
                Privacy policy
              </a>
            </footer>
          </>
        )}
        {screen === 'preview' && (
          <article>
            <div className="row">
              <small>CODE DUEL / PREVIEW</small>
              <button onClick={() => show('home')}>Back to arcade</button>
            </div>
            <React.Suspense fallback={<p>Opening editor…</p>}>
              <Editor />
            </React.Suspense>
          </article>
        )}
        {screen === 'daily' && daily && (
          <article>
            <div className="row">
              <small>
                DAILY BUG / {daily.day} IST · {languageNames[daily.puzzle.language ?? 'python3']}
              </small>
              <button onClick={() => show('home')}>Back</button>
            </div>
            <Problem
              puzzle={daily.puzzle}
              chosen={daily.answer?.patch_id}
              correct={daily.correctId}
              disabled={!!daily.answer || busy}
              select={(patchId) =>
                void act(async () =>
                  setDaily(await api('daily/answers', { day: daily.day, patchId })),
                )
              }
            />
            {daily.answer && (
              <>
                <h2>{daily.answer.correct ? 'Solved!' : 'Missed it'}</h2>
                {daily.answer.correct && <ProgressResult state={progress} />}
                <p>{daily.explanation}</p>
                <button
                  className="paper"
                  onClick={() => share('Daily Bug', daily.answer!.correct ? 'Solved' : 'Missed')}
                >
                  <Share2 />
                  Share result
                </button>
              </>
            )}
          </article>
        )}
        {screen === 'room' && match && (
          <article>
            <div className="row">
              <small>
                {match.botMs
                  ? 'BOT PRACTICE · UNRATED · ' + match.pace.toUpperCase()
                  : match.ranked
                    ? 'RANKED · ' + match.pace.toUpperCase()
                    : match.kind === 'bug'
                      ? 'BUG HUNT · ' + languageNames[match.huntLanguage]
                      : 'CODE DUEL · ' + match.pace.toUpperCase()}{' '}
                / {phase}
              </small>
              <b className="timer">
                {due && (
                  <>
                    <Clock3 />
                    {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
                  </>
                )}
              </b>
            </div>
            <div className="seats">
              {[1, 2].map((n) => {
                const s = match.seats.find((x) => x.seat === n)
                return (
                  <div key={n}>
                    <small>
                      P{n} {s?.id === me?.id ? '· YOU' : ''}
                    </small>
                    <strong>{s?.nickname || 'Waiting for friend…'}</strong>
                    {match.ranked && s && (
                      <b>
                        {s.rating} Elo · {tier(s.rating)}
                      </b>
                    )}
                    <span>
                      {match.botMs && n === 2
                        ? match.botRating == null
                          ? 'Simulated opponent'
                          : 'Simulated · ' + match.botRating + ' Elo level'
                        : s && (s.connected ? '● Online' : '○ Away')}
                      {s &&
                        (s.voted
                          ? ' · Rematch requested'
                          : s.submitted
                            ? ' · Submitted'
                            : s.ready
                              ? ' · Ready'
                              : ' · Not ready')}
                      {s?.delta != null ? ' · Elo ' + (s.delta > 0 ? '+' : '') + s.delta : ''}
                    </span>
                  </div>
                )
              })}
            </div>
            {!match.botMs && (live || (phase === 'SETTLING' && returnBy != null)) && (
              <div className={'duelControls' + (returnBy ? ' reconnecting' : '')}>
                {returnBy && online ? (
                  <>
                    <WifiOff aria-hidden="true" />
                    <span>
                      <b>{rival?.nickname} disconnected.</b>{' '}
                      {reconnectLeft ? (
                        <>
                          You win if they don’t return in <b>{reconnectLeft}s</b>.
                        </>
                      ) : (
                        'Checking the result…'
                      )}
                    </span>
                  </>
                ) : (
                  <span>
                    {match.ranked ? 'Leaving this duel costs Elo.' : 'Unrated duel.'} You have{' '}
                    {reconnectSeconds}s to reconnect.
                  </span>
                )}
                {live && (
                  <button
                    className="forfeit"
                    disabled={busy || !online || !left}
                    onClick={() => open('forfeit')}
                  >
                    <Flag aria-hidden="true" /> Leave duel
                  </button>
                )}
              </div>
            )}
            {match.botMs && !done && (
              <div className="botInfo">
                <Bot />
                <span>
                  Beat Tempo’s {Math.floor(match.botMs / 60000)}:
                  {String((match.botMs / 1000) % 60).padStart(2, '0')} target. Submit a correct
                  solution before the timer runs out.
                </span>
                {live && (
                  <button disabled={busy} onClick={() => void act(() => send('cancel'))}>
                    End practice
                  </button>
                )}
              </div>
            )}
            {waiting && (
              <>
                <h2>{match.seats.length === 1 ? 'Invite your rival' : 'Ready to play?'}</h2>
                {match.seats.length === 1 && (
                  <div className="actions">
                    {invite && (
                      <>
                        <input
                          aria-label="Invite link"
                          readOnly
                          value={location.origin + '/#' + invite}
                          onFocus={(e) => e.target.select()}
                        />
                        <button
                          className="paper"
                          onClick={() => copy(location.origin + '/#' + invite)}
                        >
                          <Copy />
                          Copy link
                        </button>
                      </>
                    )}
                    <button
                      onClick={() =>
                        void act(async () =>
                          setInvite((await api('rooms/' + match.id + '/invite', {})).token),
                        )
                      }
                    >
                      New link
                    </button>
                  </div>
                )}
                <p>
                  The countdown starts when both players are ready.{' '}
                  {match.ranked && (
                    <>
                      Both players have 30 seconds to confirm. Cancel before the clock starts
                      without losing Elo. Leaving during play counts as a loss.
                    </>
                  )}
                </p>
                <button
                  className="primary"
                  disabled={mine?.ready || busy}
                  onClick={() => void act(() => send('ready'))}
                >
                  <Check />
                  {mine?.ready ? 'Ready · waiting' : 'Ready up'}
                </button>{' '}
                <button onClick={() => void act(() => send('cancel'))}>Cancel room</button>
              </>
            )}
            {phase === 'COUNTDOWN' && (
              <>
                <div className="count">{left || 'GO!'}</div>
                <button disabled={busy || !left} onClick={() => void act(() => send('cancel'))}>
                  Cancel before start{match.ranked && ' · No Elo change'}
                </button>
              </>
            )}
            {phase === 'SETTLING' && (
              <h2>
                {returnBy
                  ? 'Time’s up · Waiting for reconnection'
                  : 'Checking earlier submissions…'}
              </h2>
            )}
            {done && (
              <>
                <h2>
                  {phase === 'CANCELLED'
                    ? 'Room closed'
                    : phase === 'VOID'
                      ? match.reason === 'abandoned'
                        ? 'Both players disconnected · Void'
                        : 'Judge unavailable · void'
                      : match.winnerId
                        ? match.winnerId === me?.id
                          ? 'You won!'
                          : 'Opponent won'
                        : 'Draw'}
                </h2>
                {match.reason === 'forfeit' && (
                  <p>
                    {match.winnerId === me?.id
                      ? 'Your opponent forfeited the duel.'
                      : 'You forfeited the duel.'}
                  </p>
                )}
                {match.reason === 'disconnect' && (
                  <p>
                    {match.winnerId === me?.id
                      ? 'Your opponent didn’t reconnect in time.'
                      : 'You didn’t reconnect in time.'}
                  </p>
                )}
                {match.ranked && phase !== 'FINISHED' && <p>Your Elo is unchanged.</p>}
                <div className="actions">
                  {match.botMs ? (
                    <button className="primary" disabled={busy} onClick={() => action('bot')}>
                      New bot duel
                    </button>
                  ) : (
                    (phase !== 'CANCELLED' || match.ranked) &&
                    (match.ranked ? (
                      <button className="primary" onClick={() => action('queue')}>
                        Queue again
                      </button>
                    ) : (
                      <button
                        className="primary"
                        disabled={mine?.voted || busy}
                        onClick={() => void act(() => send('rematch'))}
                      >
                        <RotateCw />
                        {mine?.voted ? 'Rematch requested' : 'Rematch'}
                      </button>
                    ))
                  )}
                  <button className="paper" onClick={home}>
                    Back to arcade
                  </button>
                  {phase === 'FINISHED' && (
                    <button
                      onClick={() =>
                        share(
                          match.kind === 'bug' ? 'Bug Hunt' : 'Code Duel',
                          match.winnerId ? (match.winnerId === me?.id ? 'Win' : 'Loss') : 'Draw',
                        )
                      }
                    >
                      <Share2 />
                      Share
                    </button>
                  )}
                </div>
                {phase === 'FINISHED' &&
                  match.attempts.some((a) => a.type !== 'sample' && a.verdict === 'pass') && (
                    <ProgressResult state={progress} />
                  )}
                {mine?.delta != null && (
                  <div className="ratingResult">
                    <strong>
                      {mine.rating - mine.delta} → {mine.rating} Elo
                    </strong>{' '}
                    · {mine.delta > 0 ? '+' : ''}
                    {mine.delta} · {tier(mine.rating)}
                  </div>
                )}
                {match.elapsedMs != null && match.kind === 'code' && (
                  <p>
                    <b>
                      {match.botMs && match.winnerId !== me?.id
                        ? 'Bot target'
                        : 'First accepted solution'}
                    </b>{' '}
                    · {(match.elapsedMs / 1000).toFixed(2)} seconds
                  </p>
                )}
                <p>{match.explanation}</p>
              </>
            )}
            {match.puzzle && match.kind === 'code' && me && (
              <React.Suspense fallback={<p>Loading editor…</p>}>
                <Editor
                  m={match}
                  compiler={caps.compiler}
                  player={me.id}
                  busy={busy}
                  send={(path, source, lang) =>
                    void act(() => send(path, { source, language: lang }))
                  }
                />
              </React.Suspense>
            )}
            {match.puzzle && match.kind === 'bug' && (
              <Problem
                puzzle={match.puzzle}
                chosen={match.attempts[0]?.patchId || undefined}
                correct={match.correctId}
                disabled={!live || busy || !!mine?.submitted}
                select={(patchId) => void act(() => send('answers', { patchId }))}
              />
            )}
            {live && mine?.submitted && match.kind === 'bug' && (
              <p>Answer locked. Waiting for your opponent…</p>
            )}
          </article>
        )}
        {['history', 'leaderboard'].includes(screen) && (
          <article>
            <button onClick={() => show(current.current ? 'room' : 'home')}>Back</button>
            <h2>{screen === 'history' ? 'Match history' : mode + ' rankings'}</h2>
            {!list.length && <p>No completed games here yet.</p>}
            {list.map((r, i) => (
              <p className="row" key={i}>
                {r.nickname ? (
                  <>
                    #{page + i + 1} {r.nickname} · {r.rating} · {tier(r.rating)}{' '}
                    {r.games < 5 ? '(provisional)' : ''}
                  </>
                ) : (
                  <>
                    {r.bot
                      ? 'Bot practice · ' + (r.pace === 'blitz' ? 'Blitz' : 'Rapid')
                      : r.kind === 'bug'
                        ? 'Bug Hunt'
                        : (r.pace === 'blitz' ? 'Blitz' : 'Rapid') + ' Code Duel'}{' '}
                    · {r.outcome}
                    {r.reason === 'forfeit'
                      ? ' by forfeit'
                      : r.reason === 'disconnect'
                        ? ' by disconnect'
                        : ''}{' '}
                    ·{' '}
                    {r.delta != null && (
                      <b>
                        {r.delta > 0 ? '+' : ''}
                        {r.delta} → {r.after} Elo ·{' '}
                      </b>
                    )}
                    {new Date(r.finished_at).toLocaleString()}
                  </>
                )}
              </p>
            ))}
            {page > 0 && <button onClick={() => listPage(screen, page - 50)}>Previous</button>}
            {list.length === 50 && (
              <button onClick={() => listPage(screen, page + 50)}>Next</button>
            )}
          </article>
        )}
      </main>
      {dialog && (
        <dialog
          className={dialog === 'rating' || dialog === 'tour' ? 'wide' : ''}
          ref={(d) => {
            if (d && !d.open) d.showModal()
          }}
          onCancel={() => open('')}
        >
          <button
            className="close"
            aria-label="Close"
            onClick={() => {
              open('')
              error('')
              delete sessionStorage.invite
            }}
          >
            <X />
          </button>
          <h2>
            {dialog === 'forfeit'
              ? 'Forfeit this duel?'
              : dialog === 'edition'
                ? card?.title
                : dialog === 'bot'
                  ? 'Race Tempo Bot'
                  : dialog === 'signin'
                    ? 'Sign in to CodeClash'
                    : dialog === 'rating'
                      ? 'How ratings work'
                      : dialog === 'tour'
                        ? 'Your first match'
                        : dialog === 'join'
                          ? 'Join a room'
                          : dialog === 'daily'
                            ? 'Daily Bug'
                            : 'Code Duel'}
          </h2>
          {dialog === 'forfeit' ? (
            <>
              <p>
                {rival?.nickname} will win immediately.{' '}
                {match?.ranked
                  ? 'This counts as a ranked loss and your Elo will drop.'
                  : 'This duel is unrated.'}
              </p>
              <div className="actions">
                <button className="primary" onClick={() => open('')}>
                  Keep playing
                </button>
                <button
                  className="forfeit"
                  disabled={!live || busy || !online}
                  onClick={() => {
                    open('')
                    void act(() => send('forfeit'))
                  }}
                >
                  Confirm forfeit
                </button>
              </div>
            </>
          ) : dialog === 'signin' ? (
            <React.Suspense fallback={<p>Opening sign-in…</p>}>
              <SignIn
                api={api}
                google={!!caps.googleButton}
                passkeys={!!caps.passkeys}
                initial={name}
              />
            </React.Suspense>
          ) : dialog === 'tour' ? (
            <>
              <p>
                <b>1. Pick a language.</b> Choose Python, C++ or Java for Bug Hunt. Enter a nickname
                and select Invite a friend.
              </p>
              <p>
                <b>2. Share the link.</b> Your friend joins from a different browser session. Both
                players choose Ready up to start the countdown.
              </p>
              <p>
                <b>3. Race the clock.</b> The first correct patch wins. You have 90 seconds and one
                answer. After the round, compare results and vote for a rematch.
              </p>
              <p>
                <b>Code Duel</b> gives you 3 minutes in Blitz or 10 minutes in Rapid to solve the
                same problem in your preferred languages. You can run five samples and submit three
                times. An earlier correct submission wins even if its result arrives later.
              </p>
              <p>
                <b>Ranked play.</b> Choose LeetCode, Codeforces or both. The draw favours questions
                neither player has seen in ranked play and rotates topics when possible. Each
                CodeClash edition includes a prompt, starters and tests. Run samples and submit
                here. Only CodeClash Elo changes. Blitz and Rapid use separate ratings. The pair’s
                average selects Easy below 1300, Medium from 1300 to 1599 and Hard from 1600. After
                one minute you can keep searching or switch to an unrated Tempo Bot set to your
                rating, clock and problem source.
              </p>
              <p>
                <b>Leaving a duel.</b> Cancelling before play starts leaves your Elo unchanged.
                Forfeiting during play gives your opponent the win. If you lose connection, you have{' '}
                {reconnectSeconds} seconds to return while the clock runs. If both players stay
                offline the game is void.
              </p>
              <p>Type your own code. The editor blocks copy, cut, paste and drag-and-drop.</p>
              <div className="actions">
                <button
                  className="primary"
                  onClick={() => {
                    open('')
                    show('preview')
                  }}
                >
                  Try the editor
                </button>
                <button className="paper" onClick={() => open('rating')}>
                  Explore Elo
                </button>
              </div>
              {!signin && !me?.verified && (
                <p className="fineprint">
                  Google sign-in is offline until the host connects a Google OAuth client. Guests
                  can play Bug Hunt and Daily Bug.
                </p>
              )}
            </>
          ) : dialog === 'rating' ? (
            <Rating rating={points} games={games} verified={me?.verified} />
          ) : dialog === 'locked' ? (
            <>
              <p>
                {caps.retryAfter
                  ? 'The compiler did not respond. New matches are paused for up to two minutes.'
                  : 'Code Duel needs an available compiler and run quota.'}{' '}
                You can try the editor now or challenge a friend to a C++, Java or Python Bug Hunt.
              </p>
              <button
                className="primary"
                onClick={() => {
                  open('')
                  show('preview')
                }}
              >
                Try the editor <ArrowRight />
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                action(dialog)
              }}
            >
              {dialog === 'edition' && card && (
                <div className="editionIntro">
                  <span className="topic">
                    {card.source} · {card.difficulty}
                  </span>
                  <p>{mode} · Unrated · Tempo Bot</p>
                  <p>
                    Write and submit your solution here. This CodeClash edition has its own input
                    format and tests.
                  </p>
                </div>
              )}
              {dialog === 'bot' && (
                <p>
                  {mode} · {botLevel === 'Auto' ? levelFor(points ?? 1200) : botLevel} · Unrated.
                  Enter a nickname to practise against a timed bot.
                </p>
              )}
              {!me && signin}
              {nick}
              {dialog === 'join' && (
                <label>
                  Invite link
                  <input
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="Paste the full invite link"
                  />
                </label>
              )}
              <button className="primary" disabled={busy}>
                {dialog === 'join'
                  ? 'Join game'
                  : dialog === 'daily'
                    ? 'Play daily'
                    : dialog === 'bot' || dialog === 'edition'
                      ? 'Start practice'
                      : 'Create duel'}{' '}
                <ArrowRight />
              </button>
            </form>
          )}
          {err && <p role="alert">{err}</p>}
        </dialog>
      )}
    </>
  )
}
function Problem({
  puzzle,
  chosen,
  correct,
  select,
  disabled,
}: {
  puzzle: Puzzle
  chosen?: string
  correct?: string
  select: (id: string) => void
  disabled: boolean
}) {
  return (
    <>
      <h2>{puzzle.title}</h2>
      <p>{puzzle.prompt}</p>
      <pre>{puzzle.code}</pre>
      <div className="options">
        {puzzle.options?.map((o, i) => (
          <button
            key={o.id}
            className={o.id === correct ? 'right' : chosen === o.id ? 'picked' : ''}
            disabled={disabled}
            onClick={() => select(o.id)}
          >
            <b>{'ABCD'[i]}</b>
            <code>{o.text}</code>
            {o.id === correct && <Check />}
            {chosen === o.id && <span style={{ whiteSpace: 'nowrap' }}>You</span>}
          </button>
        ))}
      </div>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
