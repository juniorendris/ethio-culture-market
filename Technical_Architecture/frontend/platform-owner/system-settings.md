# Task: System Settings Interface

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 13 — Security, Audit Logging, and Compliance  
**Task ID:** T-95  
**Task Name:** System Settings Interface  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/platform-owner/system-settings.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-95` |
| Task Name | System Settings Interface |
| Milestone | 13 — Security, Audit Logging, and Compliance |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/governance/settings/` |
| Routes | `/owner/settings`, `/super-admin/settings` |
| Backend APIs | `T-82` (`GET /api/settings`, `GET /api/settings/:settingKey/versions`, `POST /api/settings/:settingKey/versions`, `POST /api/owner/settings/:settingKey/delegations`, `DELETE /api/owner/settings/:settingKey/delegations/:roleName`), `T-14` (step-up auth) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-14`, `T-15`, `T-16`, and `T-82` are implemented and test-ready |

---

## 2. Objective

Build **`/owner/settings`** (full Owner configuration + role delegation) and **`/super-admin/settings`** (read-only for non-delegated settings; editable **only** for settings actively delegated to `super_admin` in `system_setting_role_permissions`):

1. **Settings Registry View (`GET /api/settings`):** Display each setting (`appeal_window_hours`, `reservation_ttl_minutes`, `max_open_checkouts`, `commission_rate`, `delivery_fee_calculation_rule`, `payout_mode`), its current effective value, any scheduled future version, and active `delegatedRoles[]`.
2. **Create New Effective-Dated Version (`POST /api/settings/:settingKey/versions`):**
   - Validate type & domain bounds client-side (`commission_rate`: `0..1`, `appeal_window_hours`: `1..720`, etc.), `effectiveFrom >= NOW()`, and required `changeReason` (`5..1000` chars).
   - Explain clearly: *"Setting changes create a new append-only version and do not alter existing orders, shipments, or payouts."*
   - Require `T-14` step-up verification for `Owner` writes.
3. **Version History Drawer (`GET /api/settings/:settingKey/versions`):** Chronological append-only version history (`settingValue`, `effectiveFrom`, `recordedAt`, `changedByUserId`, `changeReason`).
4. **Role Delegation Controls (`/owner/settings` only):** Allow `Owner` (with `T-14` step-up) to grant or revoke edit delegation for `super_admin` (`POST`/`DELETE .../delegations`). Completely hidden on `/super-admin/settings`.
5. **Read-only enforcement on `/super-admin/settings`:** Disable edit buttons and display a *"Read-Only — Not Delegated by Owner"* badge on any setting where `super_admin` is not in `delegatedRoles[]`.

---

## 3. Frontend Routes & File Structure

| Route | Component | Access |
|---|---|---|
| `/owner/settings` | `OwnerSettingsPage.jsx` | Active `owner` only |
| `/super-admin/settings` | `SuperAdminSettingsPage.jsx` | `super_admin` only (read-only unless delegated) |

```text
frontend/src/
├── api/systemSettings.api.js
├── hooks/useSystemSettings.js
└── features/governance/settings/
    ├── components/{SettingCard.jsx, NewSettingVersionModal.jsx, SettingHistoryDrawer.jsx, SettingDelegationPanel.jsx}
    └── pages/{OwnerSettingsPage.jsx, SuperAdminSettingsPage.jsx}
```

---

## 4. Testing, Acceptance Criteria & Completion

- [ ] `/owner/settings` supports viewing, creating new future/current versions (`T-14` step-up), viewing history, and managing role delegations.
- [ ] `/super-admin/settings` enables editing **only** for settings with `super_admin` in `delegatedRoles[]` and shows read-only state for others.
- [ ] Rejects backdated `effectiveFrom` and invalid types/bounds.
- [ ] Vitest + RTL tests pass; accessible (`T-101`).

**Task ID:** `T-95` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
