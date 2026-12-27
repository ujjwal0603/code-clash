# CodeClash release candidate

## 1. Baseline and decisions

The starting point is 61c18a2. A clean source archive and an independently verified complete Git bundle preserve that revision. The development copy has no push remote. Its test database, signing key, service ports and browser sessions are isolated from the original. Production data, provider keys, caches and local secrets stay outside the archive.

The review covered web screens, HTTP and socket sessions, queue/settlement invariants, code execution, SQL migrations, puzzle generation, operations and browser tests. The primary issues were a large UI state owner, a frequently rerendered lobby, inconsistent recovery feedback, account controls limited to logout, repeated reads, limited request telemetry, error handling dispersed through route code, and a manual recovery procedure. Long-lived results and ratings must survive migrations. A browser can miss notifications or send the same command twice. Match state and clock remain authoritative on the server.

Keep the TypeScript pnpm workspace and PostgreSQL transactions. React and Vite already separate the editor from the initial screen. The existing Fastify, Socket.IO and remote compiler design fits the current traffic and free-service constraints. Keep the web process single-instance because its presence registry, IP quotas and timers are process-local. A second web replica would first require shared presence and delivery, shared quotas, and coordinated scheduling. Extra compiler workers must respect the project budget. Never execute submitted code on the web server.

## Phased acceptance plan

1. Verify the copy, inventory source and run baseline type, game, judge and identity checks.
2. Isolate session and account operations, enforce owner and operator permissions, add safe request diagnostics, improve SQL integrity and exercise recovery on disposable data.
3. Integrate the account screen, real player statistics, navigation, status feedback and reusable UI components.
4. Exercise game actions, bot selection, reconnect windows, judge outcomes, all three language paths and idempotent settlement.
5. Verify keyboard navigation, accessible controls, responsive layouts and error recovery in a browser.
6. Run type checks, lint, browser and server suites, bundle inspection, a release rehearsal and a bounded local load test. Record measurements and failures.
7. Document local setup, backups, provider checks and rollout limits. Package the candidate separately and verify the starting revision remains untouched.

## Baseline results

The isolated PostgreSQL database accepted all eight existing migrations and 1,070 puzzle records. All 17 initial domain, identity and judge tests passed, as did TypeScript checking. Provider calls use local fixtures during tests. Results from the previous release do not certify this candidate.

## Results and release gates • 27 December 2026

| Phase | Implemented and checked | Remaining boundary |
| --- | --- | --- |
| 2. Accounts and persistence | Account ownership, role restrictions, other-session revocation, safe request IDs, indexed constraints, transaction timeouts and batched seeds. The database drill upgraded populated revision 008 and restored an encrypted snapshot into a new schema. | Recovery used synthetic data. Before a real migration, drain activity and back up the production database separately. |
| 3. Components and navigation | Lobby, room, shell, account controls and the HTTP client are separate modules. Profile reads combine ratings, queue status and counts. The lobby no longer ticks continuously. A failed network restore preserves user drafts. | Browser storage is temporary. A guest has no cross-device recovery. |
| 4. Gameplay | One matching pass formed five rooms. With 16 runs available it offered one. Two of ten simultaneous sample submissions were refused at the eight-job limit and a final was still accepted. A forfeit awards the ranked win badge but cannot award a solve. | The compiler uses a fixture in tests. No programs run locally. |
| 5. Interface | Keyboard skip link, modal name and focus return, reduced motion and viewport widths 320, 390, 768, 1024 and 1440 passed. | Full screen-reader and physical-device validation remain open. |
| 6. Testing | 29 Vitest checks across 12 files passed. All eight browser scenarios passed across the suite and a targeted rerun. The first mobile account check timed out waiting for Back. The repeat saved a valid nickname, checked invalid input and persisted the name after reload. | Desktop Chrome emulation covers selected viewport sizes. |
| 7. Delivery | TypeScript, ESLint, Vite, private-content scan and production-mode HTTP rehearsal passed. A release assertion caught the static server overriding cache headers. The corrected response hook passed checks for a revalidated document and immutable hashed assets. | Docker Engine was unavailable. No external provider login, real compiler submission, production data access or deployment was performed. |

## Bounded load check

Local Windows x64, Core i7-13620H, Node 22.17.0, PostgreSQL 17.5 on loopback. Use CLIENTS=20 and SECONDS_TO_RUN=22 or 44 with pnpm test:load. The harness ramps clients, connects authenticated sockets and verifies both game snapshots against the database. This measures private Bug Hunt activity, excluding compilation and browser rendering.

| Run | Duels | Failures / incomplete / conflicts | Command count | Command median / p95 | Opponent p95 |
| --- | ---: | --- | ---: | --- | --- |
| Initial, concurrent with browser work | 30 | 0 / 0 / 0 | 150 | 68 / 1364 ms | 281 ms |
| Repeat, without browser suite | 60 | 0 / 0 / 0 | 300 | 172 / 529 ms | 459 ms |

The repeat met the 500 ms opponent-update target and missed the 250 ms command target. Room creation had the slowest tail at 1298 ms. Profile connection checkout, new-room queries and host scheduling on staging before opening access to a larger group. Do not extrapolate this short run to sustained traffic. No compiler credits were used. The lazy editor chunk is about 216 kB gzip and exceeds Vite’s uncompressed size advisory.

## Operations

1. Work only in CodeClash-Next. The existing D:\game and Railway app stay on the original revision. The preview uses a separate local PostgreSQL cluster. Do not copy a production environment file into it.
2. Review docs/API.md and docs/RECOVERY.md. Run pnpm typecheck, pnpm lint, pnpm test, pnpm test:judge, pnpm test:integration, pnpm build, pnpm test:release and pnpm test:e2e. The release smoke test deliberately checks a 503 response with all bugs disabled and restores the fixtures.
3. Before any cutover, rehearse the Docker image, signed-in redirect, domain-bound passkey and quota-limited external execution on an isolated staging destination. Repeat the latency measurement at planned load. Keep one web replica.
4. Drain writes, save the existing database with a separately protected key and test a restore before switching. Use the original PILOT_CONTENT_KEY and SESSION_SECRET for an in-place upgrade. Apply migrations and seed with pnpm release:db exactly once in the deployment workflow. Check /api/v1/health/ready and /api/v1/capabilities separately.
5. On failure, stop new writes. Preserve the failed database for reconciliation. Return traffic to the previously tested application and database pair. Restoring a snapshot loses later writes unless reconciled. Do not blindly downgrade the live schema.

## Follow-up before Railway rollout

The database pool now defaults to six connections with a 30-second idle timeout. New games batch seat assignment and slot writes. Invites and audit records share a query. Ready-up reads the clock and both seats after the match lock and sets both countdown timestamps together. This keeps one countdown for simultaneous players.

A fresh 20-client local baseline recorded a 327 ms command p95 over 30 games. Repeating the original 44-second test after these changes completed 60 games and 300 commands, with no failures, missed updates, or outcome conflicts. Command p50 was 62 ms and p95 was 119 ms. Peer p95 was 209 ms. Both targets passed locally. These numbers exclude network time to Railway and third-party compilers.

All 29 automated checks passed, including the populated 008 to 009 migration, duplicate readiness and Google challenge replay rejection. The production build, type checks, lint and local release rehearsal passed. On the existing Railway instance, C++, Java and Python each passed a real Two Sum sample against OnlineCompiler.io in an unranked practice room. The Google challenge returned a web client ID and rejected an invalid response and subsequent replay. Railway backups require Pro on this workspace. The saved source bundle contains no player records.
