# Task: Admin Account Management

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-79  
**Task Name:** Admin Account Management  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/admin/admin-management.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-79` |
| Task Name | Admin Account Management |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Backend (Super Admin API & Lifecycle Service) |
| Folder | `backend/src/features/admin/` |
| Primary Tables | `users`, `admin_profiles` |
| Referenced / Updated Tables | `roles`, `user_permissions`, `permissions`, `sessions`, `audit_logs`, `notifications` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-14`, `T-70`, and `T-89` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §4.1–4.2, §4.6.3, §19.1–19.2, §20.2, §23.15) |

---

## 2. Objective

Allow authorized **`Super Admin`** accounts to create, inspect, update, suspend, restore, and deactivate **`Admin`** accounts while strictly enforcing role boundaries:

1. **List & inspect Admins (`GET /api/super-admin/admins`, `GET /api/super-admin/admins/:userId`):** View Admin accounts, creator metadata (`created_by_user_id`), `account_status`, and active assigned permissions (`T-80`), with read-only visibility for the `Owner`.
2. **Create Admin (`POST /api/super-admin/admins`):** Create a new `Admin` account (`role_id = admin`, bcrypt cost 12 password hash, `admin_profiles` with `created_by_user_id = req.user.userId`) and optionally assign initial `Admin` permissions (`T-80`).
3. **Update Admin profile (`PATCH /api/super-admin/admins/:userId`):** Update allowed account metadata (`fullName`, `email`, `phone` with uniqueness checks).
4. **Suspend / restrict / restore / deactivate Admin (`PATCH /api/super-admin/admins/:userId/status`):** Transition `account_status`, immediately incrementing `users.token_version` and revoking active `sessions` on any restriction/suspension/deactivation, and recording every action in `audit_logs`.

**Hard prohibitions:**

- **Never** allow `admin`, `seller`, or `customer` to create, view, update, or suspend any `Admin` account (`403 Forbidden`).
- **Never** allow `super_admin` to manage another `super_admin` or the `owner` (`403 Forbidden`).
- **Never** allow `owner` to mutate ordinary `Admin` accounts through `T-79` (`403 Forbidden` — Owner emergency overrides use `T-77`).
- **Never** return `password_hash` or plaintext passwords in responses or logs.
- **Never** hard-delete `users` rows; use `account_status = 'deactivated'` to preserve audit history.

---

## 3. API Endpoints

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 3.1 | `GET` | `/api/super-admin/admins` | Privileged (read) | `super_admin`, read-only `owner` |
| 3.2 | `GET` | `/api/super-admin/admins/:userId` | Privileged (read) | `super_admin`, read-only `owner` |
| 3.3 | `POST` | `/api/super-admin/admins` | Privileged (write) | `super_admin` (`owner` → `403`, uses `T-77`) |
| 3.4 | `PATCH` | `/api/super-admin/admins/:userId` | Privileged (write) | `super_admin` (`owner` → `403`) |
| 3.5 | `PATCH` | `/api/super-admin/admins/:userId/status` | Privileged (write) | `super_admin` (`owner` → `403`) |

All endpoints use `T-13`/`T-14` authentication & RBAC middleware, `T-04` error handling, and `src/database/connection.js`.

---

## 4. Request and Response Contracts

### 4.1 List Admins (`GET /api/super-admin/admins`)

**Query parameters:** `accountStatus` (`active`, `pending_verification`, `restricted`, `suspended`, `deactivated`), `search` (name/email/phone substring), `page` (`1`), `limit` (`20`, max `100`).

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "userId": 3,
        "fullName": "Hanna Girma",
        "email": "hanna.admin@marketplace.et",
        "phone": "+251911000003",
        "accountStatus": "active",
        "createdByUserId": 2,
        "permissions": ["manage_appeals", "moderate_reviews"],
        "createdAt": "2026-01-02T09:00:00Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}
```

### 4.2 Create Admin (`POST /api/super-admin/admins`)

**Request body (closed schema):**

| Field | Type | Required | Allowed / Format | Description |
|---|---|---|---|---|
| `fullName` | String | Yes | Trimmed `2..150` chars | Full name. |
| `email` | String \| Null | Conditional | Valid normalized email (at least one of `email` or `phone` required) | Email address. |
| `phone` | String \| Null | Conditional | Valid normalized Ethiopian/E.164 phone | Phone number. |
| `temporaryPassword` | String | Yes | `12..64` Unicode code points, max `72` UTF-8 bytes | Initial password (bcrypt cost 12). |
| `permissions` | String[] | No | Valid `permissions.permission_name` values (excluding Super Admin / Owner-only governance privileges) | Optional initial Admin permissions (`T-80`). |

**Backend processing (single DB transaction):**
1. Authenticate `super_admin` (`403` for all other roles).
2. Validate closed schema, normalize `email`/`phone`, check uniqueness in `users` (`409 Conflict` if taken).
3. Hash `temporaryPassword` with bcrypt cost 12.
4. `INSERT` `users` (`role_id = admin`, `account_status = 'active'`).
5. `INSERT` `admin_profiles` (`user_id`, `created_by_user_id = req.user.userId`).
6. If `permissions` provided, validate against `permissions` table and `INSERT` into `user_permissions` (`assigned_by_user_id = req.user.userId`).
7. `INSERT` `audit_logs` (`action = 'admin.created'`, `actor_user_id = req.user.userId`, `target_user_id = newUserId`) + `notifications` (`account_security` to new Admin).
8. `COMMIT` and return `201 Created`.

### 4.3 Update Admin Profile (`PATCH /api/super-admin/admins/:userId`)

- Body (at least one field required): `{ "fullName"?, "email"?, "phone"? }`.
- Verifies target user exists (`404`) and has role `admin` (`403`/`400` if `super_admin`, `owner`, `seller`, or `customer`).
- Updates allowed fields with uniqueness checks (`409` on conflict) and writes `audit_logs` (`admin.updated`).

### 4.4 Update Admin Status (`PATCH /api/super-admin/admins/:userId/status`)

- Body: `{ "action": "suspend" | "restrict" | "restore" | "deactivate", "reason": "..." }` (`reason` trimmed `10..1000` chars).
- Verifies target user's role is strictly `admin`.
- Rejects `409 Conflict` on invalid transitions (e.g., restoring a `deactivated` account or no-op transition).
- On `suspend`, `restrict`, or `deactivate`: **increments `users.token_version = token_version + 1`** and revokes active `sessions` (`revoked_at = NOW()`).
- Records `audit_logs` (`admin.status.<action>`) and notifies target Admin (`account_security`).

---

## 5. Possible API Outcomes and Error Responses

| HTTP Status | Condition |
|---|---|
| `200 OK` | List, detail, profile update, or status change succeeded. |
| `201 Created` | Admin account created. |
| `400 Bad Request` | Validation failure, weak password, unknown permission name, target is not an `admin`. |
| `401 Unauthorized` | Missing, invalid, or expired token. |
| `403 Forbidden` | `admin`, `seller`, `customer`, `owner` on write routes, or `super_admin` targeting another `super_admin` / `owner`. |
| `404 Not Found` | Admin user not found. |
| `409 Conflict` | Duplicate email/phone or invalid status transition. |
| `500 Internal Server Error` | Unexpected server/DB failure (sanitized). |

---

## 6. Security and Database Requirements

- **Tables:** `users` (§4.1), `roles` (§4.2), `admin_profiles` (§4.6.3), `user_permissions` (§4.5), `sessions` (§20.2), `audit_logs` (§19.1), `notifications` (§19.2).
- **Immediate session revocation:** `token_version` increment + `sessions` revocation on `suspend`/`restrict`/`deactivate`.

---

## 7. Backend File Structure

```text
backend/src/features/admin/
├── controllers/
│   └── adminManagement.controller.js
├── routes/
│   └── adminManagement.routes.js
├── services/
│   └── adminManagement.service.js
├── models/
│   └── adminProfile.model.js
└── validators/
    └── adminManagement.validation.js
```

---

## 8. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `super_admin` creates Admin with initial permissions | `201 Created`; `users` (`admin`), `admin_profiles`, `user_permissions`, `audit_logs` created. |
| 2 | `super_admin` suspends/restricts/restores/deactivates Admin | `200 OK`; `token_version` incremented & sessions revoked on suspend/restrict/deactivate. |
| 3 | `super_admin` attempts to modify another `super_admin` or `owner` | `403 Forbidden`. |
| 4 | `admin`, `seller`, `customer`, or `owner` calls `POST`/`PATCH` `/api/super-admin/admins*` | `403 Forbidden`. |
| 5 | `owner` calls `GET /api/super-admin/admins` | `200 OK` (read-only). |
| 6 | Duplicate email/phone on create or update | `409 Conflict`. |

---

## 9. Acceptance Criteria

- [ ] Only `super_admin` can create, update, suspend, restrict, restore, and deactivate `Admin` accounts (`owner` is read-only on `GET` and uses `T-77` for emergency overrides).
- [ ] `admin` accounts receive `403` on all `T-79` endpoints; `super_admin` cannot target peer `super_admin` or `owner` accounts.
- [ ] Suspension/restriction/deactivation increments `users.token_version` and revokes active `sessions`.
- [ ] Every action is recorded in `audit_logs` in the same transaction.
- [ ] All Vitest and Supertest tests in §8 pass.

---

## 10. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-14`, `T-70`, `T-89`.  
**Related tasks:** `T-77` (Owner Emergency Override), `T-80` (Granular Permission Assignment), `T-86` (Account Management UI).

---

## 11. Out of Scope

- Granular permission assign/revoke endpoints (`T-80`).
- Owner emergency Admin overrides (`T-77`).
- Super Admin lifecycle management (`T-78`).
- Frontend UI (`/super-admin/admins`, `T-86`).

---

## 12. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-79-admin-account-management

git add .
git commit -m "[T-79] Implement super admin management of admin accounts"
git push origin feature/T-79-admin-account-management
```

---

## 13. Completion and Approval

**Task ID:** `T-79`  
**Task Name:** Admin Account Management  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-14`, `T-70`, and `T-89` are implemented and test-ready.
