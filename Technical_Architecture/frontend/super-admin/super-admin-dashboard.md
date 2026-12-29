# Task: Super Admin Dashboard

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-84  
**Task Name:** Super Admin Dashboard  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/super-admin/super-admin-dashboard.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-84` |
| Task Name | Super Admin Dashboard |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/superAdmin/dashboard/` |
| Route | `/super-admin/dashboard` |
| Backend APIs | `T-81` (`GET /api/super-admin/dashboard`), `T-82` (`GET /api/settings`), `T-89` (recent audit logs) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-15`, `T-16`, `T-81`, and `T-82` are implemented and test-ready |

---

## 2. Objective

Build the **`/super-admin/dashboard`** for authenticated **`Super Admin`** users, providing:

1. **Operational oversight:** Marketplace-wide queue counts (sellers, products, videos, orders, appeals, chat violations, reviews, payouts) with direct links to operational views (`/admin/appeals`, `/admin/chat-violations`, `/admin/reviews`).
2. **Admin & permission governance summary:** Active vs. suspended `Admin` counts (`adminGovernance`) with quick navigation to **`/super-admin/admins`** (`T-86`).
3. **Audit log access:** Recent 24h audit count with navigation to **`/admin/audit-log`** (`T-93`).
4. **Delegated settings visibility:** Count/status of settings delegated to `super_admin` by the Owner (`T-82`), linking to **`/super-admin/settings`** (`T-95`) — disabling/hiding edit controls for non-delegated settings.
5. **Hard role boundaries:** Never render Super Admin account management (`/owner/super-admins`) or Owner succession/recovery (`/owner/succession`, `/owner/recovery`).

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/super-admin/dashboard` | `SuperAdminDashboardPage.jsx` | Authenticated `super_admin` only | Operational oversight, Admin governance, audit link, and delegated settings |

Unauthenticated visitors redirect to `/admin/login` (`T-15`/`T-16`). `admin`, `owner`, `seller`, and `customer` see the `T-07` unauthorized state.

---

## 4. Page Behavior

1. Fetch `GET /api/super-admin/dashboard` (`T-81`) and optionally `GET /api/settings` (`T-82`, to list which settings have `super_admin` in `delegatedRoles[]`).
2. Render 4 clear dashboard groups:
   - **Admin Governance:** `activeAdmins`, `suspendedAdmins`, CTA → `/super-admin/admins`.
   - **Marketplace Operations:** Queue cards for sellers, products, videos, orders, appeals, chat violations, reviews, payouts.
   - **Delegated System Settings:** Shows `delegatedSettingsCount` and links to `/super-admin/settings` (explicitly noting *"Only Owner-delegated settings are editable"*).
   - **Audit Oversight:** `recentAuditEventsCount` (24h) + link to `/admin/audit-log`.
3. Use `T-07` loading, empty, and retryable error states.

---

## 5. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── superAdminDashboard.api.js
    ├── hooks/
    │   └── useSuperAdminDashboard.js
    └── features/
        └── superAdmin/
            └── dashboard/
                ├── components/
                │   ├── AdminGovernanceCard.jsx
                │   ├── OperationsOversightGrid.jsx
                │   └── DelegatedSettingsCard.jsx
                └── pages/
                    └── SuperAdminDashboardPage.jsx
```

---

## 6. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Authenticated `super_admin` loads `/super-admin/dashboard` | Renders operations grid, Admin governance counts, audit count, and delegated settings card. |
| 2 | `admin`, `owner`, `seller`, or `customer` visits `/super-admin/dashboard` | `403` unauthorized state. |
| 3 | Verify no Owner succession or Super Admin management links exist | Never rendered for `super_admin`. |
| 4 | Responsive & keyboard accessibility (`T-101`) | Mobile/tablet/desktop grid and focus states pass. |

---

## 7. Acceptance Criteria

- [ ] `/super-admin/dashboard` enforces `super_admin` role (`T-16`).
- [ ] Displays operational oversight, Admin/permission management link (`/super-admin/admins`), audit log link (`/admin/audit-log`), and delegated settings link (`/super-admin/settings`).
- [ ] Never exposes Owner-only governance (`/owner/super-admins`, `/owner/succession`, `/owner/recovery`).
- [ ] All Vitest and React Testing Library tests in §6 pass.

---

## 8. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-15`, `T-16`, `T-81`, `T-82`.  
**Related tasks:** `T-86`, `T-93`, `T-95`, `T-101`.

---

## 9. Out of Scope

- Admin/Super Admin account CRUD UI (`T-86`), System Settings form (`T-95`), Audit Log Viewer (`T-93`).

---

## 10. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-84-super-admin-dashboard

git add .
git commit -m "[T-84] Implement super admin dashboard"
git push origin feature/T-84-super-admin-dashboard
```

---

## 11. Completion and Approval

**Task ID:** `T-84` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
