import { env, pool } from '../../packages/db'
import { Judge } from './judge'
import { work } from './jobs'
let judge: Judge | undefined
if (env.JUDGE_MODE === 'off' || !env.JUDGE_MODE) console.log('Worker idle · judging off')
else
  try {
    judge = new Judge(env)
  } catch {
    console.warn('Judge disabled. Check provider and quota settings.')
  }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
let running = true,
  healthy = false
for (const sig of ['SIGINT', 'SIGTERM'])
  process.once(sig, () => {
    running = false
  })
async function check() {
  try {
    await judge!.check()
    healthy = true
  } catch {
    healthy = false
    console.warn('Judge capability check failed')
  }
  await pool.query(
    'insert into provider_health(id,checked,ok,languages) values(true,clock_timestamp(),$1,$2) on conflict(id) do update set checked=excluded.checked,ok=excluded.ok,languages=excluded.languages',
    [healthy, healthy ? judge!.languages : []],
  )
}
async function loop() {
  while (running) {
    try {
      if (!healthy || !(await work(judge!))) await wait(180)
    } catch {
      console.warn('Worker cycle delayed')
      await wait(1000)
    }
  }
}
if (judge) {
  const update = () =>
    check().catch(() => {
      healthy = false
    })
  await update()
  const timer = setInterval(update, 15000)
  await Promise.all([loop(), loop()])
  clearInterval(timer)
  await pool.end()
} else while (running) await wait(1000)
