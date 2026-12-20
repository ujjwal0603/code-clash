import pg from 'pg'
import { config } from 'dotenv'
config({ quiet: true })
export const env = process.env
if (!env.DATABASE_URL) throw Error('Set DATABASE_URL in .env')
if (env.JUDGE_MODE === 'stub' && env.NODE_ENV !== 'test') throw Error('Stub is test-only')
export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  options: '-c timezone=UTC',
  max: 16,
})
pool.on('error', () => console.warn('Database connection lost'))
export type DB = pg.PoolClient
export async function tx<T>(fn: (c: DB) => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    const c = await pool.connect()
    try {
      await c.query('begin')
      const r = await fn(c)
      await c.query('commit')
      return r
    } catch (e) {
      await c.query('rollback')
      if (i >= 2 || !['40001', '40P01'].includes((e as pg.DatabaseError).code ?? '')) throw e
    } finally {
      c.release()
    }
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 80))
  }
}
export async function one(c: DB, sql: string, ...params: unknown[]) {
  return (await c.query(sql, params)).rows[0]
}
export const clock = async (c: DB) => +(await one(c, 'select clock_timestamp() t')).t
