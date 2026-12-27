import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, writeFile, unlink, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { it, expect } from 'vitest'
import { env, pool } from '../packages/db'
import { migrations, migrate } from '../packages/db/migrate'
import { backup, requireEmptyDatabase, restore } from '../packages/db/snapshot'

it('upgrades a populated revision 008 and recovers durable records into a fresh isolated schema', async () => {
  const url = new URL(env.DATABASE_URL!)
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || env.NODE_ENV === 'production') {
    throw Error('Loopback development only')
  }
  const testId = randomUUID().replaceAll('-', '')
  const source = 'cc_test_' + testId
  const target = 'cc_restore_' + testId
  const key = randomBytes(32)
  const dir = await mkdtemp(join(tmpdir(), 'codeclash-recovery-'))
  const file = join(dir, 'snapshot.dump')
  const broken = join(dir, 'damaged.dump')
  const changed = join(dir, 'changed.json')
  const c = await pool.connect()
  url.searchParams.set('options', '-c search_path=' + source + ' -c timezone=UTC')
  const seed = (file = '') =>
    execFileSync(process.execPath, ['--import', 'tsx', 'packages/db/setup.ts', 'seed'], {
      env: { ...env, NODE_ENV: 'test', DATABASE_URL: url.href, CONTENT_PATH: file },
      stdio: 'pipe',
    })
  try {
    await c.query('create schema ' + source)
    await c.query('set search_path = ' + source)
    await c.query('create table migrations(name text primary key)')
    for (const name of migrations.slice(0, 8)) {
      await c.query(await readFile(join('packages', 'db', 'migrations', name), 'utf8'))
      await c.query('insert into migrations values($1)', [name])
    }
    seed()
    const count = (await c.query('select count(*)::int n from puzzles')).rows[0].n
    const {
      rows: [row],
    } = await c.query(
      'select id,version,kind,public_spec pub,private_spec priv from puzzles limit 1',
    )
    await writeFile(changed, JSON.stringify([{ ...row, pub: { ...row.pub, title: 'changed' } }]))
    expect(() => seed(changed)).toThrow()
    seed()
    const a = randomUUID(),
      b = randomUUID(),
      game = randomUUID()
    await c.query(
      `insert into players(id,nickname,provider_id,rating,ranked_games) values($1,'ArchiveUser','test:restore',1212,1),($2,'Other',null,1188,1)`,
      [a, b],
    )
    await c.query('insert into player_slots(player_id) values($1),($2)', [a, b])
    await c.query("insert into sessions(token_hash,player_id) values('temporary-session',$1)", [a])
    await c.query("insert into passkeys values('example',decode('00ff','hex'),8,'ArchiveUser')")
    await c.query(
      `insert into matches(id,kind,ranked,puzzle_id,puzzle_version,state,ready_deadline,winner_id,finished_at)
      select $1,'code',true,id,version,'FINISHED',now(),$2,now() from puzzles where kind='code' limit 1`,
      [game, a],
    )
    await c.query('insert into seats(match_id,player_id,seat_no) values($1,$2,1),($1,$3,2)', [
      game,
      a,
      b,
    ])
    await c.query('insert into rating_events values($1,$2,1200,12,1212),($1,$3,1200,-12,1188)', [
      game,
      a,
      b,
    ])
    await c.query(
      `insert into attempts(match_id,player_id,request_id,seq,type,language,received_at,verdict)
                    values($1,$2,gen_random_uuid(),1,'final','cpp',now(),'pass')`,
      [game, a],
    )
    await c.query(
      `insert into daily_puzzles select current_date,id,version from puzzles where kind='bug' limit 1`,
    )
    await c.query(
      `insert into daily_attempts(day,player_id,patch_id,correct)
      select current_date,$1,(p.private_spec->>'correctId')::uuid,true from daily_puzzles d
      join puzzles p on p.id=d.puzzle_id and p.version=d.version`,
      [a],
    )
    await c.query('insert into budgets(day,used) values(current_date,8)')
    await c.query("update release_calendar set launched='2025-03-01'")
    await c.query(
      "update player_slots set state='queued',queued_at=now(),heartbeat_at=now() where player_id=$1",
      [b],
    )
    await expect(backup(c, file, key)).rejects.toThrow(/Drain/)
    await c.query(
      "update player_slots set state='free',queued_at=null,heartbeat_at=null where player_id=$1",
      [b],
    )
    const counts = await backup(c, file, key)
    expect(counts).toMatchObject({ puzzles: count, players: 3, attempts: 1, rating_events: 2 })
    await expect(backup(c, file, key)).rejects.toMatchObject({ code: 'EEXIST' })
    for (let i = 0; i < 2; i++) {
      await c.query('begin')
      await migrate(c)
      await c.query('commit')
    }
    expect((await c.query('select count(*)::int n from migrations')).rows[0].n).toBe(
      migrations.length,
    )
    await expect(c.query('update rating_events set delta=1')).rejects.toMatchObject({
      code: '23514',
    })
    await expect(
      c.query("update matches set winner_id='00000000-0000-4000-8000-000000000004'"),
    ).rejects.toMatchObject({ code: '23503' })
    await expect(requireEmptyDatabase(c)).rejects.toThrow(/empty database/)
    const bytes = await readFile(file)
    expect(bytes.includes(Buffer.from('ArchiveUser'))).toBe(false)
    bytes[bytes.length - 1] ^= 1
    await writeFile(broken, bytes)
    await expect(restore(c, broken, key, target)).rejects.toThrow()
    await expect(restore(c, file, randomBytes(32), target)).rejects.toThrow()
    expect(await restore(c, file, key, target)).toEqual(counts)
    await expect(restore(c, file, key, target)).rejects.toMatchObject({ code: '42P06' })
    await c.query('set search_path = ' + target)
    expect((await c.query('select count(*)::int n from sessions')).rows[0].n).toBe(0)
    expect(
      (await c.query("select encode(public_key,'hex') bytes,counter::int from passkeys")).rows[0],
    ).toEqual({ bytes: '00ff', counter: 8 })
    expect(
      (
        await c.query(
          `
      select p.rating,e.delta,m.winner_id,d.correct,a.language,l.launched::text,b.used
      from players p join rating_events e on p.id=e.player_id
      join matches m on m.id=e.match_id join attempts a on a.match_id=m.id
      join daily_attempts d on d.player_id=p.id cross join release_calendar l cross join budgets b
      where p.id=$1`,
          [a],
        )
      ).rows[0],
    ).toEqual({
      rating: 1212,
      delta: 12,
      winner_id: a,
      correct: true,
      language: 'cpp',
      launched: '2025-03-01',
      used: 8,
    })
    expect(
      (
        await c.query('select public_spec pub from puzzles where id=$1 and version=$2', [
          row.id,
          row.version,
        ])
      ).rows[0].pub,
    ).toEqual(row.pub)
  } finally {
    await c.query('rollback')
    await c.query('reset search_path')
    await c.query('drop schema if exists ' + source + ' cascade')
    await c.query('drop schema if exists ' + target + ' cascade')
    c.release()
    await pool.end()
    for (const path of [file, broken, changed]) await unlink(path).catch(() => {})
    await rmdir(dir)
  }
}, 90000)
