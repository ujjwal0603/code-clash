import { it, expect, vi } from 'vitest'
import { googleLogin } from '../apps/server/google'
import { createHmac } from 'node:crypto'
const sign = (v: string) => createHmac('sha256', 'test-key').update(v).digest('hex')
it('binds a Google code to its origin, flow, state, PKCE and nonce before any exchange', async () => {
  vi.stubEnv('GOOGLE_CLIENT_ID', 'client-id')
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'server-only')
  const origin = 'https://play.example.org'
  const start = '/api/v1/auth/google/start'
  const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(Error('Unexpected call'))
  try {
    const { redirect, flow } = await googleLogin('auth/google/start', start, origin, '', sign)
    const url = new URL(redirect!)
    expect(url.origin).toBe('https://accounts.google.com')
    expect(url.searchParams.get('scope')).toBe('openid')
    expect(url.searchParams.get('redirect_uri')).toBe(origin + '/api/v1/auth/google/callback')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(url.searchParams.get('nonce')?.length).toBeGreaterThan(20)
    expect(redirect).not.toContain('server-only')
    for (const invalid of ['', flow!, flow! + 'bad'])
      await expect(
        googleLogin(
          'auth/google/callback',
          '/api/v1/auth/google/callback?code=no&state=invalid',
          origin,
          invalid,
          sign,
        ),
      ).rejects.toMatchObject({ status: 403 })
    expect(fetch).not.toHaveBeenCalled()
  } finally {
    fetch.mockRestore()
    vi.unstubAllEnvs()
  }
})
