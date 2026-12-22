# Environment and Deployment Configuration — T-05

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation and Architecture  
**Task ID:** T-05  
**Task Name:** Environment and Deployment Configuration  
**Version:** 1.0  
**Status:** Finalized Planning Specification — Ready for Implementation After T-01
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Purpose and Authority

T-05 configures development, staging, and production environments without
changing approved application behavior. It makes environment variables,
database credentials, secret injection, CORS, HTTPS, trusted proxies,
database startup behavior, migrations, and deployment procedures explicit.

The source of truth is the
[Master Task List](../../../MASTER_TASK_LIST.md), this document, and T-01.
T-05 must not implement authentication, RBAC, marketplace workflows,
provider-specific business behavior, or database migrations.

## 2. Ownership and Scope

T-05 owns:

- Environment-specific configuration for development, staging, and production.
- Environment variable documentation and safe example files.
- Secret delivery and secret-manager or deployment-platform integration design.
- Staging and production CORS allowlists.
- HTTPS and reverse-proxy deployment settings.
- Environment-specific startup and shutdown documentation.
- Database and migration execution procedures.
- Backup, rollback, monitoring, and deployment handover configuration.
- Environment isolation and production migration approval controls.

T-05 does not own:

- Centralized runtime configuration implementation, which belongs to T-01.
- API response conventions, request validation, or logging middleware, which
  belong to T-04.
- Database schema creation, migrations, and seed data, except executing
  reviewed T-02/T-03 changes through the approved T-01 process.
- Authentication, authorization, password, or provider business logic.
- Provider selection or account setup where provider contracts are not approved.

## 3. Environment Model

The application must support exactly these environment values:

- `development`
- `staging`
- `production`

`NODE_ENV` is required for both API and worker processes. The application must
fail startup rather than guessing an environment or silently using production
or development defaults.

| Environment | Purpose | Database rule | Migration rule |
|---|---|---|---|
| Development | Local implementation and testing | Isolated local database | Developer-run migrations and seeds |
| Staging | Pre-production verification | Separate staging database and credentials | Reviewed migrations only |
| Production | Live service | Separate production database and credentials | Manual backup, review, approval, execution, and audit |

Development, staging, and production database names and credentials must be
separate. Tests must never connect to staging or production databases.
Development sample data must remain out of staging and production seeds.

## 4. Configuration Contract

T-01's centralized configuration module remains the only application
configuration entry point. T-05 supplies environment values and deployment
integration, but does not bypass validation or access configuration directly
from feature modules.

Required T-01 variables:

| Variable | Requirement |
|---|---|
| `NODE_ENV` | Required; development, staging, or production |
| `PORT` | Required or a development default of `5000` |
| `DB_HOST` | Required |
| `DB_PORT` | Required or approved default `5432` |
| `DB_NAME` | Required and environment-specific |
| `DB_USER` | Required |
| `DB_PASSWORD` | Required secret |
| `DB_POOL_MAX` | Positive integer; implementation-recommended and documented |
| `DB_POOL_IDLE_TIMEOUT_MS` | Positive integer; implementation-recommended and documented |
| `DB_POOL_CONNECTION_TIMEOUT_MS` | Positive integer; implementation-recommended and documented |
| `CORS_ALLOWED_ORIGINS` | Explicit environment-specific origin allowlist |
| `LOG_LEVEL` | `info` outside development; development may use `debug` |
| `RATE_LIMIT_WINDOW_MS` | Approved `60000` |
| `RATE_LIMIT_MAX` | Approved `100` |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Approved `60000` |
| `AUTH_RATE_LIMIT_MAX` | Approved `10` |
| `ADMIN_AUTH_RATE_LIMIT_MAX` | Approved `5` |
| `SUPER_ADMIN_AUTH_RATE_LIMIT_MAX` | Approved `5` |
| `TRUST_PROXY` | Explicit proxy allowlist or no proxy trust |
| `REQUEST_BODY_LIMIT` | Implementation-recommended secure positive value |

Additional future authentication variables, such as `JWT_SECRET`, may become
required when their owning task starts. T-05 must ensure they are treated as
secrets and must not require or invent them before the authentication task
defines their contract.

All numeric values must be positive integers within implementation-defined
safe limits. Strings that control security behavior must be allowlisted or
validated before startup.

## 5. Safe Environment Files

The repository must include:

- `.env.example` or equivalent documentation listing every required variable.
- No real credentials, tokens, passwords, database URLs with secrets, or
  provider secrets in committed example files.
- `.gitignore` rules for local `.env*` files except reviewed non-secret
  templates.
- Separate environment templates or deployment configuration for development,
  staging, and production.
- Documentation explaining that frontend values are browser-visible and must
  never contain backend secrets.

Environment files must not be the production secret store where a deployment
platform provides secret injection. Local development may use dotenv, staging
and production must use controlled secret injection or a secret manager.

## 6. Secret Injection

Database and application secrets must be:

- Stored outside source control.
- Injected through environment variables or an approved secret manager.
- Available to both the API and worker when required.
- Rotatable without changing source code.
- Masked in deployment logs and CI output.
- Redacted from application logs and API responses.
- Assigned least-privilege database identities.

At minimum, protected values include:

- `DB_PASSWORD`
- `JWT_SECRET` and future authentication secrets
- Refresh-token signing secrets
- Payment-provider credentials
- Webhook verification secrets
- SMS/email delivery credentials
- Storage signing credentials
- Any environment-specific encryption or re-authentication secret

T-05 must not commit secrets or document real secret values. It must document
secret provisioning, rotation ownership, and removal from build artifacts.

## 7. CORS

CORS must use `CORS_ALLOWED_ORIGINS` and an explicit origin allowlist.

Requirements:

- Development may use approved local frontend origins.
- Staging must use only approved staging frontend origins.
- Production must use only approved production frontend origins.
- Wildcard origins are forbidden in staging and production.
- Configured values must be valid HTTP or HTTPS origins.
- Origin values must not contain paths, credentials, wildcards, or query strings.
- The application must reject unapproved origins.
- Actual production domain values must remain configurable until owner-approved
  domains are available.
- Frontend and backend deployment domains must not be guessed or hardcoded.

Preflight behavior must use the project's approved HTTP response conventions.
CORS configuration must not expose backend credentials or enable unrestricted
cross-origin mutation.

## 8. Reverse Proxy and HTTPS

Production traffic must use HTTPS. HTTPS enforcement must be enabled by
deployment configuration and/or application middleware; it must not be a
commented-only or development-only requirement.

Trusted proxy configuration must be explicit:

- `TRUST_PROXY` must not default to unrestricted `trust proxy = true`.
- Trust only configured proxy addresses or approved proxy ranges.
- Trust forwarded information only from verified infrastructure proxies.
- Do not trust client-supplied forwarding headers when no trusted proxy is
  configured.
- Document which headers are trusted and the network boundary that supplies
  them.
- Client IP identification for rate limiting must use the T-01 trusted proxy
  strategy and must not be bypassable through arbitrary forwarding headers.

T-05 must document deployment platform proxy behavior and the production
requirements needed to enable proxy trust. Coding recommendations for proxy
configuration and pool/request settings are implementation recommendations,
not Owner-approved defaults.

## 9. Database Configuration

The API and worker must use T-01's centralized database module and validated
database variables. T-05 must not create separate database pools or bypass the
shared application pool.

Database deployment requirements:

- Use one environment-specific PostgreSQL database per environment.
- Use least-privilege application credentials.
- Restrict network access to approved application and worker hosts.
- Use TLS or the approved PostgreSQL connection policy where supported.
- Configure pool values only through validated environment variables.
- Document why each recommended pool maximum, idle timeout, and connection
  acquisition timeout is suitable for the deployment size.
- Ensure API and worker startup failures are non-zero and not ready.
- Never place database credentials in URL examples that are committed to source
  control.

The pool configuration must support both processes while respecting PostgreSQL
connection limits and deployment resource limits.

## 10. Deployment Entrypoints

The deployment configuration must invoke separate T-01 entrypoints:

- One command or process definition for the API.
- One command or process definition for the worker.
- One documented migration command for explicit maintenance execution.
- One documented seed command that is independent of application startup.

The API and worker must start independently. Deployment orchestration must not
implicitly start the worker as part of the API entrypoint, or start the HTTP
listener as part of the worker entrypoint.

Every process must:

- Load and validate configuration once at startup.
- Fail safely on missing configuration or required dependency failure.
- Log startup failure without secrets.
- Handle `SIGTERM` and `SIGINT` idempotently.
- Be marked ready only after required startup dependencies succeed.

## 11. Migration and Seed Procedures

No migration or seed operation may run automatically during API or worker
startup.

For each development, staging, and production deployment:

1. Use `node-pg-migrate` and the reviewed migration set.
2. Review pending migrations and down-operation limitations.
3. Confirm the target database and environment.
4. In staging, apply and test the migration and rollback/recovery procedure.
5. In production, obtain explicit human approval before execution.
6. Before production migration, confirm a suitable backup or recovery point.
7. Record migration execution, actor, time, and result.
8. Apply only explicitly approved forward migrations or documented corrective
   migrations.
9. Do not silently reverse a migration that could lose data.
10. Require explicit human approval for rollback or restoration.

Seed operations must be separate from migrations and application startup.
Development-only sample data must never run in staging or production.
T-02/T-03 repeatable seeds must be run only through explicit commands.

## 12. Deployment Readiness

Before staging or production deployment:

- Validate required environment variables in a clean process.
- Verify database connectivity with the shared pool.
- Verify `/health/live` and `/health/ready` contracts.
- Verify CORS against an approved origin list.
- Verify HTTPS and proxy behavior.
- Verify API and worker processes stop independently.
- Verify logs contain no secrets or sensitive request bodies.
- Verify the deployment's database credentials have least privilege.
- Run the isolated test suite; never use staging or production for tests.
- Confirm migration review and backup procedures.
- Confirm monitoring, alerting, and recovery owners.

Production deployment must not proceed without explicit environment-owner
approval and a recorded deployment result.

## 13. Backup and Recovery

T-05 must document but must not assume an infrastructure provider.

Requirements:

- Define backup schedule, retention, ownership, and encryption.
- Test restoration before production release.
- Define recovery point and recovery time objectives from the project baseline.
- Document database restoration and forward-correction procedures.
- Require manual approval before production rollback or restoration.
- Record rollback/recovery actions and outcomes.
- Never use an automatic migration rollback as a production recovery strategy
  when data loss or historical mutation could occur.

## 14. Logging and Observability

Deployment must collect:

- API startup, shutdown, readiness, and health results.
- Worker startup, shutdown, job start, completion, failure, and retry events.
- Deployment and migration execution records.
- Security events defined by later authentication and governance tasks.
- Safe database and dependency availability metrics.

Requirements:

- Set `LOG_LEVEL` appropriately for the environment.
- Do not write secrets or sensitive request bodies to logs.
- Protect logs containing actor identifiers and audit-related information.
- Retain only the data needed for operational and security purposes.
- Do not expose internal logs or credentials through API responses.

Monitoring must alert on process readiness loss, database unavailability,
worker failure, and repeated security or dependency failures.

## 15. Testing Requirements

Use the T-01 isolated test database and test infrastructure.

Tests must cover:

- Missing required variables prevent startup.
- Invalid numeric values and `NODE_ENV` values are rejected.
- Invalid CORS origins and wildcard staging/production origins are rejected.
- Development, staging, and production names cannot collide unexpectedly.
- API and worker load the same centralized configuration.
- API and worker entrypoints remain independent.
- API and worker handle shutdown signals idempotently.
- Ready state is withheld on startup dependency failure.
- Test database configuration cannot target staging or production.
- No migration or seed runs at API/worker startup.
- Secret values are absent from startup output and logs.
- Health endpoints preserve T-01 response contracts.
- Request-body and reverse-proxy behavior is validated using isolated tests.

No deployment test may connect to or alter real staging or production systems.

## 16. Acceptance Criteria

T-05 is complete when:

- [ ] Development, staging, and production environment models are documented.
- [ ] Required environment variables are listed in a safe template.
- [ ] Secrets are injected outside source control and absent from logs.
- [ ] CORS is explicitly allowlisted per environment.
- [ ] No production frontend domains or provider credentials are invented.
- [ ] HTTPS and trusted reverse-proxy requirements are documented.
- [ ] Database pool and timeout recommendations are documented and justified.
- [ ] API and worker entrypoints remain independent.
- [ ] Migration and seed startup behavior is explicitly disabled.
- [ ] Production migration execution requires manual human approval.
- [ ] Production rollback/restoration requires manual approval.
- [ ] Staging and production credentials are isolated from test databases.
- [ ] Deployment, backup, recovery, logging, and handover procedures exist.
- [ ] Startup and environment configuration tests pass.
- [ ] Minimum 80% statement, branch, function, and line coverage remains met.

## 17. Completion Status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-01 is implemented and test-ready.
Database migration execution also requires reviewed T-02 and, where applicable,
T-03 changes.
