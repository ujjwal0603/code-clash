import { readFileSync } from 'node:fs'
import { pool, tx, env, type DB } from './index'
import { migrate } from './migrate'
import { puzzle } from '../contracts'

async function seed(c: DB) {
  if (env.NODE_ENV === 'production' && !env.CONTENT_PATH)
    throw Error('Production requires CONTENT_PATH')
  const data = env.CONTENT_PATH
    ? JSON.parse(readFileSync(env.CONTENT_PATH, 'utf8'))
    : [
        ...(await import('../../content/private/seed')).data,
        ...(await import('../../content/private/challenges')).templates,
        ...(await import('../../content/private/hunts')).extraHunts,
      ]
  if (!Array.isArray(data) || !data.length) throw Error('Expected a nonempty puzzle array')
  for (const p of data) puzzle.parse(p.pub)
  await c.query("set local lock_timeout = '10s'")
  await c.query('select pg_advisory_xact_lock(4411)')
  // Batch upserts keep a repeated release from rewriting every unchanged puzzle.
  for (let i = 0; i < data.length; i += 100) {
    const batch = data.slice(i, i + 100)
    const rows = JSON.stringify(batch)
    const input =
      'jsonb_to_recordset($1::jsonb) as x(id uuid, version int, kind text, pub jsonb, priv jsonb)'
    await c.query(
      `insert into puzzles(id,version,kind,public_spec,private_spec)
       select id,version,kind,pub,priv from ${input}
       on conflict(id,version) do update set enabled=true where not puzzles.enabled`,
      [rows],
    )
    const checked = await c.query(
      `select 1 from ${input} join puzzles p using(id,version)
       where p.public_spec=x.pub and p.private_spec=x.priv and p.kind=x.kind`,
      [rows],
    )
    if (checked.rowCount !== batch.length) throw Error('Bump changed puzzle version')
  }
  return data.length
}

try {
  if (process.argv[2] === 'migrate') await tx(migrate)
  else if (process.argv[2] === 'seed') console.log(await tx(seed), 'puzzles loaded')
  else throw Error('Choose migrate or seed')
} finally {
  await pool.end()
}
