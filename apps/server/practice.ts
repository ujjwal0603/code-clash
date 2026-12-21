import { type Difficulty } from '../../packages/contracts'

type Entry = {
  contestId: number
  index: string
  name: string
  rating: number
  topic: string
  level: Difficulty
}
let cache: Entry[] = []
let next = 0
let refresh: Promise<void> | undefined
// The feed contains public problem metadata only. Neither accounts nor source code are sent.
export function readFeed(data: unknown) {
  const value = data as { status: string; result: { problems: Record<string, unknown>[] } }
  if (value?.status !== 'OK' || !Array.isArray(value.result?.problems)) return []
  const counts = { Easy: 0, Medium: 0, Hard: 0 }
  const items: Entry[] = []
  const seen = new Set<string>()
  for (const problem of value.result.problems) {
    if (!problem) continue
    const { contestId, index, name, rating, tags, type } = problem
    if (
      type !== 'PROGRAMMING' ||
      typeof contestId !== 'number' ||
      !Number.isSafeInteger(contestId) ||
      contestId <= 0 ||
      typeof index !== 'string' ||
      !/^[A-Z][A-Z0-9]{0,4}$/.test(index) ||
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 86 ||
      typeof rating !== 'number' ||
      !Number.isInteger(rating) ||
      rating < 800 ||
      rating > 2300 ||
      !Array.isArray(tags) ||
      tags.includes('*special') ||
      tags.includes('interactive') ||
      seen.has(name)
    )
      continue
    const level: Difficulty = rating < 1200 ? 'Easy' : rating < 1600 ? 'Medium' : 'Hard'
    if (counts[level] >= 36) continue
    const topic = tags.find((x) => typeof x === 'string' && x.length < 30) ?? 'Algorithms'
    counts[level]++
    seen.add(name)
    items.push({ contestId, index, name, rating, topic, level })
    if (items.length === 108) break
  }
  return items
}
async function fetchFeed() {
  const res = await fetch('https://codeforces.com/api/problemset.problems', {
    redirect: 'error',
    signal: AbortSignal.timeout(9000),
    headers: { 'User-Agent': 'CodeClash/1.0' },
  })
  if (!res.ok || !res.body) throw Error('Codeforces offline')
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length
    if (size > 9000000) throw Error('Large feed')
    chunks.push(chunk)
  }
  const items = readFeed(JSON.parse(Buffer.concat(chunks).toString()))
  if (!items.length) throw Error('No rated problems')
  cache = items
  next = Date.now() + 6 * 3600_000
}
export async function practice() {
  if (process.env.NODE_ENV === 'test') return { items: [] }
  if (Date.now() >= next && !refresh) {
    next = Date.now() + 15 * 60000
    refresh = fetchFeed()
      .catch(() => {})
      .finally(() => {
        refresh = undefined
      })
  }
  if (!cache.length && refresh) await refresh
  return { items: cache }
}
