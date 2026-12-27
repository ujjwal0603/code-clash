import { spawn, execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { pool, env } from '../packages/db'
import { io } from 'socket.io-client'
export const wait = (n: number) => new Promise((r) => setTimeout(r, n))
export async function sandbox(port: number, settings: Record<string, string> = {}) {
  const url = new URL(env.DATABASE_URL!)
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || env.NODE_ENV === 'production')
    throw Error('Loopback development only')
  const schema = 't_' + randomUUID().replaceAll('-', '')
  await pool.query('create schema ' + schema)
  url.searchParams.set('options', '-c search_path=' + schema + ' -c timezone=UTC')
  const origin = 'http://127.0.0.1:' + port
  const config = {
    ...env,
    PORT: String(port),
    NODE_ENV: 'test',
    DATABASE_URL: url.href,
    PUBLIC_ORIGIN: origin,
    JUDGE_MODE: 'off',
    ENABLE_RANKED: 'false',
    ENABLE_PASSKEYS: 'false',
    OFFLINE_LINKS: '1',
    OPERATOR_IDS: '',
    ONLINECOMPILER_KEY: '',
    TEST_IDENTITY: '',
    GITHUB_CLIENT_ID: '',
    GOOGLE_CLIENT_ID: '',
    GOOGLE_CLIENT_SECRET: '',
    GITHUB_CLIENT_SECRET: '',
    ...settings,
  }
  const run = (file: string, ...args: string[]) =>
    execFileSync(process.execPath, ['--import', 'tsx', file, ...args], { env: config })
  for (const name of ['migrate', 'seed']) run('packages/db/setup.ts', name)
  const start = (name: string) =>
    spawn(process.execPath, ['--import', 'tsx', 'apps/' + name + '/index.ts'], {
      env: config,
      stdio: 'inherit',
    })
  let server = start('server')
  const worker = settings.JUDGE_MODE === 'stub' ? start('worker') : null
  async function ready() {
    for (let i = 0; i < 250; i++) {
      if (
        await fetch(origin + '/api/v1/health/ready')
          .then((r) => r.ok)
          .catch(() => false)
      )
        return
      await wait(120)
    }
    throw Error('Server did not start')
  }
  await ready()
  const pg = (await import('pg')).default
  const db = new pg.Pool({ connectionString: url.href })
  async function stop() {
    server.kill()
    worker?.kill()
    await db.end()
    await pool.query('drop schema ' + schema + ' cascade')
    if (!settings.PUBLIC_ORIGIN) await pool.end()
  }
  async function guest(nickname: string) {
    let cookie = ''
    const call = async (
      path: string,
      body?: unknown,
      key: string = randomUUID(),
      method = body ? 'POST' : 'GET',
    ) => {
      const r = await fetch(origin + '/api/v1/' + path, {
        method,
        headers: {
          cookie,
          origin,
          ...(body
            ? { 'Content-Type': 'application/json', 'Idempotency-Key': key, 'X-CodeClash': '1' }
            : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      })
      if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie')!.split(';')[0]
      const data = await r.json()
      if (!r.ok) throw Object.assign(Error(data.message), { status: r.status })
      return data
    }
    await call('guests', { nickname })
    const id = (await call('me')).id
    const socket = io(origin, {
      extraHeaders: { cookie, origin },
      transports: ['websocket'],
      forceNew: true,
      autoConnect: false,
    })
    const connect = () =>
      new Promise<void>((resolve, reject) => {
        socket.once('connect', () => resolve())
        socket.once('connect_error', reject)
        socket.connect()
      })
    return { call, id, socket, connect }
  }
  return {
    guest,
    db,
    stop,
    origin,
    config,
    ready,
    restart: async () => {
      server.kill()
      await wait(400)
      server = start('server')
      await ready()
    },
  }
}
