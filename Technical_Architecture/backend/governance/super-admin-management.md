# Task: Super Admin Management

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-78  
**Task Name:** Super Admin Management  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/governance/super-admin-management.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-78` |
| Task Name | Super Admin Management |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Backend (Owner-Only Governance API & Lifecycle Service) |
| Folder | `backend/src/features/governance/` |
| Primary Tables | `users`, `super_admin_profiles` |
| Referenced / Updated Tables | `roles`, `sessions`, `audit_logs`, `notifications` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-14`, `T-70`, `T-77`, and `T-89` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §4.1–4.2, §4.6.4, §19.1–19.2, §20.2, §23.16) |

---

## 2. Objective

Allow **only the active Marketplace Owner** (with `T-14` step-up authentication) to manage `Super Admin` accounts throughout their lifecycle:

1. **List & inspect Super Admins (`GET /api/owner/super-admins`, `GET /api/owner/super-admins/:userId`):** View all `Super Admin` accounts, appointment metadata (`appointed_by_user_id`, `appointed_at`), and `account_status`.
2. **Appoint Super Admin (`POST /api/owner/super-admins`):** Create a new `Super Admin` account (bcrypt cost 12 password hash, `role_id = super_admin`, `super_admin_profiles` record) with unique email/phone validation.
3. **Suspend, restrict, restore, or remove Super Admin (`PATCH /api/owner/super-admins/:userId/status`):** Transition `account_status` (`active`, `restricted`, `suspended`, `deactivated`), immediately incrementing `users.token_version` and revoking active `sessions` on any restriction/suspension/removal.
4. **Audit & Owner lifecycle alerts:** Record every lifecycle action in `audit_logs` and trigger `T-70` `notifyOwnerOfSuperAdminLifecycle` (`governance_update`) inside the same DB transaction.

**Hard prohibitions:**

- **Never** allow `super_admin`, `admin`, `seller`, or `customer` to list, appoint, suspend, restrict, restore, or remove any `Super Admin` account (`403 Forbidden`).
- **Never** allow `T-78` endpoints to modify an `owner` account or appoint a `super_admin` as `owner`.
- **Never** allow `Super Admin` creation without `T-14` step-up authentication.
- **Never** return `password_hash` or plaintext passwords in any response or log.
- **Never** hard-delete `users` rows on removal; transition `account_status = 'deactivated'` to preserve `audit_logs` and foreign-key integrity.

---

## 3. API Endpoints

All endpoints require **`owner`** role and `T-14` step-up verification (on writes).

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 3.1 | `GET` | `/api/owner/super-admins` | Privileged | Active `owner` only |
| 3.2 | `GET` | `/api/owner/super-admins/:userId` | Privileged | Active `owner` only |
| 3.3 | `POST` | `/api/owner/super-admins` | Privileged + Step-up | Active `owner` only |
| 3.4 | `PATCH` | `/api/owner/super-admins/:userId/status` | Privileged + Step-up | Active `owner` only |

---

## 4. Request and Response Contracts

### 4.1 List Super Admins (`GET /api/owner/super-admins`)

**Query parameters:** `accountStatus` (`active`, `pending_verification`, `restricted`, `suspended`, `deactivated`), `page` (`1`), `limit` (`20`, max `100`).

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "userId": 2,
        "fullName": "Dawit Bekele",
        "email": "dawit.sa@marketplace.et",
        "phone": "+251911000002",
        "accountStatus": "active",
        "appointedByUserId": 1,
        "appointedAt": "2026-01-01T08:00:00Z",
        "createdAt": "2026-01-01T08:00:00Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}
```

### 4.2 Appoint Super Admin (`POST /api/owner/super-admins`)

**Request body (closed schema):**

| Field | Type | Required | Allowed / Format | Description |
|---|---|---|---|---|
| `fullName` | String | Yes | Trimmed `2..150` chars | Full name. |
| `email` | String \| Null | Conditional | Valid normalized email (at least one of `email` or `phone` required) | Email address. |
| `phone` | String \| Null | Conditional | Valid normalized Ethiopian/E.164 phone | Phone number. |
| `temporaryPassword` | String | Yes | `12..64` Unicode code points, max `72` UTF-8 bytes | Initial password (hashed with bcrypt cost 12; user prompted to rotate). |
| `reason` | String | Yes | Trimmed `5..500` chars | Appointment rationale for audit log. |

**Backend processing (single DB transaction):**
1. Authenticate `owner` + verify `T-14` step-up token (`403` for all non-`owner` roles).
2. Validate closed schema, normalize `email` / `phone`, check uniqueness in `users` (`409 Conflict` on duplicate email/phone).
3. Hash `temporaryPassword` with bcrypt (cost 12).
4. `INSERT` `users` (`role_id = super_admin`, `account_status = 'active'`, `email_verified = FALSE`, `phone_verified = FALSE`).
5. `INSERT` `super_admin_profiles` (`user_id`, `appointed_by_user_id = req.user.userId`, `appointed_at = NOW()`).
6. `INSERT` `audit_logs` (`action = 'super_admin.appointed'`, `actor_user_id = req.user.userId`, `target_user_id = newUserId`, `details: { reason }`).
7. Call `T-70` `notifyOwnerOfSuperAdminLifecycle(client, ...)` (`governance_update`) and notify the newly appointed Super Admin (`account_security`).
8. `COMMIT` and return `201 Created` (never returning `temporaryPassword` or `password_hash`).

**Success response — `201 Created`:**
```json
{
  "success": true,
  "message": "Super Admin appointed successfully.",
  "data": {
    "userId": 5,
    "fullName": "Selam Tadesse",
    "email": "selam.sa@marketplace.et",
    "phone": "+251911000005",
    "role": "super_admin",
    "accountStatus": "active",
    "appointedByUserId": 1,
    "appointedAt": "2026-01-10T14:00:00Z"
  }
}
```

### 4.3 Suspend, Restrict, Restore, or Remove Super Admin (`PATCH /api/owner/super-admins/:userId/status`)

**Request body (closed schema):**

| Field | Type | Required | Allowed / Format | Description |
|---|---|---|---|---|
| `action` | String | Yes | `suspend`, `restrict`, `restore`, `remove` | Lifecycle action. |
| `reason` | String | Yes | Trimmed `10..1000` chars | Audit justification. |

**Status mapping & rules:**
- `suspend` → `account_status = 'suspended'` (allowed from `active`, `restricted`)
- `restrict` → `account_status = 'restricted'` (allowed from `active`)
- `restore` → `account_status = 'active'` (allowed from `suspended`, `restricted`)
- `remove` → `account_status = 'deactivated'` (allowed from `active`, `restricted`, `suspended`; terminal — cannot restore a `deactivated` account)
- Reject `409 Conflict` if already in target status or transitioning from `deactivated`.
- Return `404` if user not found; `403`/`400` if target user's role is not `super_admin` (cannot target `owner` or `admin`).
- On `suspend`, `restrict`, or `remove`: **increment `users.token_version = token_version + 1`** and revoke active `sessions` (`revoked_at = NOW()`).
- Record `audit_logs` (`super_admin.<action>`) and call `T-70` `notifyOwnerOfSuperAdminLifecycle(client, ...)`.

**Success response — `200 OK`:**
```json
{
  "success": true,
  "message": "Super Admin account status updated.",
  "data": {
    "userId": 5,
    "accountStatus": "suspended",
    "updatedAt": "2026-01-10T15:00:00Z"
  }
}
```

---

## 5. Possible API Outcomes and Error Responses

| HTTP Status | Condition |
|---|---|
| `200 OK` | List, detail, or status update succeeded. |
| `201 Created` | Super Admin appointed. |
| `400 Bad Request` | Validation failure, weak password, missing `reason`, target user is not a `super_admin`. |
| `401 Unauthorized` | Missing/invalid token or missing `T-14` step-up authentication. |
| `403 Forbidden` | Any non-`owner` role (`super_admin`, `admin`, `seller`, `customer`). |
| `404 Not Found` | Super Admin user not found. |
| `409 Conflict` | Duplicate email/phone, invalid status transition, or `deactivated` account. |
| `500 Internal Server Error` | Unexpected server/DB failure (sanitized). |

---

## 6. Security and Database Requirements

- **Tables:** `users` (§4.1), `roles` (§4.2), `super_admin_profiles` (§4.6.4), `sessions` (§20.2), `audit_logs` (§19.1), `notifications` (§19.2).
- **Immediate token revocation:** `token_version` increment + `sessions` revocation on `suspend`/`restrict`/`remove`.
- **Owner independence:** Owner authority (`T-77`) remains unaffected regardless of any Super Admin's status.

---

## 7. Backend File Structure

```text
backend/src/features/governance/
├── controllers/
│   └── superAdminManagement.controller.js
├── routes/
│   └── superAdminManagement.routes.js
├── services/
│   └── superAdminManagement.service.js
├── models/
│   └── superAdminProfile.model.js
└── validators/
    └── superAdminManagement.validation.js
```

---

## 8. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Owner appoints Super Admin with valid data + step-up | `201 Created`; `users` (`super_admin`) + `super_admin_profiles` + `audit_logs` + Owner notification created. |
| 2 | Duplicate email or phone on appointment | `409 Conflict`. |
| 3 | Owner suspends / restricts / restores / removes Super Admin | `200 OK`; `token_version` incremented & sessions revoked on suspend/restrict/remove; `audit_logs` + `governance_update` created. |
| 4 | Attempt to restore `deactivated` Super Admin | `409 Conflict`. |
| 5 | `super_admin`, `admin`, `seller`, or `customer` calls any `/api/owner/super-admins*` route | `403 Forbidden`. |
| 6 | Owner attempts `PATCH .../status` on own `owner` ID | `400`/`403` rejected. |

---

## 9. Acceptance Criteria

- [ ] Only the active `owner` (with `T-14` step-up auth) can appoint, suspend, restrict, restore, or remove `Super Admin` accounts.
- [ ] `Super Admin` and `Admin` accounts receive `403 Forbidden` on all `T-78` endpoints.
- [ ] `suspend`, `restrict`, and `remove` immediately revoke tokens (`token_version` + `sessions`).
- [ ] Every action writes `audit_logs` and triggers `T-70` `notifyOwnerOfSuperAdminLifecycle` in the same transaction.
- [ ] Passwords are hashed with bcrypt cost 12 and never exposed.
- [ ] All Vitest and Supertest tests in §8 pass.

---

## 10. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-14`, `T-70`, `T-77`, `T-89`.  
**Related tasks:** `T-79` (Admin Account Management), `T-86` (Account Management UI).

---

## 11. Out of Scope

- Creating/managing `Admin` accounts (`T-79`) or assigning Admin permissions (`T-80`).
- Owner succession & recovery (`T-77`).
- Frontend UI (`/owner/super-admins`, `T-86`).

---

## 12. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-78-super-admin-management

git add .
git commit -m "[T-78] Implement owner-only super admin management"
git push origin feature/T-78-super-admin-management
```

---

## 13. Completion and Approval

**Task ID:** `T-78`  
**Task Name:** Super Admin Management  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-14`, `T-70`, `T-77`, and `T-89` are implemented and test-ready.
