# Host CodeClash on Render

Use this guide with a private Git repository and a Render account owned by whoever will operate and pay for the pilot. The included Blueprint selects paid, always-on resources. Review the live price summary before approving. Nothing in this package buys a domain, connects a Git repository or starts a paid deployment.

## Start the services

1. Unzip CodeClash-Render.zip if using the handoff archive. Put its contents at the root of a **private** Git repository. Keep the supplied .gitignore and .dockerignore. Never include .env, .secret, .local-tools, backups or production puzzles in Git.
2. In Render connect that repository and select **New → Blueprint**. Choose the repository and branch. Use render.yaml at the root. Inspect the resource names before applying to avoid overwriting an existing service. The proposed Singapore region holds one Docker web service, one Docker background worker and a PostgreSQL 17 database with external database access disabled. The worker is idle until remote judging is configured. See the [Render Blueprint reference](https://render.com/docs/blueprint-spec) for plan IDs and [worker overview](https://render.com/docs/background-workers).
3. Review costs and apply in the destination workspace only when ready. Render injects DATABASE_URL separately into each service. The web service gets generated SESSION_SECRET and PILOT_CONTENT_KEY values. Keep them stable through redeployments. The web pre-deploy command `pnpm release:db` applies migrations and seeds the private pilot set. Startup uses `pnpm start` and `pnpm worker`. The single server serves React, the HTTP API and [WebSockets](https://render.com/docs/websocket). Deploy changes to both services together. Auto-deploy is disabled.
4. Use the exact HTTPS URL assigned by Render for initial testing. The app reads [RENDER_EXTERNAL_URL](https://render.com/docs/environment-variables) when PUBLIC_ORIGIN is unset. Check /api/v1/health/ready and /api/v1/capabilities. Start with a private C++ Bug Hunt, join on a second phone, reload during play and verify results. Share only the actual room link.
5. Replace the starter content with an independently reviewed private pack before opening ranked play to a public audience. For a private pilot the bootstrap shuffles patch IDs and order and generates extra hidden arrays per deployment. Anyone with the source can still study the sample puzzles. For external content, mount a private JSON array and set CONTENT_PATH to its filesystem path on the web service. This overrides the key generator. Retire old rows deliberately, and never change a published puzzle version in place.

## Use a CodeClash domain

Pick an available domain with a registrar. **play.codeclash.example** is only a placeholder. No domain availability or ownership is assumed. You can also use a subdomain of a domain a friend or college already controls.

1. Add the owned host under the web service's **Settings → Custom Domains**. Create the DNS records shown for that exact hostname. For a play subdomain this is normally a CNAME to the assigned service hostname. Use the provider's instructions for an apex domain.
2. Verify in Render and wait for HTTPS. Set PUBLIC_ORIGIN on the web service to the complete public origin with no trailing slash, for example `https://play.codeclash.example`. Restart and open that exact address. New invitations are built from the browser origin. Sessions are scoped to the domain.
3. Update OAuth callbacks to match. Verify the new hostname, ready check, a fresh room and WebSocket connection before setting **Render Subdomain** to **Disabled**. This removes user access through the default onrender.com URL. The DNS record itself can still point to Render. See [Render custom domains](https://render.com/docs/custom-domains). No Vercel service is used.

## Google authorization

In Google Cloud configure the consent screen, add pilot test users if required and create a **Web application** OAuth client. Register exact redirect URIs, replacing the example host with the verified host.

```text
http://localhost:5173/api/v1/auth/google/callback
https://play.codeclash.example/api/v1/auth/google/callback
```

Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the web service's private environment and restart. For local development put them in the ignored .env and restart the server. No frontend keys are required. Test with two distinct accounts. Sign-in uses OpenID Connect with state, PKCE, nonce and signature checks. It requests openid only. The provider subject is stored with a google: prefix. A generated public alias avoids exposing email or a real name. Guest and Google sessions have separate histories. The backend controls rank eligibility, match membership, source visibility and rating writes. The existing GitHub flow remains optional. See [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).

## Multi-language Code Duels

- Arrange an approved remote, sandboxed [Judge0](https://ce.judge0.com/) endpoint. The Render worker only dispatches jobs. It never executes player code. Do not install compilers inside the app to bypass isolation.
- **Both services** need JUDGE_MODE=remote and the same positive JUDGE_DAILY_CAP. The default cap is zero. A full duel reserves 16 execution slots. The app permits existing reservations to finish even when no new ones fit.
- **Worker only** needs JUDGE_BASE_URL, JUDGE_AUTH_TOKEN, JUDGE_MAX_INFLIGHT=2, and at least one of JUDGE_CPP_ID, JUDGE_JAVA_ID or JUDGE_PYTHON_ID. Look up the IDs on your own instance. Only after confirming network isolation, resource limits, provider billing and retention set JUDGE_ISOLATION_CONFIRMED=true. Check the 256 MiB, 2 CPU seconds, 5 wall seconds and 64 KiB limits with actual compiler versions. Java uses class Main and up to 32 processes/threads. Other languages use 8. An incompatible runtime is disabled. Verify real submissions in a separate authorized test environment before inviting others.
- **Web only** may set ENABLE_RANKED=true once identity and compiler checks pass. Do not enable TEST_IDENTITY or JUDGE_MODE=stub in a public deployment. Look at the languages array in /api/v1/capabilities and confirm ranked eligibility before launch. A healthy judge enables guests to play private Code Duels. Only verified players can queue.
- If anything fails, turn off new ranked admissions, let open games finish, then turn judging off in both services. Bug Hunt and Daily Bug remain available. See [the operating guide](RUNBOOK.md) for monitoring, deletion, backups and recovery.

## What the backend stores

| Data | PostgreSQL tables and rules |
| --- | --- |
| Identity | players holds nickname, provider subject, rating and ranked finish count. sessions stores hashed opaque tokens with expiration and revocation. OAuth access tokens are discarded after login. |
| Rooms and queue | player_slots enforces one seat or queue entry per identity. matches and seats store readiness, deadlines, ordering and the authoritative outcome. invites contains only hashes of single-use links. |
| Puzzles and code | puzzles separates public prompts and private answers. attempts stores language, receipt order and a safe verdict. submissions holds code transiently for grading, with expiry cleanup. Drafts stay in the player's browser tab until Run or Submit. |
| Fairness | judge_jobs, budgets, command_receipts and rating_events handle leases, dispatch limits, retries and one rating change per player and match. |
| Daily and metrics | daily_puzzles and daily_attempts use the India calendar. Detailed pseudonymous pilot_events roll into aggregate counts after 30 days. |

## Matchmaking and Elo

Every second the app examines up to 80 of the longest-waiting entries and forms at most one pair. Queue heartbeats expire after 45 seconds. A player's allowed Elo gap starts at 100 and grows by 50 every ten seconds up to 400. Both windows must admit the pair. For the earliest eligible player, prefer a fresh opponent, then the smallest gap, then the longest wait. Lock both slots in stable order and verify eligibility again. Players share one queue across languages and must confirm readiness in 30 seconds.

Elo starts at 1200. The expected score is `1 / (1 + 10 ** ((opponent - player) / 400))`. With actual scores of 1 for a win, 0.5 for a draw and 0 for a loss, the change is `round(24 × (actual − expected))`. Apply the opposite change to the other player in the same transaction. Two players at 1200 finish a decisive match at 1212 and 1188. Ratings stay provisional until five finishes. Private matches, daily answers, cancellations and voids have no rating effect.

Ranked games use receipt order. A faster judge response cannot overtake an earlier passing submission. A potentially decisive infrastructure failure voids the match. A dropped socket never awards a win.
