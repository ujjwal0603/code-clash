import { useEffect, useRef, useState } from 'react'
import { startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { KeyRound } from 'lucide-react'
type Identity = {
  initialize(options: {
    client_id: string
    nonce: string
    callback: (data: { credential: string }) => void
  }): void
  renderButton(el: HTMLElement, options: Record<string, string>): void
}
let googleScript: Promise<void> | undefined
function loadGoogle() {
  return (googleScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = () => resolve()
    s.onerror = () => {
      googleScript = undefined
      reject(Error('Google could not load. Check your connection.'))
    }
    document.head.append(s)
  }))
}
export default function SignIn({
  api,
  passkeys,
  google,
  initial,
}: {
  api: (path: string, body: unknown) => Promise<any>
  passkeys: boolean
  google: boolean
  initial: string
}) {
  const [name, set] = useState(initial),
    [message, warn] = useState(''),
    [busy, lock] = useState(false)
  const mount = useRef<HTMLDivElement>(null)
  async function finish(kind: string, response: unknown) {
    await api('auth/verify', { kind, response })
    const invite = sessionStorage.invite
    sessionStorage.clear()
    if (invite) sessionStorage.invite = invite
    location.replace('/')
  }
  useEffect(() => {
    if (!google) return
    let active = true
    void (async () => {
      await loadGoogle()
      if (!active) return
      const info = await api('auth/challenge', { kind: 'google' })
      if (!active || !mount.current) return
      const g = (window as unknown as { google: { accounts: { id: Identity } } }).google.accounts.id
      g.initialize({
        client_id: info.clientId,
        nonce: info.challenge,
        callback: (r) => {
          if (active) void finish('google', r.credential).catch((e) => warn(e.message))
        },
      })
      g.renderButton(mount.current, { theme: 'outline', size: 'large' })
    })().catch((e) => warn(e.message))
    return () => {
      active = false
    }
  }, [google])
  async function enter(kind: 'login' | 'register') {
    lock(true)
    warn('')
    try {
      if (!window.PublicKeyCredential)
        throw Error('Use a browser that supports passkeys over HTTPS.')
      if (kind === 'register' && !/^[a-zA-Z0-9_-]{3,20}$/.test(name.trim()))
        throw Error('Use 3–20 letters, numbers, underscores or hyphens.')
      const optionsJSON = await api('auth/challenge', {
        kind,
        ...(kind === 'register' ? { name: name.trim() } : {}),
      })
      await finish(
        kind,
        kind === 'register'
          ? await startRegistration({ optionsJSON })
          : await startAuthentication({ optionsJSON }),
      )
    } catch (e) {
      warn(
        e instanceof Error && e.name === 'NotAllowedError'
          ? 'Passkey canceled. Reopen sign-in to try again.'
          : (e as Error).message,
      )
    } finally {
      lock(false)
    }
  }
  return (
    <div className="account">
      <p>Save your rating across matches. Use the same sign-in method each time.</p>
      {google && (
        <>
          <small>
            We save your Google account ID to reconnect you to your rating. Other players see a
            generated nickname.{' '}
            <a className="privacy" href="/privacy.html" target="_blank" rel="noopener noreferrer">
              Privacy policy
            </a>
          </small>
          <div ref={mount} />
        </>
      )}
      {passkeys && (
        <>
          <button className="paper" disabled={busy} onClick={() => void enter('login')}>
            <KeyRound />
            Sign in with a passkey
          </button>
          <label>
            New player name
            <input
              value={name}
              maxLength={20}
              onChange={(e) => set(e.target.value)}
              placeholder="Pick a nickname"
            />
          </label>
          <button className="primary" disabled={busy} onClick={() => void enter('register')}>
            Create passkey
          </button>
          <small>Save the passkey on your device to access this player again.</small>
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </div>
  )
}
