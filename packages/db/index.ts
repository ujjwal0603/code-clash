import pg from 'pg'
import { config } from 'dotenv'
config({ quiet: true })
export const env = process.env
if (!env.DATABASE_URL) throw Error('Set DATABASE_URL in .env')
if (env.JUDGE_MODE === 'stub' && env.NODE_ENV !== 'test') throw Error('Stub is test-only')
// Bound cold connection bursts on the shared web/database tier. Keep a small
// pool warm between rounds, but release it before idle services go to sleep.
const max = Number(env.DB_POOL_MAX ?? 6)
if (!Number.isInteger(max) || max < 1 || max > 100) throw Error('DB_POOL_MAX must be 1 to 100')
export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  options: '-c timezone=UTC',
  max,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  lock_timeout: 3000,
  statement_timeout: 12000,
  idle_in_transaction_session_timeout: 30000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
})
pool.on('error', () => console.warn('Database connection lost'))
export type DB = pg.PoolClient
export async function tx<T>(fn: (c: DB) => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    const c = await pool.connect()
    let broken = false
    const onError = () => {
      broken = true
    }
    c.on('error', onError)
    try {
      await c.query('begin')
      const r = await fn(c)
      await c.query('commit')
      return r
    } catch (e) {
      try {
        await c.query('rollback')
      } catch {
        // A terminated session cannot be reused. Preserve the original failure.
        broken = true
      }
      if (broken || i >= 2 || !['40001', '40P01'].includes((e as pg.DatabaseError)?.code ?? ''))
        throw e
    } finally {
      c.off('error', onError)
      c.release(broken)
    }
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 80))
  }
}
export async function one(c: DB, sql: string, ...params: unknown[]) {
  return (await c.query(sql, params)).rows[0]
}
export const clock = async (c: DB) => +(await one(c, 'select clock_timestamp() t')).t
