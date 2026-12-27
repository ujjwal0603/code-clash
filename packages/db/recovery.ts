import pg from 'pg'
import { config } from 'dotenv'
import { backup, restore, RecoveryError, requireEmptyDatabase } from './snapshot'

config({ quiet: true })

async function run() {
  const [command, file, schema, ...extra] = process.argv.slice(2)
  const { DATABASE_URL, RESTORE_DATABASE_URL, CODECLASH_BACKUP_KEY } = process.env
  if (!CODECLASH_BACKUP_KEY || !/^[a-fA-F0-9]{64}$/.test(CODECLASH_BACKUP_KEY)) {
    throw new RecoveryError('Set CODECLASH_BACKUP_KEY to a separate 32-byte key in hexadecimal')
  }
  const restoring = command === 'restore'
  if (
    (!restoring && command !== 'backup') ||
    !file?.endsWith('.dump') ||
    restoring !== !!schema ||
    extra.length
  )
    throw new RecoveryError('Use db:backup FILE.dump or db:restore FILE.dump cc_restore_NAME')
  const connectionString = restoring ? RESTORE_DATABASE_URL : DATABASE_URL
  if (!connectionString || (restoring && connectionString === DATABASE_URL)) {
    throw new RecoveryError(restoring ? 'Set a separate RESTORE_DATABASE_URL' : 'Set DATABASE_URL')
  }
  const key = Buffer.from(CODECLASH_BACKUP_KEY, 'hex')
  const db = new pg.Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 5000,
    lock_timeout: 5000,
    statement_timeout: 120000,
    options: '-c timezone=UTC',
  })
  try {
    const c = await db.connect()
    try {
      if (restoring) await requireEmptyDatabase(c)
      const counts = restoring ? await restore(c, file, key, schema) : await backup(c, file, key)
      console.log(command, 'complete', JSON.stringify(counts))
    } finally {
      c.release(true)
    }
  } finally {
    await db.end()
  }
}

run().catch((e) => {
  // PostgreSQL details can include private player data or puzzle answers.
  const code = String(e?.code ?? '')
  const reason =
    e instanceof RecoveryError
      ? e.message
      : code === 'EEXIST'
        ? 'Choose an unused filename'
        : code === 'ENOENT'
          ? 'File or directory not found'
          : code === '42P06'
            ? 'Choose an unused schema'
            : 'Check database access, archive integrity and key'
  console.error('Recovery command failed.', reason)
  process.exitCode = 1
})
