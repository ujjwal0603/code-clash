import { randomUUID, createHmac } from 'node:crypto'
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { duels, hunts, tasks } from '../content/private/seed'
import { templates } from '../content/private/challenges'
import { extraHunts } from '../content/private/hunts'
import { config } from 'dotenv'
config({ quiet: true })
const key = process.env.PILOT_CONTENT_KEY
const run = (path: string) =>
  execFileSync(process.execPath, ['--import', 'tsx', 'packages/db/setup.ts', 'seed'], {
    env: { ...process.env, CONTENT_PATH: path },
    stdio: 'inherit',
  })
if (process.env.CONTENT_PATH) run(process.env.CONTENT_PATH)
else {
  if (!key || key.length < 32) throw Error('Set CONTENT_PATH or supply a private pilot content key')
  const number = (label: string) => createHmac('sha256', key).update(label).digest().readUInt32BE()
  const uid = (label: string) => {
    const hex = createHmac('sha256', key).update(label).digest('hex')
    return [
      hex.slice(0, 8),
      hex.slice(8, 12),
      '4' + hex.slice(13, 16),
      'b' + hex.slice(17, 20),
      hex.slice(20, 32),
    ].join('-')
  }
  const bugs = [...hunts, ...extraHunts].map((p) => ({
    ...p,
    id: uid(p.id),
    pub: {
      ...p.pub,
      options: p.pub.options
        .map((o) => ({ ...o, id: uid(o.id) }))
        .sort((a, b) => number(a.id) - number(b.id)),
    },
    priv: { correctId: uid(p.priv.correctId), explanation: p.priv.explanation },
  }))
  const code = duels.map((p, i) => {
    const extra = Array.from({ length: 7 }, (_, k) =>
      Array.from({ length: k * 9 + 3 }, (_, j) => (number([p.id, k, j].join('/')) % 21) - 10),
    )
    const fixture = p.priv.final
    const input =
      fixture.input.replace(/^8\n/, '15\n') +
      '\n' +
      extra.map((a) => [a.length, ...a].join(' ')).join('\n')
    const expected = fixture.expected + '\n' + extra.map(tasks[i][2]).join('\n')
    return {
      ...p,
      id: uid(p.id),
      priv: { sample: p.priv.sample, explanation: p.priv.explanation, final: { input, expected } },
    }
  })
  const dir = mkdtempSync(join(tmpdir(), 'codeclash-')),
    file = join(dir, randomUUID() + '.json')
  writeFileSync(
    file,
    JSON.stringify([...bugs, ...code, ...templates.map((p) => ({ ...p, id: uid(p.id) }))]),
    { mode: 0o600 },
  )
  try {
    run(file)
  } finally {
    unlinkSync(file)
    rmdirSync(dir)
  }
}
