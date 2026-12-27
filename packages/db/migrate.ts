import { readdirSync, readFileSync } from 'node:fs'
import type { DB } from './index'

const dir = new URL('./migrations/', import.meta.url)
export const migrations = readdirSync(dir)
  .filter((name) => /^\d+[_\w]*\.sql$/.test(name))
  .sort()

// Call inside a transaction. The release and recovery tools use the same SQL.
export async function migrate(c: DB) {
  await c.query("set local lock_timeout = '10s'; set local statement_timeout = '120s'")
  await c.query('select pg_advisory_xact_lock(4411)')
  await c.query('create table if not exists migrations(name text primary key)')
  for (const f of migrations) {
    const saved = await c.query('insert into migrations values($1) on conflict do nothing', [f])
    if (saved.rowCount) await c.query(readFileSync(new URL(f, dir), 'utf8'))
  }
}
