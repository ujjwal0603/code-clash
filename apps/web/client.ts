import type { Language, Puzzle } from '../../packages/contracts'
import type { Track } from '../../packages/contracts/catalog'
export type Player = {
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
export type Daily = {
  day: string
  puzzle: Puzzle
  answer?: { correct: boolean; patch_id: string }
  explanation?: string
  correctId?: string
}
export type Caps = {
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

// Keep the app usable when a private browser denies storage or a long draft fills quota.
const volatile = new Map<string, string>()
export const tab = {
  get(key: string) {
    if (volatile.has(key)) return volatile.get(key)
    try {
      return sessionStorage.getItem(key) ?? undefined
    } catch {
      return undefined
    }
  },
  set(key: string, value: string) {
    try {
      sessionStorage.setItem(key, value)
      volatile.delete(key)
      return true
    } catch {
      volatile.set(key, value)
      return false
    }
  },
  remove(key: string) {
    volatile.delete(key)
    try {
      sessionStorage.removeItem(key)
    } catch {
      /* No storage access. */
    }
  },
}
export function clearPlayer() {
  for (const k of ['active', 'room', 'pace', 'track']) tab.remove(k)
  for (const k of volatile.keys()) if (k.startsWith('draft:')) tab.remove(k)
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith('draft:')) tab.remove(k)
  } catch {
    /* Private session. */
  }
}
export function expired() {
  clearPlayer()
  location.reload()
}
export class RequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
  }
}
const key = () =>
  crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
    (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16),
  )

export async function api<T = any>(
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET',
  requestId = key(),
): Promise<T> {
  const request = () =>
    fetch('/api/v1/' + path, {
      method,
      cache: 'no-store',
      headers: body
        ? { 'Content-Type': 'application/json', 'Idempotency-Key': requestId, 'X-CodeClash': '1' }
        : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(14000),
    })
  // A retried game command keeps the same receipt key. Never replay a sign-in challenge.
  const res = await request()
    .catch((error) => {
      if (
        path.startsWith('auth/') ||
        path === 'guests' ||
        path === 'logout' ||
        path.startsWith('me/')
      )
        throw error
      return request()
    })
    .catch(() => {
      throw new RequestError(0, 'Connection interrupted. Check your connection and try again.')
    })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('auth/') && tab.get('active')) expired()
    throw new RequestError(
      res.status,
      typeof data?.message === 'string'
        ? data.message
        : 'CodeClash is temporarily unavailable. Please retry.',
    )
  }
  if (data === null) throw new RequestError(res.status, 'Couldn’t read the response. Please retry.')
  return data
}
