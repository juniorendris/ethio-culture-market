# Task: Admin Dashboard

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-83  
**Task Name:** Admin Dashboard  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/admin/admin-dashboard.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-83` |
| Task Name | Admin Dashboard |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/admin/dashboard/` |
| Route | `/admin/dashboard` |
| Backend APIs | `T-81` (`GET /api/admin/dashboard`), `T-97` (`GET /api/admin/dashboard/overview` when implemented) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-15`, `T-16`, and `T-81` are implemented and test-ready |

---

## 2. Objective

Build the permission-gated **`/admin/dashboard`** for authenticated **`Admin`** (and **`Super Admin`**) accounts:

- Fetch active permissions and permission-filtered queue counts from `T-81` (`GET /api/admin/dashboard`).
- Dynamically render **only** the operational cards and navigation links the Admin is permitted to access (users/sellers, catalog/videos, orders, appeals `/admin/appeals`, chat moderation `/admin/chat-violations`, reviews `/admin/reviews`, payouts/escrow).
- Display an empty-permissions notice if an Admin currently has zero assigned permissions.
- **Never** render Admin account management, Super Admin management, Owner succession/recovery, or system settings controls (`403` / hidden).
- Treat frontend permission hiding strictly as UX; backend RBAC (`T-13`) remains authoritative.

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/admin/dashboard` | `AdminDashboardPage.jsx` | Authenticated `admin` or `super_admin` | Permission-gated operational queues & navigation |

Unauthenticated visitors redirect to `/admin/login` (`T-15`/`T-16`). `customer`, `seller`, and `owner` (who uses `/owner/dashboard`) see the `T-07` unauthorized state.

---

## 4. Page Behavior & Permission Mapping

1. Fetch `GET /api/admin/dashboard` via TanStack Query (`useAdminDashboard`).
2. Render cards **only** for sections returned by the backend (matching `permissions[]`):
   - `manage_sellers` → **Pending Seller Applications**
   - `approve_products` → **Pending Products**
   - `moderate_product_videos` → **Pending Product Videos**
   - `manage_orders` → **Active & Disputed Orders**
   - `manage_appeals` → **Open Appeals** → links to `/admin/appeals` (`T-66`)
   - `view_chat_reports` / `moderate_chat` → **Chat Violations** → links to `/admin/chat-violations` (`T-72`)
   - `moderate_reviews` → **Pending Reviews** → links to `/admin/reviews` (`T-76`)
   - `manage_payouts` / `view_escrow` → **Pending Payouts / Escrow Summary**
3. Handle `T-07` loading skeletons, zero-permission empty state, and retryable error banner.

---

## 5. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── adminDashboard.api.js
    ├── hooks/
    │   └── useAdminDashboard.js
    └── features/
        └── admin/
            └── dashboard/
                ├── components/
                │   ├── PermissionSummaryBadges.jsx
                │   └── OperationalQueueCard.jsx
                └── pages/
                    └── AdminDashboardPage.jsx
```

---

## 6. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `admin` with `manage_appeals` & `moderate_reviews` only | Renders only Appeals & Reviews cards; hides Sellers, Products, Chat, Payouts. |
| 2 | `admin` with `permissions: []` | Displays empty-permissions notice. |
| 3 | `customer`, `seller`, or `owner` visits `/admin/dashboard` | `403` unauthorized state. |
| 4 | Responsive grid & keyboard navigation (`T-101`) | Accessible cards, focus states, mobile/tablet/desktop layout. |

---

## 7. Acceptance Criteria

- [ ] `/admin/dashboard` requires `admin` or `super_admin` (`T-16`).
- [ ] Renders only sections matching backend `permissions[]` and `sections`.
- [ ] Links cleanly to `/admin/appeals`, `/admin/chat-violations`, and `/admin/reviews`.
- [ ] Never exposes Super Admin / Owner governance controls.
- [ ] All Vitest and React Testing Library tests in §6 pass.

---

## 8. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-15`, `T-16`, `T-81`.  
**Related tasks:** `T-66`, `T-72`, `T-76`, `T-97`, `T-101`.

---

## 9. Out of Scope

- Super Admin dashboard (`T-84`), Owner dashboard (`T-85`), Admin account management (`T-86`).

---

## 10. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-83-admin-dashboard

git add .
git commit -m "[T-83] Implement permission-gated admin dashboard"
git push origin feature/T-83-admin-dashboard
```

---

## 11. Completion and Approval

**Task ID:** `T-83` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
