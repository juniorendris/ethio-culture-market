# Task: Escrow Ledger

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Task ID:** T-58  
**Task Name:** Escrow Ledger  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/escrow/escrow-management.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-58` |
| Task Name | Escrow Ledger |
| Milestone | 9 — Appeals, Escrow, and Seller Payouts |
| Layer | Backend (Service, Transactional Ledger, Read APIs) |
| Folder | `backend/src/features/escrow/` |
| Primary Tables | `escrow_accounts`, `escrow_transactions` |
| Referenced Tables (read / projection update) | `checkouts`, `orders`, `payments`, `seller_profiles`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-40`–`T-42`, `T-45`, `T-46`, and `T-47` are implemented and test-ready |
| Schema Dependency | Approved draft structure (`db_ design.md` v1.4 §1.4, §12.1–12.2, §13.3); enum confirmation for `escrow_accounts.account_status`, `escrow_transactions.transaction_status`, and final accounting-posting confirmation remain pending — see §3 |

---

## 2. Objective

Implement the **immutable, double-entry escrow ledger** that holds verified paid checkout funds in platform escrow and maintains exact seller-specific and platform allocation records.

`T-58` is the **sole authoritative module** responsible for:

1. Managing account identities in `escrow_accounts` for each seller (per currency) and for the four platform ledger accounts (`PROVIDER_CLEARING`, `PLATFORM_COMMISSION`, `DELIVERY_PAYABLE`, `CUSTOMER_REFUND_PAYABLE`).
2. Posting balanced, immutable, retry-safe double-entry journals into `escrow_transactions`, grouped by `journal_reference` (**without** creating any separate journal-header table).
3. Recording verified checkout payment collection atomically inside the `T-47` payment-confirmation transaction, allocating funds across each seller's `held` bucket, `PLATFORM_COMMISSION`, `DELIVERY_PAYABLE`, and (when overpaid) `CUSTOMER_REFUND_PAYABLE`.
4. Projecting `orders.payout_eligibility_status = 'held'` in the same database transaction as the payment-escrow journal (never `'eligible'`).
5. Computing all account and bucket balances strictly by aggregating immutable `escrow_transactions` entries (**never** storing mutable balance columns on `escrow_accounts`).
6. Providing read-only, role- and ownership-scoped API endpoints for sellers (own escrow account and ledger history) and authorized staff (`admin` with `view_escrow`, `super_admin`, read-only `owner`).
7. Providing reusable, transactional ledger primitives and integrity-verification helpers consumed by `T-47` (payment funding), `T-59` (appeal fund-freeze), `T-60` (appeal resolution), `T-61` (payout eligibility release and nightly reconciliation), `T-62` (payouts and refunds), and `T-63` (finance reporting).

**Hard prohibitions:**

- **Never** expose an HTTP endpoint that directly creates, updates, deletes, or adjusts ledger rows.
- **Never** execute `UPDATE`, `DELETE`, or `TRUNCATE` on `escrow_transactions`; corrections use compensating journal entries only.
- **Never** add mutable balance columns (`balance`, `held_balance`, `eligible_balance`, `paid_balance`, etc.) to `escrow_accounts`.
- **Never** create a separate journal-header table; `escrow_transactions.journal_reference` groups each journal.
- **Never** treat a customer payment receipt or escrow funding journal as seller payout eligibility.
- **Never** alter original `checkouts.total_amount`, `orders.total_amount`, or `payments.amount` when recording an overpayment or adjustment.
- **Never** expose escrow, commission, overpayment-liability, or platform-clearing entries to `customer` accounts (`403 Forbidden`).

---

## 3. Open Decisions, Schema Gaps, and Alignment Notes

The following items are explicitly unresolved or require confirmation across the baseline documents. Implementation must **not** invent behavior for them:

| # | Topic | Status / Source Conflict | Handling in `T-58` |
|---|---|---|---|
| 3.1 | **Detailed accounting postings** | `db_ design.md` v1.4 §1.4 (*Approved on 2026-12-21*) approves the ledger structures (`CUSTOMER_REFUND_PAYABLE`, `journal_reference`, no header table) but states that *"detailed accounting postings for each financial event must still be confirmed against this document before migrations are generated."* | §8 documents the posting convention derived strictly from ERD §12.2's explicit money-flow rules. Flag payout-reservation (`payout_reserved` / `paid` bucket) and `funds_adjusted` leg details for final Owner/finance sign-off before migrations are locked. |
| 3.2 | **Missing enum lists in ERD** | `db_ design.md` §12.1 and §12.2 do not enumerate allowed values for `escrow_accounts.account_status` or `escrow_transactions.transaction_status`. | Do not claim enum sets are Owner-approved. Propose `account_status IN ('active','restricted','suspended','closed')` and `transaction_status IN ('posted','reversed')` (or single `'posted'` state since rows are immutable) for ERD/T-03 confirmation. Note §26.1 references "one active escrow account per seller and currency". |
| 3.3 | **Platform account uniqueness** | `escrow_accounts.seller_id` is `NULL` for platform accounts. Standard `UNIQUE (seller_id, currency)` does not prevent duplicate NULL rows in PostgreSQL. | Recommend a partial unique index `UNIQUE (account_type, currency) WHERE seller_id IS NULL` (plus `UNIQUE (seller_id, currency) WHERE seller_id IS NOT NULL AND account_status = 'active'` or unique active seller account) in T-03. |
| 3.4 | **`reference_number` granularity** | ERD §12.2 says `reference_number` is `UNIQUE NOT NULL` and gives conceptual examples (`payment:<id>`, `release:<order_id>`, `payout:<payout_id>`, `refund:<refund_id>`). Because a double-entry journal inserts **multiple rows** per event, a bare `payment:<id>` cannot be placed on every row. | Use the bare event identifier for `journal_reference` (e.g., `payment:18`) and append a deterministic leg suffix for each row's `reference_number` (e.g., `payment:18:provider_clearing`, `payment:18:order:41:seller_held`). |
| 3.5 | **Legal/regulatory approval** | SRS v1.4 §4 and Scope v1.1 §8 require written legal confirmation that holding customer funds through delivery and the appeal window is permitted under Ethiopian regulation. | Blocks production activation of escrow holding; does not change the ledger schema design. |
| 3.6 | **Delivery-fee recipient** | The ERD does not yet specify whether `DELIVERY_PAYABLE` settles to the seller, platform, or courier depending on fulfillment mode (`seller_managed`, `platform_coordinated`, `partner_courier`). | Keep delivery fees isolated in the platform `DELIVERY_PAYABLE` account until the Owner defines delivery-fee settlement rules. Do not credit delivery fees into `SELLER` `held`. |
| 3.7 | **Tax & discount allocation** | SRS v1.4 §4 / ERD §1.4 leave tax inclusion/exclusion and discount calculation/allocation undefined. | `T-58` reads immutable `orders.subtotal` (agreed discounted merchandise amount), `orders.commission_total`, and `orders.delivery_total` verbatim without calculating tax or discounts. |
| 3.8 | **Role-permission grants** | ERD §4.3 lists `view_escrow` as an example permission; T-03 seeds permission definitions only, not role grants. | Backend endpoints enforce `view_escrow` for `admin`, full read access for `super_admin`, read-only access for `owner`, and own-account read access for `seller`. Final Admin role-grant mapping remains pending Owner approval. |

---

## 4. API Endpoints

All `T-58` HTTP endpoints are **read-only**. Ledger mutations happen exclusively through internal transactional service methods called by trusted backend workflows (`T-47`, `T-59`–`T-62`).

| # | Method | Path | Access | Allowed Roles / Permissions |
|---|---|---|---|---|
| 4.1 | `GET` | `/api/escrow/accounts/me` | Authenticated | `seller` (own account only) |
| 4.2 | `GET` | `/api/escrow/accounts/me/transactions` | Authenticated | `seller` (own account entries only) |
| 4.3 | `GET` | `/api/escrow/orders/:orderId` | Authenticated | Owning `seller`, `admin` with `view_escrow`, `super_admin`, read-only `owner` (`customer` denied with `403`) |
| 4.4 | `GET` | `/api/escrow/accounts` | Privileged | `admin` with `view_escrow`, `super_admin`, read-only `owner` |
| 4.5 | `GET` | `/api/escrow/accounts/:escrowAccountId/transactions` | Privileged | `admin` with `view_escrow`, `super_admin`, read-only `owner` |
| 4.6 | `GET` | `/api/escrow/journals/:journalReference` | Privileged | `admin` with `view_escrow`, `super_admin`, read-only `owner` |

All endpoints use `T-13` authentication/RBAC middleware, `T-04` response/error conventions, parameterized PostgreSQL queries, and the shared pool from `src/database/connection.js`.

---

## 5. Request and Response Contracts

### 5.1 Get Own Escrow Account Summary (Seller)

**Endpoint:** `GET /api/escrow/accounts/me`  
**Access:** Authenticated  
**Allowed Roles:** `seller` only (`customer`, `admin`, `super_admin`, `owner` denied with `403` — staff use §5.4).  
**Content-Type:** `application/json` (no request body)

**Query parameters:**

| Parameter | Type | Required | Allowed / Format | Default | Description |
|---|---|---|---|---|---|
| `currency` | String | No | 3-letter ISO uppercase code (v1.0: `ETB`) | `ETB` | Filter by account currency. |

**Validation rules:**
- Reject unknown query parameters with `400`.
- `currency`, if supplied, must be a 3-letter uppercase alphabetic string (`^[A-Z]{3}$`). For v1.0, currencies other than `ETB` return `404` if no matching account exists.
- Resolve `seller_id` strictly from the authenticated user's `seller_profiles` record (`req.user.userId`); never accept `sellerId` as a query or path parameter.

**Backend processing:**
1. Authenticate user (`T-13`) and assert role is `seller`.
2. Query `seller_profiles` to resolve `seller_id`. If missing, return `404`.
3. Validate `currency`.
4. Query `escrow_accounts` where `account_type = 'SELLER' AND seller_id = $1 AND currency = $2`.
   - If the seller has not yet received any paid order and no account exists yet, return `200 OK` with `accountExists: false` and `"0.00"` derived balances (do not lazily create accounts on a `GET` request).
5. Aggregate `escrow_transactions` for `escrow_account_id` grouped by `balance_bucket` using the normal-balance formula defined in §8.1 (`SUM(C) - SUM(D)` for `SELLER` accounts).
6. Return sanitized summary JSON.

**Success response — `200 OK` (account exists)**

```json
{
  "success": true,
  "data": {
    "accountExists": true,
    "escrowAccountId": 102,
    "accountType": "SELLER",
    "currency": "ETB",
    "accountStatus": "active",
    "balances": {
      "held": "950.00",
      "eligible": "1900.00",
      "paid": "0.00"
    },
    "updatedAt": "2026-01-05T09:14:22Z"
  }
}
```

**Success response — `200 OK` (no account yet)**

```json
{
  "success": true,
  "data": {
    "accountExists": false,
    "escrowAccountId": null,
    "accountType": "SELLER",
    "currency": "ETB",
    "accountStatus": null,
    "balances": {
      "held": "0.00",
      "eligible": "0.00",
      "paid": "0.00"
    },
    "updatedAt": null
  }
}
```

Monetary fields are always returned as decimal strings with two fraction digits (`NUMERIC(12,2)`) to avoid IEEE-754 floating-point drift.

---

### 5.2 List Own Escrow Transactions (Seller)

**Endpoint:** `GET /api/escrow/accounts/me/transactions`  
**Access:** Authenticated  
**Allowed Roles:** `seller` only  
**Content-Type:** `application/json` (no request body)

**Query parameters:**

| Parameter | Type | Required | Allowed / Format | Default | Description |
|---|---|---|---|---|---|
| `currency` | String | No | `^[A-Z]{3}$` | `ETB` | Account currency. |
| `orderId` | Integer | No | Positive integer | — | Filter entries linked to a specific owned order. |
| `balanceBucket` | String | No | `held`, `eligible`, `paid` | — | Filter seller balance bucket. |
| `transactionType` | String | No | Any allowed `transaction_type` in §9.2 | — | Filter by transaction type. |
| `from` | String | No | ISO-8601 UTC timestamp | — | Inclusive lower bound on `created_at`. |
| `to` | String | No | ISO-8601 UTC timestamp | — | Inclusive upper bound on `created_at` (`>= from`). |
| `page` | Integer | No | Integer `>= 1` | `1` | Page number. |
| `limit` | Integer | No | Integer `1..100` | `20` | Page size. |

**Validation rules:**
- Reject unknown query parameters, invalid enum values, malformed timestamps, `from > to`, or out-of-range pagination with `400`.
- If `orderId` is provided, verify the order belongs to the authenticated seller; if it belongs to another seller, return `403`. If it does not exist, return `404`.
- Sellers may only filter by seller buckets (`held`, `eligible`, `paid`); requesting platform buckets returns `400`.

**Backend processing:**
1. Authenticate and assert `seller` role; resolve `seller_id`.
2. Validate query parameters and optional `orderId` ownership.
3. Resolve `escrow_account_id` for `(seller_id, currency)`. If none exists, return an empty page with `total: 0`.
4. Query `escrow_transactions` strictly scoped by `escrow_account_id = $1` with parameterized filters, ordered by `created_at DESC, escrow_transaction_id DESC`.
5. Compute total count for pagination metadata.
6. Return sanitized entries — **never** expose sibling sellers' entries, `PROVIDER_CLEARING` entries, `CUSTOMER_REFUND_PAYABLE` entries, or raw provider references.

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "escrowTransactionId": 501,
        "orderId": 41,
        "sellerPayoutId": null,
        "refundId": null,
        "transactionType": "funds_held",
        "direction": "C",
        "balanceBucket": "held",
        "amount": "950.00",
        "currency": "ETB",
        "referenceNumber": "payment:18:order:41:seller_held",
        "transactionStatus": "posted",
        "description": "Net merchandise proceeds held in escrow for order ORD-2026-000041.",
        "createdAt": "2026-01-03T00:05:12Z"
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

Note: `journalReference`, `paymentId`, and `checkoutId` are omitted from the seller-facing projection so sellers cannot infer platform-wide multi-seller checkout totals or overpayment liabilities.

---

### 5.3 Get Order Escrow Breakdown

**Endpoint:** `GET /api/escrow/orders/:orderId`  
**Access:** Authenticated  
**Allowed Roles:** Owning `seller`, `admin` with `view_escrow`, `super_admin`, read-only `owner` (`customer` and non-owning `seller` denied with `403`).

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `orderId` | Integer | Yes | Positive integer `orders.order_id`. |

**Validation rules:**
- `orderId` must be a positive integer (`400` otherwise).
- Query `orders` by `order_id`. Return `404` if not found.
- If caller is `seller`, verify `orders.seller_id === callerSellerId`; otherwise return `403`.
- If caller is `customer`, return `403`.

**Backend processing:**
1. Authenticate and authorize role/permission/ownership (`T-13`).
2. Load `orders` snapshot fields (`order_id`, `order_number`, `seller_id`, `subtotal`, `commission_total`, `delivery_total`, `total_amount`, `currency`, `payout_eligibility_status`).
3. Query `escrow_transactions` where `order_id = $1`.
   - For a `seller` caller, restrict rows to `escrow_account_id = sellerEscrowAccountId`.
   - For privileged callers, include all order-linked rows (`SELLER`, `PLATFORM_COMMISSION`, `DELIVERY_PAYABLE`).
4. Derive per-order balances (`held`, `eligible`, `paid`; plus `commission`, `deliveryPayable` for privileged callers).
5. Return response.

**Success response — `200 OK` (privileged view)**

```json
{
  "success": true,
  "data": {
    "orderId": 41,
    "orderNumber": "ORD-2026-000041",
    "sellerId": 12,
    "currency": "ETB",
    "payoutEligibilityStatus": "held",
    "orderSnapshots": {
      "subtotal": "1000.00",
      "commissionTotal": "50.00",
      "deliveryTotal": "80.00",
      "totalAmount": "1080.00"
    },
    "derivedBalances": {
      "sellerHeld": "950.00",
      "sellerEligible": "0.00",
      "sellerPaid": "0.00",
      "platformCommission": "50.00",
      "deliveryPayable": "80.00"
    },
    "transactions": [
      {
        "escrowTransactionId": 501,
        "escrowAccountId": 102,
        "accountType": "SELLER",
        "journalReference": "payment:18",
        "transactionType": "funds_held",
        "direction": "C",
        "balanceBucket": "held",
        "amount": "950.00",
        "referenceNumber": "payment:18:order:41:seller_held",
        "transactionStatus": "posted",
        "createdAt": "2026-01-03T00:05:12Z"
      },
      {
        "escrowTransactionId": 502,
        "escrowAccountId": 2,
        "accountType": "PLATFORM_COMMISSION",
        "journalReference": "payment:18",
        "transactionType": "funds_received",
        "direction": "C",
        "balanceBucket": "platform_commission",
        "amount": "50.00",
        "referenceNumber": "payment:18:order:41:platform_commission",
        "transactionStatus": "posted",
        "createdAt": "2026-01-03T00:05:12Z"
      },
      {
        "escrowTransactionId": 503,
        "escrowAccountId": 3,
        "accountType": "DELIVERY_PAYABLE",
        "journalReference": "payment:18",
        "transactionType": "funds_received",
        "direction": "C",
        "balanceBucket": "delivery_payable",
        "amount": "80.00",
        "referenceNumber": "payment:18:order:41:delivery_payable",
        "transactionStatus": "posted",
        "createdAt": "2026-01-03T00:05:12Z"
      }
    ]
  }
}
```

**Seller caller projection difference:** omits `accountType`/`journalReference` of platform rows, omits `platformCommission` and `deliveryPayable` from `derivedBalances`, and returns only that seller's `SELLER` ledger rows.

---

### 5.4 List All Escrow Accounts (Privileged)

**Endpoint:** `GET /api/escrow/accounts`  
**Access:** Privileged (read-only)  
**Allowed Roles / Permissions:** `admin` with `view_escrow`, `super_admin`, read-only `owner` (`customer` and `seller` denied with `403`).

**Query parameters:**

| Parameter | Type | Required | Allowed / Format | Default | Description |
|---|---|---|---|---|---|
| `accountType` | String | No | `SELLER`, `PROVIDER_CLEARING`, `PLATFORM_COMMISSION`, `DELIVERY_PAYABLE`, `CUSTOMER_REFUND_PAYABLE` | — | Filter account type. |
| `sellerId` | Integer | No | Positive integer | — | Filter seller account. |
| `currency` | String | No | `^[A-Z]{3}$` | — | Filter currency. |
| `accountStatus` | String | No | Valid account status string | — | Filter account status. |
| `page` | Integer | No | Integer `>= 1` | `1` | Page number. |
| `limit` | Integer | No | Integer `1..100` | `20` | Page size. |

**Backend processing:**
1. Authenticate and enforce `view_escrow` (Admin), `super_admin`, or `owner` (read-only).
2. Validate query parameters; reject unknown parameters or invalid enums with `400`.
3. Query `escrow_accounts` with parameterized filters, paginated by `escrow_account_id ASC`.
4. Left-join aggregated `escrow_transactions` grouped by `(escrow_account_id, balance_bucket)` for the returned page's account IDs to compute derived bucket balances (zero when no entries exist).
5. Return paginated account list.

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "escrowAccountId": 1,
        "accountType": "PROVIDER_CLEARING",
        "sellerId": null,
        "currency": "ETB",
        "accountStatus": "active",
        "balances": {
          "provider_clearing": "2200.00"
        },
        "createdAt": "2026-01-01T00:00:00Z",
        "updatedAt": "2026-01-01T00:00:00Z"
      },
      {
        "escrowAccountId": 102,
        "accountType": "SELLER",
        "sellerId": 12,
        "currency": "ETB",
        "accountStatus": "active",
        "balances": {
          "held": "950.00",
          "eligible": "0.00",
          "paid": "0.00"
        },
        "createdAt": "2026-01-03T00:05:12Z",
        "updatedAt": "2026-01-03T00:05:12Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 2,
      "totalPages": 1
    }
  }
}
```

---

### 5.5 List Transactions for an Escrow Account (Privileged)

**Endpoint:** `GET /api/escrow/accounts/:escrowAccountId/transactions`  
**Access:** Privileged (read-only)  
**Allowed Roles / Permissions:** `admin` with `view_escrow`, `super_admin`, read-only `owner`.

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `escrowAccountId` | Integer | Yes | Positive integer `escrow_accounts.escrow_account_id`. |

**Query parameters:** Same optional filters as §5.2, plus `paymentId`, `checkoutId`, `refundId`, `sellerPayoutId`, `journalReference`, and any `balanceBucket` listed in §9.2.

**Backend processing:**
1. Authenticate and authorize (`view_escrow` / `super_admin` / read-only `owner`).
2. Validate path and query parameters (`400` on invalid input).
3. Verify `escrow_accounts` row exists (`404` otherwise).
4. Return paginated immutable entries ordered by `created_at DESC, escrow_transaction_id DESC`.

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "escrowAccountId": 1,
    "accountType": "PROVIDER_CLEARING",
    "currency": "ETB",
    "items": [
      {
        "escrowTransactionId": 500,
        "escrowAccountId": 1,
        "paymentId": 18,
        "checkoutId": 41,
        "orderId": null,
        "sellerPayoutId": null,
        "refundId": null,
        "transactionType": "funds_received",
        "journalReference": "payment:18",
        "direction": "D",
        "balanceBucket": "provider_clearing",
        "amount": "2200.00",
        "currency": "ETB",
        "referenceNumber": "payment:18:provider_clearing",
        "transactionStatus": "posted",
        "description": "Verified Telebirr payment collected for checkout CHK-2026-000041.",
        "createdAt": "2026-01-03T00:05:12Z"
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

### 5.6 Get Balanced Journal Entries by Reference (Privileged)

**Endpoint:** `GET /api/escrow/journals/:journalReference`  
**Access:** Privileged (read-only)  
**Allowed Roles / Permissions:** `admin` with `view_escrow`, `super_admin`, read-only `owner`.

**Path parameters:**

| Parameter | Type | Required | Format | Description |
|---|---|---|---|---|
| `journalReference` | String | Yes | Non-empty, max 120 chars, URL-encoded (`^[A-Za-z0-9:._-]{1,120}$`) | Business-event journal reference (e.g., `payment:18`). |

**Backend processing:**
1. Authenticate and authorize.
2. Validate `journalReference` format (`400` if malformed or exceeds 120 chars).
3. Fetch all `escrow_transactions` rows matching `journal_reference = $1` ordered by `escrow_transaction_id ASC`, joined with `escrow_accounts.account_type` and `escrow_accounts.seller_id`.
4. If no rows exist, return `404`.
5. Compute `totalDebits`, `totalCredits`, `currencyTotals`, and `balanced` (`totalDebits === totalCredits && entries.length >= 2` per currency).
6. Return journal view.

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "journalReference": "payment:18",
    "entryCount": 8,
    "balanced": true,
    "currencyTotals": [
      {
        "currency": "ETB",
        "totalDebits": "2200.00",
        "totalCredits": "2200.00",
        "balanced": true
      }
    ],
    "entries": [
      {
        "escrowTransactionId": 500,
        "escrowAccountId": 1,
        "accountType": "PROVIDER_CLEARING",
        "sellerId": null,
        "direction": "D",
        "balanceBucket": "provider_clearing",
        "amount": "2200.00",
        "currency": "ETB",
        "transactionType": "funds_received",
        "referenceNumber": "payment:18:provider_clearing",
        "paymentId": 18,
        "checkoutId": 41,
        "orderId": null,
        "sellerPayoutId": null,
        "refundId": null,
        "transactionStatus": "posted",
        "description": "Verified Telebirr payment collected for checkout CHK-2026-000041.",
        "createdAt": "2026-01-03T00:05:12Z"
      }
    ]
  }
}
```

---

## 6. Possible API Outcomes and Error Responses

| HTTP Status | Condition | Example Response |
|---|---|---|
| `200 OK` | Successful read (or seller account summary with `accountExists: false`). | See §5 examples. |
| `400 Bad Request` | Invalid path ID, unknown query param, invalid enum/date/currency, `from > to`, pagination out of bounds, seller filtering on platform bucket, malformed `journalReference`. | `{ "success": false, "message": "Validation failed.", "errors": [...] }` |
| `401 Unauthorized` | Missing, invalid, or expired access token. | `{ "success": false, "message": "Authentication required." }` |
| `403 Forbidden` | Wrong role (e.g., `customer` on escrow routes, `seller` on privileged routes), missing `view_escrow` permission for `admin`, or `seller` querying another seller's `orderId`. | `{ "success": false, "message": "You do not have permission to access this escrow resource." }` |
| `404 Not Found` | `seller_profiles` missing, `orderId` not found, `escrowAccountId` not found, or `journalReference` not found. | `{ "success": false, "message": "Escrow resource not found." }` |
| `429 Too Many Requests` | Rate limit exceeded. | `{ "success": false, "message": "Too many requests. Please try again later." }` |
| `500 Internal Server Error` | Unexpected application or database error (sanitized — never leak SQL or stack traces). | `{ "success": false, "message": "An unexpected error occurred." }` |

---

## 7. Internal Transactional Service Contract (Not HTTP)

`escrowLedger.service.js` exposes the internal primitives called within an active PostgreSQL transaction client (`client`):

| Method | Caller(s) | Responsibility |
|---|---|---|
| `ensurePlatformAccounts(client, currency = 'ETB')` | Seed/bootstrap, `recordVerifiedPaymentEscrow` | Idempotently ensures the four platform accounts exist for `currency`. |
| `getOrCreateSellerAccount(client, sellerId, currency = 'ETB')` | `recordVerifiedPaymentEscrow`, `T-62` | Idempotently retrieves or creates the `SELLER` escrow account for `(sellerId, currency)`. Uses transaction-safe conflict handling (`ON CONFLICT` / lock). |
| `postJournal(client, { journalReference, currency, entries })` | All financial workflows (`T-58`, `T-60`, `T-61`, `T-62`) | Validates `entries.length >= 2`, positive `NUMERIC(12,2)` amounts, valid `direction`, `balance_bucket`, `transaction_type`, matching `currency`, unique `reference_number`, and `SUM(D) === SUM(C)` **before** executing parameterized `INSERT`s inside `client`. Relies on the deferred DB commit trigger as the hard backstop. |
| `recordVerifiedPaymentEscrow(client, { paymentId, checkoutId })` | `T-47` (`paymentStateService.transition` → `'successful'`) | Locks and reads `payments`, `checkouts`, and all child `orders` for `checkoutId`. Checks idempotency for `journal_reference = 'payment:<paymentId>'` (returns existing journal summary with `alreadyPosted: true` if present). Computes and posts the complete balanced payment-escrow journal (§8.2) and updates every child order's `payout_eligibility_status = 'held'` in the **same** transaction. |
| `recordCompensatingJournal(client, { originalJournalReference, journalReference, currency, reason, entries })` | `T-60`, `T-62`, finance recovery | Posts a new reversing/compensating journal referencing the business event without modifying any existing row; requires non-empty `reason`. |
| `getDerivedBalances(client, escrowAccountId)` | API handlers, `T-61`, `T-62`, `T-63` | Queries `SUM(amount)` grouped by `(balance_bucket, direction)` and applies the normal-balance sign convention (§8.1). |
| `getDerivedOrderBalances(client, orderId)` | API handlers, `T-59`, `T-60`, `T-61`, `T-62` | Aggregates order-linked `escrow_transactions` per account type and bucket. |
| `verifyJournalIntegrity(client, { journalReference })` | `T-61` nightly reconciliation, `T-63` | Checks `COUNT(*) >= 2` and `SUM(D) = SUM(C)` per `(journal_reference, currency)` and flags any anomaly. |
| `reconcileLedgerBalances(client, { currency })` | `T-61` nightly reconciliation, `T-63` | Verifies all journals are balanced, detects orphaned references, checks no negative derived `held`/`eligible`/`customer_refund_payable` balances exist, and compares `orders.payout_eligibility_status` projections against ledger state. |

### 7.1 Idempotency Rules for `postJournal` & `recordVerifiedPaymentEscrow`

1. If a payment-escrow journal for `journal_reference = payment:<paymentId>` already exists with exact matching `reference_number` entries, treat the call as an idempotent no-op (`alreadyPosted: true`) — do **not** insert duplicate entries or fail a retried verification.
2. If a `reference_number` collision occurs with **different** amount, account, direction, or bucket, throw a conflict error and roll back the entire transaction; alert privileged monitoring (`T-92`).
3. Lock the `payments` row (`SELECT ... FOR UPDATE`) and `orders` rows in ascending `order_id` order to eliminate race conditions and deadlocks between concurrent verification/reconciliation attempts.

---

## 8. Double-Entry Convention and Posting Rules

### 8.1 Account Types, Buckets, and Normal-Balance Convention

Derived balances are computed strictly from `escrow_transactions` — never from mutable account columns.

| `account_type` | `seller_id` | Valid `balance_bucket`(s) | Normal Balance | Derived Balance Formula | Accounting Meaning |
|---|---|---|---|---|---|
| `PROVIDER_CLEARING` | `NULL` | `provider_clearing` | Debit (`D`) | `SUM(D) - SUM(C)` | Net verified funds collected from Telebirr awaiting payout or refund disbursement. |
| `SELLER` | Required | `held`, `eligible`, `paid` | Credit (`C`) | `SUM(C) - SUM(D)` | Net seller merchandise proceeds held in escrow, eligible for payout, or tracked as paid. |
| `PLATFORM_COMMISSION` | `NULL` | `platform_commission` | Credit (`C`) | `SUM(C) - SUM(D)` | Net platform commission earned from order-item snapshots (less proportional reversals on refund). |
| `DELIVERY_PAYABLE` | `NULL` | `delivery_payable` | Credit (`C`) | `SUM(C) - SUM(D)` | Net shipment delivery fees collected pending settlement or un-delivered shipment refund. |
| `CUSTOMER_REFUND_PAYABLE` | `NULL` | `customer_refund_payable` | Credit (`C`) | `SUM(C) - SUM(D)` | Verified customer overpayment excess held as a liability pending customer-requested, Admin-reviewed refund. |

All arithmetic uses exact decimal (`NUMERIC(12,2)` / integer minor units — *santim*, i.e., `ETB * 100`). Never use JavaScript floating-point math for ledger sums.

### 8.2 Verified Payment Escrow Journal (Owned by `T-58`, invoked by `T-47`)

Preconditions enforced inside the `T-47` transaction:
- `payments.payment_status` is transitioning to `'successful'` (server-side verified by `T-45`).
- `payments.currency === checkout.currency` (all child orders share the same currency).
- `payments.amount >= checkout.total_amount` (underpayments are **rejected** and never posted).
- For every child order `o`:
  - `o.total_amount === o.subtotal + o.delivery_total`
  - `0 <= o.commission_total <= o.subtotal`
  - `sellerNet(o) = o.subtotal - o.commission_total`
- `SUM(o.total_amount) === checkout.total_amount`.
- `excess = payments.amount - checkout.total_amount` (`>= 0.00`).

Journal identifier: `journal_reference = "payment:<payment_id>"`

| Leg | `account_type` | `balance_bucket` | `direction` | `transaction_type` | `amount` | `reference_number` | FKs Set |
|---|---|---|---|---|---|---|---|
| 1 | `PROVIDER_CLEARING` | `provider_clearing` | `D` | `funds_received` | `payments.amount` | `payment:<pid>:provider_clearing` | `payment_id`, `checkout_id` |
| 2 (per order) | `SELLER` | `held` | `C` | `funds_held` | `order.subtotal - order.commission_total` (skip if `0.00`) | `payment:<pid>:order:<oid>:seller_held` | `payment_id`, `checkout_id`, `order_id` |
| 3 (per order) | `PLATFORM_COMMISSION` | `platform_commission` | `C` | `funds_received` | `order.commission_total` (skip if `0.00`) | `payment:<pid>:order:<oid>:platform_commission` | `payment_id`, `checkout_id`, `order_id` |
| 4 (per order) | `DELIVERY_PAYABLE` | `delivery_payable` | `C` | `funds_received` | `order.delivery_total` (skip if `0.00`) | `payment:<pid>:order:<oid>:delivery_payable` | `payment_id`, `checkout_id`, `order_id` |
| 5 (if `excess > 0`) | `CUSTOMER_REFUND_PAYABLE` | `customer_refund_payable` | `C` | `overpayment_received` | `payments.amount - checkout.total_amount` | `payment:<pid>:overpayment` | `payment_id`, `checkout_id` |

**Balance check:**  
`Debits = payments.amount`  
`Credits = SUM((subtotal - commission_total) + commission_total + delivery_total) + (payments.amount - checkout.total_amount) = checkout.total_amount + payments.amount - checkout.total_amount = payments.amount`.  
Every payment-escrow journal is guaranteed balanced with at least 2 entries (`amount > 0` on every row; zero-value legs are omitted).

**Worked multi-seller example (with ETB 50.00 overpayment):**  
Checkout `41`: `total_amount = 2150.00` ETB across Order `41` (Seller `12`: subtotal `1000.00`, commission `50.00`, delivery `80.00`) and Order `42` (Seller `19`: subtotal `1000.00`, commission `50.00`, delivery `70.00`). Verified Telebirr Payment `18`: `amount = 2200.00` ETB.

| Account | Bucket | Dir | Type | Amount (ETB) | Reference Number |
|---|---|---|---|---|---|
| `PROVIDER_CLEARING` | `provider_clearing` | `D` | `funds_received` | `2200.00` | `payment:18:provider_clearing` |
| `SELLER` (`12`) | `held` | `C` | `funds_held` | `950.00` | `payment:18:order:41:seller_held` |
| `PLATFORM_COMMISSION` | `platform_commission` | `C` | `funds_received` | `50.00` | `payment:18:order:41:platform_commission` |
| `DELIVERY_PAYABLE` | `delivery_payable` | `C` | `funds_received` | `80.00` | `payment:18:order:41:delivery_payable` |
| `SELLER` (`19`) | `held` | `C` | `funds_held` | `950.00` | `payment:18:order:42:seller_held` |
| `PLATFORM_COMMISSION` | `platform_commission` | `C` | `funds_received` | `50.00` | `payment:18:order:42:platform_commission` |
| `DELIVERY_PAYABLE` | `delivery_payable` | `C` | `funds_received` | `70.00` | `payment:18:order:42:delivery_payable` |
| `CUSTOMER_REFUND_PAYABLE` | `customer_refund_payable` | `C` | `overpayment_received` | `50.00` | `payment:18:overpayment` |

Sum(Debits) = `2200.00` ETB = Sum(Credits) = `2200.00` ETB.  
Original `checkouts.total_amount` (`2150.00`), `orders.total_amount` (`1080.00` / `1070.00`), and `payments.amount` (`2200.00`) remain unchanged.

### 8.3 Downstream Posting Contract (Summary — Owned by `T-60`, `T-61`, `T-62`)

These downstream events reuse `escrowLedgerService.postJournal(...)` to preserve a single ledger contract. Final leg details remain subject to Owner/finance confirmation before migration freeze (see §3.1):

| Event | Owner Task | `journal_reference` | Debit(s) | Credit(s) |
|---|---|---|---|---|
| **Payout eligibility release** (all shipments confirmed, 24h windows elapsed, no open/adverse appeal) | `T-61` | `release:<order_id>` | `SELLER` / `held` (`funds_released`) | `SELLER` / `eligible` (`funds_released`) |
| **Order / item / shipment-fee refund** (after provider confirms refund) | `T-60` / `T-62` | `refund:<refund_id>` | `SELLER` / `held` (or `eligible` if already released) (`funds_refunded`); `PLATFORM_COMMISSION` / `platform_commission` (proportional commission reversal, capped at original item commission); `DELIVERY_PAYABLE` / `delivery_payable` (only if no item in shipment delivered) | `PROVIDER_CLEARING` / `provider_clearing` (`funds_refunded`) |
| **Excess-payment refund** (customer-requested, Admin-reviewed, provider confirmed) | `T-62` | `refund:<refund_id>` | `CUSTOMER_REFUND_PAYABLE` / `customer_refund_payable` (`overpayment_refunded`) | `PROVIDER_CLEARING` / `provider_clearing` (`overpayment_refunded`) |
| **Seller payout completion** | `T-62` | `payout:<payout_id>` | `SELLER` / `eligible` (`payout_completed`) | `PROVIDER_CLEARING` / `provider_clearing` (`payout_completed`) |
| **Compensating adjustment / reversal** | `T-62` / finance recovery | `reversal:<event_ref>` or `adjust:<id>` | Opposite of erroneous leg(s) (`funds_adjusted` / `payout_reversed`) | Opposite of erroneous leg(s) |

> **Note:** ERD §12.2 also lists `payout_reserved` and `balance_bucket = 'paid'`. Their exact multi-step reservation/paid-tracking legs are owned and finalized by `T-62` (not `T-58`).

---

## 9. Database Requirements

### 9.1 `escrow_accounts` (ERD §12.1)

| Column | Type | Constraint | Notes |
|---|---|---|---|
| `escrow_account_id` | `BIGINT` | PK, IDENTITY | Account identifier |
| `account_type` | `VARCHAR(30)` | NOT NULL, CHECK IN (`'SELLER'`, `'PROVIDER_CLEARING'`, `'PLATFORM_COMMISSION'`, `'DELIVERY_PAYABLE'`, `'CUSTOMER_REFUND_PAYABLE'`) | Account classification |
| `seller_id` | `BIGINT` | FK → `seller_profiles(seller_id)`, NULL | Required (`NOT NULL`) when `account_type = 'SELLER'`; `NULL` for platform accounts |
| `currency` | `VARCHAR(3)` | DEFAULT `'ETB'` | Currency code |
| `account_status` | `VARCHAR(30)` | NOT NULL | Enum list pending ERD confirmation (§3.2) |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `NOW()` | Creation time |
| `updated_at` | `TIMESTAMPTZ` | DEFAULT `NOW()` | Last metadata update |

Required constraints and indexes (`T-02` / `T-03`):
- `CHECK ((account_type = 'SELLER' AND seller_id IS NOT NULL) OR (account_type <> 'SELLER' AND seller_id IS NULL))`.
- Partial unique index: one active seller account per `(seller_id, currency)` where `seller_id IS NOT NULL` (confirm whether historical closed accounts may exist per §26.1).
- Partial unique index: one platform account per `(account_type, currency)` where `seller_id IS NULL` (§3.3).
- **No** balance columns on this table.

### 9.2 `escrow_transactions` (ERD §12.2)

| Column | Type | Constraint | Notes |
|---|---|---|---|
| `escrow_transaction_id` | `BIGINT` | PK, IDENTITY | Entry identifier |
| `escrow_account_id` | `BIGINT` | FK → `escrow_accounts`, NOT NULL | Account impacted |
| `payment_id` | `BIGINT` | FK → `payments`, NULL | Source payment |
| `checkout_id` | `BIGINT` | FK → `checkouts`, NULL | Parent checkout |
| `order_id` | `BIGINT` | FK → `orders`, NULL | Seller child order |
| `seller_payout_id` | `BIGINT` | FK → `seller_payouts`, NULL | Related payout (`T-62`) |
| `refund_id` | `BIGINT` | FK → `refunds`, NULL | Related refund (`T-62`) |
| `transaction_type` | `VARCHAR(40)` | NOT NULL, CHECK | `funds_received`, `funds_held`, `funds_released`, `funds_adjusted`, `funds_refunded`, `overpayment_received`, `overpayment_refunded`, `payout_reserved`, `payout_completed`, `payout_reversed` |
| `journal_reference` | `VARCHAR(120)` | NOT NULL | Groups all balanced entries of one event |
| `direction` | `CHAR(1)` | NOT NULL, CHECK IN (`'D'`, `'C'`) | Debit or credit |
| `balance_bucket` | `VARCHAR(30)` | NOT NULL, CHECK | `held`, `eligible`, `paid`, `provider_clearing`, `platform_commission`, `delivery_payable`, `customer_refund_payable` |
| `amount` | `NUMERIC(12,2)` | NOT NULL, CHECK (`amount > 0`) | Strictly positive entry amount |
| `currency` | `VARCHAR(3)` | DEFAULT `'ETB'` | Currency code |
| `reference_number` | `VARCHAR(120)` | UNIQUE, NOT NULL | Deterministic per-leg idempotency key |
| `transaction_status` | `VARCHAR(30)` | NOT NULL | Enum list pending ERD confirmation (§3.2) |
| `description` | `TEXT` | NULL | Human-readable memo (no secrets/PII) |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `NOW()` | Entry timestamp |

Required DB-level integrity enforcement (`T-03`):
- **Immutability trigger + role grants:** Block `UPDATE`, `DELETE`, and `TRUNCATE` on `escrow_transactions` via trigger and revoke those privileges from the application DB role.
- **Deferred double-entry constraint trigger (`CONSTRAINT TRIGGER ... DEFERRABLE INITIALLY DEFERRED`):** At `COMMIT`, for every `journal_reference` touched by the transaction, assert:
  - `COUNT(*) >= 2` per `(journal_reference, currency)`.
  - `SUM(CASE WHEN direction = 'D' THEN amount ELSE 0 END) = SUM(CASE WHEN direction = 'C' THEN amount ELSE 0 END)`.
- **Indexes (ERD §26):**
  - `escrow_transactions (escrow_account_id)`
  - `escrow_transactions (order_id)`
  - `escrow_transactions (journal_reference)`
  - Recommended composite for balance/history queries: `(escrow_account_id, created_at DESC, escrow_transaction_id DESC)` and `(escrow_account_id, balance_bucket, direction)`.

### 9.3 Transactional Projection on `orders`

Inside `recordVerifiedPaymentEscrow(...)`, update `orders.payout_eligibility_status = 'held'` and `orders.updated_at = NOW()` for each child order in the checkout — strictly inside the **same transaction** as the `payment:<payment_id>` journal (ERD §13.3 rule 2). Never mutate `orders.subtotal`, `orders.commission_total`, `orders.delivery_total`, or `orders.total_amount`.

---

## 10. Security Requirements

- **Backend RBAC & ownership (`T-13`):**
  - `customer`: `403` on every `/api/escrow/*` endpoint.
  - `seller`: `GET /accounts/me`, `GET /accounts/me/transactions`, and `GET /orders/:orderId` (own orders only). Cross-seller access returns `403`.
  - `admin`: read endpoints only when assigned `view_escrow`; no write endpoints exist.
  - `super_admin`: read-only access to all escrow read endpoints.
  - `owner`: read-only access to all escrow read endpoints (matches SRS §2.5 read-only operational scope).
- **No mutable HTTP API:** Neither `admin`, `super_admin`, nor `owner` can post, edit, or delete escrow rows over HTTP.
- **Data minimization:**
  - Seller projections never expose platform clearing totals, overpayment liabilities, other sellers' entries, `journalReference` across multi-seller checkouts, or raw payment provider payloads.
  - `description` fields must never store phone numbers, bank details, tokens, passwords, or raw webhook payloads.
- **SQL injection & precision safety:** Parameterized SQL only; integer minor-unit or `BigInt` / decimal library math (never JS `Number` floats) for balance checks and journal balancing.
- **Immutability & least-privilege DB role:** Application DB user has `SELECT, INSERT` only on `escrow_transactions`.
- **Auditability:** While payment escrow journals are self-auditing immutable records, unexpected integrity mismatches or conflict errors must be logged via structured logger (`T-04`) and routed to monitoring (`T-92`).

---

## 11. Backend File Structure

```text
backend/src/features/escrow/
├── controllers/
│   └── escrow.controller.js          # HTTP handlers for read-only endpoints (§5)
├── routes/
│   └── escrow.routes.js              # Route registration + T-13 auth/permission middleware
├── services/
│   ├── escrowLedger.service.js       # Internal transactional ledger & posting API (§7)
│   └── escrowQuery.service.js        # Read projections, balance derivation & pagination
├── models/
│   ├── escrowAccount.model.js        # Parameterized queries for escrow_accounts
│   └── escrowTransaction.model.js    # Parameterized queries for escrow_transactions
├── validators/
│   └── escrow.validation.js          # Query/path param validation + closed schemas
└── utils/
    └── ledgerMath.js                 # Exact decimal/minor-unit sums & reference builders
```

Follow `T-01` conventions and use the shared pool from `src/database/connection.js`.

---

## 12. Implementation Steps

1. Verify `T-02` / `T-03` migrations contain `escrow_accounts`, `escrow_transactions`, immutability triggers, revoked `UPDATE`/`DELETE`/`TRUNCATE` grants, deferred double-entry commit trigger, platform-account uniqueness index (§3.3), and required indexes (§9.2). Resolve §3.1–3.2 items before freezing migrations.
2. Implement `ledgerMath.js` with exact minor-unit conversion (`ETB` ↔ integer santim), strict `NUMERIC(12,2)` formatting, journal-balance validation, and deterministic `journal_reference` / `reference_number` builders.
3. Implement `escrowAccount.model.js` and `escrowTransaction.model.js` using parameterized queries on the shared pool.
4. Implement `escrowLedger.service.js` (`ensurePlatformAccounts`, `getOrCreateSellerAccount`, `postJournal`, `recordVerifiedPaymentEscrow`, `recordCompensatingJournal`, `getDerivedBalances`, `getDerivedOrderBalances`, `verifyJournalIntegrity`, `reconcileLedgerBalances`).
5. Integrate `escrowLedgerService.recordVerifiedPaymentEscrow(client, ...)` into `T-47`'s atomic payment-confirmation transaction so a checkout can never be marked paid without its balanced escrow journal and `orders.payout_eligibility_status = 'held'`.
6. Implement `escrowQuery.service.js` with strict seller vs. privileged projections and pagination.
7. Implement `escrow.validation.js`, `escrow.controller.js`, and `escrow.routes.js` with `T-13` auth/RBAC/ownership checks and `T-04` error handling.
8. Register routes under `/api/escrow` in the Express app bootstrap.
9. Write comprehensive Vitest and Supertest tests (§13) covering database triggers, concurrency, rollback, exact rounding, idempotency, and RBAC negative cases.

---

## 13. Testing Requirements

Use **Vitest** (unit & PostgreSQL integration tests against the isolated test DB) and **Supertest** (HTTP endpoint tests). Verify both HTTP responses **and** persisted database rows.

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Single-seller exact payment verified (`T-47` → `T-58`) | Balanced journal posted (`D PROVIDER_CLEARING`, `C SELLER/held`, `C PLATFORM_COMMISSION`, `C DELIVERY_PAYABLE`); `order.payout_eligibility_status = 'held'`; `checkout.total_amount` unchanged. |
| 2 | Multi-seller payment with overpayment | Single `payment:<id>` journal across all child orders plus `CUSTOMER_REFUND_PAYABLE` excess leg; `SUM(D) === SUM(C)`; original `checkouts`, `orders`, and `payments` amounts unchanged. |
| 3 | Free-delivery order (`delivery_total = 0.00`) | Zero-value `DELIVERY_PAYABLE` leg is omitted; journal still balanced with `>= 2` rows. |
| 4 | Underpayment passed to `recordVerifiedPaymentEscrow` | Rejected with error; transaction rolled back; zero ledger rows inserted. |
| 5 | Retry / duplicate `recordVerifiedPaymentEscrow` call | Idempotent no-op (`alreadyPosted: true`); no duplicate rows inserted; balances unchanged. |
| 6 | Conflicting payload reusing existing `reference_number` | Rejected; transaction rolled back; original rows untouched. |
| 7 | Concurrent payment confirmation for same `payment_id` | One transaction posts the journal; concurrent attempt sees locked/existing journal and no-ops without duplicate rows or deadlock. |
| 8 | Rollback inside `T-47` after `postJournal` | Entire transaction rolls back; no orphan ledger rows; order status unchanged. |
| 9 | Unbalanced journal or single-entry journal attempted | Rejected in service **and** blocked by DB deferred constraint trigger at `COMMIT`. |
| 10 | Attempt `UPDATE`, `DELETE`, or `TRUNCATE` on `escrow_transactions` | Blocked by trigger / PostgreSQL privileges. |
| 11 | Derived balance math (`held`, `eligible`, `paid`, clearing, commission, delivery, customer refund payable) | Exact `NUMERIC(12,2)` match with zero floating-point drift; matches independent SQL aggregation. |
| 12 | `reconcileLedgerBalances` detects mismatch / unbalanced seed fixture | Accurately reports discrepancies without mutating rows. |
| 13 | Seller `GET /api/escrow/accounts/me` (with & without account) | `200 OK` with own derived balances (or `accountExists: false` + `"0.00"`). |
| 14 | Seller `GET /api/escrow/accounts/me/transactions` | `200 OK` with paginated own rows only; platform buckets rejected (`400`); no `journalReference` / sibling seller leakage. |
| 15 | Seller `GET /api/escrow/orders/:orderId` (own vs. other seller) | Own: `200 OK` (no platform commission/delivery rows). Other seller: `403 Forbidden`. |
| 16 | Customer calls any `/api/escrow/*` route | `403 Forbidden`. |
| 17 | Admin without `view_escrow` vs. Admin with `view_escrow` | Without: `403 Forbidden`. With: `200 OK` read-only. |
| 18 | Super Admin and Owner call privileged read routes | `200 OK` read-only. |
| 19 | `GET /api/escrow/journals/:journalReference` valid / missing / malformed | Valid: `200 OK` with `balanced: true`; missing: `404`; malformed: `400`. |
| 20 | Invalid query params, unknown filters, `from > to`, SQL injection payloads | `400 Bad Request`; parameterized queries prevent injection. |
| 21 | Unauthenticated request to any route | `401 Unauthorized`. |
| 22 | Verify no `POST`/`PUT`/`PATCH`/`DELETE` routes exist on `/api/escrow` | `404`/`405` as per `T-04` handler. |
| 23 | Verify `orders.payout_eligibility_status` is NEVER `'eligible'` after payment escrow | Remains `'held'` until `T-61`. |

---

## 14. Acceptance Criteria

- [ ] `escrow_accounts` has no mutable balance columns; all balances are derived from `escrow_transactions`.
- [ ] No separate journal-header table is created; `escrow_transactions.journal_reference` groups all entries of each journal.
- [ ] `escrow_transactions` is strictly append-only (`UPDATE`, `DELETE`, `TRUNCATE` blocked by DB trigger and revoked grants).
- [ ] Double-entry balance (`SUM(D) = SUM(C)`) and minimum 2 entries per `(journal_reference, currency)` are enforced in both service code and deferred DB commit trigger.
- [ ] Deterministic `reference_number` per leg guarantees retry-safe idempotency and rejects conflicting replays.
- [ ] `T-47` posts the verified-payment escrow journal and updates `orders.payout_eligibility_status = 'held'` atomically in the same database transaction.
- [ ] Overpayments post excess to `CUSTOMER_REFUND_PAYABLE` without mutating original checkout, order, or payment amounts.
- [ ] Exact decimal/minor-unit arithmetic is used (no floating-point math).
- [ ] Underpayments are never posted to escrow.
- [ ] Successful payment funding never sets `payout_eligibility_status = 'eligible'`.
- [ ] Read-only API endpoints enforce `T-13` RBAC (`view_escrow` for Admin, read-only Owner, Super Admin, owning Seller only, Customer denied `403`).
- [ ] Seller API projections never leak platform accounts, sibling sellers, commission/delivery platform rows, or overpayment liabilities.
- [ ] `reconcileLedgerBalances` and `verifyJournalIntegrity` helpers are implemented and tested for `T-61`/`T-63`.
- [ ] Parameterized queries and `T-04` sanitized error handling are used everywhere.
- [ ] All Vitest and Supertest tests in §13 pass.
- [ ] Open items in §3 are documented and resolved/approved before production activation.

---

## 15. Dependencies

**Previous tasks:**
- `T-01` — Backend Project Foundation (Express setup, shared pool, logging)
- `T-02` — Database Schema and Migrations (`escrow_accounts`, `escrow_transactions`)
- `T-03` — Database Constraints and Seed Data (immutability triggers, deferred double-entry trigger, indexes, permission definitions)
- `T-04` — Shared API Infrastructure (validation, JSON errors, centralized handlers)
- `T-13` — Role and Permission Enforcement (`view_escrow`, ownership checks)
- `T-40`–`T-42` — Multi-Seller Checkout, Checkout Snapshots, Seller Child-Order Creation
- `T-45`–`T-47` — Telebirr Adapter, Payment Idempotency, Payment State Management

**Related / consuming tasks:**
- `T-59` — Customer Appeal Submission (freezes affected funds against order escrow)
- `T-60` — Appeal Resolution (triggers refund or release-to-seller ledger postings)
- `T-61` — Payout Eligibility Worker (posts `held → eligible` journals and runs nightly reconciliation using §7 helpers)
- `T-62` — Payout and Refund Ledger (posts payout, order/item/shipment-fee refund, and excess-refund journals)
- `T-63` — Finance Reporting (reads reconciled escrow summaries)
- `T-65` — Seller Payout Dashboard (consumes seller escrow summary/history APIs)
- `T-92` — Privileged Monitoring (alerts on ledger conflicts or reconciliation anomalies)
- `T-102` — Automated Backend Testing

**External dependencies:**
- PostgreSQL (triggers, deferred constraints, `NUMERIC(12,2)`)
- Written legal/regulatory sign-off for holding funds in escrow prior to production go-live (§3.5)

---

## 16. Out of Scope

- Payment initiation, Telebirr callbacks, and payment verification (`T-45`, `T-46`, `T-47`).
- Customer appeal submission, evidence upload, and appeal resolution workflows (`T-59`, `T-60`).
- Appeal-window evaluation, payout eligibility transitions (`held → eligible`), and cron/worker scheduling (`T-61`).
- Manual or automatic payout disbursement, refund provider execution, customer excess-refund requests, and Admin excess-refund review (`T-62`).
- Reconciled finance/executive reporting endpoints (`T-63`).
- Frontend UI pages (`T-64`, `T-65`, `T-66`).
- Tax calculation, discount calculation/allocation, and delivery-fee settlement recipient policy (§3.6–3.7).

---

## 17. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-58-escrow-ledger

# Implement and test changes

git add .
git commit -m "[T-58] Implement escrow ledger"
git push origin feature/T-58-escrow-ledger
```

Create a Pull Request into `main`.

---

## 18. Completion and Approval

**Task ID:** `T-58`  
**Task Name:** Escrow Ledger  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-40`–`T-42`, and `T-45`–`T-47` are implemented and test-ready.
- **Schema Dependency:** `escrow_accounts` and `escrow_transactions` approved as draft structure in `db_ design.md` v1.4; enum lists (§3.2), platform-account partial unique index (§3.3), and final accounting-posting confirmation (§3.1) remain pending before migration freeze.
- **Legal Dependency:** Written confirmation permitting platform escrow holding is required before production activation (§3.5).
