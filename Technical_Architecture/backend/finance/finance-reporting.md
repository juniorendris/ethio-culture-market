# Task: Finance Reporting

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Task ID:** T-63  
**Task Name:** Finance Reporting  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/finance/finance-reporting.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-63` |
| Task Name | Finance Reporting |
| Milestone | 9 — Appeals, Escrow, and Seller Payouts |
| Layer | Backend (Read-Only Reporting API & Aggregation Services) |
| Folder | `backend/src/features/finance/` |
| Primary Read Tables | `escrow_accounts`, `escrow_transactions`, `payments`, `refunds`, `refund_items`, `refund_delivery_items`, `seller_payouts`, `payout_items`, `payout_adjustments`, `orders`, `checkouts`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-47`, `T-58`, `T-60`, `T-61`, and `T-62` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §1.4, §11.1–11.4, §12.1–12.2, §13.1–13.3, §19.1); no new tables or columns required |

---

## 2. Objective

Provide **strictly read-only, ledger-reconciled financial reports** for marketplace governance and oversight, covering:

1. **Executive Financial & Clearing Summary:** Reconciled platform clearing balance, total seller `held`, `eligible`, and `paid` balances, gross vs. reversed platform commission, delivery payable, and customer overpayment liability (`CUSTOMER_REFUND_PAYABLE`), alongside period payment, refund, and payout totals.
2. **Escrow Breakdown Report:** Account-by-account derived balances (`SELLER` and platform accounts) computed strictly from immutable `escrow_transactions`.
3. **Refunds Report:** Reconciled breakdown across all four `refund_scope` categories (`item`, `shipment_fee`, `order_cancellation`, `checkout_overpayment`), including proportional commission reversals and delivery-fee refunds.
4. **Seller Payouts Report:** Reconciled payout totals by `payout_status` and `payout_mode` snapshot, plus `payout_adjustments` summaries.
5. **Reconciliation & Integrity Report:** Live read-only ledger integrity verification (`T-58` `reconcileLedgerBalances`) combined with recent `T-61` nightly reconciliation audit history.

**Hard prohibitions:**

- **Never** expose any write (`POST`, `PUT`, `PATCH`, `DELETE`) endpoint in `T-63`.
- **Never** allow `customer`, `seller`, or unpermitted `admin` accounts to access `/api/finance/reports/*` (`403 Forbidden`).
- **Never** read balances from mutable summary columns; derive all escrow numbers from immutable `escrow_transactions`.
- **Never** expose Telebirr API secrets, raw `provider_webhook_events` payloads, customer passwords, or private evidence storage paths.
- **Never** mutate financial records or hide reconciliation discrepancies.

---

## 3. Open Decisions and Alignment Notes

| # | Topic | Status / Source Note | Handling in `T-63` |
|---|---|---|---|
| 3.1 | **Admin access to finance reports** | `MASTER_TASK_LIST.md` (`T-63`) specifies *"Owner read-only and Super Admin-authorized visibility"*. `db_ design.md` §4.3 lists `view_escrow` as an example Admin permission, while `T-03` does not seed role grants. | Restrict `/api/finance/reports/*` strictly to **`owner`** (read-only) and **`super_admin`**. Deny `admin`, `seller`, and `customer` with `403 Forbidden`. If the Owner later delegates a specific report to an `admin` role permission, it can be added via `T-13` middleware without changing report logic. |
| 3.2 | **Tax & discount reporting** | Tax treatment and discount allocation remain undefined in `SRS v1.4` and `db_ design.md` §1.4. | Report `orders.subtotal` (agreed discounted merchandise amount), `commission_total`, and `delivery_total` verbatim. Do not invent tax or discount-breakdown columns. |
| 3.3 | **CSV / PDF export** | Neither `SRS v1.4` nor `MASTER_TASK_LIST.md` mandates file export formats in `T-63`. | Return structured JSON responses with pagination. File export (CSV/PDF) is out of scope for v1.0. |

---

## 4. API Endpoints

All endpoints are **read-only (`GET`)** and enforce `T-13` authentication + RBAC (`owner` or `super_admin` only; all other roles receive `403 Forbidden`).

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 4.1 | `GET` | `/api/finance/reports/summary` | Privileged (read-only) | `owner`, `super_admin` |
| 4.2 | `GET` | `/api/finance/reports/escrow` | Privileged (read-only) | `owner`, `super_admin` |
| 4.3 | `GET` | `/api/finance/reports/refunds` | Privileged (read-only) | `owner`, `super_admin` |
| 4.4 | `GET` | `/api/finance/reports/payouts` | Privileged (read-only) | `owner`, `super_admin` |
| 4.5 | `GET` | `/api/finance/reports/reconciliation` | Privileged (read-only) | `owner`, `super_admin` |

All endpoints use `T-04` JSON response/error conventions, parameterized PostgreSQL queries, and the shared pool (`src/database/connection.js`).

---

## 5. Request and Response Contracts

### 5.1 Executive Finance Summary

**Endpoint:** `GET /api/finance/reports/summary`  
**Access:** `owner` (read-only), `super_admin`  

**Query parameters (reject unknown params with `400`):**

| Parameter | Type | Required | Allowed / Format | Default | Description |
|---|---|---|---|---|---|
| `currency` | String | No | `^[A-Z]{3}$` (v1.0: `ETB`) | `ETB` | Filter currency. |
| `from` | String | No | ISO-8601 UTC timestamp | — | Optional period start (inclusive) for flow metrics (`payments`, `refunds`, `payouts`). |
| `to` | String | No | ISO-8601 UTC timestamp (`>= from`) | — | Optional period end (inclusive). |

**Backend processing:**
1. Authenticate (`T-13`) and assert role is `owner` or `super_admin` (`403` otherwise).
2. Validate `currency`, `from`, and `to` (`from <= to`; `400` on invalid input).
3. Run a read-only aggregation over `escrow_transactions` joined to `escrow_accounts` (as of `NOW()`, and optionally period-filtered flows) to compute:
   - `providerClearing` (`SUM(D) - SUM(C)`),
   - `sellerHeld`, `sellerEligible`, `sellerPaid` (`SUM(C) - SUM(D)`),
   - `platformCommission` (`SUM(C) - SUM(D)`),
   - `deliveryPayable` (`SUM(C) - SUM(D)`),
   - `customerRefundPayable` (`SUM(C) - SUM(D)`).
4. Compute period activity aggregates from `payments`, `refunds`, `refund_items`, `seller_payouts`, and `payout_adjustments` (filtered by `from`..`to` when provided).
5. Run `T-58` `verifyJournalIntegrity` / `reconcileLedgerBalances` summary check so `reconciliation.balanced` and `reconciliation.discrepancyCount` reflect current ledger health.
6. Return `200 OK`.

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "currency": "ETB",
    "generatedAt": "2026-01-07T08:00:00Z",
    "period": {
      "from": "2026-01-01T00:00:00Z",
      "to": "2026-01-07T08:00:00Z"
    },
    "reconciliation": {
      "balanced": true,
      "clearingEquationMatches": true,
      "discrepancyCount": 0
    },
    "currentEscrowBalances": {
      "providerClearing": "12450.00",
      "sellerHeld": "4850.00",
      "sellerEligible": "3200.00",
      "sellerPaid": "0.00",
      "platformCommission": "600.00",
      "deliveryPayable": "750.00",
      "customerRefundPayable": "50.00"
    },
    "periodActivity": {
      "verifiedPaymentsCount": 14,
      "verifiedPaymentsTotal": "16500.00",
      "overpaymentExcessTotal": "50.00",
      "succeededRefundsCount": 2,
      "succeededRefundsTotal": "350.00",
      "commissionReversedTotal": "15.00",
      "paidPayoutsCount": 3,
      "paidPayoutsTotal": "3700.00",
      "payoutAdjustmentsNet": "0.00"
    }
  }
}
```

---

### 5.2 Reconciled Escrow Accounts Report

**Endpoint:** `GET /api/finance/reports/escrow`  
**Access:** `owner` (read-only), `super_admin`

**Query parameters:**

| Parameter | Type | Required | Allowed / Format | Default | Description |
|---|---|---|---|---|---|
| `currency` | String | No | `^[A-Z]{3}$` | `ETB` | Currency filter. |
| `accountType` | String | No | `SELLER`, `PROVIDER_CLEARING`, `PLATFORM_COMMISSION`, `DELIVERY_PAYABLE`, `CUSTOMER_REFUND_PAYABLE` | — | Filter account type. |
| `sellerId` | Integer | No | Positive integer | — | Filter specific seller. |
| `page` | Integer | No | `>= 1` | `1` | Page number. |
| `limit` | Integer | No | `1..100` | `20` | Page size. |

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "currency": "ETB",
    "items": [
      {
        "escrowAccountId": 102,
        "accountType": "SELLER",
        "sellerId": 12,
        "shopName": "Addis Traditional Wear",
        "accountStatus": "active",
        "balances": {
          "held": "950.00",
          "eligible": "1900.00",
          "paid": "0.00"
        },
        "transactionCount": 4,
        "lastTransactionAt": "2026-01-06T10:15:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

---

### 5.3 Reconciled Refunds Report

**Endpoint:** `GET /api/finance/reports/refunds`  
**Access:** `owner` (read-only), `super_admin`

**Query parameters:**

| Parameter | Type | Required | Allowed / Format | Default | Description |
|---|---|---|---|---|---|
| `currency` | String | No | `^[A-Z]{3}$` | `ETB` | Currency filter. |
| `refundScope` | String | No | `item`, `shipment_fee`, `order_cancellation`, `checkout_overpayment` | — | Filter by refund scope. |
| `refundStatus` | String | No | `pending`, `processing`, `succeeded`, `failed`, `cancelled` | — | Filter by status. |
| `orderId` | Integer | No | Positive integer | — | Filter by seller order. |
| `paymentId` | Integer | No | Positive integer | — | Filter by payment. |
| `from` | String | No | ISO-8601 UTC timestamp | — | Lower bound on `requested_at`. |
| `to` | String | No | ISO-8601 UTC timestamp (`>= from`) | — | Upper bound on `requested_at`. |
| `page` | Integer | No | `>= 1` | `1` | Page number. |
| `limit` | Integer | No | `1..100` | `20` | Page size. |

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "currency": "ETB",
    "totals": {
      "totalRequestedAmount": "350.00",
      "totalSucceededAmount": "350.00",
      "totalPendingAmount": "0.00",
      "totalCommissionReversed": "15.00",
      "totalDeliveryFeeRefunded": "0.00",
      "totalOverpaymentRefunded": "50.00"
    },
    "items": [
      {
        "refundId": 9,
        "refundReference": "RFD-2026-000009",
        "refundScope": "item",
        "refundStatus": "succeeded",
        "checkoutId": 41,
        "orderId": 41,
        "paymentId": 18,
        "refundAmount": "300.00",
        "commissionReversedAmount": "15.00",
        "deliveryFeeRefundedAmount": "0.00",
        "ledgerPosted": true,
        "journalReference": "refund:9",
        "requestedAt": "2026-01-04T18:00:00Z",
        "processedAt": "2026-01-04T18:02:10Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

Note: `ledgerPosted` is `true` only when a balanced `refund:<refund_id>` journal exists in `escrow_transactions`, letting governance verify every `succeeded` refund is reconciled in the ledger.

---

### 5.4 Reconciled Seller Payouts Report

**Endpoint:** `GET /api/finance/reports/payouts`  
**Access:** `owner` (read-only), `super_admin`

**Query parameters:**

| Parameter | Type | Required | Allowed / Format | Default | Description |
|---|---|---|---|---|---|
| `currency` | String | No | `^[A-Z]{3}$` | `ETB` | Currency filter. |
| `payoutStatus` | String | No | `pending`, `under_review`, `approved`, `processing`, `paid`, `failed`, `rejected`, `reversed` | — | Filter payout status. |
| `payoutMode` | String | No | `manual`, `automatic` | — | Filter snapshotted mode. |
| `sellerId` | Integer | No | Positive integer | — | Filter seller. |
| `from` | String | No | ISO-8601 UTC timestamp | — | Lower bound on `requested_at`. |
| `to` | String | No | ISO-8601 UTC timestamp (`>= from`) | — | Upper bound on `requested_at`. |
| `page` | Integer | No | `>= 1` | `1` | Page number. |
| `limit` | Integer | No | `1..100` | `20` | Page size. |

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "currency": "ETB",
    "totals": {
      "paidTotal": "3700.00",
      "processingTotal": "0.00",
      "approvedTotal": "0.00",
      "failedTotal": "0.00",
      "adjustmentsNetTotal": "0.00"
    },
    "items": [
      {
        "payoutId": 5,
        "payoutReference": "PAYOUT-2026-000005",
        "sellerId": 12,
        "shopName": "Addis Traditional Wear",
        "payoutMode": "manual",
        "payoutMethod": "bank_transfer",
        "payoutStatus": "paid",
        "amount": "1900.00",
        "itemCount": 2,
        "providerReference": "CBE-TX-884120",
        "ledgerPosted": true,
        "journalReference": "payout:5",
        "requestedAt": "2026-01-06T09:00:00Z",
        "verifiedAt": "2026-01-06T14:22:00Z",
        "completedAt": "2026-01-06T14:22:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

---

### 5.5 Ledger Reconciliation & Integrity Report

**Endpoint:** `GET /api/finance/reports/reconciliation`  
**Access:** `owner` (read-only), `super_admin`

**Query parameters:** `currency` (optional, default `'ETB'`), `historyLimit` (optional integer `1..50`, default `10`).

**Backend processing:**
1. Execute `T-58` `reconcileLedgerBalances(client, { currency })` in a read-only query.
2. Check projection invariants (`eligible` orders with open appeals/pending refunds, duplicate active `payout_items`, `succeeded` refunds missing `refund:<id>` journals, `paid` payouts missing `payout:<id>` journals).
3. Fetch recent `audit_logs` where `action IN ('escrow.reconciliation.completed', 'escrow.reconciliation.discrepancy')` ordered by `created_at DESC`.
4. Return `200 OK` with live check results and recent nightly run history.

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "currency": "ETB",
    "checkedAt": "2026-01-07T08:05:00Z",
    "liveCheck": {
      "balanced": true,
      "clearingEquationMatches": true,
      "discrepancyCount": 0,
      "discrepancies": []
    },
    "recentNightlyRuns": [
      {
        "auditLogId": 912,
        "action": "escrow.reconciliation.completed",
        "discrepancyCount": 0,
        "createdAt": "2026-01-07T02:00:04Z"
      }
    ]
  }
}
```

---

## 6. Possible API Outcomes and Error Responses

| HTTP Status | Condition | Example Response |
|---|---|---|
| `200 OK` | Report returned successfully (empty `items: []` when no matching rows). | See §5. |
| `400 Bad Request` | Unknown query parameter, invalid enum, malformed ISO date, `from > to`, invalid `currency`, out-of-range `page`/`limit`. | `{ "success": false, "message": "Validation failed.", "errors": [...] }` |
| `401 Unauthorized` | Missing, invalid, or expired access token. | `{ "success": false, "message": "Authentication required." }` |
| `403 Forbidden` | Any role other than `owner` or `super_admin` (`customer`, `seller`, `admin`). | `{ "success": false, "message": "You do not have permission to access finance reports." }` |
| `429 Too Many Requests` | Rate limit exceeded. | `{ "success": false, "message": "Too many requests. Please try again later." }` |
| `500 Internal Server Error` | Unexpected server/database error (sanitized). | `{ "success": false, "message": "An unexpected error occurred." }` |

---

## 7. Security and Performance Requirements

- **Strict RBAC (`T-13`):** Only `owner` and `super_admin` may access `/api/finance/reports/*`. Both have strictly **read-only** access in `T-63` (no write routes exist).
- **No sensitive leakage:** Never return raw `provider_webhook_events` payloads, Telebirr merchant keys, customer phone/email PII, or internal SQL errors.
- **Exact decimal formatting:** All monetary fields are formatted as `NUMERIC(12,2)` strings via `T-58` `ledgerMath.js`.
- **Query performance (`NFR-02`):** Leverage existing indexes on `escrow_transactions (escrow_account_id)`, `escrow_transactions (journal_reference)`, `seller_payouts (payout_status)`, `refunds (order_id)`, and `audit_logs (created_at)`. Bound all list queries with `limit <= 100`.
- **SQL injection prevention:** Parameterized PostgreSQL queries only.

---

## 8. Database Requirements

`T-63` performs **read-only** queries against existing ERD tables (no new tables, columns, or mutations):
- `escrow_accounts` (§12.1), `escrow_transactions` (§12.2)
- `payments` (§11.1), `refunds` (§11.2), `refund_items` (§11.3), `refund_delivery_items` (§11.4)
- `seller_payouts` (§13.1), `payout_adjustments` (§13.2), `payout_items` (§13.3)
- `seller_profiles` (§4.6.2), `orders` (§9.1), `audit_logs` (§19.1)

---

## 9. Backend File Structure

```text
backend/src/features/finance/
├── controllers/
│   └── financeReport.controller.js      # HTTP handlers for §5 endpoints
├── routes/
│   └── financeReport.routes.js          # /api/finance/reports/* + T-13 RBAC (owner, super_admin)
├── services/
│   └── financeReport.service.js         # Reconciled aggregations + T-58 integrity checks
├── models/
│   └── financeReport.model.js           # Parameterized read-only SQL aggregations
└── validators/
    └── financeReport.validation.js      # Closed query schemas, date & pagination validation
```

Register routes under `/api/finance/reports` in the Express app bootstrap (`T-01`).

---

## 10. Implementation Steps

1. Implement `financeReport.validation.js` with closed query schemas and `from <= to` / pagination bounds.
2. Implement `financeReport.model.js` with parameterized read-only SQL queries deriving escrow balances from `escrow_transactions`, refund totals by scope, payout totals by status/mode, and `ledgerPosted` cross-checks.
3. Implement `financeReport.service.js` combining `financeReport.model.js` queries with `T-58` `reconcileLedgerBalances` and exact minor-unit formatting.
4. Implement `financeReport.controller.js` and `financeReport.routes.js` enforcing `owner` and `super_admin` access via `T-13`.
5. Register `/api/finance/reports` routes in the Express app.
6. Write Vitest + Supertest tests (§11).

---

## 11. Testing Requirements

Use **Vitest** and **Supertest** against the isolated test DB:

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `GET /api/finance/reports/summary` as `owner` and `super_admin` | `200 OK`; balances match exact `escrow_transactions` sums; `reconciliation.balanced === true`. |
| 2 | Summary with `from` and `to` date filter | `200 OK`; `periodActivity` reflects only transactions inside `[from, to]`. |
| 3 | `GET /api/finance/reports/escrow` with `accountType=SELLER` and `sellerId` | `200 OK`; paginated seller balances match ledger. |
| 4 | `GET /api/finance/reports/refunds` across all 4 scopes | `200 OK`; `ledgerPosted = true` for succeeded refunds, `false` for pending; commission & delivery totals accurate. |
| 5 | `GET /api/finance/reports/payouts` filtered by `payoutMode=manual` and `payoutStatus=paid` | `200 OK`; `paidTotal` and `ledgerPosted = true` verified. |
| 6 | `GET /api/finance/reports/reconciliation` on clean vs. mismatched fixture | Clean: `discrepancyCount: 0`. Mismatched (e.g., `succeeded` refund missing journal): `discrepancyCount > 0` reported accurately. |
| 7 | `customer`, `seller`, or `admin` calls any `/api/finance/reports/*` route | `403 Forbidden`. |
| 8 | Unauthenticated request to any route | `401 Unauthorized`. |
| 9 | Invalid `from > to`, unknown query param, `limit > 100`, SQL injection payload | `400 Bad Request`. |
| 10 | `POST`/`PUT`/`DELETE` on `/api/finance/reports/summary` | Rejected (`404`/`405` per `T-04`). |

---

## 12. Acceptance Criteria

- [ ] All five read-only reporting endpoints (`/summary`, `/escrow`, `/refunds`, `/payouts`, `/reconciliation`) are implemented.
- [ ] Access is restricted strictly to `owner` (read-only) and `super_admin`; `customer`, `seller`, and `admin` are rejected with `403`.
- [ ] All escrow balances are derived strictly from immutable `escrow_transactions` (no mutable balance columns).
- [ ] Every report reconciles against `escrow_transactions` and surfaces `reconciliation` / `ledgerPosted` status accurately.
- [ ] No sensitive provider credentials, raw webhook payloads, or private evidence paths are exposed.
- [ ] Parameterized queries and `T-04` error handling are used throughout.
- [ ] All Vitest and Supertest tests in §11 pass.

---

## 13. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-47`, `T-58`, `T-60`, `T-61`, `T-62`.  
**Related / consuming tasks:** `T-85` (Owner Dashboard), `T-84` (Super Admin Dashboard), `T-102` (Automated Backend Testing).

---

## 14. Out of Scope

- Mutating escrow, payout, or refund state (`T-58`, `T-60`, `T-61`, `T-62`).
- Seller-facing payout dashboard API (`T-62`) and UI (`T-65`).
- Owner/Super Admin frontend dashboards (`T-84`, `T-85`).
- CSV/PDF file export generation.

---

## 15. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-63-finance-reporting

# Implement and test changes

git add .
git commit -m "[T-63] Implement reconciled finance reporting endpoints"
git push origin feature/T-63-finance-reporting
```

---

## 16. Completion and Approval

**Task ID:** `T-63`  
**Task Name:** Finance Reporting  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-47`, `T-58`, `T-60`, `T-61`, and `T-62` are implemented and test-ready.
- **Schema Dependency:** Approved draft tables in `db_ design.md` v1.4 (read-only; no schema changes required).
