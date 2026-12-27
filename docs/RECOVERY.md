# CodeClash database recovery

The project archive contains code. This separate logical backup preserves PostgreSQL accounts and games. Use it before an upgrade and after significant events. For a busy service, use provider snapshots or PostgreSQL point-in-time recovery alongside this tool. The tool runs on demand and requires a maintenance window.

## What carries over

- Players, account provider identifiers, WebAuthn public keys and counters, free player slots and clock preferences.
- All puzzle versions, private judge fixtures, generated variants, release dates and public Codeforces metadata.
- Finished, cancelled and void games, rematches, seats, verdicts, rating changes, both ladders, daily challenges and answers. Streaks and solved counts are derived from these results.
- UTC compiler usage and previously rolled-up event totals.

Session hashes, login challenges, invitation tokens, replay receipts, raw pilot events, judge jobs, submitted source files and provider-health probes are excluded. Existing browser sessions expire during recovery. Verified players sign back in. Guest games survive in the archive, but a guest has no account credential to regain access after losing their session. Passkeys require the original relying-party domain.

This version accepts schema revisions 008 and 009. It is an application-specific gzip stream encrypted using Node’s AES-256-GCM implementation, with a random nonce per file. It does not contain PostgreSQL roles, grants, provider secrets or deployment settings. Use the same project revision to restore it. Files ending in `.dump` are excluded from Git and the Docker context. PostgreSQL’s `pg_restore` uses a different format.

## Create a snapshot

1. Use a trusted operator machine with the project dependencies installed. Inject the source `DATABASE_URL` privately. A backup needs read access to the application schema. Keep the connection on a private network or use a verified TLS connection.
2. Generate a dedicated random 32-byte key with a secret manager and supply the 64 hexadecimal characters in `CODECLASH_BACKUP_KEY` for this command. Keep it in a separate secret store with a recorded key version. Keep this key out of the web app, frontend variables, command arguments, shell history and backup directory.
3. Pause new joins, wait for games and judge jobs to finish and let queued players cancel or expire. Stop application writers. The backup checks for occupied slots, unfinished games, pending verdicts and outstanding budget reservations. A failed drain check means resume the app long enough to finish outstanding work, then retry. The backup will not cancel games.
4. Use an existing access-controlled directory outside the project and choose an unused filename. Run the command from the repository root.

```sh
pnpm db:backup /secure/codeclash/2026-12-26-before-release.dump
```

5. Require a zero exit code and record the reported row counts, timestamp, application revision and key version with the backup. An existing filename is rejected. The export uses a single repeatable-read snapshot and streams rows in batches of 64. Keep the source database available for rollback.
6. Transfer the encrypted file to an access-controlled destination outside the host. Retain a previous tested snapshot. A starting rotation is seven daily and four weekly snapshots, subject to the actual privacy and deletion schedule. Maintain the key for every retained version. Rotate by generating a new independent key and validating a new snapshot before expiring old keys. Loss of the only key makes that archive unusable.

## Restore without touching the source

1. Provision an empty PostgreSQL database separately. Do not run `db:migrate`, `db:seed` or a web process against it yet. Set `RESTORE_DATABASE_URL` to a deployment role allowed to create a schema in that empty database. The CLI rejects the source URL and any database with user tables. Supply the original backup key.
2. Choose a fresh lowercase schema beginning with `cc_restore_`. The remaining 1–48 characters can be letters, digits or underscores.

```sh
pnpm db:restore /secure/codeclash/2026-12-26-before-release.dump cc_restore_rehearsal
```

3. The tool authenticates the archive, creates the new schema and runs the application migrations there. The import, foreign-key checks and final verification share one transaction. A failed import rolls back the new schema. It never merges data into an existing schema. If a command loses its connection while committing, inspect the target and its counts before repeating the operation.
4. Compare every reported count with the snapshot. Connect a SQL console to the target and check the selected schema and rating totals.

```sql
SET search_path = cc_restore_rehearsal;
SELECT current_schema(), (SELECT count(*) FROM migrations) AS revisions;
SELECT state, count(*) FROM matches GROUP BY state;
SELECT count(*) AS players, sum(ranked_games) AS rapid, sum(blitz_games) AS blitz FROM players;
SELECT count(*) AS changes, coalesce(sum(delta), 0) AS net_elo FROM rating_events;
SELECT today, elapsed FROM library_day;
SELECT count(*) AS pending FROM player_slots WHERE state <> 'free';
SELECT count(*) AS sessions FROM sessions;
```

The migration count should be 9 for this revision. Net Elo, pending slots and sessions should be zero. Check a known profile’s history and daily totals, including the launch date. Keep the target disconnected from production traffic during the drill.

5. Grant only required schema, table and sequence privileges to the runtime role. Configure the application, workers and maintenance commands to use the new schema. For a PostgreSQL URL, append the query parameter `options=-c%20search_path%3Dcc_restore_rehearsal%20-c%20timezone%3DUTC` using `?` for the first parameter or `&` for an additional parameter. Verify `SHOW search_path` with the runtime connection before starting any release command. A connection that falls back to `public` can initialize an unrelated empty installation.
6. Restore the secrets separately. Preserve the existing `PILOT_CONTENT_KEY` and reviewed content version so future releases use stable puzzle IDs. Review operator IDs, sign-in origins, quotas, active judge mode and account deletions since the snapshot. Check readiness, sign in on the correct domain, inspect a saved profile and play a private guest game before cutover. Only point traffic at the verified target after approval. Keep the original offline and unchanged until verification is complete. Reconcile intervening writes before rolling back after any new game.

## Database limits and rehearsal

The runtime pool defaults to 6 connections per process and releases idle connections after 30 seconds. Set `DB_POOL_MAX` from 1 to 100, allowing headroom for each service, migrations and operator access. Connection acquisition times out after 5 seconds. Normal queries have a 3-second lock wait, 12-second statement timeout and 30-second idle transaction limit. Migrations allow 10 seconds for locks and 120 seconds per statement. Use a maintenance window for index builds and integrity checks. Investigate an inconsistent historical row before retrying a failed migration.

Run `pnpm test:integration` against a disposable loopback database. The recovery test builds an isolated revision-008 fixture, verifies repeated migration and seed, restores into a separate new schema, and checks account records, passkeys, Elo, streak inputs, quotas, launch date, rejected writes and corrupt archives. Production recovery still needs a rehearsal against an empty database with deployment-specific roles and secrets.
