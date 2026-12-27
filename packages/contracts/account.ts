import { z } from 'zod'
import { nickname } from './index'

export const updateProfile = z.strictObject({ nickname })
export const account = z.object({
  nickname,
  method: z.enum(['guest', 'google', 'github', 'passkey', 'verified']),
  role: z.enum(['guest', 'player', 'operator']),
  sessions: z.number().int().positive(),
  expiresAt: z.iso.datetime(),
  canEdit: z.boolean(),
})
export type Account = z.infer<typeof account>
export const operations = z.object({
  online: z.number().int().nonnegative(),
  queued: z.number().int().nonnegative(),
  playing: z.number().int().nonnegative(),
  jobs: z.number().int().nonnegative(),
  used: z.number().int().nonnegative(),
  reserved: z.number().int().nonnegative(),
  limit: z.number().int().nonnegative(),
})
export type Operations = z.infer<typeof operations>
