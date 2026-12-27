# Playing CodeClash with friends on Railway Free

Use a [Free workspace](https://docs.railway.com/pricing/free-plan) with no payment method. Stop if prompted to upgrade or enter a card. A new account may start on a trial. Check the plan and usage in the workspace before deploying.

## One project, two services

1. Add PostgreSQL with a persistent volume. Use private networking. The browser only talks to the web service.
2. Add the web service from the private `ujjwal0603/code-clash` repository on `main`, using the repository root. Limit GitHub access to this repository. Keep a single replica for Socket.IO room notifications.
3. In the web service, generate a Railway HTTPS domain. Use the service port supplied by Railway. The server uses `RAILWAY_PUBLIC_DOMAIN` automatically. Leave `PUBLIC_ORIGIN` unset.
4. Add the variables below to the **web** service. Reference the database service by its exact name in Railway. Keep both secrets stable across deployments. Generate each separately with a password manager or `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` on a private terminal. Keep values out of Git and chat.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` for a service named Postgres |
| `SESSION_SECRET` | Independent random 64-character hex value |
| `PILOT_CONTENT_KEY` | A second random 64-character hex value |
| `JUDGE_MODE` | `off` |
| `ENABLE_RANKED` | `false` |

5. In web service Settings, set **Pre-deploy Command** to `pnpm release:db` and **Healthcheck Path** to `/api/v1/health/ready`. Enable Serverless for idle sleep. Apply the changes. The Dockerfile builds the client and sets production mode. The release command runs migrations and loads 72 debugging puzzles, 28 original tasks, 240 standalone editions and 730 scheduled remixes before the server starts. Check the release logs. Configure these settings directly for new services because Railway has deprecated [Config as Code](https://docs.railway.com/config-as-code/reference).
6. Open `/api/v1/health/ready` on the generated URL. Check for `{"ok":true}`. Open the home page in two browser profiles, create guests, invite one to a Java Bug Hunt, ready both players, answer and verify the same result on each screen. Send friends the invite link from the game.

## Online duels

For production CodeClash uses OnlineCompiler.io. Set `JUDGE_MODE=onlinecompiler`, a server-only `ONLINECOMPILER_KEY` from [OnlineCompiler.io](https://onlinecompiler.io/code-runner-api), `JUDGE_DAILY_CAP=128`, `ENABLE_RANKED=true` and `ENABLE_PASSKEYS=true` on the web service. These override the corresponding guest-only settings above. No separate worker runs in this mode. Two bounded tasks dispatch programs to the external service using G++ 15, OpenJDK 25 or Python 3.14. A failed infrastructure check voids an affected final. Keep private data out of code. The budget counts dispatched jobs and reserves up to 16 per active duel. The bot uses a server deadline and consumes no extra executions.

An alternative for C++ and Java only is `JUDGE_MODE=wandbox`. The OnlineCompiler guest endpoint is used only in local tests with `TEST_ONLINECOMPILER=1`. The web service never uses a guest key for production. After a judge error, new matches pause for up to two minutes. A provider change applies to subsequent jobs, so switch providers only between matches.

For [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid), create a Web application OAuth client. Register the exact HTTPS origin without a path. Set only `GOOGLE_CLIENT_ID` on the web service. Leave `GOOGLE_CLIENT_SECRET` unset for the button flow. The server verifies the ID token and single-use nonce. Passkeys and Google identities create separate profiles.

Blitz (3 minutes) and Rapid (10 minutes) have independent queues, leaderboards and ratings. Friendly links never award Elo. The practice library refreshes public [Codeforces metadata](https://codeforces.com/apiHelp/methods#problemset.problems) at most once every six hours after a successful request and falls back to curated cards. LeetCode exercises are hand-linked with GeeksforGeeks tutorials. External practice never affects Elo. The CodeClash judge uses local exercises and its own private fixtures.

For the optional live integration test, set `RUN_WANDBOX_TEST=1` and run `pnpm exec vitest run tests/wandbox.test.ts` with a disposable local database. It sends two synthetic solutions to the external compiler.

## Availability and limits

The guest-only configuration serves guest Bug Hunts in C++, Java and Python, plus Daily Bug. It runs no worker. For online judging and rated matches, follow Online duels above. Never execute player code on the web service.

Close game tabs after playing. When no players, open rooms or queued matches remain, the server pauses its database timers after a grace period. A new API request or socket restarts them. The first visit after sleep can be slower. Check monthly usage before a game night. When credits run out the services stop until the next cycle. Free container services use a Railway hostname.

For a local check, set `$env:TEST_RAILWAY='1'` in PowerShell and run `pnpm build` followed by `pnpm test:release`. This test uses a disposable local schema and waits 75 seconds to verify that the server closes idle connections and resumes processing deadlines.
