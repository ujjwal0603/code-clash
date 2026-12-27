import React from 'react'
import { Bot, Check, Clock3, Copy, Flag, RotateCw, Share2, WifiOff } from 'lucide-react'
import { languageNames, reconnectSeconds, type Match, type Puzzle } from '../../packages/contracts'
import { type Player, type Caps } from './client'
import { tier } from './Rating'
import { ProgressResult, type useProgress } from './Progress'
const Editor = React.lazy(() => import('./Editor'))

type Props = {
  match: Match
  me: Player
  caps: Caps
  busy: boolean
  online: boolean
  invite: string
  progress: ReturnType<typeof useProgress>
  left: number
  reconnectLeft: number
  due?: number | null
  copy: (text: string) => Promise<void>
  share: (mode: string, outcome: string) => Promise<void>
  action: (name: string) => void
  open: (name: string) => void
  home: () => void
  send: (name: string, body?: object) => Promise<void>
  act: (fn: () => Promise<unknown>) => Promise<void>
}
export function Room({
  match,
  me,
  caps,
  busy,
  online,
  invite,
  progress,
  left,
  due,
  reconnectLeft,
  copy,
  share,
  action,
  open,
  home,
  send,
  act,
}: Props) {
  const mine = match.seats.find((s) => s.id === me.id)
  const rival = match.seats.find((s) => s.id !== me.id)
  const returnBy = rival?.reconnectBy
  const phase = match.state
  const live = phase === 'ACTIVE'
  const waiting = phase === 'WAITING'
  const done = ['FINISHED', 'VOID', 'CANCELLED'].includes(phase)
  return (
    <article className="room">
      <div className="row matchBar">
        <h1 className="modeName" aria-live="polite">
          {match.botMs
            ? 'BOT PRACTICE · UNRATED · ' + match.pace.toUpperCase()
            : match.ranked
              ? 'RANKED · ' + match.pace.toUpperCase()
              : match.kind === 'bug'
                ? 'BUG HUNT · ' + languageNames[match.huntLanguage]
                : 'CODE DUEL · ' + match.pace.toUpperCase()}{' '}
          / {phase}
        </h1>
        <b
          className={left <= 15 && live ? 'timer urgent' : 'timer'}
          role="timer"
          aria-label="Time remaining"
        >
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
            {String((match.botMs / 1000) % 60).padStart(2, '0')} target. Submit a correct solution
            before the timer runs out.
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
            <div className="actions sharing">
              {invite && (
                <>
                  <input
                    aria-label="Invite link"
                    readOnly
                    value={location.origin + '/#' + invite}
                    onFocus={(e) => e.target.select()}
                  />
                  <button className="paper" onClick={() => copy(location.origin + '/#' + invite)}>
                    <Copy />
                    Copy link
                  </button>
                </>
              )}
              <button onClick={() => void act(() => send('invite'))}>New link</button>
            </div>
          )}
          <p>
            The countdown starts when both players are ready.{' '}
            {match.ranked && (
              <>
                Both players have 30 seconds to confirm. Cancel before the clock starts without
                losing Elo. Leaving during play counts as a loss.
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
          <div className="count" aria-live="polite">
            {left || 'GO!'}
          </div>
          <button disabled={busy || !left} onClick={() => void act(() => send('cancel'))}>
            Cancel before start{match.ranked && ' · No Elo change'}
          </button>
        </>
      )}
      {phase === 'SETTLING' && (
        <h2>
          {returnBy ? 'Time’s up · Waiting for reconnection' : 'Checking earlier submissions…'}
        </h2>
      )}
      {done && (
        <>
          <h2
            className={'resultTitle ' + (match.winnerId === me.id ? 'winner' : '')}
            aria-live="polite"
          >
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
            busy={busy || !left}
            send={(path, source, lang) => void act(() => send(path, { source, language: lang }))}
          />
        </React.Suspense>
      )}
      {match.puzzle && match.kind === 'bug' && (
        <Problem
          puzzle={match.puzzle}
          chosen={match.attempts[0]?.patchId || undefined}
          correct={match.correctId}
          disabled={!live || busy || !left || !!mine?.submitted}
          select={(patchId) => void act(() => send('answers', { patchId }))}
        />
      )}
      {live && mine?.submitted && match.kind === 'bug' && (
        <p>Answer locked. Waiting for your opponent…</p>
      )}
    </article>
  )
}
export function Problem({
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
      <div className="options" role="group" aria-label="Select a patch">
        {puzzle.options?.map((o, i) => (
          <button
            key={o.id}
            className={o.id === correct ? 'right' : chosen === o.id ? 'picked' : ''}
            disabled={disabled}
            onClick={() => select(o.id)}
          >
            <b>{'ABCD'[i]}</b>
            <code>{o.text}</code>
            {o.id === correct && (
              <>
                <Check />
                <span className="srOnly">Correct answer</span>
              </>
            )}
            {chosen === o.id && <span style={{ whiteSpace: 'nowrap' }}>You</span>}
          </button>
        ))}
      </div>
    </>
  )
}
