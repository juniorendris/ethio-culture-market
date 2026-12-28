# Task: Seller Payout Dashboard

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Task ID:** T-65  
**Task Name:** Seller Payout Dashboard  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/seller/payout-dashboard.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-65` |
| Task Name | Seller Payout Dashboard |
| Milestone | 9 — Appeals, Escrow, and Seller Payouts |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/seller/payouts/` |
| Route | `/seller/payouts` |
| Backend APIs | `T-58` (`GET /api/escrow/accounts/me`, `GET /api/escrow/accounts/me/transactions`, `GET /api/escrow/orders/:orderId`), `T-62` (`GET /api/seller/payouts`, `GET /api/seller/payouts/:payoutId`), `T-50` (`GET /api/seller/orders?status=disputed`), `T-59` (`GET /api/orders/:orderId/appeals`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, `T-50`, `T-58`, `T-59`, and `T-62` are implemented and test-ready |

---

## 2. Objective

Build the authenticated **Seller** payout and escrow visibility dashboard at **`/seller/payouts`**.

The page must:

- display the seller's **held** (in fulfillment / 24h appeal window), **eligible** (ready for payout), and **paid / released** amounts derived from the `T-58` escrow ledger (`GET /api/escrow/accounts/me`), plus **pending / processing** payout totals from `T-62` (`GET /api/seller/payouts`);
- display **appeal-related holds** (disputed orders and active appeals freezing payout eligibility) with clear status explanation and links to the affected order;
- display a filterable, paginated **Payout History** table/cards (`GET /api/seller/payouts`) with an expandable or modal **Payout Detail** view (`GET /api/seller/payouts/:payoutId`) showing included orders (`payoutItems[]`), `payoutMode` (`manual` / `automatic`), `payoutMethod`, `providerReference`, and `failureReason`;
- display a filterable, paginated **Escrow Ledger Transactions** table/cards (`GET /api/escrow/accounts/me/transactions`) scoped strictly to the authenticated seller's account;
- **never** allow the seller to trigger, approve, verify, or mutate payouts or escrow balances directly (payouts are Admin-reviewed/verified in `T-62` under manual mode);
- **never** expose platform clearing totals, other sellers' data, customer overpayment liabilities, or raw provider credentials.

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/seller/payouts` | `SellerPayoutDashboardPage.jsx` | Authenticated `seller` | Escrow balance buckets (`held`, `eligible`, `paid`), pending/released payouts, appeal holds, and transaction history |

Unauthenticated visitors redirect to `/login` preserving the return-to path (`T-16`). Non-`seller` roles (`customer`, `admin`, `super_admin`, `owner`) see the `T-07` unauthorized state.

---

## 4. Page Behavior

### 4.1 Initial Load

1. Fetch in parallel via TanStack Query:
   - `GET /api/escrow/accounts/me?currency=ETB` (`T-58`) — `accountExists`, `accountStatus`, `balances: { held, eligible, paid }`.
   - `GET /api/seller/payouts?page=1&limit=20` (`T-62`) — paginated seller payouts (plus optional status-filtered queries or client-derived summary for `pending`/`processing` vs `paid` payouts on current view).
   - `GET /api/escrow/accounts/me/transactions?page=1&limit=20` (`T-58`) — paginated seller-scoped ledger entries.
   - `GET /api/seller/orders?status=disputed&page=1&limit=20` (`T-50`) — disputed orders with appeal-related payout holds.
2. When a user selects a payout row, fetch `GET /api/seller/payouts/:payoutId` (`T-62`) for `payoutItems[]`, `providerReference`, `requestedAt`, `processedAt`, and `completedAt`.
3. When a user expands a disputed order in the Appeal Holds section, fetch `GET /api/orders/:orderId/appeals` (`T-59`) and/or `GET /api/escrow/orders/:orderId` (`T-58`) to show `appealNumber`, `appealStatus`, `disputedAmount`, and `derivedBalances` (`sellerHeld`, `sellerEligible`, `sellerPaid`).

### 4.2 Page Sections

- **Dashboard Header & Payout Mode Notice:**
  - Title (*"Payouts & Escrow"*), currency badge (`ETB`), and account status badge (`active`, `restricted`, `suspended`, or *"No escrow activity yet"* when `accountExists === false`).
  - Informational notice explaining: *"Funds remain held during delivery and the 24-hour post-delivery appeal window before becoming eligible for manual payout."*
- **Balance Summary Cards (4 KPI cards):**
  1. **Held in Escrow (`balances.held`):** Funds awaiting delivery confirmation and the 24-hour appeal window (or held during an open appeal).
  2. **Eligible for Payout (`balances.eligible`):** Cleared funds ready for Admin payout processing.
  3. **Pending / Processing Payouts:** Sum of payouts currently in `pending`, `under_review`, `approved`, or `processing` status.
  4. **Released / Paid (`balances.paid` / paid payouts):** Total funds disbursed and verified.
  *(All amounts formatted as `ETB X,XXX.XX` from backend decimal strings — never use JS floating-point math.)*
- **Appeal-Related Holds Panel:**
  - Lists orders in `disputed` status (`T-50`) with a clear warning badge (*"Payout Frozen — Open Appeal"*), showing `orderNumber`, `totalAmount`, linked `appealNumber`, `appealStatus` (`submitted`, `under_review`, `awaiting_information`), `disputedAmount`, and link to `/seller/orders/:orderId` (`T-56`).
  - Empty state when no active appeal holds exist (*"No orders currently held by open appeals."*).
- **Tab 1 — Payouts History (`GET /api/seller/payouts`):**
  - Filter by `status` (`All`, `pending`, `under_review`, `approved`, `processing`, `paid`, `failed`, `rejected`, `reversed`) and date range (`from`, `to`).
  - Columns / mobile cards: `payoutReference`, `amount` (`ETB`), `payoutMode` (`manual` / `automatic`), `payoutMethod`, `payoutStatus` badge, `providerReference`, `requestedAt`, `completedAt`, and **View Details** action.
  - **Payout Detail Drawer / Modal (`GET /api/seller/payouts/:payoutId`):** Displays `payoutItems[]` (`orderId`, `amount`, `itemStatus`), `failureReason` (if `failed` / `rejected`), and timestamps.
- **Tab 2 — Escrow Ledger Transactions (`GET /api/escrow/accounts/me/transactions`):**
  - Filter by `balanceBucket` (`All`, `held`, `eligible`, `paid`), `transactionType`, `orderId`, and date range (`from`, `to`).
  - Columns / mobile cards: `createdAt`, `transactionType`, `balanceBucket`, `direction` (`C` credit / `D` debit), `amount` (`ETB`), `orderId`, `referenceNumber`, `description`.
  - Never shows `journalReference` across multi-seller checkouts or platform clearing/commission rows (`T-58` already omits them).

### 4.3 States & Prohibitions

- **Loading:** `T-07` skeleton cards and table rows.
- **Empty:** Helpful empty state when `accountExists === false` or no payouts/transactions match filters.
- **Error:** Retryable error banner (`T-07`).
- **Hard UI prohibitions:** Never render a "Request Payout" or "Withdraw" button unless an approved seller-initiated endpoint is added in the future (not in `T-62`). Never render other sellers' data, `PROVIDER_CLEARING`, `CUSTOMER_REFUND_PAYABLE`, or raw provider secrets.

---

## 5. API Integration Summary

All calls use the `T-06` shared Axios instance and TanStack Query hooks.

| Task | Method & Path | Query / Params | Key Response Fields (`data`) |
|---|---|---|---|
| `T-58` | `GET /api/escrow/accounts/me` | `currency=ETB` | `accountExists`, `escrowAccountId`, `accountStatus`, `balances: { held, eligible, paid }` |
| `T-58` | `GET /api/escrow/accounts/me/transactions` | `currency`, `orderId?`, `balanceBucket?`, `transactionType?`, `from?`, `to?`, `page`, `limit` | `items[]`, `pagination` |
| `T-58` | `GET /api/escrow/orders/:orderId` | `:orderId` | `payoutEligibilityStatus`, `derivedBalances: { sellerHeld, sellerEligible, sellerPaid }` |
| `T-62` | `GET /api/seller/payouts` | `status?`, `from?`, `to?`, `page`, `limit` | `items[]`, `pagination` |
| `T-62` | `GET /api/seller/payouts/:payoutId` | `:payoutId` | `payoutReference`, `amount`, `payoutMode`, `payoutMethod`, `payoutStatus`, `providerReference`, `failureReason`, `payoutItems[]` |
| `T-50` | `GET /api/seller/orders` | `status=disputed`, `page`, `limit` | `orders[]`, `pagination` |
| `T-59` | `GET /api/orders/:orderId/appeals` | `:orderId` | `orderId`, `items[]` (`appealNumber`, `appealStatus`, `disputedAmount`) |

### Error Handling

| HTTP Status | Seller-Safe UI Behavior |
|---|---|
| `400 Bad Request` | Inline filter validation message (e.g., invalid date range `from > to`) |
| `401 Unauthorized` | Redirect to `/login` with return-to path (`T-16`) |
| `403 Forbidden` | Access-denied state (`T-07`) |
| `404 Not Found` | Safe not-found notice on payout detail drawer or missing seller profile |
| `429 Too Many Requests` | Rate-limit banner; pause auto-refetch briefly |
| `500 Internal Server Error` | Generic retryable error state |

---

## 6. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── sellerPayouts.api.js
    ├── hooks/
    │   └── useSellerPayouts.js
    └── features/
        └── seller/
            └── payouts/
                ├── components/
                │   ├── PayoutSummaryCards.jsx
                │   ├── AppealHoldsPanel.jsx
                │   ├── PayoutHistoryTable.jsx
                │   ├── PayoutDetailModal.jsx
                │   └── EscrowTransactionsTable.jsx
                └── pages/
                    └── SellerPayoutDashboardPage.jsx
```

---

## 7. Testing Requirements

Use **Vitest** and **React Testing Library**:

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Seller with `accountExists: false` | Displays `"0.00"` balances and friendly empty state without errors. |
| 2 | Seller with `held`, `eligible`, `paid`, and `processing` payouts | Renders accurate `ETB` KPI cards, payout rows, and transaction ledger rows. |
| 3 | Seller with disputed order (`AppealHoldsPanel`) | Shows appeal-related hold banner with `appealNumber`, `appealStatus`, `disputedAmount`, and link to `/seller/orders/:orderId`. |
| 4 | Open payout detail modal (`GET /api/seller/payouts/:payoutId`) | Displays `payoutItems[]`, `payoutMode`, `providerReference`, and `failureReason` if failed. |
| 5 | Filter transactions by `balanceBucket` (`held`, `eligible`, `paid`) and date range | Sends valid query params and resets `page` to `1`. |
| 6 | Invalid filter (`from > to`) | Blocked client-side with inline validation message. |
| 7 | `401`, `403`, `404`, `500` responses | Handled cleanly via `T-07` error/unauthorized components. |
| 8 | Security/privacy check | No `sellerId` sent in query, no other seller data, no platform clearing/overpayment rows, no payout-create/withdraw button rendered. |
| 9 | Responsive & keyboard accessibility (`T-101`) | Mobile cards + desktop tables, accessible tabs, modal focus trap, keyboard navigation. |

---

## 8. Acceptance Criteria

- [ ] `/seller/payouts` requires authenticated `seller` role (`T-16`).
- [ ] Displays `held`, `eligible`, `pending/processing`, and `paid/released` `ETB` balances from `T-58` and `T-62`.
- [ ] Displays appeal-related holds for disputed orders with appeal status and order links.
- [ ] Displays paginated payout history + payout detail breakdown (`payoutItems[]`, mode, reference, failure reason).
- [ ] Displays paginated seller-scoped escrow ledger transactions with bucket/type/date filters.
- [ ] Never exposes platform clearing, other sellers' records, or unapproved withdrawal actions.
- [ ] All Vitest and React Testing Library tests in §7 pass.

---

## 9. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-16`, `T-50`, `T-56`, `T-58`, `T-59`, `T-62`.  
**Related tasks:** `T-99` (Seller Dashboard), `T-101` (Responsive/Accessible Layout).

---

## 10. Out of Scope

- Admin payout creation/initiation/verification/adjustments UI (`T-62` backend / Admin dashboard).
- Seller order fulfillment controls (`T-56`).
- Customer appeal submission (`T-64`).

---

## 11. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-65-seller-payout-dashboard

# Implement and test changes

git add .
git commit -m "[T-65] Implement seller payout dashboard"
git push origin feature/T-65-seller-payout-dashboard
```

---

## 12. Completion and Approval

**Task ID:** `T-65`  
**Task Name:** Seller Payout Dashboard  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-06`, `T-07`, `T-16`, `T-50`, `T-58`, `T-59`, and `T-62` are implemented and test-ready.
