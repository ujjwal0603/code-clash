import * as oidc from 'oauth4webapi'
import { env } from '../../packages/db'
import { check, Fault } from './game'
import { timingSafeEqual } from 'node:crypto'

const google = {
  issuer: 'https://accounts.google.com',
  token_endpoint: 'https://oauth2.googleapis.com/token',
  jwks_uri: 'https://www.googleapis.com/oauth2/v3/certs',
}
export function googleEnabled() {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
}
export async function googleLogin(
  path: string,
  url: string,
  origin: string,
  cookie: string,
  sign: (s: string) => string,
) {
  const client_id = env.GOOGLE_CLIENT_ID,
    secret = env.GOOGLE_CLIENT_SECRET
  check(client_id && secret, 'Google sign-in is not configured', 503)
  const client = { client_id, id_token_signed_response_alg: 'RS256' }
  const redirect_uri = origin + '/api/v1/auth/google/callback'
  if (path === 'auth/google/start') {
    const state = oidc.generateRandomState(),
      verifier = oidc.generateRandomCodeVerifier(),
      nonce = oidc.generateRandomNonce()
    const data = ['google', state, verifier, nonce, Date.now()].join('.')
    const args = new URLSearchParams({
      client_id,
      state,
      nonce,
      redirect_uri,
      scope: 'openid',
      response_type: 'code',
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    })
    return {
      flow: data + '.' + sign(data),
      redirect: 'https://accounts.google.com/o/oauth2/v2/auth?' + args,
    }
  }
  const [provider, state, verifier, nonce, stamp, mac, ...extra] = cookie.split('.')
  const expected = sign([provider, state, verifier, nonce, stamp].join('.'))
  const age = Date.now() - Number(stamp)
  check(
    path === 'auth/google/callback' &&
      provider === 'google' &&
      !extra.length &&
      mac &&
      Buffer.byteLength(mac) === Buffer.byteLength(expected) &&
      timingSafeEqual(Buffer.from(expected), Buffer.from(mac)) &&
      age >= 0 &&
      age < 600000,
    'Google sign-in expired',
    403,
  )
  try {
    const params = oidc.validateAuthResponse(google, client, new URL(url, origin), state)
    const response = await oidc.authorizationCodeGrantRequest(
      google,
      client,
      oidc.ClientSecretPost(secret),
      params,
      redirect_uri,
      verifier,
      { signal: AbortSignal.timeout(8000) },
    )
    const tokens = await oidc.processAuthorizationCodeResponse(google, client, response, {
      expectedNonce: nonce,
      requireIdToken: true,
    })
    await oidc.validateApplicationLevelSignature(google, response, { signal: AbortSignal.timeout(8000) })
    const claims = oidc.getValidatedIdTokenClaims(tokens)
    check(claims?.sub && (!claims.azp || claims.azp === client_id))
    const id = 'google:' + claims.sub
    return { provider: id, name: 'Coder_' + sign(id).slice(0, 6) }
  } catch {
    throw new Fault(403, 'Google sign-in could not be verified. Return to the arcade and try again.')
  }
}
