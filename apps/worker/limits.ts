// Daily budget counters are PostgreSQL integers. Invalid configuration must
// disable dispatch rather than rely on JavaScript's coercion of fractional limits.
type Settings = Record<string, string | undefined>

function positiveInt(raw?: string) {
  const n = Number(raw)
  return Number.isInteger(n) && n > 0 && n <= 2_147_483_647 ? n : 0
}

export const inflightLimit = (settings: Settings) => positiveInt(settings.JUDGE_MAX_INFLIGHT ?? '2')

export const dailyCap = (settings: Settings) =>
  inflightLimit(settings) ? positiveInt(settings.JUDGE_DAILY_CAP) : 0
