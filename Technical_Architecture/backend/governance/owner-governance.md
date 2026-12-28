# Task: Owner Governance

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-77  
**Task Name:** Owner Governance  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/governance/owner-governance.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-77` |
| Task Name | Owner Governance |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Backend (Privileged Governance API, Step-Up Auth, Atomic Succession & Override) |
| Folder | `backend/src/features/governance/` |
| Primary Tables | `owner_profiles`, `owner_successors`, `owner_recovery_events` |
| Referenced / Updated Tables | `users`, `roles`, `admin_profiles`, `user_permissions`, `permissions`, `sessions`, `audit_logs`, `notifications` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-14`, `T-70`, and `T-89` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §4.1, §4.5, §4.6.3, §4.6.5, §19.1–19.2, §21.1–21.2, §26.1); enum lists flagged in §3 |

---

## 2. Objective

Enforce the **exactly-one-active-Owner** invariant and implement protected Owner governance capabilities:

1. **Single-Active-Owner Invariant:** Guarantee via DB partial unique index (`owner_profiles` where `ownership_status = 'active'`) and transactional checks that two active Owners can never exist simultaneously, and that Owner authority remains independent of Super Admin account status.
2. **Designated Succession (`owner_successors`):** Allow the active Owner (with `T-14` step-up authentication) to designate, verify, and revoke a trusted successor, and execute an atomic ownership handover (`previous Owner → 'transferred'`, `successor → 'active'`).
3. **Formal Owner Recovery (`owner_recovery_events`):** Support verified formal recovery when the active Owner loses access or when the designated successor is unavailable, without ever exposing plaintext credentials or allowing ordinary `T-12` email/phone OTP resets to hijack the Owner role.
4. **Emergency Governance Controls:** Provide audited emergency override authority over `Admin` accounts (`suspend` / `restore`) and `Admin` permissions (`grant` / `revoke`), immediately incrementing `users.token_version` and revoking active sessions.

**Hard prohibitions:**

- **Never** allow `customer`, `seller`, `admin`, or `super_admin` to view or invoke Owner succession, recovery, or emergency override endpoints (`403 Forbidden`).
- **Never** allow two `owner_profiles` rows with `ownership_status = 'active'` at the same time.
- **Never** leave the system with zero active Owners after a normal succession transfer (atomic single-transaction swap).
- **Never** store plaintext passwords, OTPs, recovery secrets, or private keys in `owner_recovery_events.verification_details` or `audit_logs`.
- **Never** execute any Owner succession, recovery, or emergency override without `T-14` step-up authentication / re-authentication and an `audit_logs` record in the same transaction.

---

## 3. Open Decisions and Schema Gaps

| # | Topic | Source Note / Gap | Handling in `T-77` |
|---|---|---|---|
| 3.1 | **Enum lists for `owner_successors` & `owner_recovery_events`** | `db_ design.md` §21.1–21.2 do not enumerate fixed CHECK lists for `verification_status`, `recovery_method`, or `recovery_status`. | Propose lowercase enums: `verification_status` (`pending_verification`, `verified`, `revoked`), `recovery_method` (`designated_successor`, `formal_identity_recovery`), `recovery_status` (`initiated`, `identity_verified`, `completed`, `rejected`, `cancelled`). Confirm in `T-03`. |
| 3.2 | **Successor account eligibility** | ERD §21.1 does not state whether a designated successor must already be an existing `users` account or a `super_admin`. | Require `successor_user_id` to reference an existing `active`, verified `users` account (not `customer` or `seller` unless explicitly approved; recommended `super_admin` or dedicated non-operational account) and update `users.role_id` to `owner` atomically upon handover. |
| 3.3 | **Formal fallback verification authority** | `T-12` §8 and `SRS v1.4` (`FR-04`) require independent identity & ownership verification when no designated successor is available. | Model formal recovery as a multi-step verified workflow (`initiated → identity_verified → completed`) requiring out-of-band / hardware or multi-factor verification evidence recorded (sanitized) in `verification_details` before completion. |

---

## 4. API Endpoints

All endpoints require **`T-14` privileged authentication + step-up re-authentication** (except recovery initiation/verification which use the protected formal recovery flow).

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 4.1 | `GET` | `/api/owner/governance/status` | Privileged + Step-up | Active `owner` only |
| 4.2 | `POST` | `/api/owner/succession/designate` | Privileged + Step-up | Active `owner` only |
| 4.3 | `POST` | `/api/owner/succession/:successorId/verify` | Privileged + Step-up | Designated successor (`successor_user_id === req.user.userId`) |
| 4.4 | `POST` | `/api/owner/succession/:successorId/revoke` | Privileged + Step-up | Active `owner` only |
| 4.5 | `POST` | `/api/owner/succession/:successorId/transfer` | Privileged + Step-up | Active `owner` only |
| 4.6 | `GET` | `/api/owner/recovery` | Privileged | Active `owner` or verified recovery initiator |
| 4.7 | `POST` | `/api/owner/recovery/initiate` | Protected Recovery | Designated verified successor or formal recovery challenge |
| 4.8 | `POST` | `/api/owner/recovery/:recoveryEventId/complete` | Protected Recovery | Verified recovery authority / successor |
| 4.9 | `POST` | `/api/owner/emergency/admins/:adminUserId/status` | Privileged + Step-up | Active `owner` only |
| 4.10 | `POST` | `/api/owner/emergency/admins/:adminUserId/permissions` | Privileged + Step-up | Active `owner` only |

---

## 5. Request and Response Contracts

### 5.1 Governance Status (`GET /api/owner/governance/status`)

Returns current active `owner_profiles` summary (`ownerProfileId`, `ownershipStatus`, `appointedAt`), active/pending `owner_successors` record (if any), and recent `owner_recovery_events`.

### 5.2 Designate, Verify, Revoke & Transfer Succession

- **`POST /api/owner/succession/designate`:**
  - Body: `{ "successorUserId": 4 }` (positive integer, `!== req.user.userId`).
  - Verifies target user exists, is `active`, and has verified contact (`email_verified` or `phone_verified`).
  - Revokes any prior unrevoked `owner_successors` row or rejects with `409 Conflict` if an active verified successor already exists.
  - Inserts `owner_successors` (`verification_status = 'pending_verification'`) + `audit_logs` (`owner.successor_designated`) + `notifications` to successor.
- **`POST /api/owner/succession/:successorId/verify`:**
  - Authenticated successor confirms acceptance with `T-14` step-up verification → sets `verification_status = 'verified'`, `verified_at = NOW()`.
- **`POST /api/owner/succession/:successorId/revoke`:**
  - Active Owner revokes successor → sets `verification_status = 'revoked'`, `revoked_at = NOW()`, logs `audit_logs`.
- **`POST /api/owner/succession/:successorId/transfer`:**
  - Body: `{ "confirmationPhrase": "TRANSFER_OWNERSHIP" }`.
  - **Single atomic DB transaction:**
    1. Lock `owner_profiles` (`ownership_status = 'active'`) and `owner_successors` (`FOR UPDATE`). Assert `verification_status === 'verified' AND revoked_at IS NULL`.
    2. Set previous Owner's `owner_profiles.ownership_status = 'transferred'`, `users.role_id` (e.g., to `super_admin` or deactivated per policy), and increment `users.token_version` + revoke `sessions`.
    3. Update/insert new Owner's `owner_profiles` (`ownership_status = 'active'`, `appointed_at = NOW()`) and set `users.role_id = ownerRoleId`, increment `users.token_version`.
    4. Mark `owner_successors.revoked_at = NOW()` (consumed).
    5. Insert `owner_recovery_events` (`recovery_method = 'designated_successor'`, `recovery_status = 'completed'`, `completed_at = NOW()`) + `audit_logs` (`owner.ownership_transferred`) + `notifications`.
    6. `COMMIT` (partial unique index on `owner_profiles` guarantees only 1 active Owner).

**Success response — `200 OK`:**
```json
{
  "success": true,
  "message": "Ownership transferred successfully.",
  "data": {
    "previousOwnerUserId": 1,
    "newOwnerUserId": 4,
    "ownershipStatus": "active",
    "transferredAt": "2026-01-10T12:00:00Z"
  }
}
```

### 5.3 Formal Owner Recovery (`POST .../recovery/initiate` & `.../complete`)

- **`initiate`:** Validates `recoveryMethod` (`designated_successor` | `formal_identity_recovery`), creates `owner_recovery_events` (`recovery_status = 'initiated'`), optionally sets current Owner `ownership_status = 'suspended_pending_recovery'` when formal lockout recovery is verified, logs `audit_logs`.
- **`complete`:** After identity/successor verification succeeds, atomically transitions `ownership_status` so **exactly one** active Owner exists, increments `token_version`, revokes prior Owner sessions, sets `recovery_status = 'completed'`, `completed_at = NOW()`, and logs `audit_logs` (`owner.recovery_completed`).

### 5.4 Emergency Admin Override (`POST /api/owner/emergency/admins/:adminUserId/...`)

- **`.../status`:** Body `{ "accountStatus": "suspended" | "active", "reason": "..." }` (`10..1000` chars). Locks target `users` row, asserts target role is `admin` (`403`/`400` if `super_admin` or `owner`), updates `users.account_status`, increments `users.token_version`, revokes `sessions`, logs `audit_logs` (`owner.emergency_admin_status_override`), and notifies Super Admins.
- **`.../permissions`:** Body `{ "action": "grant" | "revoke", "permissionName": "...", "reason": "..." }`. Updates `user_permissions` (bypassing normal Super Admin ownership check via emergency override), increments target Admin's `users.token_version`, logs `audit_logs` (`owner.emergency_admin_permission_override`).

---

## 6. Possible API Outcomes and Error Responses

| HTTP Status | Condition |
|---|---|
| `200 OK` | Status fetched, successor verified/revoked/transferred, recovery completed, or emergency override applied. |
| `201 Created` | Successor designated or recovery event initiated. |
| `400 Bad Request` | Invalid ID, invalid confirmation phrase, missing `reason`, self-designation, or non-Admin target on emergency override. |
| `401 Unauthorized` | Missing/invalid token or missing `T-14` step-up authentication. |
| `403 Forbidden` | Any non-`owner` role (`customer`, `seller`, `admin`, `super_admin`), or `owner` attempting ordinary operational writes outside governance. |
| `404 Not Found` | Successor, recovery event, or Admin user not found. |
| `409 Conflict` | Active verified successor already exists, unverified successor on transfer, or single-active-Owner constraint violation. |
| `500 Internal Server Error` | Unexpected server/DB failure (sanitized). |

---

## 7. Security and Database Requirements

- **Exactly-one-active-Owner DB backstop:** Partial unique index `UNIQUE (ownership_status) WHERE ownership_status = 'active'` on `owner_profiles` (ERD §4.6.5, §26.1).
- **Step-up authentication (`T-14`):** Mandatory on all governance mutations.
- **Session revocation:** Every ownership transfer, recovery completion, or emergency override increments `users.token_version` and revokes active `sessions`.
- **Immutable audit trail:** Every action writes to `audit_logs` inside the same DB transaction (`T-89`).

---

## 8. Backend File Structure

```text
backend/src/features/governance/
├── controllers/
│   └── ownerGovernance.controller.js
├── routes/
│   └── ownerGovernance.routes.js
├── services/
│   ├── ownerSuccession.service.js
│   ├── ownerRecovery.service.js
│   └── ownerEmergencyOverride.service.js
├── models/
│   ├── ownerProfile.model.js
│   ├── ownerSuccessor.model.js
│   └── ownerRecovery.model.js
└── validators/
    └── ownerGovernance.validation.js
```

---

## 9. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Attempt to insert a second `active` row in `owner_profiles` | Blocked by partial unique index. |
| 2 | Designate → verify → transfer ownership | Atomic swap: old Owner `'transferred'`, new Owner `'active'`, `token_version` incremented, `audit_logs` recorded. |
| 3 | Attempt transfer with unverified or revoked successor | `409 Conflict`. |
| 4 | Non-`owner` (`super_admin`, `admin`, `seller`, `customer`) calls any `/api/owner/*` route | `403 Forbidden`. |
| 5 | Owner executes emergency Admin suspension & permission revocation | Admin `account_status` updated, `token_version` incremented, sessions revoked, `audit_logs` written. |
| 6 | Emergency override targeting a `super_admin` | Rejected (`400`/`403`; Super Admin lifecycle belongs to `T-78`). |
| 7 | Missing `T-14` step-up verification | `401`/`403` rejected. |

---

## 10. Acceptance Criteria

- [ ] Exactly-one-active-Owner invariant is enforced at both DB and service layers.
- [ ] Designated succession (`designate`, `verify`, `revoke`, `transfer`) is transactional and requires `T-14` step-up auth.
- [ ] Formal recovery workflow supports verified recovery without plaintext credential exposure.
- [ ] Emergency Admin status/permission overrides work independently of Super Admin status and revoke Admin sessions immediately.
- [ ] Every governance action writes to `audit_logs` in the same transaction.
- [ ] All Vitest and Supertest tests in §9 pass.

---

## 11. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-14` (Privileged Auth & Step-Up), `T-70` (Notifications), `T-89` (Audit Logging).  
**Related tasks:** `T-78` (Super Admin Management), `T-79`–`T-80` (Admin & Permissions), `T-87` (Owner Recovery & Succession UI).

---

## 12. Out of Scope

- Super Admin appointment/suspension/removal (`T-78`).
- Ordinary Admin creation/management (`T-79`, `T-80`).
- Owner succession & recovery frontend UI (`T-87`).

---

## 13. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-77-owner-governance

git add .
git commit -m "[T-77] Implement owner governance, succession, recovery, and emergency overrides"
git push origin feature/T-77-owner-governance
```

---

## 14. Completion and Approval

**Task ID:** `T-77`  
**Task Name:** Owner Governance  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-14`, `T-70`, and `T-89` are implemented and test-ready.
