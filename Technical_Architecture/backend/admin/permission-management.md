# Task: Granular Permission Assignment

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-80  
**Task Name:** Granular Permission Assignment  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/admin/permission-management.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-80` |
| Task Name | Granular Permission Assignment |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Backend (Super Admin Permission API & Live Enforcement Coordination) |
| Folder | `backend/src/features/admin/` |
| Primary Tables | `permissions`, `role_permissions`, `user_permissions` |
| Referenced / Updated Tables | `users`, `roles`, `sessions`, `audit_logs`, `notifications` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-14`, `T-79`, and `T-89` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §1.4, §4.3–4.5, §19.1, §26.1) |

---

## 2. Objective

Allow authorized **`Super Admin`** accounts to list the permission catalog and assign, replace/modify, or revoke granular **`Admin`** permissions (`user_permissions`), ensuring every permission change takes effect **immediately** on protected API routes:

1. **Permission catalog (`GET /api/super-admin/permissions`):** List available permissions from `permissions` (excluding governance/Super Admin/Owner-only capabilities).
2. **Admin permission inspection (`GET /api/super-admin/admins/:userId/permissions`):** View an Admin's active permissions (`revoked_at IS NULL`) and assignment/revocation history.
3. **Assign, replace, or revoke (`POST .../permissions`, `PUT .../permissions`, `DELETE .../permissions/:permissionName`):**
   - Validate that the target user's role is strictly `admin` (never `customer`, `seller`, `super_admin`, or `owner`).
   - Enforce the partial unique index preventing duplicate active assignments `(user_id, permission_id) WHERE revoked_at IS NULL`.
   - Record `revoked_at = NOW()` on revocation (never hard-delete `user_permissions` history).
   - **Increment `users.token_version`** (and coordinate with `T-13` live permission lookup) so revoked or modified permissions take effect immediately on the very next API request.
   - Record every assignment, modification, and revocation in `audit_logs`.

**Hard prohibitions:**

- **Never** allow `admin`, `seller`, or `customer` to assign or revoke permissions (`403 Forbidden`).
- **Never** allow `super_admin` to assign or revoke permissions on another `super_admin` or the `owner` (`403 Forbidden`).
- **Never** allow `owner` to mutate permissions via `T-80` (`403 Forbidden` — Owner emergency overrides use `T-77`).
- **Never** hard-delete `user_permissions` rows; always set `revoked_at = NOW()`.
- **Never** invent or seed unapproved role grants (`db_ design.md` §1.4).

---

## 3. API Endpoints

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 3.1 | `GET` | `/api/super-admin/permissions` | Privileged (read) | `super_admin`, read-only `owner` |
| 3.2 | `GET` | `/api/super-admin/admins/:userId/permissions` | Privileged (read) | `super_admin`, read-only `owner` |
| 3.3 | `POST` | `/api/super-admin/admins/:userId/permissions` | Privileged (write) | `super_admin` (`owner` → `403`, uses `T-77`) |
| 3.4 | `PUT` | `/api/super-admin/admins/:userId/permissions` | Privileged (write) | `super_admin` (`owner` → `403`) |
| 3.5 | `DELETE` | `/api/super-admin/admins/:userId/permissions/:permissionName` | Privileged (write) | `super_admin` (`owner` → `403`) |

---

## 4. Request and Response Contracts

### 4.1 List Permission Catalog (`GET /api/super-admin/permissions`)

Returns `{ items: [{ permissionId, permissionName, description, permissionGroup }] }`.

### 4.2 Get Admin Permissions (`GET /api/super-admin/admins/:userId/permissions`)

Returns `{ userId, activePermissions: [...], history: [{ userPermissionId, permissionName, assignedByUserId, createdAt, revokedAt }] }`. Returns `404` if user missing, `400`/`403` if target is not `admin`.

### 4.3 Assign / Replace / Revoke Permissions

- **`POST /api/super-admin/admins/:userId/permissions`:**
  - Body: `{ "permissionNames": ["manage_appeals", "moderate_reviews"], "reason": "Assigned to dispute team." }` (`1..50` items).
  - Validates target is `admin` (`account_status !== 'deactivated'`).
  - Inserts active rows into `user_permissions` (skipping already-active duplicates idempotently or returning `409` if single conflict — idempotent grant is preferred), increments `users.token_version`, inserts `audit_logs` (`admin.permissions_assigned`), and returns `200 OK` with updated `activePermissions[]`.
- **`PUT /api/super-admin/admins/:userId/permissions`:**
  - Body: `{ "permissionNames": ["manage_appeals"], "reason": "Quarterly permission review." }` (empty array allowed to strip all permissions).
  - Atomically revokes (`revoked_at = NOW()`) active permissions not in `permissionNames`, inserts missing ones, increments `users.token_version`, and logs `audit_logs` (`admin.permissions_synced`).
- **`DELETE /api/super-admin/admins/:userId/permissions/:permissionName`:**
  - Body (optional): `{ "reason": "Removed from appeal team." }`.
  - Sets `revoked_at = NOW()` on the active row (`404` if not currently active), increments `users.token_version`, and logs `audit_logs` (`admin.permission_revoked`).

---

## 5. Possible API Outcomes and Error Responses

| HTTP Status | Condition |
|---|---|
| `200 OK` | Catalog/permissions fetched or permissions updated/revoked. |
| `400 Bad Request` | Unknown `permissionName`, empty/malformed payload, or non-`admin` target. |
| `401 Unauthorized` | Missing, invalid, or expired token. |
| `403 Forbidden` | `admin`/`seller`/`customer`/`owner` on write routes, or `super_admin` targeting `super_admin`/`owner`. |
| `404 Not Found` | Target Admin or active permission assignment not found. |
| `409 Conflict` | Target Admin account is `deactivated` or duplicate active constraint conflict. |
| `500 Internal Server Error` | Unexpected server/DB error (sanitized). |

---

## 6. Security, Live Enforcement & Database Requirements

- **Immediate enforcement with `T-13`:** Every protected route queries active permissions for `req.user.userId` (and checks `users.token_version`), so any permission revocation in `T-80` denies the next API call with `403` immediately—no stale JWT permission claims.
- **Tables:** `permissions` (§4.3), `role_permissions` (§4.4), `user_permissions` (§4.5, partial unique index on `(user_id, permission_id) WHERE revoked_at IS NULL`), `users` (§4.1), `audit_logs` (§19.1).

---

## 7. Backend File Structure

```text
backend/src/features/admin/
├── controllers/
│   └── permissionManagement.controller.js
├── routes/
│   └── permissionManagement.routes.js
├── services/
│   └── permissionManagement.service.js
├── models/
│   └── userPermission.model.js
└── validators/
    └── permissionManagement.validation.js
```

---

## 8. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `super_admin` assigns & revokes permissions for an `admin` | `200 OK`; `user_permissions` updated (`revoked_at` set, never deleted); `token_version` incremented; `audit_logs` written. |
| 2 | Admin calls a route immediately after permission is revoked | `403 Forbidden` (even with existing token before expiry, or rejected by `token_version`). |
| 3 | `PUT .../permissions` replaces active set atomically | Old removed permissions get `revoked_at = NOW()`, new ones inserted. |
| 4 | Unknown permission name | `400 Bad Request`. |
| 5 | `super_admin` targets another `super_admin` or `owner` | `403 Forbidden`. |
| 6 | `admin` or `owner` calls `POST`/`PUT`/`DELETE` | `403 Forbidden`. |

---

## 9. Acceptance Criteria

- [ ] Only `super_admin` can assign, replace, and revoke `Admin` permissions (`owner` read-only on `GET`, uses `T-77` for emergency overrides).
- [ ] `user_permissions` preserves history via `revoked_at` and enforces single active assignment per `(user_id, permission_id)`.
- [ ] Permission changes increment `users.token_version` and take effect immediately on all `T-13` protected routes.
- [ ] Every change is recorded in `audit_logs` in the same transaction.
- [ ] All Vitest and Supertest tests in §8 pass.

---

## 10. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-14`, `T-79`, `T-89`.  
**Related tasks:** `T-77` (Owner Emergency Override), `T-86` (Account Management UI).

---

## 11. Out of Scope

- Creating/suspending `Admin` accounts (`T-79`).
- Owner emergency permission override (`T-77`).
- Frontend UI (`/super-admin/admins`, `T-86`).

---

## 12. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-80-granular-permission-assignment

git add .
git commit -m "[T-80] Implement granular admin permission assignment"
git push origin feature/T-80-granular-permission-assignment
```

---

## 13. Completion and Approval

**Task ID:** `T-80`  
**Task Name:** Granular Permission Assignment  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-14`, `T-79`, and `T-89` are implemented and test-ready.
