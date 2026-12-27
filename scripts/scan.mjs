import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { config } from 'dotenv'
config({ quiet: true })
const dir = 'apps/web/dist/assets'
const keys = [
  'CC_PRIVATE_8ZQ',
  'A faster speed never increases the hours required',
  'Cancel pairs of unequal entries',
  'Count unrestricted sequences and subtract',
  'Store a value’s index after checking',
  'Use a bitmask for the chosen dishes',
  'correctId":',
  'provider_token',
  ...[
    'DATABASE_URL',
    'CODECLASH_BACKUP_KEY',
    'RESTORE_DATABASE_URL',
    'JUDGE_AUTH_TOKEN',
    'ONLINECOMPILER_KEY',
    'GOOGLE_CLIENT_SECRET',
    'PILOT_CONTENT_KEY',
    'GITHUB_CLIENT_SECRET',
    'SESSION_SECRET',
  ]
    .map((k) => process.env[k])
    .filter(Boolean),
]
for (const file of readdirSync(dir)) {
  const text = readFileSync(dir + '/' + file, 'utf8')
  if (keys.some((k) => text.includes(k)) || file.endsWith('.map'))
    throw Error('Check client asset ' + file)
  if (file.endsWith('.js')) console.log(file, gzipSync(text).length, 'gzip bytes')
}
