import { reconnectSeconds, type Pace } from '../contracts'
import type { Track } from '../contracts/catalog'

type Presence = { id: string; online: boolean; deadline: number | null }

// Only live play starts a grace period. A reconnect at or past the deadline cannot
// erase it in the gap between the deadline and the server's next maintenance pass.
export function presence(seats: Presence[], now: number, end: number, disconnected = false) {
  // An empty socket registry alone is inconclusive after startup or for HTTP-only
  // games. A real disconnect event also covers two tabs dropping simultaneously.
  const observed = disconnected || seats.some((s) => s.online || s.deadline != null)
  const deadlines = seats.map(({ deadline, online }) => {
    if (deadline != null && deadline <= now) return deadline
    if (online || !observed) return null
    return deadline ?? (now < end ? now + reconnectSeconds * 1000 : null)
  })
  const expired = deadlines.filter((d) => d != null && d <= now).length
  const remaining = seats.find((s, i) => s.online && deadlines[i] == null)
  const until = Math.max(0, ...deadlines.map((d) => d ?? 0))
  return {
    deadlines,
    until,
    winner: expired === 1 ? remaining?.id : undefined,
    abandoned: expired === 2 || (expired === 1 && !remaining && until <= now),
  }
}

export const normalize = (s: string) => s.replace(/\r\n/g, '\n').replace(/\n$/, '')
export const day = (ms: number) => new Date(ms + 19800000).toISOString().slice(0, 10)
export const windowFor = (wait: number) => Math.min(400, 100 + 50 * Math.floor(wait / 10000))
export type Candidate = {
  id: string
  rating: number
  pace: Pace
  track: Track
  wait: number
  last: string | null
}

// Input is ordered by enqueue time, then player ID. Keep the first equally
// suitable rival, so the longest wait wins a tie without another sort.
export function pairings<T extends Candidate>(queue: T[], limit: number) {
  const pairs: [T, T][] = []
  const taken = new Set<string>()
  for (const a of queue) {
    if (pairs.length >= limit) break
    if (taken.has(a.id)) continue
    let best: T | undefined
    let bestRepeat = true,
      bestGap = Infinity
    for (const b of queue) {
      if (a.id === b.id || taken.has(b.id) || a.pace !== b.pace) continue
      if (a.track !== 'Mixed' && b.track !== 'Mixed' && a.track !== b.track) continue
      const gap = Math.abs(a.rating - b.rating)
      if (gap > Math.min(windowFor(a.wait), windowFor(b.wait))) continue
      const repeat = a.last === b.id || b.last === a.id
      if ((repeat && !bestRepeat) || (repeat === bestRepeat && gap >= bestGap)) continue
      best = b
      bestGap = gap
      bestRepeat = repeat
    }
    if (best) {
      pairs.push([a, best])
      taken.add(a.id)
      taken.add(best.id)
    }
  }
  return pairs
}
export const elo = (a: number, b: number, score: number) =>
  Math.round(24 * (score - 1 / (1 + 10 ** ((b - a) / 400))))
export const timely = (now: number, start: number, end: number) => start <= now && now < end
type Attempt = { type: string; player_id: string; verdict: string }
type Decision = {
  state: 'ACTIVE' | 'SETTLING' | 'FINISHED' | 'VOID'
  winner?: string
  until?: number
}
export function settle(attempts: Attempt[], now: number, end: number, until?: number): Decision {
  const finals = attempts.filter((a) => a.type === 'final')
  for (const a of finals) {
    if (a.verdict === 'pass') return { state: 'FINISHED', winner: a.player_id }
    if (a.verdict === 'error') return { state: 'VOID' }
    if (a.verdict === 'pending') {
      if (until && now >= until) return { state: 'VOID' }
      if (until || now >= end || finals.some((x) => x.verdict === 'pass'))
        return { state: 'SETTLING', until: until ?? Math.min(now, end) + 30000 }
      return { state: 'ACTIVE' }
    }
  }
  return { state: now >= end ? 'FINISHED' : 'ACTIVE' }
}
export function hunt(attempts: Attempt[], now: number, end: number): Decision {
  const winner = attempts.find((a) => a.verdict === 'pass')?.player_id
  return winner || attempts.length === 2 || now >= end
    ? { state: 'FINISHED', winner }
    : { state: 'ACTIVE' }
}
