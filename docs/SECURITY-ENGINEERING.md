# Security and privacy engineering

Plan controls during M1/M2, implement with each feature, test and document final evidence.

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
