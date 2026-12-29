# Task: System Settings

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-82  
**Task Name:** System Settings  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/governance/system-settings.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-82` |
| Task Name | System Settings |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Backend (Versioned Settings API, Role Delegation & Snapshot Resolver) |
| Folder | `backend/src/features/governance/` |
| Primary Tables | `system_settings`, `system_setting_versions`, `system_setting_role_permissions` |
| Referenced Tables | `roles`, `users`, `audit_logs`, `notifications` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-14`, and `T-89` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §1.4, §19.3–19.5, §26, §26.1) |

---

## 2. Objective

Implement **versioned, effective-dated system settings** with **append-only history**, **Owner-controlled per-setting role-edit delegations**, **secret exclusion**, and **snapshot resolution** for orders, shipments, and payouts:

1. **Effective-dated resolution (`resolveEffectiveSetting`):** Resolve a setting's active value at time `t` using the version with the greatest `effective_from <= t` (`ORDER BY effective_from DESC LIMIT 1`).
2. **Append-only version creation (`POST /api/settings/:settingKey/versions`):** Allow the `Owner` (always authorized) or a role with an active `system_setting_role_permissions` delegation to create a new version (`effective_from >= NOW()`, never backdated), validating `setting_value` against `system_settings.value_type` (`integer`, `decimal`, `boolean`, `string`, `json`) and setting-specific bounds.
3. **Owner-only role-edit delegations (`POST` / `DELETE` `/api/owner/settings/:settingKey/delegations`):** Allow **only the active `Owner`** (with `T-14` step-up auth) to grant or revoke edit delegations per `(system_setting_id, role_id)` in `system_setting_role_permissions`.
4. **Secret exclusion:** Never store passwords, Telebirr keys, webhook secrets, or API keys in `system_settings` / `system_setting_versions`.
5. **Immutable snapshot support:** Provide `resolveEffectiveSetting(client, settingKey, atTime)` so `T-40`/`T-41` (`checkouts.appeal_window_hours`, `order_items.commission_rate`, `deliveries.delivery_fee_rule_version_id`) and `T-62` (`seller_payouts.payout_mode_setting_version_id`) snapshot the exact `setting_version_id` and value at creation time—ensuring later setting changes **never** rewrite existing orders, shipments, or payouts.

**Hard prohibitions:**

- **Never** `UPDATE` or `DELETE` existing rows in `system_setting_versions` (append-only; corrections create a new version).
- **Never** allow backdated `effective_from` (`effective_from < NOW()` → `400 Bad Request`).
- **Never** allow `super_admin` or `admin` to edit a setting without an active `system_setting_role_permissions` grant (`403 Forbidden`), or to grant/revoke delegations (`403 Forbidden`).
- **Never** store secrets, tokens, or credentials in setting tables (`400 Bad Request`).
- **Never** activate unapproved delivery-fee modes (`!= 'sum_item_fees'`) or `payout_mode = 'automatic'` without explicit readiness confirmation (ERD §1.4).

---

## 3. API Endpoints

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 3.1 | `GET` | `/api/settings` | Privileged (read) | `owner`, `super_admin` (all settings + effective values + delegated roles) |
| 3.2 | `GET` | `/api/settings/:settingKey/versions` | Privileged (read) | `owner`, `super_admin` |
| 3.3 | `POST` | `/api/settings/:settingKey/versions` | Privileged (write) | `owner` (with `T-14` step-up) OR role with active `system_setting_role_permissions` grant |
| 3.4 | `POST` | `/api/owner/settings/:settingKey/delegations` | Privileged + Step-up | Active `owner` only |
| 3.5 | `DELETE` | `/api/owner/settings/:settingKey/delegations/:roleName` | Privileged + Step-up | Active `owner` only |

---

## 4. Request and Response Contracts

### 4.1 List Settings (`GET /api/settings`)

Returns each registered setting (`settingKey`, `valueType`, `description`), its currently effective version (`settingVersionId`, `settingValue`, `effectiveFrom`, `recordedAt`), any scheduled future versions, and active delegated roles (`delegatedRoles[]`).

### 4.2 Create New Setting Version (`POST /api/settings/:settingKey/versions`)

**Request body (closed schema):**

| Field | Type | Required | Description |
|---|---|---|---|
| `settingValue` | Any (typed) | Yes | Must match `system_settings.value_type` and domain bounds (`appeal_window_hours`: integer `1..720`; `reservation_ttl_minutes`: integer `1..1440`; `max_open_checkouts`: integer `1..20`; `commission_rate`: decimal `0..1`; `delivery_fee_calculation_rule`: `'sum_item_fees'` only in v1.0; `payout_mode`: `'manual'` or `'automatic'`). |
| `effectiveFrom` | String \| Null | No | ISO-8601 UTC timestamp (`>= NOW()`; defaults to `NOW()`). |
| `changeReason` | String | Yes | Trimmed `5..1000` chars explaining why the change was made. |

**Backend processing (single DB transaction):**
1. Authenticate user (`T-13`/`T-14`). Verify `req.user.role === 'owner'` OR an active row (`revoked_at IS NULL`) exists in `system_setting_role_permissions` for `(system_setting_id, req.user.roleId)` (`403` otherwise).
2. Validate `settingKey` exists (`404`), `settingValue` matches `value_type` and domain bounds (`400`), `effectiveFrom >= NOW()` (`400` if backdated), and reject any secret-like keys/values (`400`).
3. `INSERT` `system_setting_versions` (`change_source = 'user'`, `changed_by_user_id = req.user.userId`). Map `(system_setting_id, effective_from)` unique violation to `409 Conflict`.
4. `INSERT` `audit_logs` (`action = 'system_setting.version_created'`, `actor_user_id = req.user.userId`, `entity_type = 'system_setting_version'`, `entity_id = setting_version_id`, `details: { settingKey, previousValue, newValue: settingValue, effectiveFrom, changeReason }`).
5. `COMMIT` and return `201 Created`.

**Success response — `201 Created`:**
```json
{
  "success": true,
  "message": "Setting version recorded.",
  "data": {
    "settingVersionId": 12,
    "settingKey": "commission_rate",
    "settingValue": "0.0600",
    "effectiveFrom": "2026-02-01T00:00:00Z",
    "recordedAt": "2026-01-12T10:00:00Z",
    "changedByUserId": 1
  }
}
```

### 4.3 Grant / Revoke Role Edit Delegation (`POST` / `DELETE` `/api/owner/settings/:settingKey/delegations`)

- **`POST`:** Body `{ "roleName": "super_admin" }` (`customer`/`seller` rejected `400`). Inserts active row into `system_setting_role_permissions` (`granted_by_user_id = req.user.userId`) + `audit_logs` (`system_setting.delegation_granted`).
- **`DELETE .../delegations/:roleName`:** Sets `revoked_by_user_id = req.user.userId`, `revoked_at = NOW()` + `audit_logs` (`system_setting.delegation_revoked`).

---

## 5. Possible API Outcomes and Error Responses

| HTTP Status | Condition |
|---|---|
| `200 OK` | Settings/versions fetched or delegation revoked. |
| `201 Created` | New setting version or delegation created. |
| `400 Bad Request` | Type/range mismatch, backdated `effectiveFrom`, missing `changeReason`, or invalid role delegation. |
| `401 Unauthorized` | Missing/invalid token or missing `T-14` step-up auth. |
| `403 Forbidden` | Non-delegated role trying to edit a setting, or non-`owner` calling delegation endpoints. |
| `404 Not Found` | `settingKey` or active delegation not found. |
| `409 Conflict` | Duplicate `(system_setting_id, effective_from)` or active delegation already exists. |
| `500 Internal Server Error` | Unexpected server/DB error (sanitized). |

---

## 6. Internal Snapshot Resolver (`resolveEffectiveSetting`)

`systemSettingsService.resolveEffectiveSetting(client, settingKey, atTime = new Date())`
- Queries `system_setting_versions` joined to `system_settings` where `setting_key = $1 AND effective_from <= $2 ORDER BY effective_from DESC LIMIT 1`.
- Returns `{ settingVersionId, settingKey, settingValue, effectiveFrom }`.
- Consumed by `T-40`/`T-41` (checkout appeal window, commission rate, delivery fee rule) and `T-62` (payout mode) so every order, shipment, and payout records its exact `setting_version_id`.

---

## 7. Backend File Structure

```text
backend/src/features/governance/
├── controllers/
│   └── systemSettings.controller.js
├── routes/
│   └── systemSettings.routes.js
├── services/
│   └── systemSettings.service.js
├── models/
│   ├── systemSetting.model.js
│   └── systemSettingDelegation.model.js
└── validators/
    └── systemSettings.validation.js
```

---

## 8. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `resolveEffectiveSetting` with past, current, and future-scheduled versions | Returns latest version with `effective_from <= t` (ignores future version until `t` arrives). |
| 2 | Owner creates new setting version (`effectiveFrom >= NOW()`) | `201 Created`; old version untouched; `audit_logs` recorded. |
| 3 | Attempt backdated `effectiveFrom < NOW()` or wrong `value_type` | `400 Bad Request`. |
| 4 | `super_admin` edits setting without vs. with Owner delegation | Without: `403 Forbidden`. With: `201 Created`. |
| 5 | Owner revokes delegation → `super_admin` retries edit | `403 Forbidden`. |
| 6 | Non-`owner` attempts delegation `POST`/`DELETE` | `403 Forbidden`. |
| 7 | Setting change after order/payout creation | Existing order/payout snapshots remain unchanged. |

---

## 9. Acceptance Criteria

- [ ] `system_setting_versions` is strictly append-only; backdating is rejected.
- [ ] Effective value resolution selects greatest `effective_from <= t`.
- [ ] Backend enforces `owner` or active `system_setting_role_permissions` delegation on every write.
- [ ] Only the `owner` can grant or revoke delegations.
- [ ] Secrets are excluded; every change is written to `audit_logs` in the same transaction.
- [ ] Snapshot resolver integrates cleanly with `T-40`/`T-41` and `T-62`.
- [ ] All Vitest and Supertest tests in §8 pass.

---

## 10. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-14`, `T-89`.  
**Consuming tasks:** `T-40`, `T-41`, `T-62`, `T-84`, `T-85`, `T-95`.

---

## 11. Out of Scope

- System settings frontend UI (`T-95`).
- Secret/credential management (`T-05`).

---

## 12. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-82-system-settings

git add .
git commit -m "[T-82] Implement versioned system settings and role delegations"
git push origin feature/T-82-system-settings
```

---

## 13. Completion and Approval

**Task ID:** `T-82`  
**Task Name:** System Settings  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-14`, and `T-89` are implemented and test-ready.
