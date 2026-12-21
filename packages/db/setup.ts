import { readdirSync, readFileSync } from 'node:fs'
import { pool, tx, env } from './index'
import { puzzle } from '../contracts'
await tx(async (c) => {
  await c.query('select pg_advisory_xact_lock(4411)')
  if (process.argv[2] === 'migrate') {
    await c.query('create table if not exists migrations(name text primary key)')
    for (const f of readdirSync('packages/db/migrations').sort()) {
      if (
        (
          await c.query('insert into migrations values($1) on conflict do nothing returning name', [
            f,
          ])
        ).rowCount
      )
        await c.query(readFileSync('packages/db/migrations/' + f, 'utf8'))
    }
  } else {
    if (env.NODE_ENV === 'production' && !env.CONTENT_PATH)
      throw Error('Production requires CONTENT_PATH')
    const data = env.CONTENT_PATH
      ? JSON.parse(readFileSync(env.CONTENT_PATH, 'utf8'))
      : [
          ...(await import('../../content/private/seed')).data,
          ...(await import('../../content/private/challenges')).templates,
          ...(await import('../../content/private/hunts')).extraHunts,
        ]
    for (const p of data) {
      puzzle.parse(p.pub)
      const saved = await c.query(
        `insert into puzzles(id,version,kind,public_spec,private_spec) values($1,$2,$3,$4,$5)
 on conflict(id,version) do update set enabled=true where puzzles.public_spec=excluded.public_spec and puzzles.private_spec=excluded.private_spec and puzzles.kind=excluded.kind returning id`,
        [p.id, p.version, p.kind, p.pub, p.priv],
      )
      if (!saved.rowCount) throw Error('Bump changed puzzle version')
    }
    console.log(data.length, 'puzzles loaded')
  }
})
await pool.end()
