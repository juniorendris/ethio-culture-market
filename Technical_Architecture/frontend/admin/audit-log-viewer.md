# Task: Audit Log Viewer

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 13 — Security, Audit Logging, and Compliance  
**Task ID:** T-93  
**Task Name:** Audit Log Viewer  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/admin/audit-log-viewer.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-93` |
| Task Name | Audit Log Viewer |
| Milestone | 13 — Security, Audit Logging, and Compliance |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/admin/auditLog/` |
| Route | `/admin/audit-log` (shared with `/owner/audit-log` or `/super-admin/audit-log` alias if needed) |
| Backend APIs | `T-89` (`GET /api/admin/audit-logs`, `GET /api/admin/audit-logs/:auditLogId`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-15`, `T-16`, and `T-89` are implemented and test-ready |

---

## 2. Objective

Build the strictly **read-only, immutable Audit Log Viewer** at **`/admin/audit-log`** for `owner`, `super_admin`, and `admin` with `view_audit_logs`:

- Display filterable, paginated `audit_logs` (`actorUserId`, `targetUserId`, `action`, `entityType`, `entityId`, `from`, `to`, `page`, `limit`).
- Render an immutable-record badge (*"Append-Only Audit Trail — Records cannot be edited or deleted"*) with **zero** edit/delete buttons.
- Provide a detail drawer (`GET /api/admin/audit-logs/:auditLogId`) showing full non-sensitive `details` JSON, `ipAddress`, and UTC/local timestamp.

---

## 3. Frontend Route & Behavior

| Route | Component | Access |
|---|---|---|
| `/admin/audit-log` | `AuditLogViewerPage.jsx` | `owner`, `super_admin`, `admin` (`view_audit_logs`) — all others `403` |

- Sync filters with URL query params (`from <= to` validated client-side).
- Use `T-07` loading skeletons, empty state, and retryable error banner.

---

## 4. Frontend File Structure & Testing

```text
frontend/src/
├── api/auditLog.api.js
├── hooks/useAuditLog.js
└── features/admin/auditLog/
    ├── components/{AuditFilterBar.jsx, AuditLogTable.jsx, AuditDetailDrawer.jsx}
    └── pages/AuditLogViewerPage.jsx
```

**Tests (Vitest + RTL):** Renders filtered table & detail drawer for `owner`/`super_admin`/`admin` (`view_audit_logs`); renders `403` for unpermitted `admin`/`seller`/`customer`; zero edit/delete controls exist; accessible (`T-101`).

---

## 5. Acceptance Criteria & Completion

- [ ] Enforces `owner`, `super_admin`, and `admin` (`view_audit_logs`).
- [ ] Displays immutable audit logs with filters, pagination, and JSON detail drawer.
- [ ] Zero mutation controls rendered.
- [ ] Tests pass.

**Task ID:** `T-93` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
