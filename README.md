# CodeClash

## Isolated release candidate

This copy continues revision 61c18a2 and has no configured Git remote. Keep it separate from the original app and database. The development server uses localhost:5183, the API uses 3018 and PostgreSQL uses loopback port 55581. Local guest games run without external compiler or Google credentials. A guest who closes every session cannot recover the account after a restore.

Read the [upgrade plan and acceptance results](docs/UPGRADE.md), [API reference](docs/API.md) and [recovery procedure](docs/RECOVERY.md) before any rollout. The source archive excludes runtime credentials and player data. No installation or push is implied by extracting it.

### Account and service controls

Open **Account** to edit a player name outside a match, see your session expiry or sign other devices out. Verified players keep their name on subsequent sign-ins. Only verified player IDs allowlisted in OPERATOR_IDS see aggregate service activity. Leave it blank for ordinary deployments. Local development defaults to OFFLINE_LINKS=1 to avoid external calls. Set it to 0 explicitly for the production Codeforces metadata refresh.

A multiplayer debugging arcade for two browsers. Play 90-second Bug Hunt or the India-time daily puzzle without any external accounts. Code Duel and ranked play are optional. The original build prompt and architecture are in this directory.

## Host with friends

See the [Railway Free setup for guest rooms](docs/RAILWAY.md) or the [Render deployment and custom domain guide](docs/RENDER.md). Use **How to play** in the header to try the editor, and **Explore Elo** to simulate a matchup. Guest Bug Hunts work in Python, C++ and Java without any keys. Ranked Code Duels require a passkey or an enabled identity provider, an active judge and an enabled queue. See [online duel settings](docs/RAILWAY.md#online-duels). Never run submitted programs on the web host.

## In-app problem editions

The ranked selector offers LeetCode, Codeforces and a mixed queue. Mixed accepts either source, while specific requests only pair with that source or Mixed. The selected clock and Elo still determine compatibility. CodeClash chooses from 156 independently written editions at launch (26 per level per source) and subsequent daily additions and saves a single generated batch for both players. Players cannot pick a specific ranked question. A practice race may target a specific card via Solve here. Friend matches and random bot races also include the original bank. Players can search the practice library by title, topic or ID, review tried and solved entries, and filter for unplayed tasks.

The source numbers identify related algorithm problems. Prompts, standard-input formats, constraints, tiebreaks, test data and judging are local to CodeClash. No platform credentials, scraping or submissions to those sites are involved. The editor shows starter code, sample results and private verdicts in place. After the game each player can review their own last submission in the same browser tab. GeeksforGeeks guides are optional and never appear in the active duel. The separate Extra links tab retains external Codeforces recommendations. Only CodeClash Elo changes.

## Adaptive duels and practice

### Streaks and badges

GET /api/v1/me/progress reads only the authenticated player's results. Each India calendar day with a correct Daily Bug answer or an accepted patch or final in a finished match counts once. The submission receipt time determines the day for matches. Unrated practice can earn progress. Sample runs, abandoned matches and void games do not count. A streak through yesterday remains active until the end of today. The all-time best and badges are reconstructed from history, including results from before this update.

The arcade shows recent activity and nine badge goals. C++ / Java / Python variety counts accepted final programs. The two distinct-problem badges use puzzle IDs, so repeated matches on the same question do not advance those counters. Reduced-motion preferences disable reward animations. Guest access depends on the current session.

### Daily coding releases

Migration 006 records the installation date once. PostgreSQL uses the calendar date in Asia/Kolkata to unlock cards automatically at midnight. The release index survives restarts and includes every missed day after downtime. Both the selector and the practice picker observe it. GET /api/v1/library returns the active counts, today's two featured keys, time until the next reset and the last successful external sync. Practice reloads the calendar on rollover.

* Day 0 opens 156 single problems, including 48 release-day additions. Days 1 through 42 each add one LeetCode edition and one Codeforces edition. After 42 days there are 240 single problems.
* Days 43 through 407 each add two CodeClash remixes. These combine earlier tasks into a single program, with eight shuffled cases for each part and generated parsers for all three languages. Source attribution identifies the components. At the end, two existing problems rotate into the featured slots daily.
* The separate Daily Bug has one attempt per player each India calendar day. It rotates through 72 debugging questions across Java, C++ and Python.
* In production the server refreshes public links using the [Codeforces API](https://codeforces.com/apiHelp/methods#problemset.problems). Saved recommendations persist on failure and refresh at most once successfully per India calendar day, with a six-hour backoff. Set OFFLINE_LINKS=1 to disable external fetches. The feed only supplies metadata. It cannot add executable tests. The library uses local judges and does not crawl [LeetCode](https://leetcode.com/terms/).
* Maintain stable keys and release offsets when extending the bank. Add the judge in content/private/releases.ts, public metadata in packages/contracts/catalog.ts and independently checked samples in packages/domain/editions.test.ts. The generated release pairs have fixed source lists to prevent accidental history changes.

Ranked and friendly code duels use the average Elo of both players on the selected clock. Easy is below 1300, Medium is 1300 through 1599 and Hard starts at 1600. The server first draws without replacement from questions new to both players, avoiding the previous topic where possible. When no mutually new question remains it avoids each player's last four distinct tasks when possible and draws among the least played, older choices. Ranked draws use ranked history across both clocks, so deliberate practice choices cannot force a rated draw. Unrated random games use all ended duels that reached the start. Daily Bug rotates through the full enabled hunt set. Friend Bug Hunts use each player's history for the requested language. A generated match stores one prompt, samples and private tests in PostgreSQL so both players and the judge see a consistent problem after reconnects.

Play bot starts an unrated time trial at a chosen difficulty. After 60 seconds in ranked search you can keep waiting or switch to Tempo Bot. The server locks your queue slot, checks that you are still searching and uses the selected source and clock. Your Blitz or Rapid rating sets the simulated level, problem band and finishing time. Tempo Bot cannot earn or cost you Elo. Submissions received before its target keep priority while the compiler returns a verdict.

### Leaving a duel

Cancel the search, ready room or countdown without a rating change. Once a multiplayer duel starts, choose **Leave duel** and **Confirm forfeit** to concede immediately. A disconnect starts a 30-second grace period once the last connection closes. Return to the same account to resume your game. The clock keeps running. If your opponent stays online and you miss the deadline, they win. If both reconnect windows expire, the match is void.

Only ranked games change ratings. A forfeit or disconnect win uses the ordinary Elo calculation for the selected clock. It does not count as a solved problem. The result and history explain how the duel ended. Migration 008 stores each player's reconnect deadline and the simulated bot level.

The editor blocks copying, cutting, pasting and dropping code on the client. This is a fair-play aid. The server cannot determine whether a submission was typed by hand. The production runner supports Python 3, C++ and Java. Avoid secrets in all submissions.

## This Windows installation

From a PowerShell terminal, when the app is stopped, run the following.

```powershell
Set-Location -LiteralPath 'D:\New folder (2)\CodeClash-Next'
.\Start-CodeClash.ps1
```

Open [localhost:5183](http://localhost:5183). This computer has a project-local PostgreSQL 17.5 cluster under the ignored .local-tools directory. The desktop preview uses its installed dependencies. The launcher checks the database, applies migrations, repeats the seed and runs the frontend, server and worker. Stop development with Ctrl+C. See [the runbook](docs/RUNBOOK.md) to stop PostgreSQL. If PowerShell script execution is restricted and PostgreSQL is already running, use `node scripts/dev.mjs`.

## Clean setup with Docker Compose

Use Node 22.17.0, pnpm 10.34.10 and Docker with Compose. In a fresh copy with no existing .env, run the following from the project root.

```sh
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
docker compose up -d --wait db
pnpm db:migrate
pnpm db:seed
pnpm dev
```

If Corepack is missing, use `npm install -g pnpm@10.34.10` instead of the first command. In PowerShell use `Copy-Item .env.example .env`. The local ports are 5183 for the browser, 3018 for the API and 55581 for PostgreSQL. Do not run the portable and Docker databases together on this port.

## Play

1. Enter a name with 3–20 letters, digits, underscores or hyphens. Select **Invite a friend**.
2. Copy the link and open it in another browser profile or a private window. Ordinary tabs share a guest session. A link using localhost only works on this machine. See the runbook for LAN setup.
3. Join as a second player. Both players select **Ready up**. After the three-second countdown pick one patch each. The first correct answer wins. Two wrong answers or a timeout with no correct answer produce a draw.
4. Refresh during the game to recover it. After the result, either copy a spoiler-free score or both request a rematch. Guests can also play **Daily Bug** once per browser identity per India calendar day.
5. For real Python judging and GitHub sign-in, follow [Optional services](docs/RUNBOOK.md#optional-services). Never paste credentials into source files. A local test stub checks integration behavior without executing submitted programs.

## Verification

Run pnpm commands from the root. Database suites require a disposable local PostgreSQL instance with schema creation privileges. They use temporary schemas and loopback servers. A forced termination on Windows may leave a test schema behind. Test names, examples and verdict fixtures are synthetic.

| Command | Scope |
| --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | Dependency boundaries, types, Vite production bundle and private sentinel scan |
| `pnpm test` | Settlement, Elo, IST day, output and content |
| `pnpm test:integration` | Real PostgreSQL, replay, slot races, expiry, restart, worker fencing, budget and ledger |
| `pnpm test:judge` | Scripted local HTTP provider contract |
| `pnpm test:e2e` | Independent browser sessions for guest and test-only ranked play. Uses installed Chrome on this workstation. Otherwise first run `pnpm exec playwright install chromium`. |
| `pnpm test:load` | 100 simulated clients, 30-second ramp and five minutes of repeated rooms. Set CLIENTS=10 and SECONDS_TO_RUN=8 for a small check. |
| `pnpm test:backpressure` | Ten simultaneous duels with scripted delays, no external calls |
| `pnpm test:live` | Explicitly gated remote reference, wrong answer and timeout test. Consumes quota only after opt-in. |
| `pnpm test:release` | Local production build, private seed, Google redirect and Java room smoke test |
| `pnpm metrics` | Read-only pilot aggregates and local dispatch counts |

## Project map

The React client is in apps/web. Fastify and Socket.IO share apps/server. apps/worker handles remote evaluation. packages/domain holds deterministic rules, packages/contracts defines public payloads and packages/db owns PostgreSQL setup. The local seed includes 72 Bug Hunts, 28 original Code Duels, 240 standalone editions and 730 scheduled two-part remixes. The active library starts with 156 editions. Reference implementations and private tests stay on the server.

See [operations](docs/RUNBOOK.md), [measured results](docs/BENCHMARKS.md), [demo and resume bullet](docs/DEMO.md) and [progress](PROGRESS.md).
