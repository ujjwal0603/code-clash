import React, { useEffect, useState } from 'react'
import { Check, ShieldCheck, UsersRound, PencilLine, RefreshCw, LogOut } from 'lucide-react'
import {
  account,
  operations,
  updateProfile,
  type Account,
  type Operations,
} from '../../packages/contracts/account'
import './account.css'

type Props = {
  api: (path: string, body?: unknown) => Promise<unknown>
  onSaved: () => Promise<unknown>
}
const labels = {
  guest: 'Guest',
  google: 'Google',
  github: 'GitHub',
  passkey: 'Passkey',
  verified: 'Verified',
}

function OperationsPanel({ api }: Pick<Props, 'api'>) {
  const [stats, setStats] = useState<Operations>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function refresh() {
    setBusy(true)
    setError('')
    try {
      setStats(operations.parse(await api('ops/status')))
    } catch {
      setError('Service activity is unavailable. Try refreshing.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    void refresh()
  }, [])
  return (
    <section className="accountOps" aria-label="Service activity">
      <div>
        <strong>Service activity</strong>
        <button type="button" className="paper" disabled={busy} onClick={() => void refresh()}>
          <RefreshCw size={15} aria-hidden /> {busy ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {stats && (
        <dl>
          <div>
            <dt>Online</dt>
            <dd>{stats.online}</dd>
          </div>
          <div>
            <dt>Searching</dt>
            <dd>{stats.queued}</dd>
          </div>
          <div>
            <dt>Live duels</dt>
            <dd>{stats.playing}</dd>
          </div>
          <div>
            <dt>Judge jobs</dt>
            <dd>{stats.jobs}</dd>
          </div>
          <div>
            <dt>Runs used / daily limit</dt>
            <dd>
              {stats.used} / {stats.limit}
            </dd>
          </div>
          <div>
            <dt>Reserved</dt>
            <dd>{stats.reserved}</dd>
          </div>
        </dl>
      )}
    </section>
  )
}
export function AccountPanel({ api, onSaved }: Props) {
  const [data, setData] = useState<Account>()
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [confirm, setConfirm] = useState(false)
  const edit = updateProfile.safeParse({ nickname: name })
  async function submit(action: 'get' | 'edit' | 'revoke') {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      if (action === 'edit' && !edit.success)
        throw Error('Use 3–20 letters, digits, underscores or hyphens.')
      const result = account.parse(
        await (action === 'get'
          ? api('me/account')
          : action === 'edit'
            ? api('me/profile', { nickname: name.trim() })
            : api('me/sessions/revoke', {})),
      )
      setData(result)
      setName(result.nickname)
      setConfirm(false)
      if (action === 'edit') {
        setMessage('Player name saved.')
        await onSaved()
      } else if (action === 'revoke') setMessage('Other sessions signed out.')
    } catch (e) {
      setError(
        e instanceof Error && e.name === 'Error'
          ? e.message
          : 'Could not update account details. Please try again.',
      )
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    void submit('get')
  }, [])
  return (
    <section className="accountPanel" aria-busy={busy}>
      {busy && !data && <p>Loading your account…</p>}
      {error && <p role="alert">{error}</p>}
      {!busy && !data && (
        <button className="paper" onClick={() => void submit('get')}>
          Try again
        </button>
      )}
      {data && (
        <>
          <div className="accountId">
            <ShieldCheck aria-hidden />
            <div>
              <strong>
                {labels[data.method]} {data.role === 'operator' ? '· Operator' : 'account'}
              </strong>
              <p>
                {data.role === 'guest'
                  ? 'Guest progress stays with this browser session. Sign out only when you’re done.'
                  : 'Your ratings and badges follow this account across devices.'}
              </p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!busy && data.canEdit && name.trim() !== data.nickname) void submit('edit')
            }}
          >
            <label htmlFor="accountName">Player name</label>
            <div className="accountInput">
              <input
                id="accountName"
                maxLength={20}
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setMessage('')
                }}
                disabled={busy || !data.canEdit}
                aria-describedby="nameRule"
                aria-invalid={!edit.success}
                autoComplete="nickname"
              />
              <button
                type="submit"
                className="primary"
                disabled={!edit.success || busy || !data.canEdit || name.trim() === data.nickname}
              >
                <PencilLine size={16} aria-hidden /> Save name
              </button>
            </div>
            <p id="nameRule">
              {data.canEdit
                ? 'Use 3–20 letters, digits, underscores or hyphens. Other players can see this name.'
                : 'Finish your game or leave the queue before renaming.'}
            </p>
          </form>
          <div className="accountSessions">
            <strong>
              <UsersRound size={18} aria-hidden /> {data.sessions} active session
              {data.sessions === 1 ? '' : 's'}
            </strong>
            <p>
              This session expires on{' '}
              {new Date(data.expiresAt).toLocaleDateString(undefined, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
              .
            </p>
            {data.sessions > 1 &&
              (confirm ? (
                <>
                  <p>Keep this browser signed in and sign out every other device?</p>
                  <div className="actions">
                    <button disabled={busy} className="paper" onClick={() => setConfirm(false)}>
                      Cancel
                    </button>
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() => void submit('revoke')}
                    >
                      Confirm sign out
                    </button>
                  </div>
                </>
              ) : (
                <button disabled={busy} className="paper" onClick={() => setConfirm(true)}>
                  <LogOut size={16} aria-hidden />
                  Sign out other sessions
                </button>
              ))}
          </div>
          <div className="accountNotice" aria-live="polite">
            {message && (
              <>
                <Check size={16} aria-hidden /> {message}
              </>
            )}
          </div>
          {data.role === 'operator' && <OperationsPanel api={api} />}
          <a
            className="accountPrivacy"
            href="/privacy.html"
            target="_blank"
            rel="noopener noreferrer"
          >
            Privacy and account data ↗
          </a>
        </>
      )}
    </section>
  )
}
