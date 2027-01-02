# Ethiopian Cultural Marketplace — Backend (`T-01` Foundation)

Node.js (CommonJS), Express 5, PostgreSQL (`pg` shared pool), `pg-boss` worker, `node-pg-migrate`, Vitest, and Supertest.

## Commands

| Command | Purpose |
|---|---|
| `npm run start:api` | Start the HTTP API process (`src/server.js`) |
| `npm run start:worker` | Start the separate `pg-boss` background worker (`src/worker.js`) |
| `npm run dev:api` | Start API with file watching |
| `npm run dev:worker` | Start worker with file watching |
| `npm run migrate:up` | Run `node-pg-migrate` migrations using `migrate.config.js` (requires manual approval in production) |
| `npm run migrate:down` | Roll back migration (requires manual approval in production) |
| `npm run migrate:create -- <name>` | Create a new migration file in `migrations/` |
| `npm test` | Run Vitest unit and Supertest tests |
| `npm run test:coverage` | Run tests with V8 coverage (minimum 80% target) |

## Environment Configuration

Copy `.env.example` to `.env` for local development (or `.env.test.example` to `.env.test` for isolated test database runs). All required variables are validated once at startup (`src/config/env.js`); invalid configuration or unreachable PostgreSQL prevents readiness and exits with non-zero status.

| Variable | Required | Default / Notes |
|---|---|---|
| `NODE_ENV` | Yes | `development`, `staging`, `production`, or `test` |
| `PORT` | No | `5000` (`1`–`65535`) |
| `LOG_LEVEL` | No | `debug` in `development`, `info` elsewhere (`error`, `warn`, `info`, `debug`) |
| `DB_HOST` | Yes | PostgreSQL host |
| `DB_PORT` | No | `5432` |
| `DB_NAME` | Yes | Environment-specific database name (use an isolated `*_test` DB for tests) |
| `DB_USER` | Yes | Database username |
| `DB_PASSWORD` | Yes | Database password (secret; never logged) |
| `JWT_SECRET` | No | Reserved for future authentication tasks (`T-10`+); not required by `T-01` |
| `DB_POOL_MAX` | No | `20` (recommended default) |
| `DB_POOL_IDLE_TIMEOUT_MS` | No | `30000` (recommended default) |
| `DB_POOL_CONNECTION_TIMEOUT_MS` | No | `5000` (recommended default) |
| `CORS_ALLOWED_ORIGINS` | Staging/Prod | Comma-separated HTTP/HTTPS origins; `*` is prohibited |
| `RATE_LIMIT_WINDOW_MS` | No | `60000` (1 minute) |
| `RATE_LIMIT_MAX` | No | `100` (general API limit) |
| `AUTH_RATE_LIMIT_WINDOW_MS` | No | `60000` (1 minute) |
| `AUTH_RATE_LIMIT_MAX` | No | `10` (regular-user login limit, keyed by `account + IP`) |
| `ADMIN_AUTH_RATE_LIMIT_MAX` | No | `5` (admin login limit, keyed by `account + IP`) |
| `SUPER_ADMIN_AUTH_RATE_LIMIT_MAX` | No | `5` (super-admin login limit, keyed by `account + IP`) |
| `TRUST_PROXY` | No | `false` (explicit proxy IPs/subnets or hop count `1`–`5`; `true` is prohibited) |
| `REQUEST_BODY_LIMIT` | No | `100kb` (recommended default for JSON/URL-encoded API bodies; oversized returns `413`) |
| `API_SHUTDOWN_TIMEOUT_MS` | No | `8000` (graceful HTTP drain timeout on `SIGTERM`/`SIGINT` before forcing close/exit) |
| `WORKER_SHUTDOWN_TIMEOUT_MS` | No | `10000` (graceful `pg-boss` drain timeout on `SIGTERM`/`SIGINT`) |

### Recommended Defaults & Reasoning

1. **Database Pool (`DB_POOL_MAX=20`, `DB_POOL_IDLE_TIMEOUT_MS=30000`, `DB_POOL_CONNECTION_TIMEOUT_MS=5000`):**
   - `20` connections per process keeps total connections well within PostgreSQL's default `max_connections = 100` when running separate API + worker processes.
   - `30s` idle timeout releases unused connections cleanly; `5s` connection timeout prevents hung requests when PostgreSQL is overloaded.
2. **Request Body Limit (`REQUEST_BODY_LIMIT=100kb`):**
   - Sufficient for JSON/form API payloads while protecting against memory-exhaustion payloads (`413 Payload Too Large`). File/video uploads are handled separately (`T-91`).
3. **Reverse Proxy (`TRUST_PROXY=false` by default):**
   - Unrestricted `trust proxy = true` is prohibited so clients cannot spoof `X-Forwarded-For` to bypass rate limits. Configure explicit proxy IPs/subnets or hop count (`1`–`5`) only behind a verified reverse proxy (e.g., Nginx/ALB) in staging/production.

## Health Checks & Graceful Shutdown

- `GET /health/live`: Returns `200` when the API process is running (no DB query), or `503` during shutdown.
- `GET /health/ready`: Queries PostgreSQL (`SELECT 1`) via the shared pool; returns `200` when healthy or `503` when unavailable.
- Both `server.js` and `worker.js` handle `SIGTERM` and `SIGINT` idempotently: stopping new work, allowing in-flight requests/jobs to finish (`API_SHUTDOWN_TIMEOUT_MS`, default `8000` ms, force-closing connections and exiting with code `1` on timeout; `WORKER_SHUTDOWN_TIMEOUT_MS`, default `10000` ms), stopping `pg-boss`, and closing the shared PostgreSQL pool.

## Ethiopian Location Seed Source Policy

- Initial country/location seed data covers **Ethiopia only**, kept separate from migrations (`T-03`).
- Recommended authoritative source: **CSA (Central Statistical Agency of Ethiopia) / OCHA Common Operational Dataset (COD-AB)** for Ethiopia administrative boundaries (Regions, Zones, Woredas). License/usage terms (CC-BY / OCHA COD) and exact dataset version must be recorded alongside the `T-03` seed script.

## Production Migration & Rollback Policy

- **Never** run migrations or seeds automatically at application startup.
- Production migrations require manual review, a verified backup/recovery point, and explicit human approval before running `node-pg-migrate`.
- Production rollbacks require manual review and approval; prefer forward-fix migrations over destructive `down` scripts when data loss could occur.
