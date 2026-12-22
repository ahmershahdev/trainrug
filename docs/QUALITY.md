# Semester project verification

Aptech 4th semester (HDSE-II) · Target 2027-07-25.

## Test plan and release gates

### Implemented verification commands

- `npm run build` validates TypeScript and builds the optimized Vite assets.
- `npm test` runs HTTP-level integration tests including CSRF, origin checking, injection-shaped input, session and recovery flows, cross-workspace access, stale writes, replay, and ten concurrent community clients.
- `npm run test:e2e` exercises the actual optimized web application in desktop Chromium, Firefox, WebKit and a mobile Chromium viewport. Screenshots and failure traces appear in `test-results/`.
- `npm run test:stress` runs baseline, spike, short sustained load, concurrency, rate limiting and application reinitialization checks using a disposable loopback MongoDB database.
- Browser tests start an isolated local preview on port 3002 with an ignored test data file and provider credentials disabled. The ordinary preview and any real Resend configuration are kept out of test email flows.
- `npm audit --omit=dev` checks production dependencies.

The semester release gate still requires the documented full branch-coverage target, configured production infrastructure validation, extended production-like soak and disaster recovery checks, the campus rubric and assessment. No unmeasured coverage percentage or production performance claim is made.

The integration suite supports testing a real MongoDB server by setting `TEST_MONGODB_URI`. It creates a dedicated randomly named test database, exercises atomic rate counters, optimistic workspace writes and concurrent event membership, and drops only that test database at completion.

Model evaluation is reproducible with `npm run evaluate:model`. The catalog relevance model trains on 1,024 synthetic examples and evaluates on 256 held-out synthetic examples. The recorded threshold classification accuracy is 61.72%, against an always-positive baseline of 52.34%. The engagement reminder model trains on 225 synthetic examples and evaluates on 55, with synthetic classification accuracy of 83.64%. These numbers describe synthetic preference and reminder labels only.

The expanded real MongoDB 8.0.12 run completed 12 HTTP/data integration tests successfully, including 20 competing capacity updates, mocked dual-mode reCAPTCHA verification and retry-safe Resend delivery. Node's API-suite coverage report recorded 92.93% lines and 83.98% branches across the instrumented files (including test code). The frontend is covered by browser workflows, so these statistics are not a project-wide coverage claim. The external email and CAPTCHA provider tests use simulated responses; live verification requires the configured services.

On 22 December 2026 the expanded optimized build passed 14 browser tests across Chromium, Firefox, WebKit and mobile Chromium. Each engine verified the public metadata, nonce rotation, crawl files, public page routes, 404 behavior, gym-bag navigation, scroll-to-top control, password visibility and strength feedback, and member training workflow. Chromium additionally completed registration, email verification, login, password recovery, offline navigation and the simulated v3-to-v2 CAPTCHA fallback. The two Chromium-specific tests are skipped on the other three projects to keep account requests and provider simulations scoped. The seeded administrator, trainer and member interfaces were independently opened successfully using their generated local credentials.

An isolated parallel rerun completed 13 of the 14 applicable browser tests; WebKit's workout button hit the browser actionability timeout. The standalone WebKit workflow rerun passed on the final build in 17.3 seconds.

The exercise-library expansion passed the optimized build, all 12 MongoDB integration tests and 18 applicable browser tests across Chromium, Firefox, WebKit and mobile Chromium. The browser tests verified exercise search and filters, individual detail URLs, caption and byte-range delivery, structured video metadata, missing-movement responses and prefilled workout logging, including sign-in with a selected exercise. The integration suite also rejected a catalog name that would duplicate an existing public exercise URL. The six engine-specific skips were the existing account-lifecycle and provider simulations. The production dependency audit reported zero vulnerabilities. All twelve clips were checked with FFprobe for H.264 encoding, 1280×720 dimensions and 14-second duration.

All twelve videos played in Chromium on the running local preview, and every English caption track loaded its three coaching cues. The playback check recorded no JavaScript or CSP errors. Desktop and mobile exercise screenshots were captured from the application, and the tested mobile guide had no horizontal overflow.

The security hardening run passed 12 MongoDB integration tests. It verified CAPTCHA protection for alternate route casing and trailing slashes, session-bound CSRF, exact origin checks, uncompressed request requirements, oversized request rejection, operator-shaped MongoDB lookup rejection and single-use recovery under concurrent resets. The real Google reCAPTCHA v2 test-site checkbox rendered and reached the verified state in an isolated browser context, with no changes to production credentials or backend configuration. The browser context was discarded afterward. The permanent browser fixture also checks v3-to-v2 fallback, expiry, compact rendering at 320 pixels and the disabled submit state before verification. Real production v3 scoring and server-side Google verification still require configured production key pairs.

The full instrumented API run reported 92.62% lines and 84.57% branches across all measured files, including test code. Subsequent focused integration tests passed provider replay, malformed response and in-flight capacity checks, as well as the account recovery workflow. The production dependency audit again reported zero vulnerabilities. The custom Chromium select picker was opened and an option selected in the running application. Its selected state, search filters and option menu use the shared Trainrung theme, with native select behavior retained on browsers with differing picker capabilities.

The first security-release browser run passed 17 of 18 applicable tests. WebKit lost the transport response during an event-enrollment request. Enrollment now retries its idempotent desired state once after a transport failure and prevents simultaneous clicks. A Chromium regression fixture deliberately loses the response after the server commits the enrollment. After rebuilding, the complete member workflow passed on Chromium, Firefox, WebKit and mobile Chromium in a focused single-worker rerun. The other browser scenarios had already passed the initial run, including production-style CAPTCHA fallback simulation and the account lifecycle.

## Repository delivery verification

Application pull request [#11](https://github.com/ahmershahdev/trainrug/pull/11) passed [GitHub Actions run 51071801936](https://github.com/ahmershahdev/trainrug/actions/runs/51071801936), with an optimized build, 12 passing local-store tests (one MongoDB-only skip), all 13 MongoDB-backed tests, 18 browser tests (six intentional skips), zero known production dependency vulnerabilities, the Gitleaks history scan and the SonarCloud quality gate. Review corrections included explicit conditional HTTP validation, bounded route normalization, deterministic metadata replacement, reviewed static-content data files, media consistency tests and script-disabled dependency installation.

The final local preview confirmed 2,301 identity, 767 gzip and 762 Brotli bytes for the public default catalog, an empty HTTP 304 retaining `Vary: Accept-Encoding`, immutable build assets delivered using Brotli, content-revisioned no-cache worker delivery and a working exercise detail route. The final optimized entry remained under the 500 kB minified warning threshold. See [performance and cache policy](PERFORMANCE.md).

## Final release and local load verification

The cleaned main branch passed [repository checks](https://github.com/ahmershahdev/trainrug/actions/runs/51083338473). The private release candidate [v1.0.0-rc.1](https://github.com/ahmershahdev/trainrug/releases/tag/v1.0.0-rc.1) passed the [container build, smoke test and registry publication](https://github.com/ahmershahdev/trainrug/actions/runs/51083969225). Installing production dependencies from the checksummed runtime ZIP and launching the extracted preview also passed the exercise API and movement-detail smoke checks.

On 22 December 2026, the standalone load harness exercised the HTTP application against an isolated local MongoDB database. Each independent synthetic member retrieved the public exercise catalog and their workspace, recorded hydration, replayed the same operation and saved a workout. The harness verified final record counts and document versions for every client.

| Phase | Concurrent clients | HTTP requests | Successful | Duration (s) | p50 (ms) | p95 (ms) | p99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Baseline | 5 | 200 | 200 | 4.05 | 80.25 | 209.95 | 424.97 |
| Baseline | 10 | 400 | 400 | 6.33 | 135.60 | 281.88 | 417.66 |
| Spike | 20 | 1,000 | 1,000 | 13.41 | 250.72 | 437.27 | 483.98 |
| Short sustained load | 10 | 800 | 800 | 68.54 | 79.49 | 236.93 | 321.18 |

All 2,400 workload requests returned HTTP 200. Additional adversarial and recovery scenarios passed:

- Twenty clients competed for 15 event places. Exactly 15 joined and five received HTTP 409. Repeating accepted enrollment requests preserved the member count, and cancelling all memberships returned it to zero.
- Twenty simultaneous changes to the same workspace version produced one success and 19 conflicts. Replaying the accepted operation left exactly one new hydration record.
- A 200-request burst from one simulated client IP returned 180 HTTP 200 and 20 HTTP 429 responses. A separate client remained able to retrieve the catalog.
- Closing and recreating the application listener and MongoDB connection preserved all 46 synthetic member sessions and their checked workspace records.

Reproduce with a local MongoDB instance, in PowerShell:

```powershell
$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017'
npm run test:stress
```

The harness binds only to loopback, creates a random test database, uses synthetic client IPs and records, and drops that database when finished. This run measured local HTTP response latency and consistency with the client and app executing in the same process. Production throughput, infrastructure failover, long-duration soak, resource profiling and live provider verification remain separate release checks.

## Remaining release verification

- Build a requirements-to-test matrix against the assigned campus project brief. Map every supported user role, screen, endpoint, business workflow, failure path and unauthorized operation.
- Test tools: Vitest/Jest, React Testing Library, API integration, MongoDB transactions, TypeScript coverage, pytest for Python model service, Playwright, k6, Docker Compose.
- Require 100% measurable first-party branch coverage as a target and final release gate. Gate first-party TypeScript/JavaScript packages at 100% branches, pytest/coverage.py for any Python engine, MongoDB replica-set transactions and API contracts, trained model baseline/evaluation when implemented. Include meaningful assertions, negative/exception cases, documented generated/vendor-only exclusions, and separate validation of uninstrumented native/database paths. Do not claim metrics until measured.
- Use unit, integration, contract, component, E2E, accessibility and visual tests. Run Playwright for browser screens in Chromium/Firefox/WebKit and native Flutter integration/device tests when applicable. Validate permission denial, responsive and low-network/error/offline states, loading/empty and revalidation.
- Execute complete task and role workflows with five then ten independent concurrent local clients, actual backend/database/emulator, deterministic synthetic seed and competing-operation barriers. Exercise transaction races, duplicates, retries, concurrency, stale edits, permission changes, and post-run data invariants.
- Run Docker-backed or emulator-compatible local smoke, baseline load (5/10 users), ramped stress, spike, soak and recovery tests with k6 or relevant local harness. Record actual p50/p95/p99, error rates, resource use, queue lag and data consistency. Simulate service outage, process restart, backup/restore and clean clone.
- Record each failure and repro, fix root cause, add regression case and rerun suite. Verify security controls, request validation, auth, role scopes, CSRF/CSP where browser applies, injection, abuse limits, malicious/corrupt upload fixtures, secret scanning and prompt-injection controls for AI when used.
- Include authentic project screenshots, test table (expected, actual, pass/fail), SRS traceability, benchmark results and verified clean setup in report. Retain private assessment material separately.

## User journey

Member registers, selects goals and workout routine, logs sets, nutrition/water/sleep and progress, trainer reviews assigned plan, member joins event and challenge, administrator moderates content; AI recommends draft routine with permission checks and user/trainer review.

## Domain risks

Sensitive fitness photos and wellness information, unsafe generated advice, unauthorized trainer access, cross-user data, account and request abuse, prompt-injection if AI tools are used.

## Completion

M9/M10 require actual measured results, zero unresolved release-blocking errors and reproducible demo. Verify private repo contents and assessment constraints before planned publication. 
