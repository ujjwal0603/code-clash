# Local verification report

Measured on 20 December 2026, workstation clock. Windows x64, Intel Core i7-13620H, 15.7 GiB addressable RAM, Node 22.17.0, pnpm 10.34.10, PostgreSQL 17.5 on loopback, Socket.IO 4.8.3. Initial working tree with no Git commit. This is a development laptop with concurrent development and verification tasks. Results describe these runs only.

## Bug Hunt

`pnpm test:load` starts an isolated Fastify server and temporary database schema. The default harness ramps to 100 authenticated WebSocket clients over roughly 30 seconds. It pairs 50 rooms per synchronized round for five minutes after ramp-up, reconnecting ten clients once. Each room issues create, join, two readiness commands and one correct patch after the countdown. The harness checks both snapshots against the stored winner, one terminal event and no rating writes. This measures a fast happy path. No external judge traffic or real participants.

| Run | Total seconds | Completed / failed / incomplete / conflicting | Ack samples | Ack p50 / p95 ms | Peer samples | Peer p50 / p95 ms | Sampled peak harness RSS |
| --- | ---: | --- | ---: | --- | ---: | --- | ---: |
| 10 clients, 8 s smoke | 12.36 | 10 / 0 / 0 / 0 | 50 | 49.9 / 234.9 | 10 | 83.0 / 96.7 | 72.8 MiB |
| 100 clients, initial | 332.61 | 1750 / 0 / 0 / 0 | 8750 | 234.2 / 635.5 | 1750 | 357.1 / 1237.9 | 139.1 MiB |
| 100 clients, repeat | 332.18 | 2050 / 0 / 0 / 0 | 10250 | 42.8 / 218.4 | 2050 | 77.4 / 219.9 | 124.3 MiB |

The smoke run used PowerShell environment settings `$env:CLIENTS='10'` and `$env:SECONDS_TO_RUN='8'` and a 2.4-second inter-round pause. The two full runs used defaults with a 4-second pause. Ack spans HTTP send through committed response. Peer spans answer send through receipt of the other player's post-event snapshot in the Node harness, excluding rendering. Memory is sampled at round boundaries for the load process alone.

After the first full run missed the targets, the server combined Bug Hunt slot release, terminal event and outcome writes, skipped unnecessary active-state reads, joined membership into the match lock and moved post-commit notification lookup outside the response wait. The repeat met aggregate p95 targets of 250 and 500 ms. Multiple changes, background tasks and warm caches prevent attributing the difference to a single change. The repeat added per-command measurements.

| Command | Samples | p50 ms | p95 ms |
| --- | ---: | ---: | ---: |
| Create | 2050 | 40.3 | 160.4 |
| Join | 2050 | 46.2 | 264.2 |
| Ready | 4100 | 58.2 | 271.0 |
| Answer | 2050 | 32.1 | 98.9 |

Join and readiness remain above the individual 250 ms budget. Next measure pool waits, lock waits and flush latency separately during bursts. No production concurrency estimate follows from loopback results.

## Judge and client

`pnpm test:backpressure` used ten concurrent private Code Duels, one submission each, with a scripted HTTP stub imposing 700 ms delay. Across ten calls, peak outstanding work was two. Queue delay p50 was 2.079 s and p95 was 4.274 s. All ten scripted wrong verdicts resolved in 5.387 s total with zero infrastructure errors or observed voids. This exercise stopped after verdicts. It does not measure a remote grader or real per-duel billing. No paid calls were issued.

The clean `pnpm build` measured 100,573 bytes gzip for entry JavaScript and 158,350 bytes gzip for the lazy editor. Private sentinel scan passed. Playwright used installed Chrome, including a 390 × 844 viewport, guest and test-only ranked rooms. Remote evaluation, OAuth, production infrastructure and physical multi-device latency remain unverified.
