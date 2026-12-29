# Task: Append-Only Audit Logging

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 13 — Security, Audit Logging, and Compliance  
**Task ID:** T-89  
**Task Name:** Append-Only Audit Logging  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/governance/audit-logging.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-89` |
| Task Name | Append-Only Audit Logging |
| Milestone | 13 — Security, Audit Logging, and Compliance |
| Layer | Backend (Shared Audit Service + Read-Only Query API) |
| Folder | `backend/src/features/audit/` |
| Primary Tables | `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04` and `T-13` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §19.1, §26) |

---

## 2. Objective

Provide the **append-only, tamper-resistant audit logging service** (`recordAuditLog`) and **privileged read-only audit log query API** (`GET /api/admin/audit-logs`, `GET /api/admin/audit-logs/:auditLogId`) capturing `actor_user_id`, `target_user_id`, `action`, `entity_type`, `entity_id`, non-sensitive `details`, `ip_address`, and `created_at` for all critical marketplace events:

- Role & permission assignments/revocations (`T-79`, `T-80`),
- Seller/product/video/review approvals & rejections (`T-19`, `T-25`, `T-35`, `T-74`),
- Appeal submissions & resolutions (`T-59`, `T-60`),
- Escrow releases, payouts, holds, refunds, and reconciliation runs (`T-58`, `T-61`, `T-62`),
- Chat moderation & account sanctions (`T-68`, `T-69`),
- Owner emergency overrides, Super Admin lifecycle, succession, recovery, and system setting changes (`T-77`, `T-78`, `T-82`).

**Hard prohibitions:**

- **Never** allow `UPDATE`, `DELETE`, or `TRUNCATE` on `audit_logs` (enforced by PostgreSQL trigger + revoked privileges from the application DB role).
- **Never** expose `POST`/`PUT`/`PATCH`/`DELETE` HTTP endpoints for `audit_logs`.
- **Never** log plaintext passwords, OTPs, reset tokens, JWTs, Telebirr secrets, or private storage URLs in `details`.
- **Never** allow `customer`, `seller`, or an `admin` lacking `view_audit_logs` to read `audit_logs` (`403 Forbidden`).

---

## 3. API Endpoints & Internal Service

### 3.1 Internal Service (`auditLog.service.js`)
- `recordAuditLog(client, { actorUserId, action, targetUserId, entityType, entityId, details, ipAddress })`: Executes inside the caller's DB transaction (`client`), strips any forbidden secret keys from `details`, and inserts into `audit_logs`.

### 3.2 HTTP Endpoints (Strictly Read-Only)

| # | Method | Path | Access | Allowed Roles / Permissions |
|---|---|---|---|---|
| 3.1 | `GET` | `/api/admin/audit-logs` | Privileged (read) | `owner`, `super_admin`, `admin` with `view_audit_logs` |
| 3.2 | `GET` | `/api/admin/audit-logs/:auditLogId` | Privileged (read) | `owner`, `super_admin`, `admin` with `view_audit_logs` |

**Query parameters (`GET /api/admin/audit-logs`):** `actorUserId`, `targetUserId`, `action`, `entityType`, `entityId`, `from`, `to`, `page` (`1`), `limit` (`20`, max `100`). Ordered by `created_at DESC, audit_log_id DESC`.

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "auditLogId": 912,
        "actorUserId": 1,
        "action": "super_admin.appointed",
        "targetUserId": 5,
        "entityType": "user",
        "entityId": 5,
        "details": { "reason": "Regional operations lead." },
        "ipAddress": "196.188.0.10",
        "createdAt": "2026-01-10T14:00:00Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}
```

---

## 4. Backend File Structure

```text
backend/src/features/audit/
├── controllers/
│   └── auditLog.controller.js
├── routes/
│   └── auditLog.routes.js
├── services/
│   └── auditLog.service.js
├── models/
│   └── auditLog.model.js
└── validators/
    └── auditLog.validation.js
```

---

## 5. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `recordAuditLog` called inside committed vs. rolled-back transaction | Committed: row saved; Rolled back: zero orphan audit rows. |
| 2 | Secret-key sanitization (`password`, `otp`, `token`, `secret`) in `details` | Stripped/redacted before DB insert. |
| 3 | Attempt `UPDATE` / `DELETE` / `TRUNCATE` on `audit_logs` | Blocked by PostgreSQL trigger / role permissions. |
| 4 | `GET /api/admin/audit-logs` by `owner`, `super_admin`, `admin` (`view_audit_logs`) | `200 OK` with filtered results. |
| 5 | `customer`, `seller`, or `admin` without `view_audit_logs` | `403 Forbidden`. |

---

## 6. Acceptance Criteria

- [ ] `audit_logs` is strictly append-only at DB and API layers (`UPDATE`/`DELETE`/`TRUNCATE` blocked).
- [ ] `recordAuditLog` runs inside caller transactions and sanitizes sensitive keys.
- [ ] `GET /api/admin/audit-logs` & `/:auditLogId` enforce `owner`, `super_admin`, and `admin` (`view_audit_logs`).
- [ ] All Vitest and Supertest tests in §5 pass.

---

## 7. Dependencies & Out of Scope

**Previous:** `T-01`–`T-04`, `T-13`. **Consumed by:** `T-19`, `T-25`, `T-35`, `T-59`–`T-62`, `T-68`–`T-69`, `T-74`, `T-77`–`T-80`, `T-82`, `T-93`.  
**Out of scope:** Audit Log Viewer UI (`T-93`), application error monitoring (`T-92`).

---

## 8. Git Workflow & Completion

```bash
git checkout -b feature/T-89-append-only-audit-logging
```
**Task ID:** `T-89` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
