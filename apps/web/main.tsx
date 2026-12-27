import React, { useEffect, useState, useRef, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { io, type Socket } from 'socket.io-client'
import { ArrowRight, Bot, Share2, X } from 'lucide-react'
import {
  languageNames,
  levelFor,
  queueBotSeconds,
  reconnectSeconds,
  type Difficulty,
  type Language,
  snapshot,
  type Match,
  nickname,
  join,
} from '../../packages/contracts'
import { sources, type Track, type Edition } from '../../packages/contracts/catalog'
import { ProgressResult, useProgress } from './Progress'
import { Header, ErrorBoundary, Modal, Board, type Screen } from './Shell'
import { Room, Problem } from './Room'
import { Lobby, Nickname } from './Lobby'
import {
  api,
  RequestError,
  tab,
  clearPlayer,
  expired,
  type Player,
  type Caps,
  type Daily,
} from './client'
import { AccountPanel } from './AccountPanel'
import { Rating } from './Rating'
import './style.css'
import './arcade.css'
const SignIn = React.lazy(() => import('./SignIn'))
const pending = location.hash.slice(1)
if (join.safeParse({ token: pending }).success) {
  tab.remove('room')
  tab.set('invite', pending)
  history.replaceState(null, '', '/')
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
    tab.get('pace') === 'blitz' ? 'blitz' : 'rapid',
  )
  const points = pace === 'blitz' ? me?.blitz_rating : me?.rating
  const games = pace === 'blitz' ? me?.blitz_games : me?.games
  const [card, chooseCard] = useState<Edition>()
  const [track, setTrack] = useState<Track>(
    () => sources.find((t) => t === tab.get('track')) ?? 'Mixed',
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
    [screen, show] = useState<Screen>('home')
  const [name, rename] = useState(''),
    [link, setLink] = useState(tab.get('invite') || ''),
    [dialog, open] = useState('')
  const [err, error] = useState(''),
    [busy, loading] = useState(false),
    [toast, msg] = useState(''),
    [online, connect] = useState(false)
  const [now, tick] = useState(Date.now()),
    offset = useRef(Date.now() - performance.now()),
    current = useRef(''),
    socket = useRef<Socket | null>(null)

  const sessionVersion = useRef(0)
  const [startupError, stop] = useState('')
  const [retry, restart] = useState(0)
  const [invite, setInvite] = useState('')
  const [loaded, init] = useState(false)
  const actionLock = useRef(false)
  const queued = useRef(false)
  queued.current = me?.state === 'queued'
  const act = async (fn: () => Promise<unknown>) => {
    if (actionLock.current) return
    actionLock.current = true
    loading(true)
    error('')
    try {
      await fn()
    } catch (e) {
      error((e as Error).message)
      if (current.current) void sync(current.current)
    } finally {
      actionLock.current = false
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
        tab.set('pace', m.pace)
      }
      setMatch((old) => (old && old.id === id && old.version > m.version ? old : m))
    } catch (e) {
      if (id !== current.current) return
      if (e instanceof RequestError && e.status === 404) {
        tab.remove('room')
        current.current = ''
        setMatch(undefined)
        show('home')
      }
      error((e as Error).message)
    }
  }
  function enter(id: string) {
    if (current.current !== id) {
      if (current.current) socket.current?.emit('match.unsubscribe', current.current)
      current.current = id
      tab.set('room', id)
      setMatch(undefined)
      socket.current?.emit('match.subscribe', id)
    }
    show('room')
    open('')
    void sync(id)
  }
  async function restore() {
    const version = ++sessionVersion.current
    const u = await api<Player>('me')
    if (version !== sessionVersion.current) return u
    user(u)
    if (u.state === 'queued') {
      offset.current = Date.parse(u.serverNow) - performance.now()
      tick(Date.parse(u.serverNow))
      choosePace(u.pace)
      setTrack(u.track)
      tab.set('track', u.track)
    }
    tab.set('active', '1')
    const room = tab.get('room')
    if (u.matchId && u.matchId !== current.current) enter(u.matchId)
    else if (!current.current && room) enter(room)
    else if (current.current) void sync(current.current)
    return u
  }
  useEffect(() => {
    let active = true
    stop('')
    init(false)
    const profile = restore().catch((e) => {
      if (e instanceof RequestError && e.status === 401) {
        clearPlayer()
        return
      }
      throw e
    })
    void Promise.all([profile, api<Caps>('capabilities')])
      .then(([u, c]) => {
        if (!active) return
        cap(c)
        init(true)
        if (!u?.matchId && tab.get('invite')) open('join')
      })
      .catch(() => {
        if (active) stop('We couldn’t load CodeClash. Your saved drafts are still in this tab.')
      })
    return () => {
      active = false
    }
  }, [retry])
  useLayoutEffect(() => {
    if (!loaded) return
    document.title =
      (screen === 'home'
        ? 'Coding arcade'
        : screen === 'room'
          ? 'Duel room'
          : screen === 'daily'
            ? 'Daily Bug'
            : screen === 'preview'
              ? 'Editor preview'
              : screen === 'history'
                ? 'Match history'
                : 'Rankings') + ' · CodeClash'
    if (!dialog && screen !== 'home')
      document.getElementById('content')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [screen, loaded, match?.id])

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
      if (!current.current)
        void api<Caps>('capabilities')
          .then(cap)
          .catch(() => {})
    }
    window.addEventListener('focus', focus)
    const timer = setInterval(
      () => {
        if (!document.hidden && !terminal.current && (current.current || queued.current))
          void restore().catch(() => {})
        if (queued.current && s.connected) s.emit('queue.heartbeat')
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
  const timing = !!due || me?.state === 'queued' || (phase === 'SETTLING' && !done)
  useEffect(() => {
    if (!timing) return
    const pulse = setInterval(() => tick(performance.now() + offset.current), 250)
    return () => clearInterval(pulse)
  }, [timing])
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
    tab.remove('room')
    current.current = ''
    setMatch(undefined)
    setInvite('')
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
    const token = link.trim().split('#').pop()
    if (action === 'join' && !join.safeParse({ token }).success)
      throw Error('Paste the full invite link sent by your friend.')
    if (!me) {
      if (!nickname.safeParse(name).success)
        throw Error('Choose a nickname with 3–20 letters, digits, _ or -')
      await api('guests', { nickname: name.trim() })
      await restore()
    }
    if (action === 'join') {
      const r = await api('rooms/join', { token })
      tab.remove('invite')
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
      tab.set('track', track)
      home()
    }
  }
  async function send(action: string, body = {}) {
    const id = current.current
    const r = await api(
      action === 'invite' ? 'rooms/' + id + '/invite' : 'matches/' + id + '/' + action,
      body,
    )
    if (current.current !== id) return
    if (r.token) setInvite(r.token)
    if (action === 'submissions' && r.attemptId && me && match) {
      tab.set(
        'draft:' + me.id + ':' + match.id + ':final',
        JSON.stringify({ ...body, id: r.attemptId }),
      )
    }
    await sync(current.current)
  }
  const nick = !me && <Nickname name={name} rename={rename} />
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

  const solve = React.useCallback(
    (selected: Edition) => {
      chooseCard(selected)
      open(caps.judge ? 'edition' : 'locked')
    },
    [caps.judge],
  )
  const modalTitle =
    dialog === 'account'
      ? 'Account'
      : dialog === 'forfeit'
        ? 'Forfeit this duel?'
        : dialog === 'edition'
          ? card?.title || 'Practice'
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
                      : 'Code Duel'
  if (!loaded)
    return (
      <main className="startup" aria-busy={!startupError}>
        <img src="/mark.svg" alt="" width="50" height="50" />
        <h1>CodeClash</h1>
        {startupError ? (
          <>
            <p role="alert">{startupError}</p>
            <button className="primary" onClick={() => restart((n) => n + 1)}>
              Try again
            </button>
          </>
        ) : (
          <p role="status">Opening the arcade…</p>
        )}
      </main>
    )
  return (
    <>
      <Header
        me={me}
        screen={screen}
        points={badgePoints}
        inRoom={!!current.current}
        busy={busy}
        signin={signin}
        show={show}
        open={open}
        logout={() =>
          void act(async () => {
            await api('logout', {})
            expired()
          })
        }
      />
      <main id="content" tabIndex={-1}>
        {busy && !dialog && (
          <div className="working" role="status">
            Saving…
          </div>
        )}
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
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
          <div className="queue" aria-label="Matchmaking" role="region">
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
              disabled={busy}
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
          <Lobby
            me={me}
            caps={caps}
            busy={busy}
            pace={pace}
            setPace={(p) => {
              choosePace(p)
              tab.set('pace', p)
            }}
            huntLang={huntLang}
            setHuntLang={setHuntLang}
            track={track}
            setTrack={setTrack}
            botLevel={botLevel}
            chooseLevel={chooseLevel}
            nick={nick}
            signin={signin}
            progress={progress}
            action={action}
            open={(what) => {
              error('')
              open(what)
            }}
            solve={solve}
            preview={() => show('preview')}
          />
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
          <article className="dailyRound">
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
                <h2 aria-live="polite">{daily.answer.correct ? 'Solved!' : 'Missed it'}</h2>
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

        {screen === 'room' &&
          (match && me ? (
            <Room
              match={match}
              me={me}
              caps={caps}
              busy={busy}
              online={online}
              invite={invite}
              progress={progress}
              left={left}
              reconnectLeft={reconnectLeft}
              due={due}
              copy={copy}
              share={share}
              action={action}
              open={open}
              home={home}
              send={send}
              act={act}
            />
          ) : (
            <article aria-busy={!err}>
              {err ? (
                <button
                  className="paper"
                  onClick={() => {
                    error('')
                    void sync(current.current)
                  }}
                >
                  Retry room
                </button>
              ) : (
                <p role="status">Connecting to your duel…</p>
              )}
            </article>
          ))}
        {(screen === 'history' || screen === 'leaderboard') && (
          <Board
            key={screen}
            screen={screen}
            pace={pace}
            back={() => show(current.current ? 'room' : 'home')}
          />
        )}
      </main>
      {dialog && (
        <Modal
          key={dialog}
          title={modalTitle}
          size={
            dialog === 'rating' || dialog === 'tour'
              ? 'wide'
              : dialog === 'account'
                ? 'profile'
                : ''
          }
          close={() => {
            open('')
            error('')
            if (dialog === 'join') tab.remove('invite')
          }}
        >
          {dialog === 'account' && me ? (
            <AccountPanel api={api} onSaved={restore} />
          ) : dialog === 'forfeit' ? (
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
                {caps.judge
                  ? 'Ranked matchmaking is currently paused. You can still play a friend or a practice game.'
                  : caps.retryAfter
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
                    required
                    placeholder="Paste the full invite link"
                  />
                </label>
              )}
              <button className="primary" disabled={busy}>
                {busy
                  ? 'Please wait…'
                  : dialog === 'join'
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
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
)
