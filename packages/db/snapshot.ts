import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { open, unlink } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { StringDecoder } from 'node:string_decoder'
import { createGzip, createGunzip } from 'node:zlib'
import { migrate, migrations } from './migrate'
import type { DB } from './index'

// This is a logical snapshot of durable application data. Include public
// WebAuthn records, but never cookies, challenge secrets or submitted code.
const tables = [
  'players',
  'passkeys',
  'puzzles',
  'release_calendar',
  'cf_feed',
  'budgets',
  'matches',
  'seats',
  'attempts',
  'rating_events',
  'daily_puzzles',
  'daily_attempts',
  'event_totals',
  'player_slots',
] as const

const magic = Buffer.from('CodeClash-DB-1\n')
const nonceBytes = 12
const tagBytes = 16
const first = magic.length + nonceBytes
const cipherName = 'aes-256-gcm'

export class RecoveryError extends Error {}

async function checkDrained(c: DB) {
  const { rowCount } = await c.query(`
    select 1 from matches where finished_at is null
    union all select 1 from player_slots where state <> 'free'
    union all select 1 from judge_jobs where status <> 'done'
    union all select 1 from attempts where verdict = 'pending'
    union all select 1 from budgets where reserved <> 0 limit 1`)
  if (rowCount)
    throw new RecoveryError('Drain all matches, queues and judge jobs before backing up')
}

async function* exportRows(c: DB, counts: Record<string, number>) {
  for (const table of tables) {
    // PostgreSQL encodes timestamps and bigint values without JS precision loss.
    await c.query(
      `declare snapshot_rows no scroll cursor for select row_to_json(r)::text as data from ${table} r`,
    )
    yield table + '\n'
    counts[table] = 0
    while (true) {
      const { rows } = await c.query<{ data: string }>('fetch 64 from snapshot_rows')
      if (!rows.length) break
      yield '[' + rows.map((r) => r.data).join(',') + ']\n'
      counts[table] += rows.length
    }
    await c.query('close snapshot_rows')
  }
  yield 'end\n'
}

export async function backup(c: DB, file: string, key: Buffer) {
  let created = false
  const counts: Record<string, number> = {}
  await c.query('begin isolation level repeatable read read only')
  try {
    await c.query(
      "set local statement_timeout='120s'; set local idle_in_transaction_session_timeout='120s'",
    )
    const names = (await c.query('select name from migrations order by name')).rows.map(
      (r) => r.name,
    )
    // Migration 009 adds constraints and indexes only. A pre-upgrade 008
    // installation has the same persistent columns and can be recovered.
    if (![8, 9].includes(names.length) || names.some((name, i) => name !== migrations[i])) {
      throw new RecoveryError('Unrecognized database revision')
    }
    await checkDrained(c)
    const nonce = randomBytes(nonceBytes)
    const cipher = createCipheriv(cipherName, key, nonce)
    cipher.setAAD(magic)
    const out = await open(file, 'wx', 0o600)
    created = true
    try {
      await out.writeFile(Buffer.concat([magic, nonce]))
      await pipeline(exportRows(c, counts), createGzip(), cipher, async (chunks) => {
        for await (const block of chunks) await out.writeFile(block)
      })
      await out.writeFile(cipher.getAuthTag())
      await out.sync()
    } finally {
      await out.close()
    }
    await c.query('commit')
    return counts
  } catch (error) {
    await c.query('rollback').catch(() => {})
    if (created) await unlink(file).catch(() => {})
    throw error
  }
}

async function readArchive(file: string, key: Buffer) {
  const input = await open(file, 'r')
  const header = Buffer.alloc(first)
  const tag = Buffer.alloc(tagBytes)
  let end: number
  try {
    end = (await input.stat()).size - tagBytes - 1
    if (end < first) throw new RecoveryError('Truncated backup')
    await input.read(header, 0, first, 0)
    await input.read(tag, 0, tagBytes, end + 1)
    if (!header.subarray(0, magic.length).equals(magic))
      throw new RecoveryError('Unknown backup format')
  } finally {
    await input.close()
  }
  const stream = () => {
    const decipher = createDecipheriv(cipherName, key, header.subarray(magic.length))
    decipher.setAAD(magic)
    decipher.setAuthTag(tag)
    return [createReadStream(file, { start: first, end }), decipher] as const
  }
  // Verify the whole file before decompression or writes. Verify again while
  // importing, so a replacement between reads also rolls back the transaction.
  await pipeline(...stream(), async (chunks) => {
    for await (const _chunk of chunks) {
      /* authenticate and discard */
    }
  })
  return stream
}

async function* decodeLines(chunks: AsyncIterable<Buffer>) {
  const decoder = new StringDecoder('utf8')
  let partial = ''
  for await (const block of chunks) {
    const lines = (partial + decoder.write(block)).split('\n')
    partial = lines.pop()!
    yield* lines
  }
  if (partial || decoder.end()) throw new RecoveryError('Incomplete backup record')
}

async function importRows(c: DB, data: AsyncIterable<string>, counts: Record<string, number>) {
  let index = -1
  let complete = false
  for await (const line of data) {
    if (complete) throw new RecoveryError('Extra backup records')
    if (line === 'end' && index === tables.length - 1) {
      complete = true
    } else if (line === tables[index + 1]) {
      counts[tables[++index]] = 0
    } else if (index >= 0 && line.startsWith('[')) {
      // No table name, column name or SQL is taken from the archive.
      const table = tables[index]
      const { rowCount } = await c.query(
        `insert into ${table} select * from json_populate_recordset(null::${table}, $1::json)`,
        [line],
      )
      counts[table] += rowCount ?? 0
    } else throw new RecoveryError('Invalid backup record')
  }
  if (!complete) throw new RecoveryError('Missing end of backup')
}

// In addition to this database-wide CLI guard, restore always creates its own
// new schema. An existing schema can never be a destination, even in tests.
export async function requireEmptyDatabase(c: DB) {
  const { rowCount } = await c.query(`
    select 1 from pg_catalog.pg_class r join pg_catalog.pg_namespace n on n.oid=r.relnamespace
    where n.nspname !~ '^pg_' and n.nspname <> 'information_schema'
      and r.relkind in ('r','p','m','f') limit 1`)
  if (rowCount) throw new RecoveryError('Restore requires a separate empty database')
}

export async function restore(c: DB, file: string, key: Buffer, schema: string) {
  if (!/^cc_restore_[a-z0-9_]{1,48}$/.test(schema))
    throw new RecoveryError('Use a new cc_restore_ schema')
  const stream = await readArchive(file, key)
  const counts: Record<string, number> = {}
  await c.query('begin')
  try {
    await c.query(`create schema "${schema}"`)
    await c.query(`set local search_path = "${schema}"`)
    await c.query("set local idle_in_transaction_session_timeout='120s'")
    await migrate(c)
    await c.query('set constraints all deferred')
    // Remove only the two migration defaults in the new, uncommitted schema.
    await c.query(`delete from "${schema}".players where id='00000000-0000-4000-8000-000000000004'`)
    await c.query(`delete from "${schema}".release_calendar where name='library-v1'`)
    await pipeline(...stream(), createGunzip(), decodeLines, (lines) =>
      importRows(c, lines, counts),
    )
    await c.query('set constraints all immediate')
    await checkDrained(c)
    if (
      !(
        await c.query(
          "select 1 from library_day where exists (select 1 from players where id='00000000-0000-4000-8000-000000000004')",
        )
      ).rowCount
    ) {
      throw new RecoveryError('Missing calendar or bot account')
    }
    await c.query('commit')
    return counts
  } catch (error) {
    await c.query('rollback').catch(() => {})
    throw error
  }
}
