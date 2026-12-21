# Backend Project Foundation — T-01

**Project:** Ethiopian Cultural Marketplace<br>
**Milestone:** 1 — Project Foundation and Architecture<br>
**Task ID:** T-01<br>
**Task Name:** Backend Project Foundation<br>
**Version:** 1.4<br>
**Status:** Finalized Planning Specification — Ready for Implementation

## 1. Approved Decisions and Configuration

### Technology stack

All previously approved technologies remain unchanged:

- Node.js 24 LTS
- Express.js 5
- PostgreSQL 18
- `pg` with a shared connection pool
- npm
- `node-pg-migrate`
- Vitest
- Supertest
- dotenv
- CommonJS
- Feature-based modular architecture
- `pg-boss` (PostgreSQL-backed job queue) running in a separate worker process started from the same codebase

No ORM is permitted. Dependency versions must be compatible and locked in `package-lock.json`.

### Application and worker processes

The backend must provide two independently startable processes from the same codebase:

1. The HTTP API process.
2. The background worker process using `pg-boss` and PostgreSQL.

Requirements:

- Provide separate, documented npm commands or equivalent entry points for starting the API and worker.
- Starting the API must not implicitly start or fork the worker, and starting the worker must not start the HTTP listener.
- Both processes must load the same centralized, validated configuration and use the shared database module. Each process must use one shared application pool for feature-module queries; feature modules must not create additional pools. Any connections managed internally by `pg-boss` must use the same validated database configuration.
- The worker must initialize and stop `pg-boss` as part of its lifecycle and support handlers for reservation expiry, payment reconciliation, payout eligibility and notification delivery. Feature-specific job behavior and scheduling belong to their corresponding marketplace tasks.
- Invalid configuration or failure to establish required startup dependencies must prevent that process from reporting itself as ready. Startup failures must be logged without exposing secrets and must result in a non-zero process exit.
- On `SIGTERM` and `SIGINT`, the API must stop accepting new requests and allow in-flight requests to finish before closing its database pool. The worker must stop accepting new jobs, allow active jobs to finish within a documented shutdown limit, then stop `pg-boss` and close its database pool.
- Shutdown handling must be idempotent when multiple shutdown signals arrive, must not leave the process reporting readiness, and must log failures without exposing credentials or sensitive data.

### Environment configuration

The following configuration decisions replace the corresponding proposed values in version 1.2.

| Variable | Purpose | Default or decision |
|---|---|---|
| `NODE_ENV` | Application environment | Required: development, staging or production |
| `PORT` | HTTP port | 5000 in development |
| `DB_HOST` | Database host | Required |
| `DB_PORT` | Database port | 5432 |
| `DB_NAME` | Database name | Required and environment-specific |
| `DB_USER` | Database username | Required |
| `DB_PASSWORD` | Database password | Required; secret |
| `JWT_SECRET` | Future authentication secret | Not required by T-01 |
| `DB_POOL_MAX` | Maximum pool connections | Coding agent recommends a suitable default |
| `DB_POOL_IDLE_TIMEOUT_MS` | Idle connection timeout | Coding agent recommends a suitable default |
| `DB_POOL_CONNECTION_TIMEOUT_MS` | Connection timeout | Coding agent recommends a suitable default |
| `CORS_ALLOWED_ORIGINS` | Approved frontend origins | Explicit allowlist |
| `LOG_LEVEL` | Logging threshold | `info` outside development; `debug` may be used in development |
| `RATE_LIMIT_WINDOW_MS` | General API rate-limit window | 60000 |
| `RATE_LIMIT_MAX` | General API request limit | 100 |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Login rate-limit window | 60000 |
| `AUTH_RATE_LIMIT_MAX` | Regular-user login limit | 10 |
| `ADMIN_AUTH_RATE_LIMIT_MAX` | Admin login limit | 5 |
| `SUPER_ADMIN_AUTH_RATE_LIMIT_MAX` | Super admin login limit | 5 |
| `TRUST_PROXY` | Trusted reverse-proxy configuration | Coding agent recommends a secure explicit configuration |
| `REQUEST_BODY_LIMIT` | Maximum ordinary API request body | Coding agent recommends a secure default |

All numeric configuration values must be validated as positive integers within appropriate limits.

Configuration must be loaded and validated once at startup. Secrets must never be logged or returned in API responses.

The coding agent must document the reasoning behind recommended database pool settings, timeout values, request-body limits and reverse-proxy configuration. These values must not be silently invented or treated as user-approved decisions.

### CORS configuration

Only approved frontend websites may communicate with the backend through browser-based requests.

Requirements:

- Use `CORS_ALLOWED_ORIGINS` to configure allowed origins.
- Support separate origin lists for development, staging and production.
- Do not use unrestricted wildcard origins in staging or production.
- Reject unapproved browser origins.
- Validate configured origins as valid HTTP or HTTPS origins.
- Do not invent production frontend URLs.
- Leave actual frontend domain values configurable until the approved domains are available.

### API rate limits

The following limits are explicitly approved.

| API category | Maximum requests or attempts | Window |
|---|---:|---|
| General API | 100 | 1 minute |
| Regular-user login | 10 | 1 minute |
| Admin login | 5 | 1 minute |
| Super admin login | 5 | 1 minute |

Additional requirements:

- General API limits must not replace or override the stricter login limits.
- Authentication-specific rate limiting must be applied to the appropriate login endpoints when authentication is implemented.
- Admin and super admin login endpoints must use their respective stricter limits.
- The rate limiter must identify clients using a secure, documented strategy.
- If the application uses trusted reverse proxies, client IP identification must use only verified proxy information.
- Rate limiting must not be bypassable by arbitrary client-supplied forwarding headers.
- Rate-limit responses must use appropriate HTTP 429 status codes.
- Do not implement login or authentication business logic in T-01.
- T-01 must establish the configuration and reusable middleware foundation. Authentication-specific endpoint integration belongs to the authentication tasks.

### Request-body size limits

The coding agent must recommend a secure default for JSON and URL-encoded API requests.

Requirements:

- Document the selected limit and its reasoning.
- Reject oversized requests with HTTP 413.
- Do not silently accept unlimited request bodies.
- Treat file and image uploads separately from ordinary API requests.
- Do not assume ordinary JSON request limits are appropriate for future media uploads.

### Reverse-proxy configuration

The coding agent must recommend a secure configuration appropriate for the deployment environment.

Requirements:

- Do not enable unrestricted `trust proxy = true`.
- Trust only explicitly configured proxy addresses or approved proxy ranges.
- Document which forwarded headers are trusted and why.
- Do not trust client-supplied forwarding headers without a verified trusted proxy.
- Keep proxy configuration disabled or appropriately restricted when no trusted proxy is configured.
- Document the production deployment requirements before enabling proxy trust.

### Database pool and timeout settings

The coding agent must recommend production-appropriate defaults for:

- Maximum shared database connections.
- Idle connection timeout.
- Connection acquisition timeout.

The recommendation must consider the expected application workload, deployment resources and PostgreSQL connection limits.

The selected values must be configurable through environment variables and documented in the README.

One shared pool must be used across all feature modules. Individual feature modules must not create independent pools.

### Country and location seed data

The marketplace's initial country and location seed data must cover **Ethiopia only**.

Requirements:

- Use a reliable and documented source for Ethiopian administrative and location data.
- The coding agent must identify the selected source and explain its reliability and limitations.
- Record the source and any applicable license or usage restrictions.
- Do not silently invent administrative divisions or location records.
- Keep the seed data separate from database migrations.
- Make the seed process repeatable and safe.
- Do not automatically insert development sample data into staging or production.

### Production database migrations

Production migrations require manual human approval before execution.

Requirements:

1. Create migrations using `node-pg-migrate`.
2. Review pending migrations before production deployment.
3. Confirm that a suitable database backup or recovery point exists.
4. Obtain explicit approval before applying production migrations.
5. Apply migrations through a controlled deployment procedure.
6. Record migration execution results.
7. Never run migrations automatically during application startup.

### Production migration rollback and recovery

Production rollback requires manual approval and controlled recovery.

Requirements:

- Do not automatically reverse production migrations after an error.
- Review whether the migration is safely reversible.
- Confirm backup and recovery options before proceeding.
- Require explicit human approval before rollback or restoration.
- Document the recovery procedure for each production migration.
- Prefer a corrective forward migration when reversing a change could cause data loss or damage existing data.
- Record recovery actions and their outcomes.

## 2. Security Foundation

The previously approved security requirements remain in force:

1. Helmet.
2. Explicit CORS allowlisting.
3. Request-body size limits.
4. General API rate limiting.
5. Separate regular-user, admin and super admin login rate limits.
6. HTTP Parameter Pollution protection.
7. Parameterized SQL queries.
8. Input-validation utilities.
9. Security-event logging.
10. HTTPS enforcement in production.
11. Explicit trusted reverse-proxy configuration.
12. CSRF protection appropriate to the future authentication mechanism.
13. Login rate limits are keyed by account identifier plus client IP (not IP alone), because many users share carrier IP addresses; general API limits are keyed by authenticated user id when available, otherwise by IP.

Never log passwords, access tokens, cookies, secrets, database credentials or sensitive request bodies.

Authentication and authorization business logic remain outside T-01.

## 3. Database Health Checks

The previously approved health-check contracts remain unchanged.

**GET /health/live**

- Must confirm that the Node.js process is running.
- Must not query PostgreSQL.
- Must return HTTP 200 when the process is operational.

**GET /health/ready**

- Must verify PostgreSQL connectivity using the shared connection pool.
- Must return HTTP 200 when the database is available.
- Must return HTTP 503 when the database is unavailable.
- Must not expose database credentials or internal errors.

The exact JSON response contracts in version 1.2 remain mandatory.

## 4. Testing Requirements

The previously approved testing decisions remain unchanged:

- Vitest.
- Supertest.
- Unit testing.
- Integration testing.
- End-to-end HTTP testing.
- Isolated test database.
- Test fixtures and factories.
- CI automated testing.
- Coverage reporting.
- Minimum 80% coverage for statements, branches, functions and lines.

Testing must not use staging or production databases.

## 5. Seed Strategy

The previously approved seed groups remain:

1. Five approved user roles.
2. Role permissions and Admin permission catalog.
3. System settings.
4. Initial product categories.
5. Ethiopian country and location data.
6. Development-only sample data.

Seeds must remain separate from migrations and application startup.

Base role and permission seeds must be available before authentication implementation begins.

## 6. Migration and Authentication Dependency Sequence

The required sequence is:

```text
T-01 application and database foundation
    |
    v
Database migration implementation
    |
    v
Base role and permission seeds
    |
    v
Category, settings and Ethiopian location seeds
    |
    v
Authentication implementation
    |
    v
Marketplace feature development
```

T-01 establishes the foundation. It does not implement customer registration, login, verification, password recovery or role-based authorization.

## 7. Acceptance Criteria

T-01 is complete when the following foundation criteria are verified:

- [ ] The HTTP API and background worker have separate, documented start commands or entry points and run independently.
- [ ] The worker starts `pg-boss` against PostgreSQL and supports registration of jobs for reservation expiry, payment reconciliation, payout eligibility and notification delivery; feature-specific job behavior remains in its owning tasks.
- [ ] Both processes use centralized startup configuration that validates required values and numeric limits once at startup, and share one application database pool per process across feature modules.
- [ ] Required configuration is validated before either process starts serving work; invalid configuration or required dependency failures prevent readiness and produce a non-zero exit.
- [ ] The API and worker handle `SIGTERM` and `SIGINT` with the graceful shutdown sequence defined above.
- [ ] Shared middleware, centralized error handling, health checks and graceful shutdown are covered by automated tests.
- [ ] Setup, environment configuration, API start, worker start and shutdown behavior are documented in the README.

The following security, configuration and operational criteria must also be verified:

- [ ] General API rate limit is 100 requests per minute.
- [ ] Regular-user login limit is 10 attempts per minute.
- [ ] Admin login limit is 5 attempts per minute.
- [ ] Super admin login limit is 5 attempts per minute.
- [ ] Login limits are separate from the general API limit.
- [ ] CORS permits only explicitly approved frontend origins.
- [ ] Database pool and timeout defaults are documented and justified.
- [ ] Request-body limits are documented and enforced.
- [ ] Trusted reverse-proxy configuration is explicit and secure.
- [ ] Ethiopian location seed data has a documented source.
- [ ] Production migrations require manual approval.
- [ ] Production rollback and recovery require manual approval.
- [ ] No migration or seed operation runs automatically at application startup.
- [ ] Authentication business logic remains outside T-01.

## 8. Completion and Approval

**Task ID:** T-01  
**Task Name:** Backend Project Foundation
**Version:** 1.4

**Planning Status:** Finalized planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Review Status:** Pending implementation review.  
**Completion Status:** Ready for implementation.

## 9. Updated Project Decision Record

The following decisions are approved:

1. Feature-based backend architecture.
2. Node.js 24 LTS and Express.js 5.
3. PostgreSQL 18.
4. `pg` with a shared connection pool.
5. `dotenv` and centralized configuration.
6. Development, staging and production environments.
7. Centralized error handling.
8. README documentation.
9. Modular feature folders.
10. npm package management.
11. `node-pg-migrate` migration tooling.
12. Vitest and Supertest.
13. Minimum 80% test coverage for statements, branches, functions and lines.
14. Explicit migrations and separate seed execution.
15. Separate liveness and readiness health checks.
16. Security middleware foundation without authentication business logic.
17. General API limit of 100 requests per minute.
18. Regular-user login limit of 10 attempts per minute.
19. Admin login limit of 5 attempts per minute.
20. Super admin login limit of 5 attempts per minute.
21. Explicit frontend CORS allowlisting.
22. Ethiopia-only initial country and location seed data.
23. Coding-agent recommendations for pool settings, timeouts, request-body limits and trusted reverse-proxy configuration.
24. Manual approval for production migrations.
25. Manual approval for production rollback and recovery.

**Important:** T-01 remains a planning and implementation specification. The document does not claim that the backend has been implemented, tested or approved for production. Those activities must be completed and reviewed separately.