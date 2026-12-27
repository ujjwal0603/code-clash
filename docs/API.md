# CodeClash HTTP and realtime reference

All endpoints below share the /api/v1 prefix and the site's origin. Use HTTPS in production. An HttpOnly cookie identifies the player. State-changing calls require the exact configured Origin, X-CodeClash set to 1 and JSON. Send an empty object for a command without fields. Never use a URL parameter for credentials or a submitted program.

## Sessions and access

| Method and route | Who | Payload and result |
| --- | --- | --- |
| GET /capabilities | Anyone | Available sign-in methods, judge readiness, languages, retry delay and ranked availability |
| POST /guests | Anyone | nickname creates a new guest session |
| POST /auth/challenge | Anyone | kind is register, login or google. Registration also requires name. Returns options and binds a short-lived cookie. |
| POST /auth/verify | Same browser | kind and response consume the challenge once |
| GET /auth/google/start or /auth/github/start | Configured OAuth clients | Redirect flow. The corresponding callback validates state before issuing a session. |
| GET /me | Player | Profile, rank, counts, active room or current queue |
| GET /me/account | Player | Own display name, account type, role, edit permission, session count and expiry |
| POST /me/profile | Player outside queue and rooms | nickname accepts 3–20 ASCII letters, digits, hyphens or underscores. Updates only the requesting player. |
| POST /me/sessions/revoke | Player | Revokes every other session and disconnects its sockets. Current browser stays signed in. |
| POST /logout | Player | Revokes this session |
| GET /ops/status | Verified operator | Aggregate online, queue, active match and judge counts plus daily allowance. No identities or programs. |

Operator access defaults to off. A deployment owner may set OPERATOR_IDS to comma-separated internal player UUIDs from trusted account records. Only verified identities qualify, even when allowlisted. Never identify an operator by display name. Remove the UUID and restart to revoke the role.

## Game commands

For the following game writes, supply a fresh Idempotency-Key UUID. Reuse the same key and payload if delivery is uncertain. The saved response excludes invitation tokens. Use a fresh invite rotation if a link is lost.

| Method and route | Behavior |
| --- | --- |
| POST /rooms | Create a private room with kind bug and language or kind code and pace. Share the returned token in a URL fragment. |
| POST /rooms/join and /rooms/{id}/invite | Redeem a token or rotate an unused host link |
| GET, POST or DELETE /queue | Read, join or cancel a ranked search. POST accepts pace blitz or rapid and track Mixed, LeetCode or Codeforces. |
| POST /rooms/bot | Practice by pace, optional difficulty or edition. A switch with fromQueue true requires 60 seconds and preserves the queue source. |
| GET /matches/{id} | Seat-only snapshot with server clock, version and permitted answers |
| POST /matches/{id}/ready, /cancel, /forfeit, /rematch | Commands on that match. Only active human matches support forfeits. Cancelling is allowed before play or for active bot practice. |
| POST /matches/{id}/answers | One patchId in Bug Hunt |
| POST /matches/{id}/runs or /submissions | language cpp, java or python3 and source up to 32 KiB. HTTP 202 means queued. Samples are practice, finals count for the race. |
| GET /attempts/{id} | Only the submitter can read the verdict |
| GET /daily and POST /daily/answers | One patchId for the specified India date in day |
| GET /me/library, /me/matches, /me/progress | Own problem history, match results and streaks |
| GET /leaderboard | Signed-in players. Use pace and integer cursor offset. Up to 50 rows per page for rankings and history. |
| GET /library, /practice | Public release calendar and cached external study links |

Socket.IO authenticates the session cookie. The browser subscribes to its match, sends queue.heartbeat and fetches authoritative snapshots on match.found, match.changed, attempt.updated and queue.changed. Reconnects reload /me. A session.revoked event clears browser state.

HTTP errors include code, message and requestId. Use X-Request-Id for support. Invalid input yields 400, missing identity 401, forbidden operations 403, unknown rooms 404 and conflicting commands 409. A 413 indicates the request body is too large and 415 indicates an unsupported media type. Wait for Retry-After on 429. A 503 may indicate a database, provider or quota limit. Verify current state before retrying.

## Operations

GET /health/live checks process liveness. GET /health/ready checks database initialization and playable Bug Hunts. Judge availability is independent. Production emits JSON request events for mutations, errors and slow requests. REQUEST_LOG=true includes ordinary API reads. Events contain a generated request ID, duration, method, area and status. Raw URLs, cookies, query values, bodies and source are excluded. Static hashed bundles receive immutable caching. Personal responses are marked no-store.
