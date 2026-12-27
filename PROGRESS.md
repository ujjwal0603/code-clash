## 27 December 2026 · Isolated production upgrade

Work continued from 61c18a2 in a separate repository. See [the candidate record](docs/UPGRADE.md) for phase outcomes, tests, latency and remaining release checks. The prior notes below describe earlier versions. The candidate adds account and operator controls, safer recovery, migration 009, batched matching, bounded judging, responsive screens and accessibility checks. It is not deployed.

# CodeClash checkpoints

1. Compared both files against the supplied ZIP. Read the architecture and prompt. Initialized the repository in D:\game and kept both documents. Installed project-local pnpm 10.34.10 and PostgreSQL 17.5 because Docker was offline.
2. Added packages/domain tests first and observed the missing module failure. Implemented settlement, Elo, daily boundaries, packages/contracts, migration 001, setup and demonstration content. Fixed a workstation-only database username error. pnpm db:migrate and two pnpm db:seed runs succeeded with 18 puzzles each.
3. Built HTTP and socket play in apps/server and apps/web. Fixed read-only request digest handling and verified the guest play path in separate Chrome contexts before integrating the editor. Captured desktop and 390px screenshots in test-results.
4. Added CodeMirror, the isolated judge adapter, worker, quota accounting, GitHub OAuth, queue, Elo, history and operator metrics. Corrected the test server file allowlist and metrics query alias. Added test-only identities and a local scripted provider. No player code ran locally.
5. Ran pnpm lint, typecheck, test, test:integration, test:judge, test:e2e, build and metrics successfully. Six pure/content tests, one multi-step real PostgreSQL test, two adapter tests and two Playwright tests passed. pnpm test:live skipped. Frozen install, unit tests and asset-scanned build also passed in a fresh offline copy.
6. Ran pnpm test:load at 10 and 100 clients, reduced redundant reads, combined Bug Hunt settlement writes and moved post-commit notification lookups off the acknowledgement path. Repeated at 100 clients. Ran pnpm test:backpressure with 10 delayed scripted duels. See docs/BENCHMARKS.md.
7. Added README, operations and demo guides, PowerShell launcher, Compose, Dockerfile and CI. Started localhost:5173 and checked HTTP 200, database readiness and optional capabilities disabled.

## Multi-language update

- Migration 002 adds compiler selections, supported runtimes and per-room hunt language. Added four Java and four C++ debugging puzzles for 26 total. A repeated-ready concurrency failure was fixed by reading the seat after acquiring the room lock.
- Added Google OpenID Connect, generated public aliases, rating and match history views, interactive Elo preview, reusable editor drafts and language-aware remote judging.
- Two browser scenarios passed with C++ and Java. Production startup, fresh seed and reseed, Google redirect and a Java room passed in a temporary schema. The sign-in contract and judge tests passed. Remote Google consent and real compilers still require operator credentials.
- Added a Render Blueprint, isolated production content bootstrap and host guide. Run CI manually to avoid consuming hosted runner time on upload.

## Remaining release work

Profile synchronized burst latency on a dedicated host. Test two physical devices behind HTTPS, Docker image startup, backup restoration, GitHub callback and an operator-approved remote judge with a capped test account. Replace demo content before a public release. Automated cases exercise important paths, not every failure combination in the contract. No external deployment or paid execution was attempted.
