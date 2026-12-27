import { pool, tx } from '../../packages/db'
import { allCards, lastPairDay, lastSingleDay } from '../../packages/contracts/catalog'
import { type Difficulty } from '../../packages/contracts'

type Entry = {
  contestId: number
  index: string
  name: string
  rating: number
  topic: string
  level: Difficulty
}
let refresh: Promise<void> | undefined
let feed: { expires: number; response: Promise<{ items: Entry[] }> } | undefined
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
    if (counts[level] >= 120) continue
    const topic = tags.find((x) => typeof x === 'string' && x.length < 30) ?? 'Algorithms'
    counts[level]++
    seen.add(name)
    items.push({ contestId, index, name, rating, topic, level })
    if (items.length === 360) break
  }
  return items
}
async function fetchFeed() {
  const res = await fetch('https://codeforces.com/api/problemset.problems', {
    redirect: 'error',
    signal: AbortSignal.timeout(9000),
    headers: { 'User-Agent': 'CodeClash/1.0' },
  })
  if (!res.ok || !res.body) {
    await res.body?.cancel()
    throw Error('Codeforces offline')
  }
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length
    if (size > 9000000) throw Error('Large feed')
    chunks.push(chunk)
  }
  const items = readFeed(JSON.parse(Buffer.concat(chunks).toString()))
  if (!items.length) throw Error('No rated problems')
  return items
}

// Claim a short lease before the network call. Restarting a worker must not
// re-download the index or erase the last known good set of links.
async function refreshFeed() {
  const claim = await pool.query(`update release_calendar set retry_after=now()+interval '6 hours'
    where name='library-v1' and cf_synced is distinct from (now() at time zone 'Asia/Kolkata')::date
    and (retry_after is null or retry_after<=now())
    returning (now() at time zone 'Asia/Kolkata')::date::text as day`)
  if (!claim.rowCount) return
  const items = await fetchFeed()
  await tx(async (c) => {
    await c.query(
      `insert into cf_feed(code,info)
      select distinct on (item->>'contestId',item->>'index') (item->>'contestId') || (item->>'index'),item
      from jsonb_array_elements($1::jsonb) item
      on conflict (code) do update set info=excluded.info where cf_feed.info<>excluded.info`,
      [JSON.stringify(items)],
    )
    await c.query(
      "update release_calendar set cf_synced=$1, retry_after=null where name='library-v1'",
      [claim.rows[0].day],
    )
  })
  feed = undefined
}
export function syncLinks() {
  if (process.env.NODE_ENV !== 'production' || process.env.OFFLINE_LINKS === '1') return
  if (!refresh)
    refresh = refreshFeed()
      .catch(() => {
        console.warn('Codeforces feed unavailable. Keeping saved links.')
      })
      .finally(() => {
        refresh = undefined
      })
  return refresh
}

// The feed is public and changes at most daily. Concurrent requests share one
// database read. Never retain a failed load or cache player-specific results.
export function practice() {
  if (feed && Date.now() < feed.expires) return feed.response
  const response = pool
    .query<{
      info: Entry
    }>(`select info from cf_feed order by imported_on desc, (info->>'contestId')::int desc,code asc`)
    .then(({ rows }) => ({ items: rows.map((r) => r.info) }))
  feed = { expires: Date.now() + 60_000, response }
  void response.catch(() => {
    if (feed?.response === response) feed = undefined
  })
  return response
}

function releaseSummary(elapsed: number) {
  const unlocked = allCards.filter((card) => (card.release ?? 0) <= elapsed)
  const today = unlocked.filter((card) => card.release === elapsed)
  // After the last new combination, rotate a pair of existing favourites.
  const picks =
    elapsed === 0
      ? ['lc1480', 'cf791A']
      : elapsed <= lastPairDay
        ? today.map((c) => c.key)
        : ['LeetCode', 'Codeforces'].map((src) => {
            const singles = unlocked.filter((c) => !c.pair && c.source === src)
            return singles[elapsed % singles.length].key
          })
  return {
    elapsed,
    picks,
    added: today.length,
    scheduled: Math.max(0, lastPairDay - elapsed),
    singles: unlocked.filter((c) => !c.pair).length,
    remixes: unlocked.filter((c) => c.pair).length,
    upcoming:
      elapsed >= lastPairDay ? 'rotation' : elapsed >= lastSingleDay ? 'remixes' : 'editions',
  }
}

let summary: ReturnType<typeof releaseSummary> | undefined
export async function calendar() {
  const {
    rows: [state],
  } = await pool.query(`select d.elapsed,d.today,d.remaining_ms,
   (select cf_synced::text from release_calendar where name='library-v1') cf_date
   from library_day d`)
  // Always read the database clock. Only the catalogue counts are constant for the day.
  if (!summary || state.elapsed !== summary.elapsed) summary = releaseSummary(state.elapsed)
  return {
    ...summary,
    day: state.today,
    refreshInMs: state.remaining_ms,
    linksUpdated: state.cf_date,
  }
}
