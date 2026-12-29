# Task: Admin and Super Admin Account Interfaces

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-86  
**Task Name:** Admin and Super Admin Account Interfaces  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/governance/account-management.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-86` |
| Task Name | Admin and Super Admin Account Interfaces |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/governance/accounts/` |
| Routes | `/super-admin/admins`, `/owner/super-admins` |
| Backend APIs | `T-79` (`GET/POST/PATCH /api/super-admin/admins*`), `T-80` (`GET /api/super-admin/permissions`, `GET/POST/PUT/DELETE /api/super-admin/admins/:userId/permissions*`), `T-78` (`GET/POST/PATCH /api/owner/super-admins*`), `T-14` (step-up re-auth) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-14`, `T-15`, `T-16`, `T-78`, `T-79`, and `T-80` are implemented and test-ready |

---

## 2. Objective

Build the two strictly role-separated privileged account management interfaces:

1. **`/super-admin/admins` (Super Admin → Admin Accounts & Permissions):**
   - List, search, and filter `Admin` accounts (`T-79`).
   - Create new `Admin` accounts with initial permissions (`POST /api/super-admin/admins`).
   - Edit `Admin` profile metadata (`PATCH /api/super-admin/admins/:userId`).
   - Suspend, restrict, restore, or deactivate `Admin` accounts with required `reason` (`PATCH .../status`).
   - Manage granular `Admin` permissions (`T-80` checkbox matrix calling `PUT /api/super-admin/admins/:userId/permissions` with `reason`).
   - Show read-only view if visited by `owner` (Owner emergency overrides belong to `T-77` / `/owner/dashboard`).
2. **`/owner/super-admins` (Owner-Only → Super Admin Accounts):**
   - Strictly restricted to active **`Owner`** (`super_admin`, `admin`, `seller`, `customer` receive `403` unauthorized state).
   - List `Super Admin` accounts (`GET /api/owner/super-admins`).
   - Appoint new `Super Admin` accounts (`POST /api/owner/super-admins`) and suspend, restrict, restore, or remove (`deactivated`) `Super Admin` accounts (`PATCH .../status`), prompting `T-14` step-up authentication before submitting writes.

---

## 3. Frontend Routes

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/super-admin/admins` | `AdminAccountsPage.jsx` | `super_admin` (read+write), `owner` (read-only) | Create, update, suspend, and assign permissions to `Admin` accounts |
| `/owner/super-admins` | `SuperAdminAccountsPage.jsx` | Active `owner` only | Appoint, suspend, restrict, restore, and remove `Super Admin` accounts |

Unauthenticated visitors redirect to `/admin/login` (`T-15`/`T-16`).

---

## 4. Page Behavior

### 4.1 `/super-admin/admins`
- Fetch `GET /api/super-admin/admins` and `GET /api/super-admin/permissions`.
- **Create Admin Modal:** `fullName`, `email` / `phone` (at least one), `temporaryPassword` (12–64 chars, never logged or persisted in state after submit), optional initial `permissions[]`.
- **Permissions Drawer (`PUT /api/super-admin/admins/:userId/permissions`):** Displays grouped checkboxes from `permissions[]`, pre-checked from `activePermissions[]`, requires `reason`, and notes *"Permission changes take effect immediately."*
- **Status Action Modal (`PATCH .../status`):** `suspend`, `restrict`, `restore`, `deactivate` with required `reason` (`10..1000` chars). Disables restore on `deactivated` accounts.

### 4.2 `/owner/super-admins`
- Fetch `GET /api/owner/super-admins`.
- **Step-Up Gate (`T-14`):** Before executing `POST /api/owner/super-admins` or `PATCH .../status`, ensure valid step-up verification token (prompt re-auth modal if expired/absent).
- **Appoint Modal:** `fullName`, `email`/`phone`, `temporaryPassword`, `reason` (`5..500` chars).
- **Status Modal:** `suspend`, `restrict`, `restore`, `remove` (terminal `deactivated`, requires explicit confirmation warning) + `reason` (`10..1000` chars).

---

## 5. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── governanceAccounts.api.js
    ├── hooks/
    │   └── useGovernanceAccounts.js
    └── features/
        └── governance/
            └── accounts/
                ├── components/
                │   ├── CreateAdminModal.jsx
                │   ├── AdminPermissionsDrawer.jsx
                │   ├── AccountStatusModal.jsx
                │   └── AppointSuperAdminModal.jsx
                └── pages/
                    ├── AdminAccountsPage.jsx
                    └── SuperAdminAccountsPage.jsx
```

---

## 6. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `super_admin` creates Admin & syncs permissions on `/super-admin/admins` | Calls `T-79`/`T-80` endpoints and updates table. |
| 2 | `super_admin` visits `/owner/super-admins` | `403` unauthorized state. |
| 3 | `owner` appoints & suspends Super Admin on `/owner/super-admins` with step-up | Calls `T-78` endpoints and updates list. |
| 4 | `admin`, `seller`, or `customer` visits either route | `403` unauthorized state. |
| 5 | Responsive & keyboard accessibility (`T-101`) | Accessible modals/drawers, focus trap, mobile cards. |

---

## 7. Acceptance Criteria

- [ ] `/super-admin/admins` enforces `super_admin` write access (`owner` read-only) and supports Admin CRUD, status actions, and `T-80` permission assignment.
- [ ] `/owner/super-admins` enforces active `owner` only with `T-14` step-up auth for appointment and status transitions.
- [ ] Passwords are cleared from React state immediately after submission.
- [ ] All Vitest and React Testing Library tests in §6 pass.

---

## 8. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-14`, `T-15`, `T-16`, `T-78`, `T-79`, `T-80`.  
**Related tasks:** `T-84`, `T-85`, `T-101`.

---

## 9. Out of Scope

- Owner succession & recovery (`/owner/succession`, `/owner/recovery`, `T-87`).
- Owner emergency Admin override (`T-77` / `T-85`).

---

## 10. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-86-account-management-interfaces

git add .
git commit -m "[T-86] Implement admin and super admin account interfaces"
git push origin feature/T-86-account-management-interfaces
```

---

## 11. Completion and Approval

**Task ID:** `T-86` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
