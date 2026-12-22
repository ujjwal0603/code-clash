import { badgeKeys, badges, type Progress, type Totals } from '../contracts/progress'
const dateAt = (num: number) => new Date(num * 86400000).toISOString().slice(0, 10)
const indexOfDate = (iso: string) => Date.parse(iso + 'T00:00:00Z') / 86400000

// Only calendar dates in IST enter this function. UTC here represents date arithmetic.
export function buildProgress(
  today: string,
  dates: string[],
  stats: Omit<Totals, 'longest'>,
  refreshInMs: number,
): Progress {
  const day = indexOfDate(today)
  const solved = new Set(dates.filter((d) => d <= today))
  let last = -Infinity,
    run = 0,
    longest = 0
  for (const d of [...solved].sort()) {
    const i = indexOfDate(d)
    run = i === last + 1 ? run + 1 : 1
    last = i
    longest = Math.max(longest, run)
  }
  const totals = { ...stats, longest }
  return {
    today,
    current: day - last <= 1 ? run : 0,
    totals,
    recent: Array.from({ length: 7 }, (_, i) => {
      const date = dateAt(day - 6 + i)
      return { date, solved: solved.has(date) }
    }),
    earned: badgeKeys.filter((k) => totals[badges[k].metric] >= badges[k].target),
    refreshInMs,
  }
}
