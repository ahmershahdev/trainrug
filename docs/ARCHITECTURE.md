# Implemented architecture and data model

Trainrug is the Trainrung fitness application developed as the Aptech ACCP/ADSE Semester IV HDSE-II eProject. This document describes the current implementation and distinguishes the logical entity relationships from MongoDB's document layout.

## System architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React 19 and Material UI<br/>Public site and role workspaces"]
        SW["Offline service worker<br/>Versioned fallback"]
    end
    subgraph Node["Node.js / Express"]
        HTTP["HTML metadata and static delivery"]
        GUARD["Nonce CSP, CSRF, origin checks,<br/>session authorization and limits"]
        API["Typed REST routes and Zod schemas"]
        DOMAIN["Training, wellness, coaching,<br/>community and administration"]
        MODEL["TypeScript ranking and<br/>engagement models"]
        STORE["Store interface"]
    end
    DB[("MongoDB<br/>trainrung and rate_counters")]
    LOCAL[("Local JSON store<br/>Single-process development")]
    MAIL["Resend<br/>Account email"]
    CAPTCHA["Google reCAPTCHA<br/>v3 and v2"]
    MEDIA["Vite assets and local MP4,<br/>WebP and WebVTT"]

    UI -->|"HTML and media"| HTTP --> MEDIA
    UI -->|"JSON, session cookie, CSRF"| GUARD --> API --> DOMAIN
    SW -. "Offline assets only" .-> HTTP
    GUARD --> CAPTCHA
    DOMAIN --> MAIL
    DOMAIN --> MODEL
    DOMAIN --> STORE
    STORE --> DB
    STORE -. "Development" .-> LOCAL
```

Public requests receive crawlable HTML metadata and JSON-LD with a fresh nonce, followed by React rendering. Public exercise detail URLs are resolved against the current catalog. The bundled frontend uses same-origin requests, with a session cookie and CSRF token for mutations. The workspace is loaded separately and provides member, trainer and administrator workflows.

Express validates the request origin, content type, session, authorization and typed input before performing database operations. The production runtime requires MongoDB, HTTPS canonical origin, Resend and both Google reCAPTCHA key pairs. Development supports a persistent local JSON store and synthetic fixtures.

## Logical ERD

The following diagram shows document ownership and reference relationships. Fitness logs, profiles and sessions are embedded within the account document. Catalog items are embedded in the catalog document. The event, message, program, audit and rate-counter records are independent documents.

```mermaid
erDiagram
    ACCOUNT ||--|| WORKSPACE : owns
    ACCOUNT ||--o{ SESSION : embeds
    ACCOUNT ||--o| VERIFICATION_TOKEN : may_hold
    ACCOUNT ||--o| RECOVERY_TOKEN : may_hold
    WORKSPACE ||--|| FITNESS_PROFILE : embeds
    WORKSPACE ||--o{ WORKOUT : stores
    WORKOUT ||--o{ EXERCISE_SET : embeds
    WORKSPACE ||--o{ TRAINING_PLAN : saves
    WORKSPACE ||--o{ NUTRITION_LOG : records
    WORKSPACE ||--o{ HYDRATION_LOG : records
    WORKSPACE ||--o{ RECOVERY_LOG : records
    WORKSPACE ||--o{ PROGRESS_RECORD : tracks
    WORKSPACE ||--o{ GOAL : sets
    WORKSPACE ||--o{ HABIT : tracks
    WORKSPACE ||--o{ SCHEDULE : plans
    WORKSPACE ||--o{ FEEDBACK : submits
    CATALOG ||--o{ EXERCISE : lists
    ACCOUNT }o--o{ EVENT : enrolls
    ACCOUNT ||--o{ COACH_MESSAGE : sends
    ACCOUNT ||--o{ COACH_MESSAGE : receives
    ACCOUNT ||--o{ COACH_PROGRAM : authors
    ACCOUNT ||--o{ COACH_PROGRAM : receives
    ACCOUNT ||--o{ AUDIT : acts

    ACCOUNT {
        string _id PK
        string email UK
        string role
        boolean verified
        boolean suspended
        int version
        array sessionHashes
    }
    SESSION {
        string hash
        number expires
    }
    WORKSPACE {
        int version
        object profile
        object records
    }
    FITNESS_PROFILE {
        string name
        string focus
        string experience
        int weeklyTarget
        int waterTarget
        boolean consent
        string trainerEmail
    }
    WORKOUT {
        string id
        string date
        number duration
        string scheduleId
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
    EXERCISE {
        string name
        string group
        string equipment
        string level
        string instruction
    }
    EVENT {
        string _id PK
        int version
        array members
    }
    COACH_MESSAGE {
        string _id PK
        string from
        string to
        string body
        string createdAt
    }
    COACH_PROGRAM {
        string _id PK
        string trainer
        string member
        string name
        array exercises
        int days
    }
    AUDIT {
        string _id PK
        string actor
        string action
        string createdAt
    }
```

## Physical persistence

| Document / collection | Key fields and invariants |
|---|---|
| `trainrung` / account | Unique normalized email, role, verified and suspended flags, hashed password, bounded hashed sessions, verification and reset tokens, embedded profile/records, document and workspace versions |
| `trainrung` / catalog | Singleton catalog ID, version and bounded exercise array. Exercise names and normalized slugs are unique for new updates. |
| `trainrung` / event | Event ID and unique member account IDs. Capacity is checked against the event definitions during conditional updates. |
| `trainrung` / message | From/to account IDs, body and creation time; current consent and trainer relationship control access. |
| `trainrung` / program | Assigning trainer, recipient member, title, description, exercises, duration and creation time. |
| `trainrung` / audit | Actor account ID, administrative action and creation time. |
| `rate_counters` | Namespaced hashed counter ID, atomic hit count and reset time; TTL index expires old windows. |

Exercise references in historical workout sets use their saved names, so a catalog edit does not destroy past workout records. MongoDB's validator requires document type, ID and version and applies type-specific required fields. Indexes cover unique email, session hashes, trainer relationship, participants and expiring rate counters. The local store clones records and atomically replaces its JSON file, while production supports multiple application instances through MongoDB.

## Concurrent writes and recovery

```mermaid
sequenceDiagram
    participant Client as Member interface
    participant API as Express API
    participant DB as MongoDB
    Client->>API: Mutation with workspace version and operation ID
    API->>DB: Load authenticated account and validate version
    alt New operation and matching version
        API->>DB: Conditional replacement by document version
        DB-->>API: Updated or conflicting version
        API-->>Client: Snapshot or HTTP 409
    else Replayed operation
        API-->>Client: Current snapshot without duplicate record
    else Stale or unauthorized request
        API-->>Client: Explicit conflict or permission error
    end
```

- A version predicate prevents a stale read from overwriting a concurrent account, catalog or workspace update. The client refreshes after a conflict and preserves explicit editing intent.
- Workout operation identifiers prevent duplicate writes after a retry. Event updates apply the desired membership state atomically, maintain unique membership and check capacity. The interface retries an ambiguous transport failure once using the same requested state.
- Recovery tokens are hashed, time-limited and consumed by a version-checked account update, which also revokes existing sessions.
- Trainer access is checked against verified role, current member consent and matching relationship. Coaching and administration routes perform authorization independently of UI controls.

## Module boundaries

| Path | Responsibility |
|---|---|
| `src/main.tsx`, `src/styles.css` | Public routes, responsive design system, navigation, footer and application bootstrap |
| `src/auth-page.tsx`, `src/captcha.tsx` | Account journeys, password feedback, v3 and responsive v2 verification |
| `src/workspace.tsx` | Member, trainer and administrator workspaces |
| `src/exercise-library.tsx`, `shared/exercise-guides.ts` | Catalogue filters, detail guides, local video/captions, exercise-to-workout flow |
| `shared/domain.ts`, `shared/public-pages.ts`, checked-in content JSON | Validated domain contracts, route metadata, editorial content and synthetic fixture data |
| `server/index.ts`, `server/app.ts` | HTTP server, public HTML, REST operations, limits, cache and security headers |
| `server/security.ts`, `server/bot-protection.ts` | Passwords, constant-time checks, signed session-bound CSRF and provider verification |
| `server/store.ts`, `server/catalog.ts` | Local/MongoDB storage, conditional writes and catalog revision |
| `server/model.ts`, `scripts/evaluate-model.ts` | Synthetic-data-based ranking and engagement evaluation |
| `server/mail.ts` | Resend delivery, generated messages and retry idempotency |
| `public/sw.js`, `public/exercise-media/` | Offline fallback and on-demand original instructional media |

## Further reading

- [Software requirements and traceability](SRS.md)
- [Caching, invalidation and compression](PERFORMANCE.md)
- [Security engineering](SECURITY-ENGINEERING.md)
- [Verification and release gates](QUALITY.md)
