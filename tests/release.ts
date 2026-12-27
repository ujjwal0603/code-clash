import { randomUUID, randomBytes } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { env, pool } from '../packages/db'
import pg from 'pg'
import { extraHunts } from '../content/private/hunts'
import { duels, hunts } from '../content/private/seed'
import { templates } from '../content/private/challenges'
const url = new URL(env.DATABASE_URL!)
if (!['127.0.0.1', 'localhost'].includes(url.hostname) || env.NODE_ENV === 'production')
  throw Error('Local development only')
const schema = 'release_' + randomUUID().replaceAll('-', '')
await pool.query('create schema ' + schema)
url.searchParams.set('options', '-c search_path=' + schema + ' -c timezone=UTC')
const settings = {
  ...env,
  NODE_ENV: 'production',
  OFFLINE_LINKS: '1',
  PUBLIC_ORIGIN: 'https://play.example.org',
  DATABASE_URL: url.href,
  PORT: '3043',
  SESSION_SECRET: randomBytes(32).toString('hex'),
  PILOT_CONTENT_KEY: randomBytes(32).toString('hex'),
  JUDGE_MODE: 'off',
  GITHUB_CLIENT_ID: '',
  GOOGLE_CLIENT_ID: 'example-client',
  GOOGLE_CLIENT_SECRET: 'smoke-only',
  TEST_IDENTITY: '',
  CONTENT_PATH: '',
}
const db = new pg.Pool({ connectionString: url.href })
try {
  const run = (...args: string[]) =>
    execFileSync(process.execPath, ['--import', 'tsx', ...args], {
      env: settings,
      stdio: 'inherit',
    })
  run('packages/db/setup.ts', 'migrate')
  run('scripts/production-seed.ts')
  run('scripts/production-seed.ts')
  assert.equal(
    (await db.query('select count(*) from puzzles')).rows[0].count,
    String(duels.length + hunts.length + extraHunts.length + templates.length),
  )
  const server = spawn(process.execPath, ['--import', 'tsx', 'apps/server/index.ts'], {
    env:
      process.env.TEST_RAILWAY === '1'
        ? {
            ...settings,
            PUBLIC_ORIGIN: '',
            RENDER_EXTERNAL_URL: '',
            RAILWAY_PUBLIC_DOMAIN: new URL(settings.PUBLIC_ORIGIN).hostname,
            PGAPPNAME: schema,
          }
        : settings,
    stdio: 'inherit',
  })
  const base = 'http://127.0.0.1:3043'
  try {
    for (let i = 0; i < 180; i++) {
      if (
        await fetch(base + '/api/v1/health/ready')
          .then((r) => r.ok)
          .catch(() => false)
      )
        break
      await new Promise((r) => setTimeout(r, 180))
    }
    assert.equal((await fetch(base + '/api/v1/health/ready')).status, 200)
    await db.query("update puzzles set enabled=false where kind='bug'")
    assert.equal((await fetch(base + '/api/v1/health/ready')).status, 503)
    await db.query("update puzzles set enabled=true where kind='bug'")
    assert.equal((await fetch(base + '/api/v1/health/ready')).status, 200)
    const html = await fetch(base + '/')
    assert.equal(html.status, 200)
    const document = await html.text()
    assert.match(document, /CodeClash/)
    assert.equal(html.headers.get('cache-control'), 'no-cache')
    assert.equal(html.headers.get('x-frame-options'), 'DENY')
    assert.match(html.headers.get('strict-transport-security')!, /max-age=/)
    const entry = document.match(/src="(\/assets\/index-[-\w]+\.js)"/)?.[1]
    assert.ok(entry)
    const bundle = await fetch(base + entry)
    assert.equal(bundle.status, 200)
    assert.match(bundle.headers.get('cache-control')!, /immutable/)
    const auth = await fetch(base + '/api/v1/auth/google/start', {
      redirect: 'manual',
    })
    const location = new URL(auth.headers.get('location')!)
    assert.equal(location.origin, 'https://accounts.google.com')
    assert.equal(
      location.searchParams.get('redirect_uri'),
      settings.PUBLIC_ORIGIN + '/api/v1/auth/google/callback',
    )
    assert.match(auth.headers.get('set-cookie')!, /Secure/)
    const post = async (path: string, body: unknown, cookie = '') =>
      fetch(base + '/api/v1/' + path, {
        method: 'POST',
        headers: {
          cookie,
          origin: settings.PUBLIC_ORIGIN,
          'X-CodeClash': '1',
          'Idempotency-Key': randomUUID(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })
    if (process.env.TEST_RAILWAY === '1') {
      const active = await db.query(
        'select count(*)::int n from pg_stat_activity where application_name=$1',
        [schema],
      )
      assert.ok(active.rows[0].n > 0, 'expected a tagged server connection')
      // An idle app releases every pool connection after the one-minute grace period.
      await new Promise((resolve) => setTimeout(resolve, 75000))
      const peers = await db.query(
        'select count(*)::int n from pg_stat_activity where application_name=$1',
        [schema],
      )
      assert.equal(peers.rows[0].n, 0, 'idle polling must release the database')
    }
    const guest = await post('guests', { nickname: 'Release' })
    const cookie = guest.headers.get('set-cookie')!.split(';')[0]
    assert.equal(guest.status, 200)
    const room = await post('rooms', { kind: 'bug', language: 'java' }, cookie)
    assert.equal(room.status, 200)
    const id = (await room.json()).matchId
    const snapshot = await fetch(base + '/api/v1/matches/' + id, {
      headers: { cookie },
    })
    assert.equal((await snapshot.json()).huntLanguage, 'java')
    if (process.env.TEST_RAILWAY === '1') {
      await db.query("update matches set ready_deadline=now()-interval '1 second' where id=$1", [
        id,
      ])
      for (let i = 0; i < 40; i++) {
        if (
          (await db.query('select state from matches where id=$1', [id])).rows[0].state ===
          'CANCELLED'
        )
          break
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      assert.equal(
        (await db.query('select state from matches where id=$1', [id])).rows[0].state,
        'CANCELLED',
      )
      console.log('Railway idle and match timer recovery passed')
    }
    console.log(
      'Production-mode static client, Google redirect, secure cookie and Java room passed',
    )
  } finally {
    server.kill()
  }
} finally {
  await db.end()
  await pool.query('drop schema ' + schema + ' cascade')
  await pool.end()
}
