# Trainrung software requirements and implementation traceability

Trainrung provides a personal fitness workspace where members can organize training, record nutrition and recovery, monitor progress and optionally work with a trainer. We built the project using MERN for the Aptech Semester 4 HDSE-II final-year eProject, with an original interface.

## Actors and functional requirements

| ID | Actor | Requirement | Implementation / verification |
|---|---|---|---|
| FR-01 | Visitor | Discover the platform and exercise library, register and verify email | Public routes, registration and verification API, browser SEO and API account tests |
| FR-02 | Member | Sign in, reset password, revoke session, export records and update profile | Account lifecycle, settings and scoped export; API account tests |
| FR-03 | Member | Record exercise sets, repetitions, loads, time and notes | Workout editor and history; API CRUD and browser flow |
| FR-04 | Member | Build routines and schedule sessions; convert a schedule into a completed session | Training plans, calendar, atomic conversion and rest timer; API and browser workflow |
| FR-05 | Member | Search and filter exercises and study technique before logging a workout | Catalog search by group, equipment and experience; individual detailed guides with illustrated videos, caption tracks, muscles and form cues; browser workflow |
| FR-06 | Member | Record meals and macronutrients, hydration and sleep | Nutrition and recovery pages; API and browser workflow |
| FR-07 | Member | Review activities, personal bests and weight; manage goals and habits | Calculated dashboards, charts, goal records and milestone display |
| FR-08 | Member / trainer | Establish a consent-based coaching relationship; send messages and assign programs | Coaching and profile modules; API role and revocation test |
| FR-09 | Member | Join or leave community events and challenges | Enrollment API and community page; 10-client and capacity tests |
| FR-10 | Administrator | Manage account roles, suspension, exercise catalog, feedback and reports | Admin portal, role changes, moderation, export and access audit; API role test |
| FR-11 | Member | Generate, inspect and save a routine draft; receive relevant training reminders | Locally trained catalog-ranking and engagement models; synthetic evaluation and browser draft flow |

## Non-functional requirements

- Responsive and keyboard-operable web interface, semantic headings, accessible form labels, visible focus and reduced-motion support.
- Server-side validation and authorization, secure production cookies, fresh CSP nonce, CSRF protection, rate limits, unique normalized account emails and versioned changes.
- Atomic event capacity and scheduled-session conversion, idempotent mutation replay, failure feedback and refresh on stale workspace edits.
- Public crawlable content, metadata, structured data, sitemap and robots directives. Sensitive routes and sessions are uncacheable and excluded from search indexing.
- Reproducible local startup without network credentials. MongoDB-backed configured production service with environment-provided credentials.

## Data flow

```mermaid
flowchart LR
  Visitor[Visitor] --> Web[React public interface]
  Member[Member] --> App[React workspace]
  Trainer[Trainer] --> App
  Admin[Administrator] --> App
  Web --> API[Express API]
  App --> API
  API --> Guard[Session, CSRF, role and validation]
  Guard --> Store[(MongoDB / local store)]
  Guard --> Model[Local routine and engagement models]
  Model --> Store
  API --> Mail[Resend verification and recovery]
  Guard --> Bot[Google reCAPTCHA v3 / v2]
```

## Workout scheduling sequence

```mermaid
sequenceDiagram
  participant Member
  participant UI as Workspace
  participant API as Express
  participant DB as MongoDB
  Member->>UI: Log scheduled session
  UI->>API: Workout, schedule ID, version, operation ID
  API->>DB: Read owned account and validate schedule
  API->>DB: Conditional replacement inserts workout and removes schedule
  alt Version matches
    DB-->>API: Write succeeds
    API-->>UI: Updated workspace and version
  else Concurrent edit
    DB-->>API: No matching version
    API-->>UI: HTTP 409
    UI->>API: Fetch latest workspace
  end
```

## Database dictionary

| Document type | Required fields and responsibility |
|---|---|
| account | ID, normalized email, role, verification and suspension status, scrypt password hash, hashed sessions, profile, records, workspace/document versions, bounded operation identifiers |
| event | Event ID, version, member IDs; atomic membership and capacity |
| message | Message ID, sender and recipient IDs, text, timestamp; visible only within an active coaching relationship |
| program | Assignment ID, trainer and member IDs, name, description, exercise names and sessions per week |
| catalog | Versioned canonical exercise items with group, level, equipment and movement instructions |
| audit | Administrator access/catalog action and actor ID, timestamp |
| rate counter | Hashed client key and namespace/window, atomic hit count and TTL expiry |

Workout, nutrition, hydration, sleep, body weight, goal, schedule, habit, plan and feedback records are embedded in the owning account workspace. Individual rows have local record IDs and updated timestamps. The compound document versions enforce atomic updates across all embedded rows.

## Demo procedure

1. Run `npm ci`, `npm run build`, `npm run seed:local` and `npm run preview`.
2. Use the landing-page live demo to show synthetic dashboard data and exercise discovery.
3. Log a workout, meal and water entry, create a recommended routine and schedule it. Log the scheduled session and review activity.
4. Use the generated credentials in `.local/demo-accounts.json` for the synthetic member, trainer and administrator. Show the connected member summary, program assignment and messages; use the admin interface for catalog moderation and role operations.
5. Run `npm test`, `npm run test:e2e` and optionally the MongoDB integration test suite. Show the recorded evidence in the quality documentation.

The exact campus rubric and presentation/report format remain subject to faculty-issued requirements. All demo data is synthetic.
