import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server'
import { OAuth2Client } from 'google-auth-library'
import { z } from 'zod'
import { env, pool, tx, one } from '../../packages/db'
import { nickname } from '../../packages/contracts'
import { check, Fault, token, hash } from './game'
const google = new OAuth2Client()
const method = z.enum(['register', 'login', 'google'])
export const passkeysOn = () => env.ENABLE_PASSKEYS === 'true'
export const googleButton = () => !!env.GOOGLE_CLIENT_ID && !env.GOOGLE_CLIENT_SECRET
export async function challenge(body: unknown, origin: string) {
  const { kind, name } = z.strictObject({ kind: method, name: nickname.optional() }).parse(body)
  check(kind === 'google' ? googleButton() : passkeysOn(), 'Sign-in unavailable', 503)
  const RP = new URL(origin).hostname,
    key = token()
  const options =
    kind === 'register'
      ? await generateRegistrationOptions({
          rpName: 'CodeClash',
          rpID: RP,
          userName: nickname.parse(name) + '-' + token().slice(0, 5),
          userDisplayName: name,
          attestationType: 'none',
          authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        })
      : kind === 'login'
        ? await generateAuthenticationOptions({
            rpID: RP,
            userVerification: 'required',
            allowCredentials: [],
          })
        : { challenge: token(), clientId: env.GOOGLE_CLIENT_ID }
  await pool.query(
    'insert into sign_in_challenges(key_hash,kind,challenge,nickname) values($1,$2,$3,$4)',
    [hash(key), kind, options.challenge, name],
  )
  return { key, options }
}
export async function authenticate(
  key: string,
  body: unknown,
  origin: string,
  sign: (s: string) => string,
) {
  const { kind, response } = z.strictObject({ kind: method, response: z.unknown() }).parse(body)
  const row = (
    await pool.query(
      'delete from sign_in_challenges where key_hash=$1 and expires_at>now() and kind=$2 returning *',
      [hash(key), kind],
    )
  ).rows[0]
  check(key && row, 'Sign-in expired. Please try again.', 403)
  const verification = {
    expectedOrigin: origin,
    expectedRPID: new URL(origin).hostname,
    expectedChallenge: row.challenge,
    requireUserVerification: true,
  }
  try {
    if (kind === 'google') {
      check(googleButton())
      const ticket = await google.verifyIdToken({
        idToken: z.string().max(12000).parse(response),
        audience: env.GOOGLE_CLIENT_ID!,
      })
      const claims = ticket.getPayload()
      check(
        claims?.sub &&
          (claims as { nonce?: string }).nonce === row.challenge &&
          (!claims.azp || claims.azp === env.GOOGLE_CLIENT_ID),
      )
      const provider = 'google:' + claims.sub
      return { provider, name: 'Coder_' + sign(provider).slice(0, 6) }
    }
    check(passkeysOn())
    const id = z.object({ id: z.string().min(1).max(2048) }).parse(response).id
    const provider = 'passkey:' + hash(id)
    if (kind === 'register') {
      const result = await verifyRegistrationResponse({
        ...verification,
        response: response as Parameters<typeof verifyRegistrationResponse>[0]['response'],
      })
      check(result.verified && result.registrationInfo)
      const cred = result.registrationInfo.credential
      check(cred.id === id)
      await pool.query('insert into passkeys values($1,$2,$3,$4)', [
        id,
        Buffer.from(cred.publicKey),
        cred.counter,
        row.nickname,
      ])
      return { name: row.nickname as string, provider }
    }
    return await tx(async (c) => {
      const stored = await one(c, 'select * from passkeys where id=$1 for update', id)
      check(stored)
      const auth = await verifyAuthenticationResponse({
        ...verification,
        response: response as Parameters<typeof verifyAuthenticationResponse>[0]['response'],
        credential: {
          id,
          publicKey: new Uint8Array(stored.public_key),
          counter: Number(stored.counter),
        },
      })
      check(auth.verified)
      await c.query('update passkeys set counter=$2 where id=$1', [
        id,
        auth.authenticationInfo.newCounter,
      ])
      return { provider, name: stored.nickname as string }
    })
  } catch {
    throw new Fault(403, 'Sign-in could not be verified. Try again.')
  }
}
