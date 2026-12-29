# Task: Seller Dashboard

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 14 — Frontend Integration and User Experience  
**Task ID:** T-99  
**Task Name:** Seller Dashboard  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/seller/seller-dashboard.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-99` |
| Task Name | Seller Dashboard |
| Milestone | 14 — Frontend Integration and User Experience |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/seller/dashboard/` |
| Route | `/seller/dashboard` |
| Backend APIs | `T-96` (`GET /api/seller/dashboard`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-15`, `T-16`, and `T-96` are implemented and test-ready |

---

## 2. Objective

Build the authenticated **Seller Dashboard** at **`/seller/dashboard`**, giving sellers a unified operational overview with quick navigation to their shop, products, short videos, inventory, fulfillment orders, moderated chat, appeals, and payouts:

- Fetch `GET /api/seller/dashboard` (`T-96`) via TanStack Query (`useSellerDashboard`).
- Display **Shop & Verification Banner** (`shopName`, `sellerType`, `verificationStatus`, `payoutStatus`): if `verificationStatus !== 'approved'`, show a prominent notice explaining that product/video publishing is gated until verification approval, linking to `/seller/verification` (`T-22`).
- Display **KPI & Action Cards:**
  - **Catalog & Inventory:** `totalProducts`, `approvedProducts`, `pendingProducts`, `lowStockVariants` → `/seller/products` (`T-32`)
  - **Short Videos:** `totalVideos`, `approvedVideos`, `pendingVideos` → `/seller/videos` (`T-38`)
  - **Orders & Fulfillment:** `confirmed`, `processing`, `dispatched`, `delivered`, `disputed`, `completed` → `/seller/orders` (`T-56`)
  - **Moderated Chat:** `unreadMessagesCount`, `activeConversations` → `/messages` (`T-71`)
  - **Appeals:** `openAppealsCount` (if `> 0`, warning badge) → `/seller/orders?status=disputed` (`T-56`)
  - **Escrow & Payouts (`ETB`):** `held`, `eligible`, `pendingOrProcessingPayouts`, `paid` → `/seller/payouts` (`T-65`)
- **Never** display other sellers' data, platform clearing totals, or unapproved withdrawal buttons.

---

## 3. Frontend Route, File Structure & Testing

| Route | Component | Access |
|---|---|---|
| `/seller/dashboard` | `SellerDashboardPage.jsx` | Authenticated `seller` only (`401 → /login`, other roles → `403`) |

```text
frontend/src/
├── api/sellerDashboard.api.js
├── hooks/useSellerDashboard.js
└── features/seller/dashboard/
    ├── components/{ShopVerificationBanner.jsx, SellerKpiGrid.jsx}
    └── pages/SellerDashboardPage.jsx
```

**Tests (Vitest + RTL):** Renders all 6 KPI groups from `T-96`, shows verification warning when unapproved, shows `403` for non-sellers, passes responsive/accessibility checks (`T-101`).

---

## 4. Acceptance Criteria & Completion

- [ ] `/seller/dashboard` requires `seller` role (`T-16`).
- [ ] Displays shop/verification status, catalog/inventory, videos, orders, unread chat, open appeals, and escrow/payout summary (`ETB`).
- [ ] Links cleanly to `/seller/profile`, `/seller/verification`, `/seller/products`, `/seller/videos`, `/seller/orders`, `/messages`, and `/seller/payouts`.
- [ ] Vitest + RTL tests pass.

**Task ID:** `T-99` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
