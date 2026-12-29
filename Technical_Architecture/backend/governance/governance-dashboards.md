# Task: Governance Dashboards

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-81  
**Task Name:** Governance Dashboards  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/governance/governance-dashboards.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-81` |
| Task Name | Governance Dashboards |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Backend (Read-Only Dashboard Aggregation APIs) |
| Folder | `backend/src/features/governance/` |
| Primary Read Tables | `users`, `seller_profiles`, `seller_verification_records`, `products`, `product_videos`, `orders`, `order_appeals`, `chat_violation_events`, `product_reviews`, `escrow_transactions`, `seller_payouts`, `owner_profiles`, `owner_successors`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-14`, `T-58`–`T-63`, `T-69`, `T-74`, `T-77`–`T-80`, and `T-89` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4; read-only) |

---

## 2. Objective

Provide **role-scoped, read-only dashboard summary APIs** for **`Admin`**, **`Super Admin`**, and **`Owner`**, strictly enforcing permission-gated, operational-oversight, read-only, and emergency-governance boundaries:

1. **Admin Dashboard API (`GET /api/admin/dashboard`):** Returns *only* the operational queue counts/metrics matching the Admin's currently active `user_permissions` (e.g., pending seller applications only if `manage_sellers`, pending products only if `approve_products`, open appeals only if `manage_appeals`, etc. — omitting unauthorized sections).
2. **Super Admin Dashboard API (`GET /api/super-admin/dashboard`):** Returns marketplace-wide operational queues, Admin account counts, recent audit summary, and delegated settings count (`T-82`).
3. **Owner Dashboard API (`GET /api/owner/dashboard`):** Returns high-level business KPIs, reconciled financial/escrow/payout summaries (`T-63`), Super Admin & succession governance status (`T-77`, `T-78`), emergency override readiness, and **strictly read-only** operational metrics.

**Hard prohibitions:**

- **Never** expose dashboard endpoints to `customer` or `seller` (`403 Forbidden`).
- **Never** return data for operational modules an `Admin` does not have permission for.
- **Never** expose write actions on dashboard endpoints.
- **Never** expose `password_hash`, OTPs, private evidence URLs, or Telebirr credentials.

---

## 3. API Endpoints

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 3.1 | `GET` | `/api/admin/dashboard` | Privileged (read) | `admin` (permission-filtered), `super_admin` |
| 3.2 | `GET` | `/api/super-admin/dashboard` | Privileged (read) | `super_admin` only |
| 3.3 | `GET` | `/api/owner/dashboard` | Privileged (read) | Active `owner` only |

---

## 4. Request and Response Contracts

### 4.1 Admin Dashboard (`GET /api/admin/dashboard`)

**Backend processing:**
1. Authenticate `admin` or `super_admin` (`403` for `customer`, `seller`, `owner` — `owner` uses `/api/owner/dashboard`).
2. Load caller's active permissions (`T-13`/`T-80`).
3. Populate `sections` strictly by permission:
   - `manage_sellers` → `pendingSellerApplications`
   - `approve_products` → `pendingProducts`
   - `moderate_product_videos` → `pendingVideos`
   - `manage_orders` → `activeOrders`, `disputedOrders`
   - `manage_appeals` → `openAppeals`
   - `view_chat_reports` / `moderate_chat` → `openChatViolations`
   - `moderate_reviews` → `pendingReviews`
   - `manage_payouts` → `pendingPayouts`
   - `view_escrow` → `escrowSummary`

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "role": "admin",
    "permissions": ["manage_appeals", "moderate_reviews"],
    "sections": {
      "appeals": { "openAppeals": 4 },
      "reviews": { "pendingReviews": 11 }
    }
  }
}
```

### 4.2 Super Admin Dashboard (`GET /api/super-admin/dashboard`)

Returns `operations` (all queue counts), `adminGovernance` (`activeAdmins`, `suspendedAdmins`), `delegatedSettingsCount`, and `recentAuditEventsCount` (`24h`).

### 4.3 Owner Dashboard (`GET /api/owner/dashboard`)

Returns:
- `governance`: `activeSuperAdmins`, `suspendedSuperAdmins`, `hasVerifiedSuccessor`, `activeRecoveryEvents`, `emergencyOverrideAvailable: true`
- `financeSummary` (read-only from `T-63` / `T-58`): `providerClearing`, `sellerHeld`, `sellerEligible`, `platformCommission`, `deliveryPayable`, `customerRefundPayable`, `reconciliationBalanced`
- `readOnlyOperationalOverview`: total customers, approved sellers, approved products, orders by status, open appeals, open chat violations (explicitly flagged `readOnly: true`).

---

## 5. Possible API Outcomes and Error Responses

| HTTP Status | Condition |
|---|---|
| `200 OK` | Role-scoped dashboard summary returned. |
| `401 Unauthorized` | Missing, invalid, or expired token. |
| `403 Forbidden` | Wrong role for the dashboard route. |
| `500 Internal Server Error` | Unexpected server/DB error (sanitized). |

---

## 6. Backend File Structure

```text
backend/src/features/governance/
├── controllers/
│   └── governanceDashboard.controller.js
├── routes/
│   └── governanceDashboard.routes.js
├── services/
│   └── governanceDashboard.service.js
└── models/
    └── governanceDashboard.model.js
```

---

## 7. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `admin` with `manage_appeals` only calls `GET /api/admin/dashboard` | `200 OK`; returns `appeals` section only; omits sellers/products/payouts. |
| 2 | `super_admin` calls `GET /api/super-admin/dashboard` | `200 OK` with operational + Admin governance counts. |
| 3 | `owner` calls `GET /api/owner/dashboard` | `200 OK` with KPIs, reconciled finance summary, governance status, and `readOnly: true` operational metrics. |
| 4 | Cross-role access (`admin` → `/owner/dashboard`, `customer` → any) | `403 Forbidden`. |

---

## 8. Acceptance Criteria

- [ ] Admin dashboard strictly filters returned sections by active `user_permissions`.
- [ ] Super Admin dashboard returns full operational + Admin governance overview.
- [ ] Owner dashboard returns KPIs, reconciled finance, Super Admin/succession governance, and read-only operational views.
- [ ] Cross-role and unauthenticated access are rejected (`403` / `401`).
- [ ] All Vitest and Supertest tests in §7 pass.

---

## 9. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-14`, `T-58`–`T-63`, `T-69`, `T-74`, `T-77`–`T-80`, `T-89`.  
**Consuming tasks:** `T-83` (Admin Dashboard UI), `T-84` (Super Admin Dashboard UI), `T-85` (Owner Dashboard UI).

---

## 10. Out of Scope

- Frontend dashboard UIs (`T-83`, `T-84`, `T-85`).
- Detailed Admin operational endpoints (`T-97`).

---

## 11. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-81-governance-dashboards

git add .
git commit -m "[T-81] Implement governance dashboard APIs"
git push origin feature/T-81-governance-dashboards
```

---

## 12. Completion and Approval

**Task ID:** `T-81`  
**Task Name:** Governance Dashboards  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-14`, and referenced domain tasks are implemented and test-ready.
