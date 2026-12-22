# CodeClash | System architecture

**Version 1.0 · Implementation contract for a college pilot**

This document specifies the system to build. Performance numbers are proposed budgets. Measure them before quoting results. The initial audience is friends and programming societies at DTU. The first useful session requires only two browsers and one shared link.

## 1. Product boundaries

| Experience | Who can use it | Rules | Rating |
| --- | --- | --- | --- |
| Private Bug Hunt | Two guests or signed-in players | 90 seconds, one broken Python snippet, four candidate patches, one locked answer each | None |
| Daily Bug Hunt | Solo, guest or signed in | Same puzzle per India calendar day, one scored attempt per identity, explanation after answer | None |
| Private Code Duel | Two guests or signed-in players, judge available | 10 minutes, same problem, Python 3, sample runs and hidden tests | None |
| Ranked Code Duel | Two distinct verified accounts, judge available | Same duel rules, one pooled queue | Elo |

An invite can bring someone straight to the nickname screen. Retain the pending invite through login. Guests play without registering. Daily results and private wins never modify rank. Show the limits of guest identity, since clearing a browser session can reset guest progress.

**First release cuts.** Defer chat, spectators, other languages, seasons, paid prizes, tournament brackets, AI assistance and campus verification. Never split a small queue by college. Measure repeat play and wait times before expanding modes.

## 2. Runtime and repository

Start with one origin, one long-lived Node application, a separately started worker from the same codebase and one PostgreSQL database. Serve the production frontend from the app. In development proxy HTTP and Socket.IO through Vite. Keep this deployment in one region near initial players. A static-only host cannot run this design.

```mermaid
flowchart LR
  A[Player A] -->|HTTPS and WSS| S[Node app]
  B[Player B] -->|HTTPS and WSS| S
  S -->|sessions, match commands, snapshots| P[(PostgreSQL)]
  S -->|verified login| G[GitHub OAuth]
  W[Judge worker] -->|claim jobs, store verdicts| P
  W -->|bounded HTTPS requests| J[Isolated Judge0 service]
  S -->|read changed matches after commit| P
```

| Decision | Implementation and reason |
| --- | --- |
| Browser | React, Vite and strict TypeScript. CodeMirror 6 with Python support loaded only for Code Duel. Keep editor contents in the browser until Run or Submit. |
| API and sockets | Node LTS, Fastify, Socket.IO, Zod. Attach both protocols to the same HTTP server. Use HTTP for mutations and sockets for notifications. This keeps one authorization and retry path. |
| Data | PostgreSQL, parameterized SQL through pg, versioned migrations. Durable queue rows and transactional state avoid a second datastore at pilot size. |
| Identity | Opaque random guest sessions. Use a maintained OAuth library for GitHub authorization code flow with state and PKCE. Bind by immutable provider ID. |
| Worker | A separate Node process handles asynchronous judge calls. It never interprets player code. Run the database alone in Docker Compose during lightweight development. |
| Tooling | pnpm workspaces, Vitest, Playwright, a Node load harness using socket.io-client, CI with a disposable PostgreSQL service. Pin tested versions, Node and package manager in the repo. |

```text
apps/web/                routes, game UI, editor, client reconciliation
apps/server/             HTTP, sockets, sessions, matchmaker, settlement, cleanup
apps/worker/             leases, judge adapter, polling, verdict normalization
packages/domain/         pure rules, Elo, transition and settlement tests
packages/contracts/      public request, event and response schemas only
packages/db/             migrations, repositories, transactional operations
content/private/         trusted seed data, patch answers, hidden cases, expected output
tests/                   integration, browser, provider contract and load scenarios
docs/                    RUNBOOK.md, BENCHMARKS.md, DEMO.md
```

Enforce dependency boundaries. The browser may import public contracts and safe utilities only. Never serve the repo root or build private fixtures into frontend assets. A public source repository must use synthetic test fixtures and a separate production content import. Apply the same rule to source maps and CI artifacts.

## 3. Player flows and game rules

### Guest journey

1. A host chooses Bug Hunt, creates a room and copies the link. Use an opaque, single-use invitation with at least 128 bits of randomness. Store its hash. Put the token in the URL fragment, redeem via POST and remove the fragment. Keep secrets out of access logs. Support pasting the link.
2. A friend picks a nickname, joins the second seat and sees both ready states. Issue nicknames of 3–20 safe characters. Show different identities even when names collide. Reject self-join and a third player. Rejoining a seat via session does not require an invite.
3. Both players confirm readiness. Start a three-second countdown. Reveal the same immutable puzzle to both at the server start time. Send no early puzzle payload. Results show the explanation, the outcome, a share action and a mutual rematch button.
4. A rematch creates a new unranked match with the same two players and a fresh puzzle after both opt in. A ranked rematch goes back through the queue. Never rerate a direct rematch.

### Content

Author at least 12 original Bug Hunt puzzles and 6 original Code Duel problems on arrays, strings, maps and related beginner topics. Check each puzzle for a unique correct answer and include a concise explanation. Avoid repeating the last puzzle when alternatives exist. Version content immutably. Use deterministic tie and date handling.

**Example Bug Hunt.** Given a sorted array, count values strictly smaller than x. The snippet incorrectly advances its lower bound on equality. Use four plausible edits and cases with duplicates, an empty list and all-equal input. Show why equality belongs on the upper-bound update for a lower-bound search. Keep candidate IDs opaque and answers server-only until settlement.

**Example Code Duel.** For each case, return the first index whose value occurs exactly once in the entire array, or -1. Use zero-based indexing. For [2, 8, 2, 5] the expected result is 1. Include negatives, repeated values, no answer and a large case. Specify each problem's input grammar, bounds, examples, exact output and whitespace policy. Provide a starter that reads stdin and writes stdout. A trusted reference solution and deliberately wrong examples must check the fixtures. Never run user submissions as fixture generators.

### Settlement policy

| Condition | Result |
| --- | --- |
| First correct patch received | Immediate Bug Hunt win. Reveal answers only after settlement. |
| One incorrect patch | Lock that player's choice. Opponent can still win. Hide correctness from opponent until settlement. |
| Both incorrect, or neither correct at expiry | Draw unless a departure decides the result. |
| Code Duel has a passing submission | Earliest passing final submission in server receipt order wins once every earlier final is resolved. Sample runs never count. |
| No passing final after deadline and all verdicts resolved | Draw unless a departure decides the result. |
| A qualifying final verdict cannot be determined because of infrastructure failure | Void if it could change the outcome. No Elo. Discard irrelevant later failures after a proven earlier win. |
| A player confirms a forfeit during active multiplayer play | The opponent wins immediately. The normal Elo transaction runs only in ranked games. |
| A player disconnects after start | Store a 30-second reconnect deadline for their seat. Keep the clock running. Any authenticated connection for that player can resume before the deadline. An expired absence gives the connected rival the win. If both expire, void the duel. A pending grace period can delay a draw without extending the submission window. |

Use a single state machine for private and ranked matches. In UTC, persist deadlines as timestamptz. Use the database clock after acquiring the lock. A command is timely when `starts_at <= received_at < ends_at`. Use milliseconds for display and a strictly increasing match-local sequence to order submissions, including identical timestamps. Network travel before receipt can affect a race. Do not use client timestamps or runtime as a tie-breaker.

```text
WAITING -> COUNTDOWN -> ACTIVE -> SETTLING -> FINISHED
WAITING or COUNTDOWN -> CANCELLED       no-show or cancelled before start
ACTIVE -> FINISHED                       correct answer, forfeit or expired absence
ACTIVE or SETTLING -> VOID               unresolved judge failure or both players absent
```

For HTTP guest creation and invite redemption, use the same session across the subsequent socket connection. A private room expires after 10 minutes without both ready. A ranked pairing has a 30-second ready window. Cancel on no-show, release both slots and offer the ready player a queue retry. Countdown starts only after both are ready. A disconnected ready player can resume. A transition function advances elapsed deadlines on every command or snapshot and a background sweep handles idle matches. Timers are wakeups, never the only record of time.

**Code Duel settlement algorithm**

1. Lock the match, check membership and replay key, then stamp and sequence a valid final. Store it and its job together in one transaction. Acknowledge only after commit. Reject late finals even if the scheduler has not run. One pending final per player. In a single worker outage, the app reconciler must still expire overdue jobs and trigger settlement.
2. After a verdict, lock the match and evaluate final submissions in ascending sequence. Skip wrong answers and player errors. A pending earlier entry blocks every later win. An irrecoverable judge error before any decisive pass voids the match. The first pass reached wins. Ignore or cancel later jobs once terminal.
3. At the match deadline or the first observed pass, stop new submissions and enter SETTLING if any relevant earlier verdict remains. Allow at most 30 seconds from entering SETTLING. Keep the first settlement deadline on retries. At expiry, void if unresolved work could change the outcome. With only resolved failures and time remaining in ACTIVE, keep playing.
4. Persist outcome, winner if any, rating changes and slot release atomically. Publish after commit. Late responses cannot reopen a match. Failure of a sample run never voids a match.

### Deterministic test vectors

| Ordered inputs | Required outcome |
| --- | --- |
| A final #1 pending, B #2 pass, then A #1 pass | A wins. B sees a pending decision before A resolves. |
| A #1 wrong, B #2 pass | B wins. |
| A #1 judge unavailable, B #2 pass, grace exhausted | Void, no rating change. |
| A #1 pass, B #2 judge outage | A wins. |
| A sample passes, B final passes | B wins. |
| A final at exactly ends_at, B has no final | Reject A. Draw at expiry. |
| A timely final passes 2 seconds after expiry, no earlier final | A wins within grace. |
| Same idempotency key sent twice | One answer or job, same receipt. Changed payload with same key returns conflict. |
| Both players ready twice in different tabs | One countdown and one match. |
| Worker lease expires, stale worker later returns | Only current lease may write the verdict. |
| App restarts while one player is offline | Recover deadlines from the database, return the same result to both. |

## 4. Matchmaking and rating

Match players by clock and compatible problem sources. Ranked play requires a verified account and a healthy judge. Players can submit C++, Java or Python 3. Give each player an exclusive slot across ranked queue, pending room and active match. A player may play solo while waiting. During a solo attempt, surface incoming match readiness without discarding progress. Use one matcher on the app initially.

- Start with an Elo gap of 100. Increase by 50 every 10 seconds, capped at 400. Both players' windows must allow the pairing. Prefer the longest waiting eligible player, then smallest gap and earliest enqueue time. Avoid immediate repeat opponents when another eligible pairing exists.
- Run bounded matching passes every second with fresh queue heartbeats. Drop entries after 45 seconds without a heartbeat. Recheck eligibility and both player slots inside a short transaction. Lock slots in ascending player ID order and atomically move both to the same match. Resolve queue cancellation races under the same locks.
- At 30 seconds offer the daily puzzle without losing the queue place. At 60 seconds offer an optional unrated race with Tempo Bot. Lock the player slot and verify wait time, pace and heartbeat before switching. Carry the queued problem source and use the player's rating for that clock to choose the bot level, difficulty and time target. At 90 seconds offer to cancel and create a friend room.
- Start ratings at 1200. For A, compute `EA = 1 / (1 + 10 ** ((RB - RA) / 400))` and `delta = round(24 * (SA - EA))` where SA is 1, 0.5 or 0. Update A by delta and B by minus delta using the same pre-match ratings. Two 1200 players become 1212 and 1188 after a decisive game.
- Apply Elo only for FINISHED ranked games. Record a unique ledger row for each player and match, with both updates under the match lock in a single transaction. At equal ratings, a draw gives zero change. Sort global rankings by rating descending, completed ranked games descending and stable ID. Show provisional status until five ranked finishes. Exclude unplayed accounts.
- The daily puzzle uses the Asia/Kolkata calendar and a persisted date-to-version mapping. Enforce uniqueness for attempts. Do not reveal the solution in previews, links or result cards.

## 5. Persistence and concurrent writes

Use UUIDs, foreign keys, non-null constraints, check constraints, UTC timestamps and explicit migrations. The following is a logical schema. Add implementation fields where required.

| Table | Essential columns and invariants |
| --- | --- |
| players | id, nickname, provider_id unique nullable, rating, ranked_games, created_at |
| sessions | token_hash primary key, player_id, expires_at, revoked_at. Index expiry and player. |
| player_slots | player_id primary key, state free/queued/matched, match_id nullable, queued_at, heartbeat_at. Check state consistency. Partial index on queued_at for queued rows. |
| puzzles | id, version, kind, public_spec, private_spec, enabled. Composite key on id and version. Select public fields explicitly. |
| matches | id, kind, ranked, puzzle_id and version, state, version counter, next_seq, ready_deadline, starts_at, ends_at, settle_until, winner_id, reason, finished_at. Index nonterminal deadlines. |
| seats | match_id, player_id, seat_no, ready, rematch_vote. Unique on match and player, also match and seat. Seat number limited to 1 or 2. Index player history. |
| invites | token_hash unique, match_id, expires_at, claimed_by, claimed_at. Lock before redemption. |
| attempts | id, match_id, player_id, request_id, seq, type patch/sample/final, source_ref or patch_id, received_at, verdict, safe_feedback. Unique match and seq, unique player and request_id. Reference an existing seat. |
| judge_jobs | attempt_id primary key, status, available_at, lease_until, lease_generation, provider_token, retries, last_error_class. Partial indexes for runnable and expired jobs. |
| rating_events | match_id, player_id, before, delta, after. Composite primary key on match and player. |
| daily_puzzles and daily_attempts | Unique day to puzzle version. One attempt per day and player, chosen patch, outcome and answered_at. |
| command_receipts | player_id, key, operation, request_digest, safe_response, expires_at. Unique player and key. Keep through the retry window. |
| pilot_events | pseudonymous actor, event, timestamp, match_id, mode, outcome. Deduplicate terminal events. Index event and time. |

Keep source in a short-lived, access-controlled store such as a separate submissions table with an expiry index. After grading, delete source as soon as practical and within 24 hours. Purge expired sessions, leases, invites and receipts on a schedule. Retain only redacted pilot events for 30 days, then aggregate. Document how players can request deletion.

**Transaction rules.** Lock any existing match first, then affected player slots and player rows in stable ID order. For pairing, lock both slots before creating a new match. For invite redemption, identify the match first, lock it, then recheck the invite and slot. Do not hold locks during external calls. Retry serialization failures and deadlocks with a small bounded backoff. Use row locks and unique constraints for correctness. Restrict SKIP LOCKED to queue-like claim operations. The worker records verdicts durably and flags affected matches for reconciliation. The app drains these flags and periodically sweeps due state, including after a restart.

## 6. Wire contract

Use same-origin JSON under /api/v1. Validate payloads, reject unsupported fields and derive player identity from the session. Require Idempotency-Key on authenticated game mutations. A retry with the same actor, operation, key and digest returns its original safe result even after the match ends. A conflicting reuse returns 409. Authenticate and authorize before returning cached information. Avoid persisting raw invite secrets in receipts. For room creation, replay the room ID and allow its host to rotate any lost invitation.

| Method and path relative to /api/v1 | Purpose |
| --- | --- |
| POST /guests, GET /me, POST /logout | Create guest session, restore identity and current slot, revoke session. |
| GET /auth/github/start and /auth/github/callback | Initiate and verify OAuth. Rotate session. Never merge by nickname or unverified email. |
| POST /rooms, POST /rooms/join, POST /rooms/{id}/invite | Create private match, redeem token, rotate host invite. |
| POST /queue, DELETE /queue, GET /queue | Enqueue, cancel and recover current status. |
| GET /matches/{id} | Participant-specific snapshot with server time and version. |
| POST /matches/{id}/ready, /matches/{id}/cancel, /matches/{id}/rematch | Cancel before play or end active bot practice. Enforce phase and membership. |
| POST /matches/{id}/forfeit | Concede an active multiplayer duel. The server derives the winner from the other seat and records the reason. |
| POST /matches/{id}/answers | Accept a patch ID for Bug Hunt. |
| POST /matches/{id}/runs, /matches/{id}/submissions | Accept source and a supported language enum. Return 202 with attempt ID and receipt sequence. |
| GET /attempts/{id} | Own sanitized verdict, with bounded sample feedback only. |
| GET /daily, POST /daily/answers | Current puzzle and one-attempt answer. |
| GET /leaderboard, GET /me/matches | Cursor pagination, maximum 50 rows. |
| GET /capabilities, GET /health/live, GET /health/ready | Public availability flags and minimal health. Judge failure disables Code Duel only. |

Use 400 for invalid payloads, 401 for missing sessions, 403 or nonrevealing 404 for forbidden access, 409 for game conflicts, 429 with Retry-After for limits, and 503 for unavailable dependencies. Provide stable machine-readable codes and safe messages. Avoid stack traces in responses.

**Example final submission**

```http
POST /api/v1/matches/2f412377-6ac4-4925-96fd-4c17ca34f2db/submissions
Content-Type: application/json
Idempotency-Key: 0fddc91d-6486-4db8-831e-3b31736a3500

{"language":"python3","source":"print(42)"}
```

```json
{"attemptId":"36043dd8-d43e-4912-8cd1-e00286222764","seq":7,"status":"pending"}
```

**Socket protocol.** Authenticate the handshake, allowlist exact origins and authorize membership on every subscription. Join the authenticated player's own channel automatically. Clients may send match.subscribe, match.unsubscribe and queue.heartbeat. Server events include queue.changed, match.found, match.changed, attempt.updated and session.revoked. Keep event schemas in the shared package.

```json
{"event":"match.changed","matchId":"2f412377-6ac4-4925-96fd-4c17ca34f2db","version":12,"state":"SETTLING"}
```

Events are hints that a newer snapshot is available. Increment the version on every visible state transition. Publish after commit. Subscribe before fetching the initial snapshot. Coalesce invalidations, ignore stale versions and refetch on reconnect, missed versions, page focus or an unacknowledged mutation. Refresh a live match at least every 15 seconds as a repair path, with jitter. Pause unnecessary polling on terminal screens. A reconnecting client uses GET /me to recover a missed match.found. Keep the draft in session storage keyed by player, match and puzzle version. Clear on logout or expiry.

Render time locally using a serverNow sample, the midpoint of request timing and a monotonic clock. Reconcile on focus and at start or expiry. Do not broadcast every timer tick, keystroke or private verdict to the room. Expose only safe opponent states such as ready, connected and submitted. Never expose the opponent's source, private diagnostics, judge token or hidden test data.

## 7. Safe judging and operating cost

The pilot uses one approved remote Judge0-compatible endpoint controlled by the operator. A managed judge may charge per execution. Provide clear notice before source is sent to a third party. Do not rely on a public demo endpoint, grant the remote service application secrets or assume a provider's defaults enforce isolation.

1. Support three explicit settings. With JUDGE_MODE=off, run Bug Hunt and daily only. With JUDGE_MODE=stub, exercise scripted provider responses in automated tests only. Reject this setting in production. With JUDGE_MODE=remote, validate HTTPS origin, credentials, Python runtime mapping, supported limits and a successful capability check. If required isolation cannot be confirmed, disable Code Duel and explain why to the operator.
2. Accept at most 32 KiB of UTF-8 code. Each final uses one aggregated stdin containing multiple cases. Compare bounded stdout to the private expected output in a trusted checker. Normalize CRLF to LF and ignore one final newline. For sample runs use only published examples. Never put expected results, privileged checker code or secrets inside a player program. Hidden input is necessarily readable by that program. Keep hidden stdout, stderr, timing details and individual case results private.
3. The worker builds an allowlisted request. Server chooses the language ID. Disallow network access, additional files, caller-provided flags, environment variables, command-line arguments and callbacks. Require provider-enforced isolation, wall time, CPU, memory, process, file and output limits. Start with 2 CPU seconds, 5 wall seconds, 256 MiB memory and 64 KiB captured output, then check compatibility against the actual Python runtime. Cap the worker's download size too. Never fall back to eval, a shell, local Python, a Node VM or a container on the app host.
4. Claim due jobs with a short transaction using FOR UPDATE SKIP LOCKED and a renewable lease. Increment a lease generation and fence every worker update by generation. Use asynchronous creation with wait=false. Persist the provider token immediately, schedule polling with bounded exponential backoff and jitter, then release the worker slot. Never keep an HTTP game request open while judging.
5. Retry transient polling failures within a 25-second total job budget. If a create request may have succeeded but returned no token, reconcile via provider idempotency if supported. Otherwise mark it indeterminate and avoid blind duplicate billing. Never grade network failures, unavailable runtimes or judge internal errors as wrong answers. Handle player timeouts, compilation errors, runtime errors and wrong outputs as failed attempts. Only an execution that completed normally and passed the checker counts.
6. Start with two concurrent outstanding provider executions across workers, enforced with leased database permits. Pending provider jobs count while waiting between polls. Give finals priority over samples. Limit each player per duel to 3 finals and 5 sample runs, one outstanding of each type. Reject additional samples first under load. Reserve up to 16 daily calls per duel before the countdown, debit actual dispatches against the reservation, and charge any probes or extra calls separately. Existing reservations stay valid if the free budget hits zero. Reserve quota before dispatch and set a configurable daily cap on provider executions. Fail closed at the cap. Stop starting duels before capacity is exhausted and release unused reservations at match end.
7. Budget example at maximum per-player usage is 2 × (3 + 5) = 16 executions per match. A cap of 160 executions reserves 10 full matches before any health probes or retries. This is a quota example, not a throughput estimate. Report actual paid calls and queue delay per completed duel. If provider capacity is too low, reduce parallel match admission or remain in Bug Hunt mode.

## 8. Trust, safety and privacy

- Use HTTPS and WSS in production. Use server sessions with hashed opaque tokens, HttpOnly, Secure and SameSite cookies, finite lifetimes and revocation. Rotate on login. Validate Origin and CSRF protection on state-changing browser requests. Check socket origin, expiry and authorization on every sensitive operation. Disconnect revoked sessions.
- Render names, source and diagnostics as escaped text. Enforce input and request size limits. Add a restrictive content security policy compatible with the editor. Rate-limit guest creation, invite attempts, queue churn, submissions and socket messages by session plus reasonable IP ceilings that account for campus NAT. Test throttling and recovery.
- Keep OAuth credentials, session secrets, judge configuration and database URLs server-side. Do not include them in public environment prefixes, telemetry, client errors or source control. Use separate database roles where practical. Log identifiers, durations, safe error classes and counts only.
- Share only a mode, outcome and public play URL. An intentional invite share can include a fresh invite. Never place hidden tests, source, private room IDs, session tokens or the opponent's nickname in a result card.
- Verified sign-in reduces casual abuse. It cannot establish one-human-one-account or prevent outside help. Do not advertise cheat-proof rankings. Review abnormal repeat matches before running prize events.

## 9. Local setup and delivery

Codex must implement these root commands and verify them from a clean checkout. They specify the interface of the future repository, not an existing installation.

```bash
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
docker compose up -d --wait db
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Use a pinned pnpm installation as a documented fallback if Corepack is unavailable. During initial scaffolding generate the lockfile before testing frozen installation. Have pnpm dev run a cross-platform bootstrap script that creates a local-only session secret and never overwrites an existing environment file. Make the seed repeatable. Print the actual browser URL. Run frontend, app and worker together with pnpm dev. Set the worker to idle when judging is off. Document local prerequisites, two-browser play, how to run checks, deployment, backup and restore, rollback and billing limits.

| Environment key | Default or rule |
| --- | --- |
| NODE_ENV, PUBLIC_ORIGIN, PORT | Development, http://localhost:5173, API on 3000 behind Vite proxy |
| DATABASE_URL, SESSION_SECRET | Local database URL, generated private random secret. No production fallbacks. |
| GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET | Optional locally. Callback under the configured public origin. |
| JUDGE_MODE | off by default. Production allows off or remote. |
| JUDGE_BASE_URL, JUDGE_AUTH_TOKEN, JUDGE_PYTHON_ID | Server only, set by operator for the approved provider. Allow a documented auth header mapping. |
| JUDGE_MAX_INFLIGHT, JUDGE_DAILY_CAP | 2 and 0 by default. A zero cap keeps remote calls disabled until the operator opts in. |
| ENABLE_RANKED | false until identity, judge and eligibility checks pass. |
| RUN_LIVE_JUDGE_TESTS | false. Opt in only with an approved test account and quota. |

**Deployment order.** Build a production image with separate app and worker start commands. Back up the database, run a single migration job, load private content, start the app and worker, verify readiness and try one guest match before enabling optional services. Use a reverse proxy that supports long-lived socket connections and graceful shutdown. Test restoration into a disposable database. Avoid destructive schema changes during a rolling release. On provider failure stop new duels, finish or void existing work under the settlement rules and keep Bug Hunt available.

## 10. Verification and performance

| Command contract | Required evidence |
| --- | --- |
| pnpm lint, pnpm typecheck, pnpm build | Clean workspace checks and production build. Client asset scan for a private fixture sentinel and secret test strings. |
| pnpm test | Pure transition rules, all settlement vectors, Elo, day changes at midnight IST, content validation and output normalization. |
| pnpm test:integration | Real PostgreSQL. Concurrent room claim, one slot per player, queue cancellation race, two workers claiming one job, atomic Elo, stale leases, unauthorized reads, replay keys and recovery after restart. |
| pnpm test:judge | Local HTTP stub for success, wrong output, resource errors, malformed responses, unavailable provider, delayed polls, duplicate results, secret redaction and budget exhaustion. |
| pnpm test:e2e | Two isolated Playwright contexts with independent cookies. Real rooms, daily puzzle, reconnect, rejected third player, rematch, queue and duel under test-only identity and judge fixtures. Confirm production rejects fixtures. |
| pnpm test:live | Gated provider smoke test with trusted reference programs. Verify accepted and rejected cases, timeout classification and quota accounting. Record an explicit skip if credentials or permission are absent. |
| pnpm test:load | Local disposable environment only. Generate a reproducible workload with real socket.io-client connections. No remote judge traffic. |

**Two-player demonstration.** Start with a clean database and no keys. In browser A create a Bug Hunt room. Open the invitation in a separate browser profile B. Verify the ready state and that opening a third profile cannot claim a seat. Start the game, refresh B mid-round, then have B answer correctly. Both views must agree on the outcome and produce a new match after mutual rematch. Repeat with a wrong answer and a timeout. Capture a desktop and narrow-screen check. Verify the disabled Code Duel state has a useful explanation.

**Local load scenario.** Ramp to 100 authenticated socket connections over 30 seconds, pair into 50 Bug Hunt rooms, take concurrent actions and reconnect 10% of clients. Repeat rounds for five minutes. Compare final outcomes with persisted records. Count successful, failed and incomplete matches separately. No external traffic or production data. Begin at 10 clients on constrained hardware. Inject provider delays separately through the stub for 10 concurrent duels to measure backpressure.

| Initial engineering target | How to measure |
| --- | --- |
| Command acknowledgement p95 below 250 ms | Client send to committed HTTP response, excluding asynchronous judging. |
| Opponent update p95 below 500 ms | Same load generator clock from sender action through peer snapshot application. |
| Consistent results | Zero conflicting outcomes, duplicate settlements or duplicate rating events. |
| Initial browser JS below 300 KiB gzip | Measure entry assets separately from the lazily loaded editor. |
| Judge operations | Report provider turnaround, job queue age, infrastructure errors, void rate and executions per duel. No assumed provider SLA. |

Record exact commands, commit, hardware, versions, duration, client count, samples, p50, p95, failure counts, memory and limitations. These are local targets. Do not infer production user capacity from simulated sockets. If a target is missed, profile the slowest step, change one variable and compare the same workload again.

## 11. Pilot and growth decisions

Launch a scheduled 20-person debugging session with friend links. The first puzzle should take less than two minutes including the countdown. Keep a useful solo path when no friend is online. After the first two sessions, inspect the following metrics before building more modes.

| Question | Exact measure |
| --- | --- |
| Are invites working? | Distinct claimed invitations divided by distinct invitations issued, grouped by issue day after the full invite window. |
| Can new players finish? | New identities completing a first non-void match within 24 hours divided by new identities with a full observation window. |
| Will friends play again? | Completed private matches followed by a mutual rematch within 10 minutes divided by eligible completed private matches. |
| Is ranked playable? | Median and p95 time from enqueue to pairing, plus cancellations and expirations divided by queue joins. |
| Do players come back? | Share of first-time finishers playing again on the next IST calendar day and on day seven. Use mature cohorts and separate guests from verified accounts. |

Provide a read-only operator CLI for these aggregates. Show sample sizes. Guest browser identities are estimates. Do not claim unique humans or college affiliation. A useful early signal is whether friends create new matches without the organizer prompting them.

**Scale only after observing the constraint.** When queue delay rises, separate lack of opponents from slow queries. For sparse participation, schedule a common battle window. For database contention, inspect query plans and lock waits. If judge latency dominates, tune admission and provider capacity within budget. If the app saturates, add replicas with shared socket broadcasts, cross-instance rate limits, a single elected matcher or safe parallel claims and appropriate routing for polling transports. Redis becomes useful at that stage. Keep PostgreSQL authoritative and repeat the failure suite before switching traffic.

## 12. Implementation references

Check the exact versions and provider configuration selected for the build.

- [Judge0 CE API](https://ce.judge0.com/) covers asynchronous submissions, runtime configuration, resource limits, authentication and status codes.
- [Socket.IO delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/) explains ordering and default at-most-once delivery. This design uses persisted snapshots for recovery.
- [PostgreSQL SELECT](https://www.postgresql.org/docs/current/sql-select.html) describes locking clauses and SKIP LOCKED for queue-like consumers.
- [OWASP WebSocket Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html) covers origin checks, authorization, session expiry and message limits.

