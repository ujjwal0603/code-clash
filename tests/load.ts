import { sandbox, wait } from './local'
import os from 'node:os'
import { hunts } from '../content/private/seed'
const n = Number(process.env.CLIENTS || 100),
  seconds = Number(process.env.SECONDS_TO_RUN || 300)
if (n % 2 || n > 100 || n < 2) throw Error('Use 2–100 clients in pairs')
const { guest, db, stop } = await sandbox(3023)
const players: Awaited<ReturnType<typeof guest>>[] = []
const breakdown: Record<string, number[]> = {}
const ack: number[] = [],
  peer: number[] = []
let success = 0,
  failed = 0,
  incomplete = 0,
  conflicts = 0,
  rounds = 0,
  peak = 0
async function time(kind: string, fn: () => Promise<any>) {
  const start = performance.now()
  const value = await fn()
  ack.push(performance.now() - start)
  ;(breakdown[kind] ??= []).push(performance.now() - start)
  return value
}
const report = (samples: number[]) => {
  samples.sort((a, b) => a - b)
  return {
    n: samples.length,
    p50: samples[Math.floor(samples.length * 0.5)],
    p95: samples[Math.floor(samples.length * 0.95)],
  }
}
const start = Date.now()
try {
  await Promise.all(
    Array.from({ length: n }, async (_, i) => {
      await wait(i * 300)
      const p = await guest('Pilot_' + i)
      players[i] = p
      await p.connect()
    }),
  )
  const end = Date.now() + seconds * 1000
  do {
    await Promise.all(
      players
        .filter((_, i) => i % 2 === 0)
        .map(async (a, i) => {
          const b = players[i * 2 + 1]
          try {
            const { matchId, token } = await time('create', () => a.call('rooms', { kind: 'bug' }))
            const path = 'matches/' + matchId
            await time('join', () => b.call('rooms/join', { token }))
            await Promise.all([a, b].map((p) => time('ready', () => p.call(path + '/ready', {}))))
            if (!rounds && i < n / 10) {
              b.socket.disconnect()
              await b.connect()
            }
            await wait(3060)
            const m = await a.call(path)
            const patchId = hunts.find((p) => p.pub.title === m.puzzle.title)!.priv.correctId
            let start = 0
            const updated = new Promise<any>((resolve, reject) => {
              const listener = async (h: { matchId: string; state: string }) => {
                if (h.matchId !== matchId || h.state !== 'FINISHED') return
                clearTimeout(timer)
                b.socket.off('match.changed', listener)
                try {
                  const snap = await b.call(path)
                  peer.push(performance.now() - start)
                  resolve(snap)
                } catch (e) {
                  reject(e)
                }
              }
              const timer = setTimeout(() => {
                b.socket.off('match.changed', listener)
                resolve(null)
              }, 3500)
              b.socket.on('match.changed', listener)
            })
            start = performance.now()
            await time('answer', () => a.call(path + '/answers', { patchId }))
            const [sa, sb, persisted] = await Promise.all([
              a.call(path),
              updated,
              db.query(
                "select winner_id,(select count(*) from pilot_events where match_id=$1 and event='terminal') n from matches where id=$1",
                [matchId],
              ),
            ])
            if (!sb) incomplete++
            else if (
              sa.winnerId !== a.id ||
              sb.winnerId !== a.id ||
              persisted.rows[0].winner_id !== a.id ||
              persisted.rows[0].n !== '1'
            )
              conflicts++
            else success++
          } catch (e) {
            if (!failed) console.warn((e as Error).message)
            failed++
          }
        }),
    )
    rounds++
    peak = Math.max(peak, process.memoryUsage().rss)
    console.log('round', rounds, success, failed)
    if (failed || conflicts) break
    await wait(Math.min(4000, Math.max(0, end - Date.now())))
  } while (Date.now() < end)
  console.log(
    JSON.stringify({
      n,
      seconds,
      elapsed: (Date.now() - start) / 1000,
      rounds,
      success,
      failed,
      incomplete,
      conflicts,
      breakdown: Object.fromEntries(Object.entries(breakdown).map(([k, v]) => [k, report(v)])),
      ack: report(ack),
      peer: report(peer),
      peakHarness: peak,
      cpu: os.cpus()[0].model,
      ram: os.totalmem(),
      node: process.version,
      ratingEvents: (await db.query('select count(*) n from rating_events')).rows[0].n,
    }),
  )
  if (failed || conflicts || incomplete) process.exitCode = 1
} finally {
  players.forEach((p) => p.socket.disconnect())
  await stop()
}
