import { z } from 'zod'
import { sources, allCards } from './catalog'
export const uuid = z.uuid()
export const nickname = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{3,20}$/)
export const guest = z.strictObject({ nickname })
export const language = z.enum(['python3', 'cpp', 'java'])
export type Language = z.infer<typeof language>
export const languageNames = { python3: 'Python 3', cpp: 'C++', java: 'Java' }
export const pace = z.enum(['blitz', 'rapid'])
export type Pace = z.infer<typeof pace>
export const difficulty = z.enum(['Easy', 'Medium', 'Hard'])
export type Difficulty = z.infer<typeof difficulty>
export const levelFor = (elo: number): Difficulty =>
  elo < 1300 ? 'Easy' : elo < 1600 ? 'Medium' : 'Hard'
const editionKey = z
  .string()
  .max(20)
  .refine((key) => allCards.some((e) => e.key === key))
export const queueBotSeconds = 60
export const reconnectSeconds = 30
export const botRequest = z
  .strictObject({
    pace,
    fromQueue: z.boolean().default(false),
    difficulty: difficulty.optional(),
    edition: editionKey.optional(),
  })
  .refine((b) => !b.fromQueue || (!b.edition && !b.difficulty))
  .refine((b) => !b.edition || !b.difficulty)
export const queue = z.strictObject({
  pace: pace.default('rapid'),
  track: z.enum(sources).default('Mixed'),
})
export const create = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('bug'), language: language.default('python3') }),
  z.strictObject({ kind: z.literal('code'), pace: pace.default('rapid') }),
])
export const join = z.strictObject({ token: z.string().regex(/^[\w-]{32,80}$/) })
export const answer = z.strictObject({ patchId: uuid })
export const dailyAnswer = answer.extend({ day: z.iso.date() })
export const source = z.strictObject({
  language,
  source: z
    .string()
    .min(1)
    .refine((s) => !s.includes('\0') && new TextEncoder().encode(s).length <= 32768),
})
export const empty = z.strictObject({})
export const cursor = z.strictObject({
  pace: pace.default('rapid'),
  cursor: z.coerce.number().int().min(0).max(1000000).default(0),
})
export const changed = z.object({ matchId: uuid, version: z.number(), state: z.string() })
export const events = {
  'match.changed': changed,
  'match.found': changed,
  'queue.changed': empty,
  'attempt.updated': z.object({ attemptId: uuid }),
  'session.revoked': empty,
}
export const puzzle = z.object({
  language: language.optional(),
  title: z.string(),
  difficulty: difficulty.optional(),
  topic: z.string().optional(),
  edition: z.string().optional(),
  format: z.string().optional(),
  starters: z.object({ cpp: z.string(), java: z.string(), python3: z.string() }).optional(),
  prompt: z.string(),
  code: z.string(),
  options: z.array(z.object({ id: uuid, text: z.string() })).optional(),
  example: z.string().optional(),
})
export const snapshot = z.object({
  id: uuid,
  state: z.string(),
  kind: z.string(),
  ranked: z.boolean(),
  botMs: z.number().nullable().optional(),
  botRating: z.number().nullable().optional(),
  reason: z.string().nullable().optional(),
  huntLanguage: language,
  pace,
  elapsedMs: z.number().nullable(),
  languages: z.array(language),
  version: z.number(),
  serverNow: z.number(),
  startsAt: z.number().nullable(),
  endsAt: z.number().nullable(),
  deadline: z.number(),
  winnerId: uuid.nullable(),
  puzzle: puzzle.optional(),
  explanation: z.string().optional(),
  correctId: uuid.optional(),
  next: uuid.nullable(),
  seats: z.array(
    z.object({
      id: uuid,
      nickname: z.string(),
      ready: z.boolean(),
      voted: z.boolean(),
      submitted: z.boolean(),
      connected: z.boolean(),
      reconnectBy: z.number().nullable().optional(),
      seat: z.number(),
      delta: z.number().nullable(),
      rating: z.number(),
    }),
  ),
  attempts: z.array(
    z.object({
      id: uuid,
      type: z.string(),
      verdict: z.string(),
      feedback: z.string().nullable(),
      language: language.nullable(),
      patchId: uuid.nullable(),
    }),
  ),
})
export type Match = z.infer<typeof snapshot>
export type Puzzle = z.infer<typeof puzzle>
