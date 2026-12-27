import { randomUUID } from 'node:crypto'
import Fastify from 'fastify'
import { ZodError } from 'zod'
import { env } from '../../packages/db'
import { Fault, check } from './game'
import { googleButton } from './signin'

const limits = new Map<string, { count: number; until: number }>()
export function clearLimits() {
  const now = Date.now()
  for (const [key, entry] of limits) if (entry.until <= now) limits.delete(key)
}
export function limit(key: string, n: number) {
  const now = Date.now()
  let entry = limits.get(key)
  if (!entry || entry.until <= now) {
    check(entry || limits.size < 50000, 'Try again in one minute', 429)
    limits.set(key, (entry = { count: 0, until: now + 60000 }))
  }
  check(++entry.count <= n, 'Try again in one minute', 429)
}

// Keep raw URLs, query strings, identity claims, headers, IPs, jobs and programs out of logs.
export function logEvent(event: string, data: Record<string, string | number> = {}) {
  console.log(JSON.stringify({ time: new Date().toISOString(), event, ...data }))
}
export const errorCodes: Record<number, string> = {
  400: 'INVALID',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'TOO_LARGE',
  415: 'MEDIA_TYPE',
  429: 'LIMIT',
  503: 'UNAVAILABLE',
}
export function createHttp(prod: boolean, wake: () => void) {
  const app = Fastify({
    logger: false,
    bodyLimit: 210000,
    requestTimeout: 30000,
    connectionTimeout: 35000,
    requestIdHeader: false,
    genReqId: () => randomUUID(),
  })
  app.addHook('onRequest', async (req, res) => {
    res
      .header('X-Request-Id', req.id)
      .header('X-Content-Type-Options', 'nosniff')
      .header('X-Frame-Options', 'DENY')
      .header('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()')
      .header('Referrer-Policy', googleButton() ? 'strict-origin' : 'no-referrer')
      .header(
        'Content-Security-Policy',
        (googleButton()
          ? "img-src 'self' data:; script-src 'self' https://accounts.google.com/gsi/client; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/; "
          : '') +
          "default-src 'self'; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      )
    if (prod) res.header('Strict-Transport-Security', 'max-age=31536000')
    if (req.url.startsWith('/api/')) res.header('Cache-Control', 'no-store')
  })
  if (prod)
    app.addHook('onSend', async (req, res, payload) => {
      if (!req.url.startsWith('/api/')) {
        const immutable =
          res.statusCode === 200 &&
          /^\/assets\/[\w-]+-[\w-]{8}\.(?:js|css)$/.test(req.url.split('?')[0])
        res.header('Cache-Control', immutable ? 'public, max-age=31536000, immutable' : 'no-cache')
      }
      return payload
    })
  app.addHook('onResponse', async (req, res) => {
    if (!req.url.startsWith('/api/')) return
    const health = req.url.startsWith('/api/v1/health/')
    if (!health) wake()
    if (prod || env.REQUEST_LOG === 'true') {
      const elapsed = Math.round(res.elapsedTime)
      if (
        res.statusCode >= 400 ||
        elapsed >= 500 ||
        (!health && req.method !== 'GET') ||
        env.REQUEST_LOG === 'true'
      ) {
        const section = req.url.split(/[/?]/)[3]
        logEvent('http', {
          id: req.id,
          method: req.method,
          status: res.statusCode,
          ms: elapsed,
          area: [
            'me',
            'auth',
            'daily',
            'guests',
            'rooms',
            'queue',
            'matches',
            'logout',
            'ops',
            'attempts',
            'practice',
            'leaderboard',
            'health',
            'library',
            'capabilities',
          ].includes(section)
            ? section
            : 'other',
        })
      }
    }
  })
  app.setErrorHandler((err: Error & { statusCode?: number }, req, res) => {
    const status =
      err instanceof Fault
        ? err.status
        : err instanceof ZodError
          ? 400
          : [400, 413, 415].includes(err.statusCode ?? 0)
            ? Number(err.statusCode)
            : 503
    if (status === 429) res.header('Retry-After', '60')
    if (status === 503 && !(err instanceof Fault)) logEvent('request.failure', { id: req.id })
    const message =
      err instanceof Fault
        ? err.message
        : status === 413
          ? 'Request is too large'
          : status === 415
            ? 'Use JSON for the request body'
            : status === 400
              ? 'Check the request fields'
              : 'Service unavailable'
    res.code(status).send({ code: errorCodes[status] ?? 'UNAVAILABLE', message, requestId: req.id })
  })
  return app
}
