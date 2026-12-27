import { memo, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Clock3,
  Gamepad2,
  Link2,
  LockKeyhole,
  Medal,
  Users,
  Terminal,
  Sun,
  Trophy,
  Target,
  Swords,
} from 'lucide-react'
import {
  language,
  languageNames,
  levelFor,
  type Difficulty,
  type Pace,
  type Language,
} from '../../packages/contracts'
import { sources, type Track, type Edition } from '../../packages/contracts/catalog'
import { type Player, type Caps } from './client'
import { ProgressHub, type useProgress } from './Progress'
import { Practice } from './Practice'
import { tier } from './Rating'
import Art from './Art'

export function Nickname({ name, rename }: { name: string; rename: (v: string) => void }) {
  return (
    <label>
      Nickname
      <input
        autoComplete="nickname"
        value={name}
        maxLength={20}
        pattern={'[A-Za-z0-9_\\-]{3,20}'}
        title="3–20 letters, numbers, underscores or hyphens"
        onChange={(e) => rename(e.target.value)}
        placeholder="Choose a nickname"
        required
      />
    </label>
  )
}
type Props = {
  me: Player | null
  caps: Caps
  busy: boolean
  pace: Pace
  setPace: (p: Pace) => void
  huntLang: Language
  setHuntLang: (l: Language) => void
  track: Track
  setTrack: (v: Track) => void
  botLevel: Difficulty | 'Auto'
  chooseLevel: (v: Difficulty | 'Auto') => void
  nick: ReactNode
  signin: ReactNode
  progress: ReturnType<typeof useProgress>
  preview: () => void
  action: (what: string) => void
  open: (what: string) => void
  solve: (card: Edition) => void
}
function RecordStrip({ me, pace, signin }: Pick<Props, 'pace' | 'signin'> & { me: Player }) {
  const points = pace === 'blitz' ? me.blitz_rating : me.rating
  const games = pace === 'blitz' ? me.blitz_games : me.games
  return (
    <section aria-label="Player dashboard" className="career">
      <div className="standing">
        <Medal />
        <div>
          <span>
            {me.verified
              ? (pace === 'blitz' ? 'Blitz' : 'Rapid') + ' · ' + tier(points)
              : 'Guest profile'}
          </span>
          <strong>{me.verified ? points + ' Elo' : me.nickname}</strong>
        </div>
      </div>
      <dl>
        <div>
          <dt>Played</dt>
          <dd>{me.played}</dd>
        </div>
        <div>
          <dt>Wins</dt>
          <dd>{me.wins}</dd>
        </div>
        <div>
          <dt>Draws</dt>
          <dd>{me.draws}</dd>
        </div>
        <div>
          <dt>Losses</dt>
          <dd>{me.played - me.wins - me.draws}</dd>
        </div>
      </dl>
      {me.verified ? (
        <div className="placements">
          <strong>
            {me.ranked_wins} ranked {me.ranked_wins === 1 ? 'win' : 'wins'}
          </strong>
          <span>{games < 5 ? games + ' / 5 placements' : 'Rated'}</span>
        </div>
      ) : (
        signin
      )}
    </section>
  )
}

const Sprite = memo(Art)
export function Lobby({
  preview,
  me,
  caps,
  busy,
  pace,
  setPace,
  huntLang,
  setHuntLang,
  track,
  setTrack,
  botLevel,
  chooseLevel,
  nick,
  signin,
  progress,
  action,
  open,
  solve,
}: Props) {
  const mode = pace === 'blitz' ? 'Blitz' : 'Rapid'
  const points = (pace === 'blitz' ? me?.blitz_rating : me?.rating) ?? 1200
  const queued = me?.state === 'queued'
  const blocked = busy || queued
  return (
    <>
      <div className="heading">
        <div>
          <small>
            <span className="square" /> THE ARCADE
          </small>
          <h1>{me ? 'Welcome, ' + me.nickname : 'Pick your challenge'}</h1>
        </div>
        <button className="paper" disabled={blocked} onClick={() => open('join')}>
          <Link2 />
          Join with link
        </button>
      </div>
      {me && <RecordStrip me={me} pace={pace} signin={signin} />}
      {me && <ProgressHub state={progress} player={me.id} key={me.id} />}
      <div className="lobbyGrid">
        <section className="hero" aria-labelledby="bug-title">
          <Sprite />
          <div className="heroCopy">
            <div className="tags">
              <b>
                <Users /> 1 VS 1
              </b>
              <b>
                <Clock3 /> 90 SEC
              </b>
            </div>
            <h2 id="bug-title">Bug Hunt</h2>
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
                if (!blocked) action('bug')
              }}
            >
              {nick}
              <button className="primary" disabled={blocked}>
                Invite a friend <ArrowRight />
              </button>
            </form>
          </div>
        </section>
        <div className="tiles">
          <button
            className="tile daily"
            disabled={busy}
            onClick={() => (me ? action('daily') : open('daily'))}
          >
            <span className="icon">
              <Sun />
            </span>
            <span className="tileCopy">
              <small>SOLO · DAILY</small>
              <strong>Daily Bug</strong>
              <em>One try · Resets at midnight IST</em>
            </span>
            <ArrowUpRight />
          </button>
          <button
            className="tile coding"
            disabled={blocked}
            onClick={() => (caps.judge ? (me ? action('code') : open('code')) : open('locked'))}
          >
            <span className="icon purple">
              <Terminal />
            </span>
            <span className="tileCopy">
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
      </div>
      <section className="arena" aria-labelledby="arena-title">
        <div className="row">
          <h2 id="arena-title">
            <Swords /> Code arena
          </h2>
          {caps.judge && (
            <div className="paces" role="group" aria-label="Code Duel clock">
              {(['blitz', 'rapid'] as const).map((p) => (
                <button
                  key={p}
                  aria-pressed={p === pace}
                  disabled={blocked}
                  onClick={() => setPace(p)}
                >
                  {p === 'blitz' ? 'Blitz · 3 min' : 'Rapid · 10 min'}
                  {me?.verified ? ' · ' + (p === 'blitz' ? me.blitz_rating : me.rating) : ''}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="rivals">
          <section className="rank" aria-label="Ranked matchmaking">
            <div className="rivalTitle">
              <Trophy />
              <strong>Ranked {mode}</strong>
              <button className="ratingLink" onClick={() => open('rating')}>
                {me?.verified ? points + ' Elo' : 'Explore Elo'} <ArrowUpRight />
              </button>
            </div>
            <p>
              {queued
                ? 'Searching now. Cancel to change settings.'
                : caps.ranked
                  ? me?.verified
                    ? levelFor(points) + ' · First correct answer wins'
                    : 'Sign in to join the queue'
                  : !caps.judge
                    ? 'Ranked duels need an active judge.'
                    : 'Ranked queue is paused.'}
            </p>
            {caps.ranked && (
              <div className="rivalActions">
                <select
                  aria-label="Ranked problem source"
                  disabled={blocked}
                  value={track}
                  onChange={(e) => setTrack(e.target.value as Track)}
                >
                  {sources.map((s) => (
                    <option key={s} value={s}>
                      {s === 'Mixed' ? 'LeetCode + Codeforces' : s}
                    </option>
                  ))}
                </select>
                {me?.verified ? (
                  <button className="primary" onClick={() => action('queue')} disabled={blocked}>
                    {queued ? 'Searching…' : 'Find rival'}
                    <ArrowRight />
                  </button>
                ) : (
                  signin
                )}
              </div>
            )}
            {!caps.ranked && (
              <button className="paper" onClick={() => open('locked')}>
                Check availability
              </button>
            )}
          </section>
          {caps.judge && !queued ? (
            <section className="botStrip" aria-label="Bot practice">
              <div className="rivalTitle">
                <Bot />
                <strong>Race Tempo Bot</strong>
                <small>UNRATED</small>
              </div>
              <p>Beat a simulated rival · {mode} · No Elo changes</p>
              <div className="rivalActions">
                <select
                  aria-label="Bot difficulty"
                  value={botLevel}
                  onChange={(e) => chooseLevel(e.target.value as Difficulty | 'Auto')}
                >
                  <option value="Auto">Auto · {levelFor(points)}</option>
                  {['Easy', 'Medium', 'Hard'].map((level) => (
                    <option key={level}>{level}</option>
                  ))}
                </select>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => (me ? action('bot') : open('bot'))}
                >
                  Play bot <ArrowRight />
                </button>
              </div>
            </section>
          ) : (
            <section className="botStrip">
              <div className="rivalTitle">
                <Target />
                <strong>{queued ? 'While you wait' : 'Editor practice'}</strong>
              </div>
              <p>
                {queued
                  ? 'Keep your place in the queue while you try today’s bug.'
                  : 'Try the editor and explore starter code in three languages.'}
              </p>
              <button
                className="paper"
                disabled={busy}
                onClick={() => (queued ? action('daily') : preview())}
              >
                {queued ? 'Open today’s puzzle' : 'Editor preview'} <ArrowRight />
              </button>
            </section>
          )}
        </div>
      </section>
      {!me && <ProgressHub state={progress} />}
      <Practice
        key={me?.id ?? 'visitor'}
        player={me?.id}
        rating={points}
        disabled={blocked}
        onSolve={solve}
      />
      <footer>
        <Gamepad2 />
        {me?.verified
          ? 'All languages share a ladder. Blitz and Rapid each have their own Elo.'
          : 'Clearing cookies ends access to a guest profile.'}
        <a className="privacy" href="/privacy.html">
          Privacy policy
        </a>
      </footer>
    </>
  )
}
