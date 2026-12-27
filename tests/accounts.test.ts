import { it, expect } from 'vitest'
import { sandbox } from './local'
import { source } from '../packages/contracts'

it('keeps account changes owner-scoped, revokes other browsers and restricts service counts', async () => {
  const app = await sandbox(3060, {
    TEST_IDENTITY: '1',
    GOOGLE_CLIENT_ID: 'test.apps.googleusercontent.com',
  })
  const { db, origin, guest } = app
  try {
    const blocked = await fetch(origin + '/api/v1/me/account')
    expect(blocked.status).toBe(401)
    const id = blocked.headers.get('x-request-id')
    expect(id).toMatch(/^[a-f0-9-]{36}$/)
    expect(await blocked.json()).toMatchObject({
      code: 'UNAUTHORIZED',
      requestId: id,
    })
    expect(blocked.headers.get('cache-control')).toBe('no-store')
    expect(blocked.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
    const rejected = await fetch(origin + '/api/v1/me/profile', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://example.invalid',
        'x-codeclash': '1',
      },
      body: '{}',
    })
    expect(rejected.status).toBe(403)
    const tooLarge = await fetch(origin + '/api/v1/guests', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin,
        'x-codeclash': '1',
      },
      body: JSON.stringify({ nickname: 'A'.repeat(211000) }),
    })
    expect(tooLarge.status).toBe(413)
    expect(source.safeParse({ source: 'a\0b', language: 'cpp' }).success).toBe(false)
    const probe = await guest('Probe')
    const challenge = await probe.call('auth/challenge', { kind: 'google' })
    expect(challenge.clientId).toBe('test.apps.googleusercontent.com')
    expect(challenge.challenge.length).toBeGreaterThan(20)
    const invalid = { kind: 'google', response: 'not-a-google-token' }
    await expect(probe.call('auth/verify', invalid)).rejects.toMatchObject({
      status: 403,
    })
    expect((await db.query('select 1 from sign_in_challenges')).rowCount).toBe(0)
    await expect(probe.call('auth/verify', invalid)).rejects.toMatchObject({
      status: 403,
    })
    const a = await guest('Alice')
    const b = await guest('Other')
    const old = await guest('Spare')
    expect(await a.call('me/account')).toMatchObject({
      nickname: 'Alice',
      sessions: 1,
      role: 'player',
      canEdit: true,
    })
    await expect(a.call('ops/status')).rejects.toMatchObject({ status: 403 })
    await expect(a.call('me/profile', { nickname: 'Player', id: b.id })).rejects.toMatchObject({
      status: 400,
    })
    await expect(a.call('me/profile', { nickname: '!' })).rejects.toMatchObject({ status: 400 })
    const saved = await a.call('me/profile', { nickname: 'New_Alice' })
    expect(saved.nickname).toBe('New_Alice')
    expect(JSON.stringify(saved)).not.toContain('test:')
    expect((await b.call('me')).nickname).toBe('Other')
    const room = await a.call('rooms', { kind: 'bug' })
    await expect(a.call('me/profile', { nickname: 'MidGame' })).rejects.toMatchObject({
      status: 409,
    })
    await a.call('matches/' + room.matchId + '/cancel', {})
    // Two browser credentials for the same synthetic account in this isolated schema.
    await db.query('update sessions set player_id=$1 where player_id=$2', [a.id, old.id])
    expect((await a.call('me/account')).sessions).toBe(2)
    await old.connect()
    const kicked = new Promise<void>((resolve) =>
      old.socket.once('session.revoked', () => resolve()),
    )
    expect(await a.call('me/sessions/revoke', {})).toMatchObject({
      nickname: 'New_Alice',
      sessions: 1,
    })
    await kicked
    old.socket.disconnect()
    await expect(old.call('me')).rejects.toMatchObject({ status: 401 })
    expect((await b.call('me/account')).sessions).toBe(1)
    Object.assign(app.config, { OPERATOR_IDS: [a.id, b.id].join(',') })
    await db.query('update players set provider_id=null where id=$1', [b.id])
    await app.restart()
    const reloaded = await a.call('me/account')
    expect(reloaded).toMatchObject({ nickname: 'New_Alice', role: 'operator' })
    const status = await a.call('ops/status')
    expect(status).toEqual({
      jobs: 0,
      limit: 0,
      online: 0,
      playing: 0,
      queued: 0,
      reserved: 0,
      used: 0,
    })
    expect((await b.call('me/account')).role).toBe('guest')
    await expect(b.call('ops/status')).rejects.toMatchObject({ status: 403 })
  } finally {
    await app.stop()
  }
}, 60000)
