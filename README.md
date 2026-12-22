<div align="center">
  <img src="public/favicon.svg" width="88" height="88" alt="Trainrug brand mark" />

  <h1>Trainrug</h1>

  <p><strong>Intelligent fitness tracking and coaching workspace</strong></p>
  <p>Aptech Pakistan · ACCP / ADSE · Semester 4 (HDSE-II) · FYP / Semester eProject</p>
  <p><a href="#screenshots">Screenshots</a> · <a href="#quick-start">Quick start</a> · <a href="#architecture">Architecture</a> · <a href="#verification">Verification</a> · <a href="https://github.com/ahmershahdev/trainrug/wiki">Wiki</a></p>
</div>

Trainrug is a private academic repository for the Trainrung fitness platform. It brings workout planning and logging, nutrition, recovery, progress, coaching and community activities into one responsive web application with a secure MERN backend.

## Academic context

Trainrug was built for the final-year project (FYP/eProject) assigned to Aptech students in Semester 4, **HDSE-II (Higher Diploma in Software Engineering II)**. We developed a full-stack fitness tracking and coaching workspace using MERN.

| Item | Status |
|---|---|
| Repository | Private during development and assessment |
| Planned semester completion | 25 July 2027 |
| Planned publication | 25 July 2027, subject to academic completion, final verification and owner approval |
| Graduation target | August 2028 |
| Application | Working local implementation with browser and MongoDB verification |
| Production | Environment configuration and live service validation pending |

## Project showcase

The project showcase was prepared for both personal portfolio websites. These links will become available after the locally prepared portfolio changes are published.

| Resource | Portfolio | GitHub Pages |
|---|---|---|
| Project page | [Trainrug](https://ahmershah.dev/projects/trainrug) | [Trainrug](https://ahmershahdev.github.io/ahmershahdev/projects/trainrug/) |
| Walkthrough | [Video](https://ahmershah.dev/projects/trainrug/walkthrough-720.mp4) | [Video](https://ahmershahdev.github.io/ahmershahdev/projects/trainrug/walkthrough-720.mp4) |
| Engineering article | [Making fitness records safe to retry](https://ahmershah.dev/blogs/trainrug-making-fitness-records-safe-to-retry) | [Article](https://ahmershahdev.github.io/ahmershahdev/projects/trainrug/article.html) |
| Case study | [Building Trainrug](https://ahmershah.dev/blogs/trainrug-case-study-building-a-fitness-workspace) | [Case study](https://ahmershahdev.github.io/ahmershahdev/projects/trainrug/case-study.html) |

## Screenshots

<table>
  <tr>
    <td width="50%" align="center"><strong>Public training platform</strong><br/><img src="docs/screenshots/landing-chromium.webp" width="100%" alt="Trainrug landing page showing original gym imagery and training navigation" /></td>
    <td width="50%" align="center"><strong>Member dashboard</strong><br/><img src="docs/screenshots/dashboard-chromium.webp" width="100%" alt="Synthetic member dashboard with workout, training time, hydration and recovery metrics" /></td>
  </tr>
  <tr>
    <td width="50%" align="center"><strong>Searchable exercise catalogue</strong><br/><img src="docs/screenshots/dropdown-chromium.webp" width="100%" alt="Exercise cards, search filters and themed equipment dropdown" /></td>
    <td width="50%" align="center"><strong>Individual movement guide</strong><br/><img src="docs/screenshots/exercise-guide-desktop.webp" width="100%" alt="Goblet squat movement guide playing an illustrated instructional video" /></td>
  </tr>
</table>

[Account and mobile interface gallery](docs/DESIGN.md#interface-gallery) · [Full design documentation](docs/DESIGN.md)

## Features

| Area | Implemented workflows |
|---|---|
| Accounts | Registration, verification, recovery, sign-in, password strength and visibility, profile settings and personal data export |
| Training | Exercise search and filters, 12 detailed movement guides, original 14-second illustrated videos, prefilled workout logging, reusable plans, scheduled sessions and rest timer |
| Wellness | Meal macronutrients, hydration, sleep, recovery, weight records, goals, habits and progress summaries |
| Coaching | Consent-based trainer connections, scoped member summaries, messages and assigned training programs |
| Community | Capacity-aware event and challenge enrollment, cancellation and safe retry after transport failure |
| Administration | Role management, suspensions, catalog moderation, feedback, scoped audit records and report export |
| Routine builder | Local synthetic-data-trained ranking and engagement models, editable routine drafts and exercise retrieval |

The original exercise clips depict AI-generated key positions based on the project owner's supplied portrait, with timed technique cues, locally hosted MP4 files, posters and English WebVTT captions. Every guide has written instructions, target muscles, mistakes, progressions, canonical metadata and structured video data.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Material UI 7, Lucide, Vite 6, responsive CSS |
| Backend | Node.js 22.13+, Express 5, Zod validation |
| Persistence | MongoDB with document validation, unique indexes, optimistic versioning and atomic conditional updates |
| Local development | Persistent single-process JSON store; optional MongoDB through Docker Compose |
| Authentication and mail | Scrypt password derivation, hashed session/recovery tokens, Resend email transport, Google reCAPTCHA v3 and v2 |
| Media and PWA | Original WebP artwork, H.264 MP4, WebVTT, offline fallback service worker |
| Testing and CI | Node test runner, MongoDB integration, Playwright across Chromium, Firefox, WebKit and mobile Chromium, GitHub Actions and Gitleaks |

## Architecture

```mermaid
flowchart LR
    B["React and Material UI<br/>Public pages and role workspaces"]
    API["Express and TypeScript<br/>HTML metadata, REST API, authentication"]
    S["Validation, authorization<br/>CSRF, CAPTCHA, rate limits"]
    MS["Domain services<br/>Training, coaching, community"]
    M["Local ranking and<br/>engagement models"]
    DB[("MongoDB<br/>Documents and atomic updates")]
    LOCAL[("Local JSON store<br/>Development")]
    EMAIL["Resend<br/>Verification and recovery"]
    CAPTCHA["Google reCAPTCHA<br/>Server-side verification"]
    STATIC["Vite static assets<br/>Local video and captions"]
    SW["Service worker<br/>Offline fallback only"]
    B -->|"HTTPS, JSON, cookies"| API
    API --> S --> MS
    MS --> DB
    MS -. "Local development" .-> LOCAL
    MS --> M
    S --> CAPTCHA
    MS --> EMAIL
    B --> STATIC
    B --> SW
```

### Logical entity relationships

MongoDB stores account workspaces and their fitness records as embedded documents. Event members, coaching records and the catalog have their own document types. The ERD describes domain relationships and document ownership.

```mermaid
erDiagram
    ACCOUNT ||--|| WORKSPACE : owns
    ACCOUNT ||--o{ SESSION : holds
    WORKSPACE ||--|| FITNESS_PROFILE : embeds
    WORKSPACE ||--o{ WORKOUT : logs
    WORKOUT ||--o{ EXERCISE_SET : contains
    WORKSPACE ||--o{ NUTRITION_LOG : records
    WORKSPACE ||--o{ RECOVERY_LOG : records
    WORKSPACE ||--o{ GOAL : tracks
    WORKSPACE ||--o{ TRAINING_PLAN : saves
    CATALOG ||--o{ EXERCISE : lists
    ACCOUNT }o--o{ EVENT : enrolls
    ACCOUNT ||--o{ COACH_MESSAGE : participates
    ACCOUNT ||--o{ COACH_PROGRAM : assigned
    ACCOUNT ||--o{ AUDIT : acts

    ACCOUNT {
        string _id PK
        string email UK
        string role
        boolean verified
        int version
    }
    WORKSPACE {
        int version
        object profile
        object records
    }
    WORKOUT {
        string id
        string date
        number duration
        array sets
    }
    EXERCISE_SET {
        string exercise
        int count
        int reps
        number weight
    }
    CATALOG {
        string _id PK
        int version
        array items
    }
    EVENT {
        string _id PK
        int version
        array members
    }
```

[Architecture and full data model](docs/ARCHITECTURE.md) · [Requirements and traceability](docs/SRS.md)

## Security and reliability

- reCAPTCHA v3 score, action and hostname verification, with responsive manual and automatic v2 fallback; honeypot fields on account forms.
- Session-bound signed CSRF tokens, exact origin checks, secure cookies, per-response nonce CSP, role enforcement and strict input schemas.
- MongoDB scalar-query validation, unique email indexes, versioned workspace and catalog updates, atomic enrollment and retry-safe operations.
- IP, account, member and public-page rate limits, bounded password and CAPTCHA processing, size-limited JSON requests and expiring shared MongoDB counters.
- Private account and workspace responses use no-store and omit compression. Production uses HTTPS and server-only environment credentials.

[Security engineering](docs/SECURITY-ENGINEERING.md) · [Deployment and operational limits](docs/PERFORMANCE.md)

## Caching and compression

| Resource | Policy |
|---|---|
| Hashed JavaScript, CSS and Vite assets | Long-lived immutable cache, one year |
| Public exercise API | Weak ETag and conditional 304 revalidation; catalog moderation changes the representation and validator |
| Offline fallback | Content-revisioned Cache Storage; new revisions install and remove older offline caches |
| Unversioned media and public files | HTTP revalidation, with byte-range delivery for MP4 |
| HTML and private account/workspace APIs | No-store; nonce and account responses are fresh |
| Eligible public text responses | gzip, Brotli or identity negotiated using Accept-Encoding |

The local default exercise catalog returned 2,301 response-body bytes with identity encoding, 767 with gzip, and 762 with Brotli. The conditional request returned HTTP 304 with an empty body. These are measured local transfer sizes for that catalog snapshot.

[Performance and invalidation details](docs/PERFORMANCE.md)

## Quick start

Requires Node.js 22.13+ and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and select **Explore live demo** to load synthetic member data. The credential-free local mode supports account verification and password recovery via development email links. Local records are stored in the ignored `.local/` directory.

For MongoDB development:

```sh
docker compose up -d
```

Copy `.env.example` to `.env` and configure `MONGODB_URI`. The example documents environment-variable names only. To create local synthetic member, trainer and administrator fixtures, use:

```sh
npm run seed:local
```

Generated credentials remain in the ignored local directory. Set `ADMIN_EMAIL` before verifying an administrator account when using MongoDB.

| Configuration | Purpose |
|---|---|
| `PORT`, `PUBLIC_URL`, `TRUST_PROXY` | Server address, canonical HTTPS origin and trusted proxy hops |
| `MONGODB_URI`, `MONGODB_DATABASE` | Persistent production data |
| `RESEND_API_KEY`, `RESEND_FROM` | Verification and recovery email |
| `RECAPTCHA_V3_SITE_KEY`, `RECAPTCHA_V3_SECRET_KEY` | Score-based human verification |
| `RECAPTCHA_V2_SITE_KEY`, `RECAPTCHA_V2_SECRET_KEY` | Interactive fallback |
| `ADMIN_EMAIL` | Verified administrator bootstrap |

```sh
npm run build
npm run preview
npm test
npx playwright install chromium firefox webkit
npm run test:e2e
npm run test:coverage
npm audit --omit=dev
```

`npm run preview` serves the optimized local build. `npm start` enables production mode and requires MongoDB, verified Resend configuration, both reCAPTCHA key pairs and a HTTPS canonical origin. The configured deployment URL is [trainrug.ahmershah.dev](https://trainrug.ahmershah.dev). Live service configuration and production release validation remain pending.

[Setup and deployment guide](docs/wiki/Setup.md)

## Verification

The application has been verified locally and through GitHub Actions with an actual MongoDB service, Chromium, Firefox, WebKit and mobile Chromium. Authentication, permissions, request validation, activity logging, capacity races, catalog invalidation, CAPTCHA challenge simulation, offline behavior and exercise video delivery are covered.

| Check | Verified result |
|---|---|
| TypeScript and optimized build | Passed |
| Local-store integration | 12 passed, 1 MongoDB-only test skipped |
| MongoDB integration | 13 passed |
| Desktop and mobile browser workflows | 18 passed, 6 engine-specific skips |
| Production dependency audit | 0 known vulnerabilities |
| Gitleaks history scan and SonarCloud quality gate | Passed |
| Docker build, preview smoke and registry publication | Passed on the private release candidate |
| Runtime ZIP installation and preview smoke | Passed |
| Local MongoDB baseline, spike and short sustained load | 2,400 successful workload requests, up to 20 concurrent users |
| Capacity, replay, throttling and application reinitialization | Passed, 46 independent workspaces retained |

[Application PR #11](https://github.com/ahmershahdev/trainrug/pull/11) · [GitHub Actions verification run](https://github.com/ahmershahdev/trainrug/actions/runs/51071801936)

The earlier complete security API coverage run measured 84.57% branches across instrumented files, including tests. The full branch-coverage target, live provider verification, production-like extended load and disaster recovery testing, and faculty assessment remain release milestones.

[Final main verification](https://github.com/ahmershahdev/trainrug/actions/runs/51083338473) · [Private release and runtime package](https://github.com/ahmershahdev/trainrug/releases/tag/v1.0.0-rc.1)

[Detailed test evidence and release gates](docs/QUALITY.md)

## Repository guide

| Document | Contents |
|---|---|
| [Roadmap](docs/ROADMAP.md) | Semester milestones and delivery plan |
| [Software requirements](docs/SRS.md) | Requirements, data flows and traceability |
| [Architecture](docs/ARCHITECTURE.md) | System diagrams, logical ERD and storage model |
| [Design](docs/DESIGN.md) | Interface gallery, accessibility and original artwork |
| [Security](docs/SECURITY-ENGINEERING.md) | Security controls and operational requirements |
| [Performance](docs/PERFORMANCE.md) | Caching, invalidation, compression and media delivery |
| [Quality](docs/QUALITY.md) | Tests, concurrency and actual measurements |
| [Submission](docs/SUBMISSION.md) | Academic assessment and private release plan |
| [GitHub Wiki](https://github.com/ahmershahdev/trainrug/wiki) · [Wiki source](docs/wiki/README.md) | Reviewed engineering pages and publication procedure |

Changes are made in focused branches and reviewed through pull requests. GitHub Actions runs the application, document and secret-scanning checks. The project is private until the planned academic release and owner approval.

[Contribution guide](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Apache-2.0 license](LICENSE)
