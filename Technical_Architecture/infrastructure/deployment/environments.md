# Task: Deployment Environments

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 15 — Testing, Deployment, and Production Handover  
**Task ID:** T-104  
**Task Name:** Deployment Environments  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/infrastructure/deployment/environments.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-104` |
| Task Name | Deployment Environments |
| Milestone | 15 — Testing, Deployment, and Production Handover |
| Layer | Infrastructure / CI-CD & Runtime Provisioning |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`, `T-02`, `T-05`, and `T-88` are ready |

---

## 2. Objective

Configure **isolated `development`, `staging`, and `production` environments** (`NFR-12`) with controlled database migrations, separate API + `pg-boss` worker processes, and safe rollback procedures:

1. **Strict Environment Isolation:** Separate PostgreSQL databases, object storage buckets (`T-91`), Telebirr sandbox vs. production credentials (`T-45`), CORS allowlists, and JWT/session secrets injected via secret manager/environment variables (`T-05`) — never committed to VCS.
2. **Separate Process Topology (`T-01`):** Run the Express API server and the `pg-boss` background worker (`src/worker.js`) as independent managed processes with graceful `SIGTERM`/`SIGINT` shutdown and `/health/live` + `/health/ready` probes.
3. **Controlled Migrations (`T-01` §1):** Never run migrations automatically on app startup. Require backup verification (`T-103`) and explicit deployment-pipeline approval before running `node-pg-migrate` against staging or production, with documented forward-fix/rollback procedures.
4. **TLS & Reverse Proxy:** Enforce HTTPS (`T-88`), trusted reverse-proxy headers, and zero-downtime rolling deployment with health-check gating.

---

## 3. Acceptance Criteria & Completion

- [ ] Isolated `development`, `staging`, and `production` environments provisioned with separate DBs, buckets, and secrets.
- [ ] Both API and `pg-boss` worker processes run reliably with `/health/live` and `/health/ready` checks.
- [ ] Controlled migration and rollback runbooks are documented and verified on `staging`.
- [ ] Production HTTPS, CORS, and secret injection are verified.

**Task ID:** `T-104` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
