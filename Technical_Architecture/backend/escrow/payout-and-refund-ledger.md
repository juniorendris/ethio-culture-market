# Task: Payout and Refund Ledger

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Task ID:** T-62  
**Task Name:** Payout and Refund Ledger  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/escrow/payout-and-refund-ledger.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-62` |
| Task Name | Payout and Refund Ledger |
| Milestone | 9 — Appeals, Escrow, and Seller Payouts |
| Layer | Backend (API, Worker, Transactional Payout & Refund Services) |
| Folder | `backend/src/features/escrow/` (and `payments/` adapter calls via `T-45`) |
| Primary Tables | `seller_payouts`, `payout_items`, `payout_adjustments`, `refunds`, `refund_items`, `refund_delivery_items`, `escrow_transactions` |
| Referenced / Updated Tables | `orders`, `order_items`, `deliveries`, `payments`, `checkouts`, `seller_profiles`, `system_settings`, `system_setting_versions`, `notifications`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-45`–`T-47`, `T-51`–`T-53`, `T-58`, `T-60`, `T-61`, and `T-82` (system settings) are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §1.4, §4.6.2, §11.1–11.4, §12.1–12.2, §13.1–13.3, §19.3–19.4, §26.1); open items flagged in §3 |

---

## 2. Objective

Implement the authoritative **seller payout disbursement**, **payout hold/release**, and **provider refund execution & ledger** workflows:

1. **Owner-configured payout modes (`payout_mode` setting):**
   - Snapshot `payout_mode` and `payout_mode_setting_version_id` onto every `seller_payouts` record at creation time so later Owner setting changes never alter historical payouts.
   - **Manual payout mode (only usable v1.0 mode):** Admin reviews eligible balances, creates/approves payout batch (`seller_payouts` + `payout_items`), initiates transfer, records external transfer `provider_reference`, and verifies completion before marking `paid` and posting the balanced `payout:<payout_id>` ledger journal.
   - **Automatic payout mode:** Remains **disabled/blocked** in v1.0 until a supported payment provider reliably enforces eligibility checks, duplicate prevention, and reconciliation, and legal escrow holding requirements are confirmed (§3.2).
2. **Payout holds, releases, and adjustments:**
   - Enforce seller-level payout restrictions (`seller_profiles.payout_status`) and order-level holds/releases (`orders.payout_eligibility_status`), plus auditable `payout_adjustments` with compensating `escrow_transactions` journals.
   - Guarantee one order can never be paid twice (`payout_items` partial unique index `WHERE item_status = 'active'`).
3. **Refund execution & ledger posting across all four scopes:**
   - **Item refunds** & **shipment-fee refunds** (from `T-60` appeal resolutions),
   - **Order-cancellation refunds** (unfulfillable paid orders or `T-47` late-payment stock failures),
   - **Checkout overpayment / excess-payment refunds** (customer-requested, Admin-reviewed, `order_id = NULL`, `refund_scope = 'checkout_overpayment'`).
   - Enforce proportional commission reversal capped at original `order_items.commission_amount`, enforce shipment-fee refunds **only** when no item in that shipment was delivered, and post immutable double-entry `refund:<refund_id>` journals via `T-58` **only after** provider refund confirmation.

**Hard prohibitions:**

- **Never** activate automatic payouts before reliable provider support and legal confirmation exist (§3.2).
- **Never** mark a manual payout `paid` without recorded `provider_reference` and explicit Admin verification (`verified_by_user_id`, `verified_at`).
- **Never** include an order in a payout if `orders.payout_eligibility_status !== 'eligible'`, an open appeal exists, or an active `payout_items` row already exists.
- **Never** post `funds_refunded` or `overpayment_refunded` to `escrow_transactions` before the payment provider confirms the refund succeeded.
- **Never** mutate original `checkouts.total_amount`, `orders.total_amount`, or `payments.amount` on an excess-payment refund.
- **Never** refund a shipment delivery fee when any item in that shipment has been delivered.
- **Never** allow `owner` (read-only operational scope), `customer`, or `seller` to approve/verify payouts or review excess-payment refunds (`403 Forbidden`).

---

## 3. Source Conflicts, Open Decisions, and Schema Gaps

| # | Topic | Source Conflict / Open Question | Handling in `T-62` |
|---|---|---|---|
| 3.1 | **`payout_reserved` & `paid` bucket legs** | `db_ design.md` §12.2 lists `payout_reserved` and `balance_bucket = 'paid'`, while §12.2's money-flow summary shows `payout (debit eligible; credit provider clearing)`. §1.4 (*Approved on 2026-12-21*) states detailed accounting postings must be confirmed before migrations are generated. | **Proposed two-step convention (confirm before migration freeze):** (a) On payout verification (`paid`), post `D SELLER/eligible` → `C PROVIDER_CLEARING/provider_clearing` (`payout_completed`), AND optionally track `paid` bucket or reserve in `payout_reserved` (`D SELLER/eligible` → `C SELLER/paid` on reservation, then `D SELLER/paid` → `C PROVIDER_CLEARING` on completion) — whichever single convention Finance/Owner approves. Keep `orders.payout_eligibility_status` (`processing` → `paid`) in sync inside the same transaction. |
| 3.2 | **Automatic payout readiness** | `SRS v1.4` (`FR-27`) and `db_ design.md` §1.4 (*Approved on 2026-12-21*) explicitly forbid activating automatic payouts until a supported provider reliably supports eligibility, duplicate prevention, and reconciliation, plus legal sign-off. | If `payout_mode === 'automatic'` is configured or requested, reject payout initiation with `503 Service Unavailable` (`AUTOMATIC_PAYOUT_UNAVAILABLE`) until provider adapter & legal sign-off are enabled. |
| 3.3 | **`payout_method` & `payout_adjustments.adjustment_type` enums** | `db_ design.md` §13.1–13.2 do not enumerate allowed string values for `payout_method` (e.g., `bank_transfer`, `telebirr_merchant`) or `adjustment_type` (e.g., `fee_correction`, `chargeback`, `manual_credit`, `manual_debit`). | Propose explicit lowercase enum lists in §7/§8 for `T-03` confirmation; do not claim they are Owner-approved. |
| 3.4 | **`refund_scope` enum literals** | Same gap as `T-60` §3.1. | Use `'item'`, `'shipment_fee'`, `'order_cancellation'`, `'checkout_overpayment'` (confirm exact literals in `T-03`). |
| 3.5 | **Permission identifiers** | ERD §4.3 lists `manage_payouts` and `manage_payments`; T-03 seeds definitions only, not role grants. | Require `manage_payouts` for payout/hold/adjustment endpoints and `manage_payments` (or `manage_payouts` — confirm mapping) for excess/cancellation refund review; `super_admin` has full operational access; `owner` is strictly **read-only**. |
| 3.6 | **Separate `payout_mode` seed** | ERD §19.5 marks `payout_mode` as *"Not seeded until configured"* (or seeded as `'manual'` once configured by Owner). | Reject payout creation with `409 Conflict` (`PAYOUT_MODE_NOT_CONFIGURED`) if no active `payout_mode` version exists in `system_setting_versions`. |

---

## 4. API Endpoints

### 4.1 Seller Payout Endpoints

| # | Method | Path | Access | Allowed Roles / Permissions |
|---|---|---|---|---|
| 4.1 | `GET` | `/api/seller/payouts` | Authenticated | `seller` (own payouts only) |
| 4.2 | `GET` | `/api/seller/payouts/:payoutId` | Authenticated | `seller` (own payout only) |
| 4.3 | `GET` | `/api/admin/payouts` | Privileged (read) | `admin` (`manage_payouts`), `super_admin`, read-only `owner` |
| 4.4 | `GET` | `/api/admin/payouts/:payoutId` | Privileged (read) | `admin` (`manage_payouts`), `super_admin`, read-only `owner` |
| 4.5 | `POST` | `/api/admin/payouts` | Privileged (write) | `admin` (`manage_payouts`), `super_admin` (`owner` → `403`) |
| 4.6 | `POST` | `/api/admin/payouts/:payoutId/initiate` | Privileged (write) | `admin` (`manage_payouts`), `super_admin` (`owner` → `403`) |
| 4.7 | `POST` | `/api/admin/payouts/:payoutId/verify` | Privileged (write) | `admin` (`manage_payouts`), `super_admin` (`owner` → `403`) |
| 4.8 | `POST` | `/api/admin/payouts/:payoutId/fail` | Privileged (write) | `admin` (`manage_payouts`), `super_admin` (`owner` → `403`) |
| 4.9 | `POST` | `/api/admin/orders/:orderId/payout-hold` | Privileged (write) | `admin` (`manage_payouts`), `super_admin` (`owner` → `403`) |
| 4.10 | `POST` | `/api/admin/orders/:orderId/payout-release` | Privileged (write) | `admin` (`manage_payouts`), `super_admin` (`owner` → `403`) |
| 4.11 | `POST` | `/api/admin/payouts/adjustments` | Privileged (write) | `admin` (`manage_payouts`), `super_admin` (`owner` → `403`) |

### 4.2 Refund & Excess-Payment Refund Endpoints

| # | Method | Path | Access | Allowed Roles / Permissions |
|---|---|---|---|---|
| 4.12 | `POST` | `/api/payments/:paymentId/excess-refund-request` | Authenticated | Owning `customer` only |
| 4.13 | `POST` | `/api/admin/orders/:orderId/refund` | Privileged (write) | `admin` (`manage_payments`), `super_admin` (`owner` → `403`) |
| 4.14 | `POST` | `/api/admin/refunds/:refundId/review` | Privileged (write) | `admin` (`manage_payments`), `super_admin` (`owner` → `403`) |
| 4.15 | `GET` | `/api/refunds/me` | Authenticated | `customer` (own refunds only) |
| 4.16 | `GET` | `/api/admin/refunds` | Privileged (read) | `admin` (`manage_payments` or `manage_payouts`), `super_admin`, read-only `owner` |
| 4.17 | `GET` | `/api/admin/refunds/:refundId` | Privileged (read) | `admin` (`manage_payments` or `manage_payouts`), `super_admin`, read-only `owner` |

All endpoints use `T-13` auth/RBAC middleware, `T-04` JSON response/error conventions, parameterized SQL, and `src/database/connection.js`.

---

## 5. Payout Request and Response Contracts

### 5.1 Seller: List & View Own Payouts (`GET /api/seller/payouts`, `GET /api/seller/payouts/:payoutId`)

- Resolves `seller_id` strictly from `seller_profiles` for `req.user.userId`.
- `GET /api/seller/payouts` supports `status`, `from`, `to`, `page` (`1`), `limit` (`20`, max `100`).
- `GET /api/seller/payouts/:payoutId` returns `403` if the payout belongs to another seller, `404` if not found.
- Returns `payoutId`, `payoutReference`, `amount`, `currency`, `payoutMode`, `payoutMethod`, `payoutStatus`, `providerReference` (masked or reference only, never credentials), `failureReason`, `requestedAt`, `processedAt`, `completedAt`, and linked `payoutItems` (`orderId`, `amount`, `itemStatus`).

**Success response — `200 OK` (`GET /api/seller/payouts`)**

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "payoutId": 5,
        "payoutReference": "PAYOUT-2026-000005",
        "amount": "1900.00",
        "currency": "ETB",
        "payoutMode": "manual",
        "payoutMethod": "bank_transfer",
        "payoutStatus": "paid",
        "providerReference": "CBE-TX-884120",
        "requestedAt": "2026-01-06T09:00:00Z",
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

### 5.2 Create Manual Payout Batch (`POST /api/admin/payouts`)

**Headers:** `Idempotency-Key` (Required, max `150` chars).  
**Allowed Roles:** `admin` (`manage_payouts`), `super_admin` (`owner` → `403`).

**Request body (closed schema):**

| Field | Type | Required | Description |
|---|---|---|---|
| `sellerId` | Integer | Yes | Positive integer `seller_profiles.seller_id`. |
| `orderIds` | Integer[] | Yes | Non-empty unique list of eligible `order_id`s belonging to `sellerId` (max `100`). |
| `payoutMethod` | String | Yes | e.g., `bank_transfer`, `telebirr_merchant` (§3.3). |
| `currency` | String | No | Default `'ETB'`. |

**Backend processing (single DB transaction):**
1. Validate `Idempotency-Key` and body (`400`).
2. Check existing `seller_payouts` by `idempotency_key`: if found, return stored payout (`200 OK`, `repeated: true`).
3. Resolve effective `payout_mode` from `system_settings` / `system_setting_versions` at `NOW()` (`T-82`):
   - If unconfigured → `ROLLBACK`, `409` (`PAYOUT_MODE_NOT_CONFIGURED`).
   - If `'automatic'` → `ROLLBACK`, `503` (`AUTOMATIC_PAYOUT_UNAVAILABLE`, §3.2).
4. Lock `seller_profiles` row (`FOR UPDATE`): assert `payout_status === 'active'` (`409` if `pending_setup`, `restricted`, or `suspended`).
5. Lock seller's `escrow_accounts` row (`account_type = 'SELLER'`, `currency`).
6. Lock all requested `orders` rows in ascending `order_id` order (`FOR UPDATE`):
   - All must exist, belong to `sellerId`, share `currency`, have `payout_eligibility_status === 'eligible'`, zero open `order_appeals`, zero `pending`/`processing` `refunds`, and zero active `payout_items`.
   - For each order, derive `eligibleAmount = getDerivedOrderBalances(client, orderId).sellerEligible` (`> 0.00`).
7. Compute `totalPayoutAmount = SUM(eligibleAmount)` (exact santim math) and verify `totalPayoutAmount <= getDerivedBalances(client, escrowAccountId).eligible`.
8. `INSERT` `seller_payouts` (`payout_status = 'approved'`, `payout_mode = 'manual'`, `payout_mode_setting_version_id`, `amount = totalPayoutAmount`, `idempotency_key`, `initiated_by_user_id = req.user.userId`).
9. `INSERT` `payout_items` (one row per `orderId`, `amount = eligibleAmount`, `item_status = 'active'`).
10. Update `orders.payout_eligibility_status = 'processing'`, `updated_at = NOW()`.
11. Insert `audit_logs` (`payout.created`) and `notifications` (`payout_requested` to seller).
12. `COMMIT` and return `201 Created`.

---

### 5.3 Initiate & Verify Manual Payout (`POST .../initiate` and `POST .../verify`)

- **`POST /api/admin/payouts/:payoutId/initiate`**
  - Body (optional): `{ "providerReference": "CBE-BATCH-91", "notes": "Transfer submitted to CBE." }`.
  - Transitions `seller_payouts.payout_status` from `pending` / `under_review` / `approved` → `processing`, sets `processed_at = NOW()`, `initiated_by_user_id = req.user.userId`.
- **`POST /api/admin/payouts/:payoutId/verify`**
  - Body (required): `{ "providerReference": "CBE-TX-884120", "notes": "Bank receipt verified." }`.
  - **Single atomic transaction:**
    1. Lock `seller_payouts` (`FOR UPDATE`). Assert `payout_status === 'processing'` (idempotent `200 OK` if already `paid` with same `providerReference`; `409` on other states).
    2. Validate `payout_items` (`item_status = 'active'`) sum equals `seller_payouts.amount`.
    3. Post balanced `T-58` journal `journal_reference = "payout:<payout_id>"`:
       - `D` `SELLER / eligible` — `seller_payouts.amount` (`payout_completed`, `reference_number = "payout:<pid>:seller_eligible_debit"`, `seller_payout_id = payoutId`)
       - `C` `PROVIDER_CLEARING / provider_clearing` — `seller_payouts.amount` (`payout_completed`, `reference_number = "payout:<pid>:provider_clearing_credit"`, `seller_payout_id = payoutId`)
       *(See §3.1 if two-step `payout_reserved` / `paid` bucket tracking is enabled.)*
    4. Update `seller_payouts`: `payout_status = 'paid'`, `provider_reference`, `verified_by_user_id = req.user.userId`, `verified_at = NOW()`, `completed_at = NOW()`, `updated_at = NOW()`.
    5. Update all linked `orders` (`payout_items` active): `orders.payout_eligibility_status = 'paid'`, `updated_at = NOW()`.
    6. Insert `notifications` (`payout_completed` to seller) and `audit_logs` (`payout.verified_paid`).
    7. `COMMIT`, return `200 OK`.

- **`POST /api/admin/payouts/:payoutId/fail`**
  - Body: `{ "failureReason": "Invalid seller bank account number." }`.
  - Transitions `approved` / `processing` → `failed`, marks linked `payout_items.item_status = 'reversed'`, restores `orders.payout_eligibility_status = 'eligible'` (so a corrected payout can be retried), logs `audit_logs` + `notifications` (`payout_failed`).

---

### 5.4 Payout Holds, Releases & Adjustments

- **`POST /api/admin/orders/:orderId/payout-hold`**
  - Body: `{ "reason": "Suspected counterfeit inquiry." }` (`10..1000` chars).
  - Locks `orders` (`FOR UPDATE`). Allowed when `payout_eligibility_status IN ('held', 'eligible')` (not `paid` or `processing`). Sets `payout_eligibility_status = 'suspended'`, logs `audit_logs` (`payout.order_held`) + `notifications`.
- **`POST /api/admin/orders/:orderId/payout-release`**
  - Body: `{ "reason": "Hold cleared after compliance review." }`.
  - Requires `orders.payout_eligibility_status === 'suspended'`, zero open `order_appeals`, and zero `pending`/`processing` `refunds`.
  - Restores `orders.payout_eligibility_status = 'held'` (so `T-61` checks shipment windows and moves to `'eligible'` when ready — never bypasses `T-61`!).
- **`POST /api/admin/payouts/adjustments`**
  - Body: `{ "sellerId": 12, "orderId": 41, "payoutId": null, "adjustmentType": "manual_debit", "amount": "50.00", "reason": "Courier surcharge correction." }`.
  - Inserts `payout_adjustments` (`created_by_user_id = req.user.userId`), posts a balanced compensating journal via `T-58` `recordCompensatingJournal` (`funds_adjusted`, `journal_reference = "adjust:<adjustment_id>"`), and inserts `audit_logs`.

---

## 6. Refund Request, Review & Execution Contracts

### 6.1 Customer: Request Excess-Payment Refund (`POST /api/payments/:paymentId/excess-refund-request`)

**Access:** Owning `customer` only.  
**Headers:** `Idempotency-Key` (Required, max `150` chars).

**Request body (closed schema):**

| Field | Type | Required | Description |
|---|---|---|---|
| `reason` | String | Yes | Trimmed `5..1000` chars explaining the overpayment refund request. |
| `requestedAmount` | String | No | Optional decimal `NUMERIC(12,2)`; defaults to full remaining excess. Must be `> "0.00"` and `<= remainingExcess`. |

**Backend processing (single DB transaction):**
1. Authenticate `customer`, resolve `customer_id`, check `Idempotency-Key` replay (`200 OK`, `repeated: true`).
2. Lock `payments` (`FOR UPDATE`). Verify `payment_status IN ('successful', 'partially_refunded')` and `payments.customer_id === authenticatedCustomerId` (`403` otherwise, `404` if missing).
3. Load `checkouts` (`checkout_id = payments.checkout_id`).
4. Compute `verifiedExcess = payments.amount - checkouts.total_amount`. If `<= 0.00`, `ROLLBACK` and return `409 Conflict` (`NO_OVERPAYMENT_EXISTS`).
5. Sum existing `refunds` where `payment_id = $1 AND refund_scope = 'checkout_overpayment' AND refund_status IN ('pending', 'processing', 'succeeded')`.
6. Compute `remainingExcess = verifiedExcess - priorExcessRefunds`. If `<= 0.00`, return `409 Conflict`.
7. Validate `requestedAmount <= remainingExcess` (`400` if exceeded).
8. `INSERT` `refunds` (`checkout_id`, `order_id = NULL`, `payment_id`, `refund_scope = 'checkout_overpayment'`, `refund_reference = 'RFD-...'`, `refund_amount`, `currency`, `refund_status = 'pending'`, `idempotency_key`, `reason`, `requested_by_user_id = req.user.userId`).
9. **Do not** alter `checkouts.total_amount`, `orders.total_amount`, or `payments.amount`.
10. Insert `notifications` (to Admin queue & customer) and `audit_logs` (`refund.excess_requested`).
11. `COMMIT` and return `201 Created`.

**Success response — `201 Created`**

```json
{
  "success": true,
  "message": "Excess payment refund request submitted for Admin review.",
  "data": {
    "refundId": 12,
    "refundReference": "RFD-2026-000012",
    "paymentId": 18,
    "checkoutId": 41,
    "refundScope": "checkout_overpayment",
    "refundStatus": "pending",
    "refundAmount": "50.00",
    "currency": "ETB",
    "requestedAt": "2026-01-04T10:00:00Z"
  }
}
```

---

### 6.2 Admin: Review Excess-Payment Refund (`POST /api/admin/refunds/:refundId/review`)

**Access:** `admin` (`manage_payments`), `super_admin` (`owner` → `403`).

**Request body:** `{ "decision": "approve" | "reject", "reviewNotes": "..." }` (`10..2000` chars).

- **`approve`:** Locks `refunds` (`FOR UPDATE`), verifies `refund_status === 'pending'`, verifies `remainingExcess` still covers `refund_amount` and `CUSTOMER_REFUND_PAYABLE` balance >= `refund_amount`, sets `reviewed_by_user_id`, `reviewed_at = NOW()`, `review_notes`, `initiated_by_user_id = req.user.userId`, transitions `refund_status = 'processing'`, enqueues `T-62` provider refund job (`pg-boss`), logs `audit_logs`, commits.
- **`reject`:** Transitions `refund_status = 'cancelled'`, records reviewer fields + `audit_logs` + `notifications` to customer.

---

### 6.3 Admin: Order Cancellation Refund (`POST /api/admin/orders/:orderId/refund`)

- Creates `refunds` (`refund_scope = 'order_cancellation'`, `order_id`), `refund_items` (with proportional commission reversal capped at `order_items.commission_amount`), and `refund_delivery_items` (only for shipments where `delivery_status <> 'delivered' AND delivered_at IS NULL`), sets `orders.payout_eligibility_status = 'suspended'`, and enqueues provider refund execution.

---

### 6.4 Provider Refund Worker & Confirmation (`escrow.execute-refund`)

1. `pg-boss` worker picks up `pending` / `processing` refund, calls `T-45` Telebirr refund adapter with `refunds.idempotency_key` and `refund_reference`.
2. When Telebirr verifies refund **`succeeded`** (via direct response, callback, or reconciliation query):
   - Inside **one DB transaction**, lock `refunds` (`FOR UPDATE`). If already `'succeeded'`, no-op.
   - Set `refund_status = 'succeeded'`, `provider_refund_id`, `processed_at = NOW()`.
   - **If `refund_scope === 'checkout_overpayment'`:**
     - Post `T-58` journal `journal_reference = "refund:<refund_id>"`:
       - `D` `CUSTOMER_REFUND_PAYABLE / customer_refund_payable` — `refund_amount` (`overpayment_refunded`, `reference_number = "refund:<rid>:customer_refund_payable"`)
       - `C` `PROVIDER_CLEARING / provider_clearing` — `refund_amount` (`overpayment_refunded`, `reference_number = "refund:<rid>:provider_clearing"`)
   - **If `refund_scope` is `'item'`, `'shipment_fee'`, or `'order_cancellation'`:**
     - Invoke `T-60` `onRefundSucceeded(client, { refundId })` (posts `D SELLER/held|eligible`, `D PLATFORM_COMMISSION`, `D DELIVERY_PAYABLE` → `C PROVIDER_CLEARING`, updates `orders.payout_eligibility_status`, and calls `T-47` payment state transition).
   - Insert `notifications` (`escrow_updated`) and `audit_logs` (`refund.succeeded`).
3. If Telebirr returns terminal **`failed`**:
   - Set `refund_status = 'failed'`, `failure_reason`, leave `orders.payout_eligibility_status = 'suspended'`, alert `T-92` + staff.

---

## 7. Possible API Outcomes and Error Responses

| HTTP Status | Condition | Example Response |
|---|---|---|
| `200 OK` | Payout/refund fetched, initiated, verified, reviewed, or idempotent replay (`repeated: true`). | See §5–§6. |
| `201 Created` | Payout batch, adjustment, or refund request created. | See §5.2, §6.1. |
| `400 Bad Request` | Missing `Idempotency-Key`, invalid enum/ID/decimal, empty `orderIds`, missing `providerReference` on verify. | `{ "success": false, "message": "Validation failed." }` |
| `401 Unauthorized` | Missing, invalid, or expired token. | `{ "success": false, "message": "Authentication required." }` |
| `403 Forbidden` | `customer`/`seller`/`owner` on Admin write routes; `admin` missing `manage_payouts`/`manage_payments`; cross-seller or cross-customer read. | `{ "success": false, "message": "You do not have permission to perform this action." }` |
| `404 Not Found` | Payout, refund, payment, order, or seller not found. | `{ "success": false, "message": "Resource not found." }` |
| `409 Conflict` | Order not `eligible`; order already in active `payout_items`; `seller_profiles.payout_status !== 'active'`; `payout_mode` not configured; invalid payout/refund state transition; no overpayment or excess already refunded; delivery fee on delivered shipment. | `{ "success": false, "message": "Order is not eligible for payout.", "code": "ORDER_NOT_ELIGIBLE" }` |
| `503 Service Unavailable` | `payout_mode = 'automatic'` attempted before provider/legal readiness; Telebirr provider unavailable. | `{ "success": false, "message": "Automatic payout mode is not available." }` |

---

## 8. Database Requirements

Uses existing ERD tables (no new tables or columns invented):
- **`seller_payouts` (§13.1):** `payout_id`, `seller_id`, `escrow_account_id`, `payout_reference` (UNIQUE), `amount`, `currency`, `payout_mode`, `payout_mode_setting_version_id` (FK → `system_setting_versions`), `payout_method`, `payout_status`, `idempotency_key` (UNIQUE), `provider_reference`, `initiated_by_user_id`, `verified_by_user_id`, `verified_at`, `failure_reason`, `requested_at`, `processed_at`, `completed_at`.
- **`payout_items` (§13.3):** `payout_item_id`, `payout_id`, `order_id`, `amount`, `item_status` (`'active'` | `'reversed'`). Partial unique index: `UNIQUE (order_id) WHERE item_status = 'active'`.
- **`payout_adjustments` (§13.2):** `adjustment_id`, `payout_id`, `seller_id`, `order_id`, `adjustment_type`, `amount`, `reason`, `created_by_user_id`, `created_at`.
- **`refunds` (§11.2), `refund_items` (§11.3), `refund_delivery_items` (§11.4):** Used for all 4 refund scopes.
- **`escrow_transactions` (§12.2):** Balanced double-entry postings via `T-58` (`payout:<payout_id>`, `refund:<refund_id>`, `adjust:<adjustment_id>`).

---

## 9. Backend File Structure

```text
backend/src/features/escrow/
├── controllers/
│   ├── payout.controller.js              # Seller & Admin payout HTTP handlers
│   └── refund.controller.js              # Customer excess-refund & Admin refund review handlers
├── routes/
│   ├── payout.routes.js                  # /api/seller/payouts* & /api/admin/payouts*
│   └── refund.routes.js                  # /api/payments/:paymentId/excess-refund-request & /api/admin/refunds*
├── services/
│   ├── payout.service.js                 # Manual payout create/initiate/verify/fail, holds, adjustments
│   └── refundExecution.service.js        # Excess/cancellation requests, Admin review, provider confirmation
├── workers/
│   └── refundExecution.worker.js         # pg-boss worker calling T-45 Telebirr refund adapter
├── models/
│   ├── sellerPayout.model.js             # Parameterized SQL for seller_payouts, payout_items, payout_adjustments
│   └── refund.model.js                   # Parameterized SQL for refunds & excess calculations
└── validators/
    ├── payout.validation.js
    └── refund.validation.js
```

---

## 10. Testing Requirements

Use **Vitest** and **Supertest** against the isolated test DB:

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Create manual payout for eligible orders (`payout_mode = 'manual'`) | `201 Created`; `payout_mode` & `payout_mode_setting_version_id` snapshotted; `payout_items` created; `orders.payout_eligibility_status = 'processing'`. |
| 2 | Verify manual payout (`POST .../verify`) | `200 OK`; `payout_status = 'paid'`; balanced `payout:<id>` journal posted; `orders.payout_eligibility_status = 'paid'`. |
| 3 | Attempt payout when `payout_mode = 'automatic'` | `503 Service Unavailable` (`AUTOMATIC_PAYOUT_UNAVAILABLE`). |
| 4 | Attempt payout on order already in active `payout_items` or status `'held'`/`'suspended'` | `409 Conflict` (and partial unique index blocks concurrent double-payout). |
| 5 | Attempt payout for seller with `payout_status = 'suspended'` | `409 Conflict`. |
| 6 | Fail manual payout (`POST .../fail`) | `payout_items.item_status = 'reversed'`; `orders.payout_eligibility_status` restored to `'eligible'`. |
| 7 | Admin payout hold & release (`.../payout-hold`, `.../payout-release`) | Hold sets `'suspended'`; release restores `'held'` (blocked if open appeal exists). |
| 8 | Payout adjustment (`POST .../adjustments`) | `payout_adjustments` + balanced `adjust:<id>` compensating journal created. |
| 9 | Customer requests excess-payment refund (`POST /api/payments/:id/excess-refund-request`) | `201 Created` (`refund_scope = 'checkout_overpayment'`, `order_id = NULL`, `pending`); original checkout/order/payment totals unchanged. |
| 10 | Customer requests excess refund exceeding remaining excess or with no overpayment | `400` / `409 Conflict`. |
| 11 | Admin approves excess refund → worker confirms Telebirr refund succeeded | Balanced `refund:<id>` journal (`D CUSTOMER_REFUND_PAYABLE`, `C PROVIDER_CLEARING`); original totals untouched. |
| 12 | Order cancellation refund with undelivered shipment vs. delivered shipment | Undelivered: shipment fee refunded (`D DELIVERY_PAYABLE`). Delivered: delivery fee refund blocked (`409`). |
| 13 | Seller views own payouts (`GET /api/seller/payouts`) vs. another seller's payout | Own: `200 OK`; other seller's: `403 Forbidden`. |
| 14 | Owner attempts payout create/verify or refund review | `403 Forbidden` (read-only). |
| 15 | Duplicate `Idempotency-Key` on payout create or excess-refund request | `200 OK` (`repeated: true`); zero duplicate rows. |

---

## 11. Acceptance Criteria

- [ ] `seller_payouts` snapshots `payout_mode` and `payout_mode_setting_version_id`; later setting changes do not affect historical payouts.
- [ ] Manual payout requires creation, transfer initiation, recorded `provider_reference`, and Admin verification before `paid` status and ledger posting.
- [ ] Automatic payout mode remains blocked until reliable provider support and legal sign-off exist.
- [ ] Double payout of the same order is prevented by both service logic and `payout_items` partial unique index.
- [ ] Payout holds, releases, and `payout_adjustments` are audited and backed by balanced compensating journals.
- [ ] Excess-payment refunds require customer request + Admin review, preserve original checkout/order/payment amounts, and debit `CUSTOMER_REFUND_PAYABLE` on provider confirmation.
- [ ] Order/item/cancellation refunds reverse commission proportionally (capped at original item commission) and refund shipment fees only when no item in that shipment was delivered.
- [ ] All `escrow_transactions` postings use `T-58` `postJournal` and commit only after provider confirmation.
- [ ] `owner` is strictly read-only (`403` on writes); `customer`/`seller` are strictly scoped to own records.
- [ ] All Vitest and Supertest tests in §10 pass.

---

## 12. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-45`–`T-47`, `T-51`–`T-53`, `T-58`, `T-60`, `T-61`, `T-82` (settings).  
**Related / consuming tasks:** `T-63` (Finance Reporting), `T-65` (Seller Payout Dashboard), `T-70` (Notifications), `T-92` (Privileged Monitoring).

---

## 13. Out of Scope

- Automated payout-eligibility sweep & nightly reconciliation (`T-61`).
- Appeal submission & Admin appeal review decisions (`T-59`, `T-60`).
- Finance/executive reporting endpoints (`T-63`).
- Seller payout dashboard UI (`T-65`).

---

## 14. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-62-payout-and-refund-ledger

# Implement and test changes

git add .
git commit -m "[T-62] Implement payout and refund ledger"
git push origin feature/T-62-payout-and-refund-ledger
```

---

## 15. Completion and Approval

**Task ID:** `T-62`  
**Task Name:** Payout and Refund Ledger  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-45`–`T-47`, `T-51`–`T-53`, `T-58`, `T-60`, `T-61`, and `T-82` are implemented and test-ready.
- **Schema Dependency:** Approved draft tables in `db_ design.md` v1.4; open items in §3 remain pending confirmation before migration freeze.
