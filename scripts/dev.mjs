import { spawn } from 'node:child_process'
import { existsSync, copyFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { config } from 'dotenv'
if (!existsSync('.env')) copyFileSync('.env.example', '.env')
config({ quiet: true })
if (!process.env.SESSION_SECRET && !existsSync('.secret'))
  writeFileSync('.secret', randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' })
const children = [
  ['--import', 'tsx', 'apps/server/index.ts'],
  ['--import', 'tsx', 'apps/worker/index.ts'],
  ['node_modules/vite/bin/vite.js', '--config', 'vite.config.ts'],
].map((args) => spawn(process.execPath, args, { stdio: 'inherit' }))
let exiting = false
function stop(code) {
  if (exiting) return
  exiting = true
  for (const child of children) child.kill()
  process.exitCode = code
}
for (const child of children) child.on('exit', (code) => stop(code ?? 1))
process.once('SIGINT', () => stop(0))
process.once('SIGTERM', () => stop(0))
