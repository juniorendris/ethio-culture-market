# Task: Privileged Monitoring

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 13 — Security, Audit Logging, and Compliance  
**Task ID:** T-92  
**Task Name:** Privileged Monitoring  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/infrastructure/monitoring/monitoring.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-92` |
| Task Name | Privileged Monitoring |
| Milestone | 13 — Security, Audit Logging, and Compliance |
| Layer | Infrastructure / Backend Observability & Alerting |
| Folder | `backend/src/features/monitoring/` |
| Primary Tables | `audit_logs` (read-only), `notifications` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`, `T-04`, `T-05`, `T-13`, `T-70`, `T-88`, and `T-89` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §19.1–19.2) |

---

## 2. Objective

Implement **security-event, application-error, and critical privileged-operation monitoring** while strictly protecting `audit_logs` from tampering or unauthorized access:

1. **Structured security & error telemetry:** Capture HTTP `5xx` errors, unhandled exceptions, `pg-boss` worker failures, payment/escrow reconciliation discrepancies (`T-58`, `T-61`), refresh-token reuse (`T-88`), and repeated auth lockouts (`429`) with correlation/request IDs and zero secret leakage.
2. **Critical privileged operation alerts:** Emit immediate alerts (via `T-70` `notifications` + external ops webhook/alert sink configured in `T-05`) on:
   - Ledger integrity/reconciliation discrepancies (`T-58`, `T-61`),
   - Refresh-token reuse or `audit_logs` tamper attempts,
   - Owner emergency overrides, succession/recovery events, and Super Admin lifecycle changes (`T-77`, `T-78`).
3. **Privileged monitoring summary API (`GET /api/owner/monitoring/health-events`):** Allow `owner` and `super_admin` (read-only) to inspect recent operational error/security alert summaries without granting any mutation access to `audit_logs`.

**Hard prohibitions:**

- **Never** log passwords, OTPs, reset tokens, JWTs, or Telebirr credentials in error/monitoring payloads.
- **Never** allow monitoring endpoints or error handlers to modify or delete `audit_logs`.
- **Never** expose monitoring endpoints to `customer`, `seller`, or unpermitted `admin` (`403 Forbidden`).

---

## 3. API Endpoint & Internal Alerting Hook

- **Internal hook (`monitoringService.emitSecurityAlert({ severity, eventType, message, metadata })`):** Logs structured redacted JSON and dispatches ops alerts / `notifications` to `owner` & `super_admin` on `critical` events.
- **Read-only endpoint (`GET /api/governance/monitoring/events`):** Accessible to `owner` and `super_admin` only; returns recent aggregated error rates, worker job health, and security alert summaries (`200 OK`).

---

## 4. Testing Requirements & Acceptance Criteria

- [ ] Redacts secrets/PII from all error and security-event payloads.
- [ ] Emits alerts on `T-61` reconciliation discrepancies, `T-88` token reuse, and `T-77`/`T-78` governance events.
- [ ] `GET /api/governance/monitoring/events` enforces `owner`/`super_admin` (`403` for others).
- [ ] `audit_logs` remains strictly immutable.
- [ ] All Vitest and Supertest tests pass.

---

## 5. Dependencies & Out of Scope

**Previous:** `T-01`, `T-04`, `T-05`, `T-13`, `T-70`, `T-88`, `T-89`.  
**Consuming tasks:** `T-58`, `T-61`, `T-62`, `T-77`, `T-88`, `T-105`.  
**Out of scope:** Audit Log Viewer UI (`T-93`), performance/load testing (`T-105`).

---

## 6. Git Workflow & Completion

```bash
git checkout -b feature/T-92-privileged-monitoring
```
**Task ID:** `T-92` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
