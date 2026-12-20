# Build CodeClash

You are the implementation agent in my repository. Build a working, original real-time coding game for a student-run college pilot. Read `SYSTEM_ARCHITECTURE.md` in the repository root before changing code. Treat it as the contract for game rules, service boundaries, defaults, test cases and release gates. Read applicable AGENTS.md files and inspect the existing tree, Git status, runtime and available services. Preserve unrelated work. If this is an empty repository, initialize the project here. Keep both supplied documents.

## What success looks like

Two friends on different devices can open one invite link, join with nicknames, see the same countdown, compete on a debugging puzzle, receive the same authoritative result and immediately rematch. They can do this locally with zero API keys. With a configured isolated judge they can also write and submit real Python programs. With verified sign-in and a healthy judge, they can enter a single ranked queue. A player alone has a meaningful daily challenge. Target a small DTU pilot on a student budget.

Deliver working code, migrations, original content, tests and operating instructions. Start implementing after a short plan. Continue through every milestone you can verify. Do not stop at a design, UI scaffold or the first playable feature. Use the simplest approach that meets the contract. Avoid speculative infrastructure, copying other games, fake players, fabricated scores, pretend judging and unmeasured performance claims.

## Work in this order

1. Establish the TypeScript workspace, database migrations, repeatable seed, domain state machine, shared validation schemas and local startup. Add failing tests for the settlement vectors, then implement them. Keep the match rules independent of HTTP, sockets, SQL and wall-clock calls.
2. Ship a thin complete game first. Connect two separate browser sessions through a real server and PostgreSQL. Implement guest login, invite creation and redemption, ready state, countdown, Bug Hunt answers, scoring, results, recovery and rematch. Prove this path with a two-context Playwright test before adding editor features.
3. Implement the Python editor, sample run, final submission, bounded worker, asynchronous Judge0 integration, secret test isolation, timeout handling and ordered settlement. Include contract tests against a local HTTP stub and an explicit opt-in live integration test. Missing credentials must leave the guest game usable. Implement the adapter even if the live test is blocked.
4. Implement GitHub sign-in, matchmaking, transactional Elo, history, leaderboard, daily challenge, shareable results and pilot metrics. Add error handling, rate limits, expired-room cleanup, disconnect handling, cost ceilings and privacy controls from the architecture.
5. Polish on desktop and mobile. Use a distinctive, original visual identity. Make the first screen immediately playable, with a prominent invite action, a join path, the daily challenge and truthful availability for ranked play. Keep problem, editor, tests, opponent status and remaining time easy to locate. Support keyboard navigation, visible focus and reduced motion. Explain every disabled action. Do not spend the first milestone on marketing pages.
6. Run the acceptance suite and the local load scenario. Fix reproducible problems. Write a short measured report with environment details, sample sizes and remaining bottlenecks. If tools are unavailable, keep the runnable test scripts and record which commands could not run and why. Never silently substitute a stub for a live check.

## Build discipline

- Default to the pinned stack and interfaces in the architecture. Reuse compatible existing dependencies. Commit one lockfile in the working tree. Provide one documented local bootstrap path and one command to start the app and worker. Keep development easy on an 8 GB laptop.
- Treat source code as untrusted data. Never execute player programs on the app, worker, database, browser origin or CI host. Only the isolated remote judge may run submitted Python. Keep the judge token, hidden fixtures, expected outputs, correct patch IDs and OAuth secrets out of client bundles and logs. The no-key game evaluates predefined patch IDs on the server.
- Use real database concurrency tests. An earlier correct submission wins even if a later verdict arrives first. Replays, reconnects, tabs and restarts cannot award a second result or rating change. Never trust a client-supplied identity, time, score, language ID or win claim.
- Keep a concise `PROGRESS.md` with completed milestones, changed files, commands, observed outcomes and the next unfinished item. Update it at each checkpoint. When resuming, inspect the code and rerun the last relevant check before continuing. Do not redo passing work.
- Make routine reversible implementation decisions yourself and document meaningful deviations. Do not buy services, use paid quotas, publish externally, send invitations or change production infrastructure without permission. Do not request secrets in chat. Provide placeholders and local setup instructions.
- If a dependency blocks one feature, continue all independent work. With missing configuration, expose an honest unavailable state and a precise setup path. Never weaken isolation or authorization to make a demo pass.

## Final handoff

Include a README, example environment file, migrations, seed, CI, container build, local tests, operations guide and benchmark report. Provide the exact clean-start commands, local URL, how to play from two sessions, how to enable real judging and OAuth, test results and any unverified items. Distinguish what actually ran from the proposed deployment. Include a 90-second demo script and one resume bullet grounded solely in implemented, verified behavior. No invented usage or throughput numbers.

Begin by reading the architecture and inspecting the repository, then build the game.
