# Proposed architecture and logical ERD

Workout tracking, exercise library, nutrition and water logging, fitness goals, progress analytics, coaching and administration.

Aptech 4th Semester (HDSE-II); planned release 2027-07-25.

## Stack

MongoDB, Express.js, React.js, Node.js, TypeScript, Material UI, optional Python local AI engine

The architecture is planned, to be refined in M1 and updated to actual implementation at final review.

```mermaid
flowchart TD
    U[Student / role-based demo users] --> C[React interface]
    C --> A[Express Node API]
    A --> D[Authorization and domain services]
    D --> B[MongoDB]
    D --> J[Controlled background work / integrations]
    J --> D
    D --> O[Redacted audit and useful metrics]
```

```mermaid
erDiagram
    MEMBER ||--o{ WORKOUT_SESSION : logs
    TRAINER ||--o{ WORKOUT_PLAN : writes
    WORKOUT_PLAN ||--o{ EXERCISE_SET : contains
    MEMBER ||--o{ NUTRITION_LOG : records
    MEMBER ||--o{ GOAL : sets
    MEMBER ||--o{ PROGRESS_RECORD : tracks
    MEMBER ||--o{ EVENT_BOOKING : reserves
```

## Engineering decisions

- Keep authentication, business policies, validation, data access and presentation boundaries explicit. Model access for Member, trainer, nutrition log user, fitness coach, administrator. Verify all protected operations on the backend/rules independently of frontend UI.
- Maintain API/schema/contracts, migrations/fixtures or Firebase rule emulator configs, deterministic sample data, offline/error behavior and documented data invariants. Demonstrate concurrency, idempotency, input validation, secure uploads and reproducible local setup.
- Use scoped public data only at publication and no real classmates, institute records, exam grades, credentials or real payments. Use synthetic demo data and original assets.
- Document DFD, use-cases, data dictionary, module boundaries and environment/toolchain in M1. Update diagrams and technical report in M10.
