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

5. In web service Settings, set **Pre-deploy Command** to `pnpm release:db` and **Healthcheck Path** to `/api/v1/health/ready`. Enable Serverless for idle sleep. Apply the changes. The Dockerfile builds the client and sets production mode. The release command runs migrations and seeds 26 puzzles before the server starts. Check the release logs. Configure these settings directly for new services because Railway has deprecated [Config as Code](https://docs.railway.com/config-as-code/reference).
6. Open `/api/v1/health/ready` on the generated URL. Check for `{"ok":true}`. Open the home page in two browser profiles, create guests, invite one to a Java Bug Hunt, ready both players, answer and verify the same result on each screen. Send friends the invite link from the game.

## Availability and limits

This configuration serves guest Bug Hunts in C++, Java and Python, plus Daily Bug. It runs no worker. Code submission and rated matches need an isolated judge and worker. Verified play also requires an OAuth provider. Never execute player code on the web service.

Close game tabs after playing. When no players, open rooms or queued matches remain, the server pauses its database timers after a grace period. A new API request or socket restarts them. The first visit after sleep can be slower. Check monthly usage before a game night. When credits run out the services stop until the next cycle. Free container services use a Railway hostname.

For a local check, set `$env:TEST_RAILWAY='1'` in PowerShell and run `pnpm build` followed by `pnpm test:release`. This test uses a disposable local schema and waits 75 seconds to verify that the server closes idle connections and resumes processing deadlines.
