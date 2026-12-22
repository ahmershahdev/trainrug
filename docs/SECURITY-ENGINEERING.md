# Security and privacy engineering

Plan controls during M1/M2, implement with each feature, test and document final evidence.

## Implemented controls

- Browser authentication uses random session tokens stored only as hashes, HttpOnly and SameSite cookies, production Secure `__Host-` cookie names, salted scrypt password hashes (N=32768, r=8, p=3), time-limited email verification and password-reset tokens, and revocation on password or administrator access changes. Legacy local hashes are upgraded on successful sign-in.
- Mutations require uncompressed, size-bounded JSON, an exact request origin and matching CSRF cookie/header values. Signed CSRF tokens are bound to the authenticated session secret and rotate at sign-in and logout. Each HTML response carries a fresh CSP nonce used by its scripts and generated component styles. The policy blocks unauthorized inline scripts, dynamic JavaScript evaluation, object embeds and framing. Private API and HTML responses use no-store, and private API responses are uncompressed.
- Requests are limited by IP, authentication email and authenticated member. Public HTML and sitemap requests have a separate IP limit. MongoDB-backed rate counters use atomic increments and expiration indexes to support shared limits across production application instances. Password derivation and provider verification have bounded per-process concurrency. Request body size, headers, request duration and connection reuse are bounded. Production ingress must also enforce upstream traffic limits and volumetric denial-of-service protection.
- Zod schemas reject unrecognized fields and operator-shaped JSON. Mongo queries are assembled from fixed operators and validated primitive values. Database documents have indexed unique email and typed collection validation on initialization. Access checks enforce live account role, ownership, verified email, suspension status and member-controlled trainer consent.
- Workspace writes use optimistic versions and replay identifiers, and scheduled-session conversion and workout insertion share an atomic account update. Community enrollment uses capacity-checked MongoDB atomic array operations. Catalog changes use a version check and public ETag revalidation.
- Resend sending key, verified sender, database URI, canonical URL and privileged account email are environment configuration. The deployment requires HTTPS, MongoDB, Resend and Google reCAPTCHA v2/v3. Local fixture credentials are generated randomly and stored in a Git-ignored file.
- Account forms include a honeypot, dual-mode CAPTCHA with backend verification, an interactive v2 fallback on low v3 scores, an accessible manual checkbox option and compact rendering on narrow screens. Alternate route casing and trailing slash variants run the same protection checks as canonical authentication routes. Google endpoints are permitted narrowly in the nonce CSP only when configured. Provider failures reject protected actions, and public Google test credentials are rejected at production startup. Resend requests use a stable idempotency key for transient retries, with credentials restricted to the server.
- MongoDB lookups accept only the defined scalar match fields and never interpolate raw query operators from user input. Account and catalogue writes use version checks, email uniqueness is enforced by the database, password recovery consumes its token atomically, and event enrollment uses an atomic capacity predicate.
- Offline navigation uses a static, explicitly precached fallback. The service worker does not store private pages or authenticated API responses.

Production credentials, HTTPS termination, backups, extended stress and external security assessment are environment-dependent release checks. The system currently uses JSON fitness records and does not expose a file-upload endpoint.

- Use OWASP ASVS and MASVS as applicable. Model trust boundaries, domain threats, migration and data integrity. Enforce role, object and field-level scope, least privilege, typed validation/allowlisted projections, correct parameterized SQL/query APIs, output encoding and secure sessions.
- Verify normalized unique emails and ownership, maintain disposable-domain risk list and false-positive review. Use strong password hashing (vetted library), rate limiting, MFA when feasible, recovery tokens, revocation and enumeration-resistant responses. Keep sensitive emails out of logs.
- Protect web cookie-authenticated mutations with CSRF tokens/origin validation, fresh nonce CSP, secure headers/cookies, HTTPS where configured and CORS allowlists. For Flutter enforce Firebase server-side rules and scoped Supabase access, secure native storage and device permission handling.
- Add per-user/IP/role quotas, throttling, resource limits, slow request/queue protection, temporary and reviewed permanent bans, blocklists and audit events. Validate authorization for every operation including background jobs and real-time connections.
- Prevent SQL/NoSQL injection, XSS, SSRF, file/path traversal, unsafe deserialization, mass assignment/projection leakage, forged signatures and replay. Validate all inputs and use vetted hashing, signatures, encryption and fixed-point values as appropriate. No hardcoded keys or credentials.
- Use idempotency, atomic conditional updates, transactions, unique constraints, optimistic versioning, retry/recovery and tests for races, duplicate submissions and partially failed operations.
- Quarantine uploads, check size/type/magic bytes, reject corrupt/malformed files, cap archives, use ClamAV or appropriate local scanner before release, safe filenames/access authorization, fail closed if unavailable. Use harmless EICAR and synthetic negative fixtures.
- For AI capabilities, validate data licensing and train/test splits, model provenance, uncertainty, privacy and versioned model artifacts. Treat uploaded documents and inputs as untrusted, test prompt-injection and data leak, enforce typed allowlisted tool actions and independent authorization/approval. Never execute arbitrary model output.
- Configure secrets from environment, no secrets in Git, images or bundles. Run dependency scanning, SBOM, SAST, secret scan, container scans, least-privilege CI, pinned actions and backups. Protect private academic data/publication scope.

## Project-specific risk

Sensitive fitness photos and wellness information, unsafe generated advice, unauthorized trainer access, cross-user data, account and request abuse, prompt-injection if AI tools are used.

## Repository-level checks

The initial repository-check workflow scans Git history with a pinned, digest-verified Gitleaks release and redacts findings. This supplements private-repository security features. Before public release, enable available GitHub secret scanning and private vulnerability reporting and verify repository permissions.

## Final publication security

Private until owner authorizes release on the planned date. Remove real student identifiers, confidential campus material, private assessment records, passwords, provider secrets, keys, signing files and restricted assets from public share. Verify actual Git history and permissions before visibility change. Use only authorized or synthetic datasets and original assets.

References: [OWASP ASVS](https://asvs.owasp.org/), [OWASP MASVS](https://mas.owasp.org/), [OWASP File Upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
