# Trainrug — Aptech HDSE-II semester roadmap

**Term:** HDSE-II. **Planned public date:** 2027-07-25. Each milestone tracks two scoped workstreams. The final milestone carries the planned date, and intermediate milestone dates depend on the campus project schedule and progress.

The working application, local fixtures, MERN integration tests, cross-browser tests and original product identity are available. See [software requirements and traceability](SRS.md) and [measured verification](QUALITY.md). The checklist below retains the semester-specific release gates and faculty-dependent requirements.

## M1 - Academic eProject requirements, architecture and research

- [ ] Review the assigned Aptech semester eProject brief and faculty rubric. Confirm requirements, original user journeys, roles and academic deliverables (SRS, DFD, UML/ERD, test matrix, demo and presentation). Research at least three relevant product design examples and use original design.
- [ ] Establish pinned stack toolchain, modular architecture, API and data model, threat model, local fixtures, documentation and CI. Plan public date without changing private repo access. Implemented stack: MongoDB, Express.js, React.js, Node.js, TypeScript, Material UI and local TypeScript ranking models.

**Exit criteria:** Verify both workstreams with actual deliverables, applicable tests and documentation. Follow the campus assessment requirements and preserve validation evidence.

## M2 - Secure platform, data model and development foundation

- [ ] Implement authentication/verified unique email and disposable-domain policy where accounts exist, password and MFA where appropriate, role/object-level access, secure session lifecycle, typed validation, migrations and seeds.
- [ ] Initialize secure APIs and stack-specific access rules, CSRF/CSP for web surfaces, rate limits/throttling, audit trail, idempotency, safe uploads and quarantine, secure secrets, test harness and reproducible local development.

**Exit criteria:** Verify both workstreams with actual deliverables, applicable tests and documentation. Follow the campus assessment requirements and preserve validation evidence.

## M3 - Member onboarding and fitness profile

- [ ] Verified email accounts, member profiles, user-defined wellness goals, consent and privacy, trainer role and access.
- [ ] Exercise library, search/categories, workout templates, exercise plans, goal settings and basic member dashboard.

**Exit criteria:** Verify both workstreams with actual deliverables, applicable tests and documentation. Follow the campus assessment requirements and preserve validation evidence.

## M4 - Workout tracking and progress analytics

- [ ] Plan workouts, sets/reps/loads, rest timers, calendar and history, progress records, PR trends and charts.
- [ ] Nutrition, hydration and sleep logs, personal targets, habit tracking, data validations and user-controlled privacy.

**Exit criteria:** Verify both workstreams with actual deliverables, applicable tests and documentation. Follow the campus assessment requirements and preserve validation evidence.

## M5 - Coaching, challenges and engagement

- [ ] Trainer-authored programs, personal plan assignment, feedback/chat, trainer portal and permission boundaries.
- [ ] Goals, configurable badges/challenges, class/events and workshop signups, progress reminders and notifications.

**Exit criteria:** Verify both workstreams with actual deliverables, applicable tests and documentation. Follow the campus assessment requirements and preserve validation evidence.

## M6 - Administration and reporting

- [ ] User and trainer management, exercise/content moderation, report/feedback, dashboard and export, privacy/access history.
- [ ] Analytics, trend summaries, data correction, search, cache, notifications and account bans/recovery.

**Exit criteria:** Verify both workstreams with actual deliverables, applicable tests and documentation. Follow the campus assessment requirements and preserve validation evidence.

## M7 - AI fitness support and MERN architecture

- [ ] Train/evaluate local recommendation and engagement models on synthetic data, exercise retrieval from trainer-authorized sources, user-editable draft routines and reasoning.
- [ ] Typed API, MongoDB validation/indexes/transactions, React Material UI responsive workflows, approved AI actions through Node endpoints, prompt injection/privacy evaluation and no clinical advice.

**Exit criteria:** Verify both workstreams with actual deliverables, applicable tests and documentation. Follow the campus assessment requirements and preserve validation evidence.

## M8 - Design, security and reliability

- [ ] Complete original responsive/mobile design, purposeful interaction, dark/light themes, accessibility, loading/error/404/offline and recovery states. Public-page SEO, canonical slugs, JSON-LD, breadcrumbs, cache invalidation, gzip/Brotli, safe llms files where website is applicable.
- [ ] Review ASVS/MASVS as relevant, unauthorized access, injection, replay, race, corrupt/malicious file handling and scanner fail-closed, throttling and abuse, dependency/secret/container scans, logs, recovery and domain-specific risk. Sensitive fitness photos and wellness information, unsafe generated advice, unauthorized trainer access, cross-user data, account and request abuse, prompt-injection if AI tools are used.

**Exit criteria:** Verify both workstreams with actual deliverables, applicable tests and documentation. Follow the campus assessment requirements and preserve validation evidence.

## M9 - Full branch coverage, E2E and concurrent stress verification

- [ ] Require 100% first-party branch coverage across authored layers, with transparent generated/vendor-only exclusions and explicit uncovered-tool limitations. Gate first-party TypeScript/JavaScript packages at 100% branches, pytest/coverage.py for any Python engine, MongoDB replica-set transactions and API contracts, trained model baseline/evaluation when implemented. Maintain role/task-to-test matrix, unit/integration/property tests and Playwright for browser/native E2E for mobile.
- [ ] Run complete role-based journeys with 5 then 10 independent concurrent local users/clients, including competing writes, failures and reconnect. Run smoke, load/stress/spike/soak tests, Docker/emulator service recovery, fix defects, add regressions and rerun. Record actual results.

**Exit criteria:** Verify both workstreams with actual deliverables, applicable tests and documentation. Follow the campus assessment requirements and preserve validation evidence.

## M10 - Aptech submission, final verification and planned publication

- [ ] Complete institute-required SRS, DFD/ERD/UML, test reports, exact setup/demo guide, presentation deck and submission artifacts where specified. Re-run full CI, coverage, E2E/native, 5/10 users, security, backups and stress tests after fixes. Document measured results and final assessment date.
- [ ] Finalize original logo, actual 2x2 or 3x3 screenshot grid with captions/alt text, accurate tech stack/architecture diagrams and README/wiki, public llms files and release notes. Planned public release: 2027-07-25. Keep repo private until the owner authorizes visibility change and verifies no personal student records, faculty material or secrets are exposed. Publish only original eligible content.

**Exit criteria:** Verify both workstreams with actual deliverables, applicable tests and documentation. Follow the campus assessment requirements and preserve validation evidence.

