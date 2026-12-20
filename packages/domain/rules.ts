export const normalize = (s: string) => s.replace(/\r\n/g, '\n').replace(/\n$/, '')
export const day = (ms: number) => new Date(ms + 19800000).toISOString().slice(0, 10)
export const windowFor = (wait: number) => Math.min(400, 100 + 50 * Math.floor(wait / 10000))
export const elo = (a: number, b: number, score: number) =>
  Math.round(24 * (score - 1 / (1 + 10 ** ((b - a) / 400))))
export const timely = (now: number, start: number, end: number) => start <= now && now < end
type Attempt = { type: string; player_id: string; verdict: string }
type Decision = { state: 'ACTIVE' | 'SETTLING' | 'FINISHED' | 'VOID'; winner?: string; until?: number }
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
