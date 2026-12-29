# Task: Owner Dashboard

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-85  
**Task Name:** Owner Dashboard  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/platform-owner/owner-dashboard.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-85` |
| Task Name | Owner Dashboard |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/owner/dashboard/` |
| Route | `/owner/dashboard` |
| Backend APIs | `T-81` (`GET /api/owner/dashboard`), `T-63` (`GET /api/finance/reports/summary`), `T-77` (`GET /api/owner/governance/status`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-15`, `T-16`, `T-63`, `T-77`, and `T-81` are implemented and test-ready |

---

## 2. Objective

Build the **`/owner/dashboard`** for the active **`Marketplace Owner`**, visually distinguishing **Owner Governance & Finance** from **Read-Only Operational Views** (`NFR-03`):

1. **Governance & Authority Panel:** Displays active/suspended `Super Admin` counts (`→ /owner/super-admins`, `T-86`), designated successor status (`→ /owner/succession`, `T-87`), recovery status (`→ /owner/recovery`, `T-87`), system settings link (`→ /owner/settings`, `T-95`), and emergency Admin override readiness (`T-77`).
2. **Reconciled Finance & Escrow KPIs (`T-63` / `T-81`):** Displays `providerClearing`, `sellerHeld`, `sellerEligible`, `platformCommission`, `deliveryPayable`, `customerRefundPayable`, and ledger `reconciliationBalanced` status badge (`ETB`).
3. **Read-Only Operational Overview:** Displays marketplace KPIs (customers, approved sellers, approved products, orders by status, open appeals, open chat violations) with an explicit **"Read-Only Operational View"** badge (`readOnly: true`) and read-only links to `/admin/appeals`, `/admin/chat-violations`, `/admin/reviews`, and `/admin/audit-log` — with **no** operational write controls.

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/owner/dashboard` | `OwnerDashboardPage.jsx` | Active `owner` only | Governance controls, reconciled finance/payout KPIs, succession, and read-only operational views |

Unauthenticated visitors redirect to `/admin/login` (`T-15`/`T-16`). Any non-`owner` role (`super_admin`, `admin`, `seller`, `customer`) sees the `T-07` unauthorized state.

---

## 4. Page Behavior

1. Fetch `GET /api/owner/dashboard` (`T-81`) via TanStack Query (`useOwnerDashboard`).
2. Visually separate the page into 3 distinct sections (per `NFR-03`):
   - **Section 1 — Owner Governance (Actionable with Step-Up Auth):** Super Admin management (`/owner/super-admins`), Succession (`/owner/succession`), Recovery (`/owner/recovery`), System Settings & Role Delegations (`/owner/settings`), and Emergency Admin Override modal/link.
   - **Section 2 — Reconciled Finance & Escrow (`ETB`, Read-Only):** Clearing, held, eligible, commission, delivery payable, customer refund payable, plus `reconciliationBalanced` indicator.
   - **Section 3 — Operational Snapshot (Strictly Read-Only):** Marked with a clear `Read-Only` pill; links to `/admin/appeals`, `/admin/chat-violations`, `/admin/reviews`, `/admin/audit-log`.
3. Use `T-07` loading skeletons and retryable error banner.

---

## 5. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── ownerDashboard.api.js
    ├── hooks/
    │   └── useOwnerDashboard.js
    └── features/
        └── owner/
            └── dashboard/
                ├── components/
                │   ├── GovernanceOverviewCard.jsx
                │   ├── FinanceReconciliationPanel.jsx
                │   └── ReadOnlyOperationsPanel.jsx
                └── pages/
                    └── OwnerDashboardPage.jsx
```

---

## 6. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Active `owner` loads `/owner/dashboard` | Renders Governance, Reconciled Finance (`ETB`), and Read-Only Operational sections with distinct visual badges. |
| 2 | `reconciliationBalanced === false` | Displays high-visibility reconciliation warning banner. |
| 3 | `super_admin`, `admin`, `seller`, or `customer` visits `/owner/dashboard` | `403` unauthorized state. |
| 4 | Responsive & keyboard accessibility (`T-101`) | Mobile/tablet/desktop layout and focus states pass. |

---

## 7. Acceptance Criteria

- [ ] `/owner/dashboard` requires active `owner` role (`T-16`).
- [ ] Clearly separates Owner governance, reconciled finance/payout summaries, and read-only operational views (`NFR-03`).
- [ ] Links cleanly to `/owner/super-admins`, `/owner/succession`, `/owner/recovery`, `/owner/settings`, and `/admin/audit-log`.
- [ ] All Vitest and React Testing Library tests in §6 pass.

---

## 8. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-15`, `T-16`, `T-63`, `T-77`, `T-81`.  
**Related tasks:** `T-86`, `T-87`, `T-93`, `T-95`, `T-101`.

---

## 9. Out of Scope

- Super Admin CRUD (`T-86`), Recovery/Succession flows (`T-87`), System Settings editor (`T-95`).

---

## 10. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-85-owner-dashboard

git add .
git commit -m "[T-85] Implement owner governance and finance dashboard"
git push origin feature/T-85-owner-dashboard
```

---

## 11. Completion and Approval

**Task ID:** `T-85` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
