import { it, expect } from 'vitest'
import { env, tx, pool } from '../packages/db'
import { Judge } from '../apps/worker/judge'
import { duels } from '../content/private/seed'
it.skipIf(env.RUN_LIVE_JUDGE_TESTS !== 'true' || env.JUDGE_MODE !== 'remote' || !env.JUDGE_AUTH_TOKEN)(
  'approved remote Judge0 smoke test',
  async () => {
    const j = new Judge(env)
    await j.check()
    const p = duels[0].priv
    try {
      for (const [source, wanted] of [
        [p.reference, 'pass'],
        [p.wrong, 'wrong'],
        ['while True:\n    pass', 'timeout'],
      ]) {
        await tx(async (c) => {
          await c.query('insert into budgets(day) values(current_date) on conflict do nothing')
          expect(
            (
              await c.query(
                'update budgets set used=used+1 where day=current_date and used+reserved<$1',
                [Number(env.JUDGE_DAILY_CAP)],
              )
            ).rowCount,
          ).toBe(1)
        })
        const token = await j.create(source, p.final.input)
        let v = 'pending'
        for (let i = 0; i < 20 && v === 'pending'; i++) {
          await new Promise((r) => setTimeout(r, 750))
          v = (await j.poll(token, p.final.expected, false)).verdict
        }
        expect(v).toBe(wanted)
      }
    } finally {
      await pool.end()
    }
  },
  90000,
)
