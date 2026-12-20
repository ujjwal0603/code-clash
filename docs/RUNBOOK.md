# Operating CodeClash

## Workstation

- The app and worker read environment variables or a local .env. The dev launcher creates .secret only when needed. Keep both private. Use a unique random SESSION_SECRET of at least 32 characters in production. Changing it signs everyone out.
- Start a fresh development database using Docker Compose and the README. This workstation also has an ignored portable cluster in .local-tools/data, loopback only on 55432, and a matching private .env. Use just one of these databases at once. The PowerShell launcher recognizes the portable cluster. After stopping the web processes, stop that cluster with the following command from D:\game.

```powershell
& '.\.local-tools\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe' stop -m fast -D '.\.local-tools\data'
```

- Switch from the portable cluster to Compose by backing up .env privately and configuring the DATABASE_URL in .env.example for the new database. Do not overwrite a working secret or point tests at a shared database.
- To test two devices on a trusted private network, set PUBLIC_ORIGIN to the host's LAN IPv4 address with http and port 5173, restart dev and open that same origin on both devices. The Vite listener uses this host. Keep PostgreSQL on loopback. Use a secure origin for public play. Clipboard access can require manual copying on plain HTTP. Do not expose Vite to the internet.

## Optional services

1. Register an OAuth app at GitHub with callback URL PUBLIC_ORIGIN/api/v1/auth/github/callback. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET privately, then restart. Use matching scheme, host and port. The app uses state, S256 PKCE and immutable GitHub account IDs. It does not import guest ratings or merge by nickname. See [GitHub's OAuth flow](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps).
2. Provision an operator-controlled isolated [Judge0 CE](https://ce.judge0.com/) origin with X-Auth-Token authentication. Verify no network, disposable sandbox, stdout capture at most 64 KiB, wall 5 s, CPU 2 s, 256 MiB, 8 processes/threads and 64 KiB file limit for Python 3. Verify the execution environment separately. Metadata cannot establish isolation by itself. Check provider retention of submitted text and secure approval before enabling. Use the Python 3 ID from that instance. No public fallback.
3. Set JUDGE_MODE=remote, JUDGE_BASE_URL to the HTTPS origin, JUDGE_AUTH_TOKEN, JUDGE_PYTHON_ID and JUDGE_ISOLATION_CONFIRMED=true only after verification. Choose a positive JUDGE_DAILY_CAP with billing approval. Leave JUDGE_MAX_INFLIGHT=2 initially. The worker checks /config_info and /languages/{id} without submitting programs. Metadata requests, polling and payload storage may have separate costs. Start the worker. On failure, inspect configuration and GET /api/v1/capabilities. Keys never use VITE_ prefixes.
4. On a separate approved test account and database with no active duels, set RUN_LIVE_JUDGE_TESTS=true and run pnpm test:live. This consumes up to three authorized executions. Turn the flag off after testing. Only then enable ENABLE_RANKED=true with working GitHub credentials. Start with a closed pilot. Sign-in cannot prevent outside help or multiple accounts.
5. Budget days use UTC. A duel reserves 16 calls at countdown against that day's ledger, including if it crosses midnight. A dispatch attempt conservatively consumes one, even when no token returns. An uncertain create is never automatically repeated. Inspect provider invoices for billed counts. Polling retries stop at the 25-second job budget. Material judge failure voids the match. If necessary disable new admission, let reservations drain, stop the worker and set JUDGE_MODE=off. Unresolved attempts expire through the app. Always set provider-side spending limits too.

## Release and rollback

- Use one region, one app, one worker and managed PostgreSQL. Build with `docker build -t codeclash:pilot .`. Inject secrets at runtime. Use production NODE_ENV, HTTPS PUBLIC_ORIGIN and a database role restricted to the application schema. Terminate TLS at a trusted proxy and forward original Origin and WebSocket upgrades to port 3000. Do not expose the database, worker or dev server. The in-process IP limiter sees the direct peer, so enforce real-client limits at the proxy as well.
- Back up before migration with `pg_dump -Fc -f before.dump "$DATABASE_URL"`. Protect backups as sensitive. Test `pg_restore --no-owner --exit-on-error -d "$RESTORE_URL" before.dump` on a new empty database. Verify player and match counts, ratings, daily uniqueness and a test guest room. Keep backup retention consistent with deletion commitments.
- Run pnpm db:migrate once, then pnpm db:seed with CONTENT_PATH pointing to a mounted private JSON array in the same shape as content/private/seed.ts exports. Production refuses the sample seed. Import reviewed content only, change versions for edits, disable retired versions and exclude public demo fixtures from production. Deploy with pnpm start and pnpm worker as separate processes. Check /api/v1/health/live and /api/v1/health/ready and play a guest match before enabling judging.
- Roll back to the preceding compatible image with new admissions paused. If a schema rollback is unavoidable, stop writes, preserve current data and restore the verified backup into a separate database. Compare changes before cutover. Do not run destructive down migrations during live play.
- The CI and image definitions require independent execution. Before a public launch exercise rollback, credential rotation, abuse throttles, provider isolation, quota rollover and live OAuth on staging.

## Privacy and monitoring

- Use pnpm metrics with read-only credentials. Counts represent browser identities and provider accounts. Inspect separately by group, show denominators, and exclude incomplete observation windows. Terminal events are deduplicated. Detailed events expire after 30 days into aggregate day counts. Purge routines run each minute. Source is deleted after grading or settlement and expires within 24 hours while maintenance is running. Monitor availability and catch up after outages. Do not retain HTTP bodies, authorization headers or OAuth query strings in proxy logs.
- Provide a private support contact at the pilot. For deletion, verify account ownership via sign-in or current browser session without asking for credentials, record the request privately, revoke sessions, remove outstanding source and identifiable records, and anonymize the player's name and provider link in a reviewed transaction preserving opponents' match integrity. Include backups and provider retention in the response. There is no automated deletion portal.
- Watch queue waits, stale jobs, rate-limit counts, errors, disk growth and database locks. A missed socket message is repaired by reloading the snapshot. Keep a single app instance until shared broadcasts and limits are implemented.
