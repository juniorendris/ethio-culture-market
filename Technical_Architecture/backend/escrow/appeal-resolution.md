# Task: Appeal Resolution

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Task ID:** T-60  
**Task Name:** Appeal Resolution  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/escrow/appeal-resolution.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-60` |
| Task Name | Appeal Resolution |
| Milestone | 9 — Appeals, Escrow, and Seller Payouts |
| Layer | Backend (Privileged API, Review Workflow, Refund Allocation, Ledger Integration) |
| Folder | `backend/src/features/appeals/` |
| Primary Tables | `order_appeals`, `appeal_items`, `appeal_evidence`, `appeal_status_history` |
| Referenced / Updated Tables | `orders`, `order_items`, `order_status_history`, `deliveries`, `delivery_items`, `refunds`, `refund_items`, `refund_delivery_items`, `escrow_transactions` (via `T-58`), `notifications`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-47`, `T-51`, `T-52`, `T-53`, `T-58`, and `T-59` are implemented and test-ready (`T-62` executes provider refunds; `T-70` delivers notifications; `T-91` stores private evidence) |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §1.4, §9.1–9.2, §11.2–11.4, §12.1–12.2, §15.1–15.4, §19.1–19.2); enum/transition gaps flagged in §3 |

---

## 2. Objective

Implement the **authorized staff appeal-review and resolution workflow** for customer appeals opened under `T-59`, covering:

1. Privileged appeal queue listing and filtering (`GET /api/admin/appeals`).
2. Controlled appeal lifecycle transitions: `submitted → under_review`, `under_review ↔ awaiting_information`, resolution to `resolved` (with `resolution_type` in **`refund`**, **`partial_refund`**, or **`release_to_seller`**), dismissal to `rejected`, and administrative closure to `closed`.
3. Reviewer evidence attachment using `T-91` protected object storage.
4. Transactional creation of **item and/or eligible shipment-fee refund allocations** (`refunds`, `refund_items`, `refund_delivery_items`) with exact **proportional commission reversal capped at the original item commission**.
5. Safe **escrow and payout-gate coordination** with `T-58`, `T-61`, and `T-62` — never releasing disputed funds prematurely and **never** posting `funds_refunded` before the payment provider confirms the refund succeeded.
6. Immutable history and audit logging (`appeal_status_history`, `order_status_history`, `audit_logs`) plus transactional `notifications` outbox rows (`appeal_updated`, `appeal_resolved`).

**Hard prohibitions:**

- **Never** allow `customer`, `seller`, or `owner` (read-only operational scope) to review, resolve, reject, or close an appeal (`403 Forbidden`).
- **Never** allow an `admin` without `manage_appeals` permission to access or mutate appeals (`403 Forbidden`).
- **Never** post `funds_refunded` to `escrow_transactions` or mark `payments.payment_status = 'refunded'` / `'partially_refunded'` before `T-62` receives provider confirmation that the refund succeeded.
- **Never** refund a shipment delivery fee when any item in that shipment has been delivered (`deliveries.delivery_status = 'delivered'`).
- **Never** reverse more commission on an item than the original `order_items.commission_amount` (across all cumulative refunds for that item).
- **Never** release seller funds (`held → eligible`) on `release_to_seller` if any shipment of that order is still undelivered or still inside its 24-hour appeal window — restore `orders.payout_eligibility_status = 'held'` instead and let `T-61` release once all windows expire.
- **Never** overwrite previous `appeal_status_history`, `refund_items`, `refund_delivery_items`, `escrow_transactions`, or `audit_logs` records.

---

## 3. Source Conflicts, Open Decisions, and Schema Gaps

| # | Topic | Source Conflict / Schema Gap | Handling in `T-60` |
|---|---|---|---|
| 3.1 | **`refund_scope` enum strings missing** | `db_ design.md` §11.2 describes `refund_scope` as *"Item, shipment-fee, order-cancellation, or checkout-overpayment refund"* without enumerating exact CHECK-constraint string values. | Propose lowercase values `'item'`, `'shipment_fee'`, `'order_cancellation'`, `'checkout_overpayment'` (do not claim Owner-approved). Confirm exact literals (and mixed item + shipment-fee refund scope) in `T-03` before migrations freeze. |
| 3.2 | **`resolution_type = 'replacement'` and `'rejected'`** | `MASTER_TASK_LIST.md` (`T-60`) specifies `resolved` with `refund`, `partial_refund`, or `release_to_seller`. `db_ design.md` §15.1 additionally lists `replacement` and `rejected`. | Support `refund`, `partial_refund`, and `release_to_seller` on `POST .../resolve` (`appeal_status = 'resolved'`), and `rejected` via `POST .../reject` (`appeal_status = 'rejected'`, `resolution_type = 'rejected'`). Keep `replacement` **disabled** until a replacement-shipment workflow is approved (return `400` if attempted). |
| 3.3 | **Order state transition conflicts in `T-51`** | `T-51` (`order-state-machine.md` §3) defines only `disputed → completed` (seller's favor) and `disputed → cancelled` (refund). It does **not** define: **(a)** what `order_status` becomes after a `partial_refund` where the order continues toward completion, **(b)** `dispatched → completed` if a split-shipment appeal occurred while `orders.order_status` was still `'dispatched'` (`T-59` §3.2), or **(c)** releasing an order back to `'delivered'` while another shipment's 24h window is still running. | On `release_to_seller` / `rejected`: call `T-51` `disputed → completed` **only** when all shipments are delivered, all appeal windows have expired, and `order_status === 'disputed'`. Otherwise leave `order_status` as `'disputed'`/`'dispatched'` until `T-61` completes it — and flag `T-51` for alignment. On `refund`: call `T-51` `disputed → cancelled` only **after** `T-62` confirms full refund succeeded. On `partial_refund`: keep `order_status` unchanged until `T-51` defines the transition. |
| 3.4 | **Partial delivery & shipment-fee refund** | `db_ design.md` §1.4 (*Still open*) notes delivery status is shipment-level. If items in a single shipment could ever be delivered separately, item-level delivery evidence would be needed to test *"no item in that shipment has been delivered"*. | Enforce the strict shipment-level guard: allow `refund_delivery_items` **only** when `deliveries.delivery_status <> 'delivered'` and `deliveries.delivered_at IS NULL`. Never enable partial-shipment delivery assumptions. |
| 3.5 | **Tax & discount allocation** | Undefined in `SRS v1.4` and `db_ design.md` §1.4. | Calculate `commission_reversed_amount` strictly from immutable `order_items.discounted_merchandise_amount` and `order_items.commission_amount` snapshots. Do not calculate tax or re-allocate discounts. |
| 3.6 | **Admin refund vs. automatic provider execution** | `T-60` records the appeal decision and creates pending refund records; `T-62` / `T-45` handle Telebirr refund execution, retries, and webhook/query verification. | `T-60` sets `refunds.refund_status = 'pending'` in the resolution transaction and enqueues a job for `T-62`. Ledger journal `refund:<refund_id>` is posted strictly inside `onRefundSucceeded(...)` after provider confirmation. |
| 3.7 | **Role-permission grants** | ERD §4.3 lists `manage_appeals` as an example permission; T-03 does not seed role grants. | Enforce `manage_appeals` for `admin`; allow `super_admin` write access; keep `owner` strictly **read-only** (`403` on all write endpoints). |
| 3.8 | **Detailed ledger posting sign-off** | Per `db_ design.md` §1.4 (*Approved on 2026-12-21*), detailed accounting postings for every financial event must be confirmed before migrations are generated. | Follow the balanced posting contract established in `T-58` §8.3; confirm final debit/credit legs prior to migration freeze. |

---

## 4. Appeal Status Machine

| From | To | Trigger / Endpoint | Allowed Actor |
|---|---|---|---|
| `submitted` | `under_review` | `POST /api/admin/appeals/:appealId/review` | `admin` (`manage_appeals`), `super_admin` |
| `under_review` | `awaiting_information` | `POST /api/admin/appeals/:appealId/request-info` | `admin` (`manage_appeals`), `super_admin` |
| `awaiting_information` | `under_review` | `POST /api/admin/appeals/:appealId/resume-review` | `admin` (`manage_appeals`), `super_admin` |
| `submitted`, `under_review`, `awaiting_information` | `resolved` | `POST /api/admin/appeals/:appealId/resolve` | `admin` (`manage_appeals`), `super_admin` |
| `submitted`, `under_review`, `awaiting_information` | `rejected` | `POST /api/admin/appeals/:appealId/reject` | `admin` (`manage_appeals`), `super_admin` |
| `resolved`, `rejected` | `closed` | `POST /api/admin/appeals/:appealId/close` | `admin` (`manage_appeals`), `super_admin` |

All other transitions are **invalid** and return `409 Conflict`. Repeated idempotent calls on an already-reached terminal state must not duplicate `appeal_status_history`, `refunds`, `escrow_transactions`, or `audit_logs`.

Note: While an appeal is `resolved` with a **pending/processing** refund (`refunds.refund_status IN ('pending', 'processing')`), `orders.payout_eligibility_status` remains **`'suspended'`** until `T-62` confirms the refund succeeded (or failed/cancelled and staff re-evaluates).

---

## 5. API Endpoints

| # | Method | Path | Access | Allowed Roles / Permissions |
|---|---|---|---|---|
| 5.1 | `GET` | `/api/admin/appeals` | Privileged (read) | `admin` (`manage_appeals`), `super_admin`, read-only `owner` |
| 5.2 | `POST` | `/api/admin/appeals/:appealId/review` | Privileged (write) | `admin` (`manage_appeals`), `super_admin` (`owner` → `403`) |
| 5.3 | `POST` | `/api/admin/appeals/:appealId/request-info` | Privileged (write) | `admin` (`manage_appeals`), `super_admin` (`owner` → `403`) |
| 5.4 | `POST` | `/api/admin/appeals/:appealId/resume-review` | Privileged (write) | `admin` (`manage_appeals`), `super_admin` (`owner` → `403`) |
| 5.5 | `POST` | `/api/admin/appeals/:appealId/evidence` | Privileged (write) | `admin` (`manage_appeals`), `super_admin` (`owner` → `403`) |
| 5.6 | `POST` | `/api/admin/appeals/:appealId/resolve` | Privileged (write) | `admin` (`manage_appeals`), `super_admin` (`owner` → `403`) |
| 5.7 | `POST` | `/api/admin/appeals/:appealId/reject` | Privileged (write) | `admin` (`manage_appeals`), `super_admin` (`owner` → `403`) |
| 5.8 | `POST` | `/api/admin/appeals/:appealId/close` | Privileged (write) | `admin` (`manage_appeals`), `super_admin` (`owner` → `403`) |

Read of individual appeal details (`GET /api/appeals/:appealId`) and per-order lists (`GET /api/orders/:orderId/appeals`) are provided by `T-59`.

---

## 6. Request and Response Contracts

### 6.1 List Appeal Review Queue

**Endpoint:** `GET /api/admin/appeals`  
**Access:** Privileged read (`admin` with `manage_appeals`, `super_admin`, read-only `owner`).

**Query parameters:**

| Parameter | Type | Required | Allowed / Format | Default | Description |
|---|---|---|---|---|---|
| `status` | String | No | `submitted`, `under_review`, `awaiting_information`, `resolved`, `rejected`, `closed` | — | Filter appeal status. |
| `reason` | String | No | Valid `appeal_reason` enum | — | Filter appeal reason. |
| `resolutionType` | String | No | `refund`, `partial_refund`, `release_to_seller`, `rejected` | — | Filter resolution type. |
| `orderId` | Integer | No | Positive integer | — | Filter by seller order. |
| `sellerId` | Integer | No | Positive integer | — | Filter by seller. |
| `customerId` | Integer | No | Positive integer | — | Filter by customer. |
| `from` | String | No | ISO-8601 UTC timestamp | — | Lower bound on `submitted_at`. |
| `to` | String | No | ISO-8601 UTC timestamp | — | Upper bound on `submitted_at` (`>= from`). |
| `page` | Integer | No | Integer `>= 1` | `1` | Page number. |
| `limit` | Integer | No | Integer `1..100` | `20` | Page size. |

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "appealId": 14,
        "appealNumber": "APL-2026-000014",
        "orderId": 41,
        "deliveryId": 31,
        "customerId": 7,
        "sellerId": 12,
        "appealReason": "item_damaged",
        "appealStatus": "submitted",
        "disputedAmount": "1000.00",
        "currency": "ETB",
        "resolutionType": null,
        "reviewedByUserId": null,
        "submittedAt": "2026-01-04T15:20:00Z",
        "resolvedAt": null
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

### 6.2 Start Review / Request Info / Resume Review

- **`POST /api/admin/appeals/:appealId/review`**
  - Optional body: `{ "notes": "Assigned for evidence review." }` (`notes`: trimmed `1..1000` chars).
  - Transitions `submitted → under_review`, sets `reviewed_by_user_id = req.user.userId`, inserts `appeal_status_history` + `audit_logs` + `notifications` (`appeal_updated` for customer & seller).
- **`POST /api/admin/appeals/:appealId/request-info`**
  - Required body: `{ "notes": "Please upload a clear photo of the packaging label." }` (`notes`: trimmed `5..1000` chars).
  - Transitions `under_review → awaiting_information`, sets `orders.appeal_status = 'under_review'`, inserts `appeal_status_history` + `audit_logs` + `notifications` (`appeal_updated` to customer).
- **`POST /api/admin/appeals/:appealId/resume-review`**
  - Optional body: `{ "notes": "Additional customer evidence received." }`.
  - Transitions `awaiting_information → under_review`, inserts `appeal_status_history` + `audit_logs`.

**Success response — `200 OK` (all three):**

```json
{
  "success": true,
  "message": "Appeal status updated.",
  "data": {
    "appealId": 14,
    "appealStatus": "under_review",
    "reviewedByUserId": 3,
    "updatedAt": "2026-01-04T17:10:00Z"
  }
}
```

---

### 6.3 Attach Staff Review Evidence

**Endpoint:** `POST /api/admin/appeals/:appealId/evidence`  
**Request body:** Same closed schema as `T-59` §5.3 (`evidenceType`, `evidenceReference` via `T-91`, `evidenceDescription`).  
**Allowed states:** `submitted`, `under_review`, `awaiting_information` (`409` on terminal states).  
**Response:** `201 Created` with created evidence metadata.

---

### 6.4 Resolve Appeal (`refund`, `partial_refund`, `release_to_seller`)

**Endpoint:** `POST /api/admin/appeals/:appealId/resolve`  
**Access:** Privileged write (`admin` with `manage_appeals`, `super_admin`; **`owner` denied `403`**)  
**Content-Type:** `application/json`

**Headers:**

| Header | Required | Description |
|---|---|---|
| `Idempotency-Key` | **Required** when `resolutionType` is `refund` or `partial_refund` (optional otherwise) | Unique key (max `150` chars) stored in `refunds.idempotency_key` to prevent duplicate refunds. |

**Path parameters:** `appealId` (positive integer).

**Request body (closed schema):**

| Field | Type | Required | Allowed / Format | Description |
|---|---|---|---|---|
| `resolutionType` | String | Yes | `refund`, `partial_refund`, `release_to_seller` | Resolution decision (`replacement` disabled, §3.2). |
| `resolutionNotes` | String | Yes | Trimmed, `10..2000` chars | Recorded decision explanation. |
| `refundItems` | Object[] | Conditional | Required (non-empty) when `resolutionType = 'partial_refund'` unless `refundDeliveries` is non-empty; required or auto-derived from `appeal_items` when `resolutionType = 'refund'`; **must be empty/omitted** for `release_to_seller`. | Order-item refund allocations. |
| `refundItems[].orderItemId` | Integer | Yes | Unique positive integer belonging to the appeal's `order_id` | Targeted order item. |
| `refundItems[].refundedQuantity` | Integer | Yes | Integer `>= 0`, `<= remainingQuantity` | Units refunded (`0` for amount-only adjustment). |
| `refundItems[].refundedMerchandiseAmount` | String | Yes | Decimal `NUMERIC(12,2)`, `> "0.00"` and `<= remainingRefundableMerchandise` | Discounted merchandise amount to refund (excludes delivery/tax). |
| `refundDeliveries` | Object[] | No | Unique `deliveryId` entries belonging to the appeal's `order_id`; **must be empty/omitted** for `release_to_seller`. | Shipment delivery-fee refunds (eligible **only** if shipment not delivered!). |
| `refundDeliveries[].deliveryId` | Integer | Yes | Positive integer belonging to `order_id` | Affected shipment. |
| `refundDeliveries[].refundAmount` | String | Yes | Decimal `NUMERIC(12,2)`, `> "0.00"` and `<= remainingRefundableDeliveryFee` | Delivery fee to refund. |

**Example request — `partial_refund`:**

```json
{
  "resolutionType": "partial_refund",
  "resolutionNotes": "Verified seam tear on Habesha Kemis. Issuing partial merchandise refund of ETB 300.00; shipment was delivered so delivery fee is non-refundable.",
  "refundItems": [
    {
      "orderItemId": 71,
      "refundedQuantity": 0,
      "refundedMerchandiseAmount": "300.00"
    }
  ],
  "refundDeliveries": []
}
```

**Example request — `release_to_seller`:**

```json
{
  "resolutionType": "release_to_seller",
  "resolutionNotes": "Seller provided valid packaging and handover proof; item matches listing description."
}
```

**Backend processing (single PostgreSQL transaction):**

1. Authenticate (`T-13`), reject `owner` / `seller` / `customer` / `admin` missing `manage_appeals` with `403`.
2. Validate body schema, enums, required `Idempotency-Key` for refund resolutions, unique IDs, and decimal formats (`400`).
3. `BEGIN` transaction.
4. Lock `order_appeals` (`FOR UPDATE`). Return `404` if missing.
5. Idempotency check:
   - If `appeal_status === 'resolved'` and an existing `refunds.idempotency_key` matches the request header, return the stored resolution/refund summary (`200 OK`, `repeated: true`).
   - Otherwise, if `appeal_status` not in `('submitted', 'under_review', 'awaiting_information')`, `ROLLBACK`, return `409 Conflict`.
6. Lock `orders` row (`FOR UPDATE`). Assert `orders.payout_eligibility_status` is NOT `'paid'` or `'processing'` (if already paid out, `ROLLBACK` and return `409 Conflict`).
7. **Branch A — `release_to_seller`:**
   - Update `order_appeals`: `appeal_status = 'resolved'`, `resolution_type = 'release_to_seller'`, `resolution_notes`, `reviewed_by_user_id = req.user.userId`, `resolved_at = NOW()`, `updated_at = NOW()`.
   - Insert `appeal_status_history` row (`previous_status → 'resolved'`).
   - Load **all** `deliveries` for `orders.order_id`:
     - Check whether **every** shipment has `delivery_status = 'delivered'`, `delivered_at IS NOT NULL`, AND `NOW() > appeal_window_expires_at` (with zero other open appeals).
     - **If YES (all shipments confirmed & all 24h windows elapsed):**
       - Set `orders.appeal_status = 'resolved'`, `orders.payout_eligibility_status = 'held'` (or directly post `release:<order_id>` via `T-58` and set `'eligible'` — **recommended:** set `'held'` so `T-61` remains the single authoritative worker that posts `release:<order_id>` and marks `'eligible'`, preventing duplicate payout-release logic!).
       - If `orders.order_status === 'disputed'`, call `T-51` `transitionOrder(orderId, 'completed', req.user.userId, 'Appeal resolved in seller favor.', client)`.
     - **If NO (some shipment still undelivered or window still open):**
       - Set `orders.appeal_status = 'resolved'`, `orders.payout_eligibility_status = 'held'`, leave `order_status` unchanged (see §3.3).
   - Insert `notifications` (`appeal_resolved`) for customer and seller, and `audit_logs` (`appeal.resolved.release_to_seller`).
   - `COMMIT` and return `200 OK`.
8. **Branch B — `refund` or `partial_refund`:**
   - Look up `payments` row for `orders.checkout_id` with `payment_status IN ('successful', 'partially_refunded')` (otherwise `ROLLBACK`, `409`).
   - Lock targeted `order_items` and `deliveries` rows belonging to `orders.order_id` (`400`/`409` if any ID belongs to another order).
   - For each `refundItems` entry:
     - Sum existing `refund_items` joined to `refunds` where `refund_status IN ('pending', 'processing', 'succeeded')` for that `order_item_id`.
     - Verify `refundedMerchandiseAmount <= original_discounted - prior_refunded_merchandise` (`409` if exceeded).
     - Verify `refundedQuantity <= order_item.quantity - prior_refunded_quantity` (`409` if exceeded).
     - Compute proportional `commission_reversed_amount` using **exact minor-unit arithmetic** (half-away-from-zero rounding to 2 decimals, see §7). Cap so `prior_commission_reversed + commission_reversed_amount <= order_items.commission_amount`.
     - Set `refund_items.refund_amount = refundedMerchandiseAmount`.
   - For each `refundDeliveries` entry:
     - Assert `deliveries.delivery_status <> 'delivered'` AND `deliveries.delivered_at IS NULL` (`409 Conflict` `DELIVERY_FEE_NOT_REFUNDABLE` if already delivered!).
     - Sum existing `refund_delivery_items` (`pending`, `processing`, `succeeded`) for that `delivery_id`; assert `refundAmount <= deliveries.delivery_fee - prior_delivery_refund` (`409` if exceeded).
   - Compute `totalRefundAmount = SUM(refundItems.refundAmount) + SUM(refundDeliveries.refundAmount)`. Assert `totalRefundAmount > 0.00` and `totalRefundAmount <= remainingRefundableOrderBalance` and `<= remainingRefundablePaymentBalance` (`409` if exceeded).
   - For `resolutionType === 'refund'`, assert `refundItems` covers the remaining refundable balance of the targeted items (and eligible undelivered shipments if applicable).
   - Generate unique `refund_reference` (`RFD-YYYY-NNNNNN`).
   - `INSERT` into `refunds` (`checkout_id`, `order_id`, `payment_id`, `refund_scope`, `refund_reference`, `refund_amount = totalRefundAmount`, `currency`, `refund_status = 'pending'`, `idempotency_key`, `reason = resolutionNotes`, `requested_by_user_id = customerUserId`, `initiated_by_user_id = req.user.userId`, `reviewed_by_user_id = req.user.userId`, `reviewed_at = NOW()`, `review_notes = resolutionNotes`).
   - `INSERT` rows into `refund_items` and `refund_delivery_items`.
   - Update `order_appeals`: `appeal_status = 'resolved'`, `resolution_type`, `resolution_notes`, `reviewed_by_user_id = req.user.userId`, `resolved_at = NOW()`, `updated_at = NOW()`.
   - Insert `appeal_status_history` row.
   - Keep `orders.payout_eligibility_status = 'suspended'` and set `orders.appeal_status = 'resolved'` (payout stays **frozen** until `T-62` confirms provider refund completion and calls `onRefundSucceeded`!).
   - Insert `notifications` (`appeal_resolved`) for customer and seller, and `audit_logs` (`appeal.resolved.<resolutionType>`).
   - Enqueue background job for `T-62` refund execution (outside rollback risk via transactional `pg-boss` / outbox pattern).
   - `COMMIT` and return `200 OK`.

**Success response — `200 OK` (`partial_refund`)**

```json
{
  "success": true,
  "message": "Appeal resolved. Refund has been queued for processing.",
  "data": {
    "appealId": 14,
    "appealNumber": "APL-2026-000014",
    "appealStatus": "resolved",
    "resolutionType": "partial_refund",
    "resolutionNotes": "Verified seam tear on Habesha Kemis. Issuing partial merchandise refund of ETB 300.00; shipment was delivered so delivery fee is non-refundable.",
    "reviewedByUserId": 3,
    "resolvedAt": "2026-01-04T18:00:00Z",
    "refund": {
      "refundId": 9,
      "refundReference": "RFD-2026-000009",
      "refundStatus": "pending",
      "refundAmount": "300.00",
      "currency": "ETB",
      "items": [
        {
          "orderItemId": 71,
          "refundedQuantity": 0,
          "refundedMerchandiseAmount": "300.00",
          "commissionReversedAmount": "15.00",
          "refundAmount": "300.00"
        }
      ],
      "deliveries": []
    },
    "orderPayoutEligibilityStatus": "suspended"
  }
}
```

---

### 6.5 Reject Appeal

**Endpoint:** `POST /api/admin/appeals/:appealId/reject`  
**Access:** Privileged write (`admin` with `manage_appeals`, `super_admin`; **`owner` denied `403`**)  
**Request body:** `{ "resolutionNotes": "No defect found in submitted evidence." }` (`10..2000` chars).  
**Processing:** Same transactional payout-gate logic as `release_to_seller` (§6.4 Branch A), except sets `appeal_status = 'rejected'`, `resolution_type = 'rejected'`, `orders.appeal_status = 'rejected'`, and `orders.payout_eligibility_status = 'held'` (so `T-61` releases once all shipment windows elapse). Records `appeal_status_history`, `notifications` (`appeal_resolved`), and `audit_logs` (`appeal.rejected`).  
**Response:** `200 OK`.

---

### 6.6 Close Appeal

**Endpoint:** `POST /api/admin/appeals/:appealId/close`  
**Access:** Privileged write (`admin` with `manage_appeals`, `super_admin`; **`owner` denied `403`**)  
**Request body:** `{ "notes": "Administrative closure after completion." }` (optional, max `1000` chars).  
**Processing:** Allowed only from `resolved` or `rejected` (and when no linked refund is still `pending` or `processing` — `409 Conflict` otherwise!). Sets `appeal_status = 'closed'`, `orders.appeal_status = 'closed'`, records `appeal_status_history` + `audit_logs`. Does not move funds.  
**Response:** `200 OK`.

---

## 7. Proportional Commission Reversal & Ledger Posting Formula

All calculations use exact minor-unit integer arithmetic (*santim*, `ETB × 100`) — never JavaScript floating-point math.

### 7.1 Commission Reversal per `refund_items` Row

Given an `order_item`:
- `origMerch` = `order_items.discounted_merchandise_amount`
- `origComm` = `order_items.commission_amount`
- `priorCommRev` = `SUM(refund_items.commission_reversed_amount)` across `refunds` with `refund_status IN ('pending', 'processing', 'succeeded')`
- `refundMerch` = `refundItems[i].refundedMerchandiseAmount`

Rules:
1. If `origMerch === 0.00`, `commRev = 0.00`.
2. Otherwise:
   $$\text{commRev} = \text{round\_half\_away\_from\_zero}\left(\text{origComm} \times \frac{\text{refundMerch}}{\text{origMerch}},\ 2\right)$$
3. Cap so cumulative reversal never exceeds original item commission:
   $$\text{commRev} = \min\big(\text{commRev},\ \max(0.00,\ \text{origComm} - \text{priorCommRev})\big)$$
4. Example (continuing §6.4): Item `71` has `origMerch = 1000.00`, `origComm = 50.00` (5%). Partial refund of `300.00` → `50.00 × (300.00 / 1000.00) = 15.00` ETB commission reversed. Remaining seller refund debit = `300.00 - 15.00 = 285.00` ETB.

### 7.2 Internal Callback Hook: `onRefundSucceeded(client, { refundId })`

Called by **`T-62`** inside the same DB transaction where the payment provider confirms the refund succeeded and `refunds.refund_status` moves to `'succeeded'`:

1. Read `refunds`, `refund_items`, `refund_delivery_items`, and `orders` (`FOR UPDATE`).
2. Compute exact journal legs:
   - `totalSellerDebit = SUM(ri.refunded_merchandise_amount - ri.commission_reversed_amount)`
   - `totalCommissionDebit = SUM(ri.commission_reversed_amount)`
   - `totalDeliveryDebit = SUM(rdi.refund_amount)`
   - Verify `totalSellerDebit + totalCommissionDebit + totalDeliveryDebit === refunds.refund_amount`.
3. Call `T-58` `escrowLedgerService.postJournal(client, { journalReference: "refund:<refund_id>", currency, entries })`:
   - `D` `SELLER / held` (or `eligible` if already released) — `totalSellerDebit` (`funds_refunded`), `reference_number = "refund:<rid>:seller_refunded"` (skip if `0.00`)
   - `D` `PLATFORM_COMMISSION / platform_commission` — `totalCommissionDebit` (`funds_refunded`), `reference_number = "refund:<rid>:commission_reversed"` (skip if `0.00`)
   - `D` `DELIVERY_PAYABLE / delivery_payable` — `totalDeliveryDebit` (`funds_refunded`), `reference_number = "refund:<rid>:delivery_refunded"` (skip if `0.00`)
   - `C` `PROVIDER_CLEARING / provider_clearing` — `refunds.refund_amount` (`funds_refunded`), `reference_number = "refund:<rid>:provider_clearing"`
   - Check balance: `totalSellerDebit + totalCommissionDebit + totalDeliveryDebit === refunds.refund_amount` ✅
4. Update `orders.payout_eligibility_status`:
   - Derive remaining seller `held` balance for `order_id` via `T-58` `getDerivedOrderBalances(client, orderId)`.
   - If remaining `held > 0.00`: set `orders.payout_eligibility_status = 'held'` (so `T-61` releases the remaining balance once all shipment appeal windows expire).
   - If remaining `held === 0.00` (full refund): set `orders.payout_eligibility_status = 'not_eligible'`, and call `T-51` `disputed → cancelled` if `orders.order_status === 'disputed'`.
5. Call `T-47` payment state service to transition payment (`successful → partially_refunded` or `→ refunded` based on cumulative succeeded refunds).
6. Insert `audit_logs` (`refund.succeeded.ledger_posted`) and `notifications` (`escrow_updated` / `appeal_resolved`).

*(If `T-62` reports refund failure, keep `orders.payout_eligibility_status = 'suspended'` and alert staff via `notifications` + `T-92` so the refund can be retried or reviewed — never silently unfreeze!)*

---

## 8. Possible API Outcomes and Error Responses

| HTTP Status | Condition | Example Response |
|---|---|---|
| `200 OK` | Queue fetched, status updated, appeal resolved/rejected/closed, or idempotent replay (`repeated: true`). | See §6. |
| `201 Created` | Staff evidence added. | See §6.3. |
| `400 Bad Request` | Invalid path ID, unknown field, invalid enum, `replacement` attempted, missing `Idempotency-Key` for refund resolution, `release_to_seller` with refund items, notes too short/long, malformed decimal, item from wrong order. | `{ "success": false, "message": "Validation failed.", "errors": [...] }` |
| `401 Unauthorized` | Missing, invalid, or expired token. | `{ "success": false, "message": "Authentication required." }` |
| `403 Forbidden` | `customer`, `seller`, read-only `owner` on write routes, or `admin` lacking `manage_appeals`. | `{ "success": false, "message": "You do not have permission to resolve appeals." }` |
| `404 Not Found` | Appeal, order, or referenced item/delivery not found. | `{ "success": false, "message": "Appeal not found." }` |
| `409 Conflict` | Invalid appeal status transition; order already paid out / processing; refund exceeds remaining item/delivery/payment refundable balance; delivery fee refund attempted on a delivered shipment; closing appeal with pending refund; `Idempotency-Key` conflict. | `{ "success": false, "message": "Delivery fee cannot be refunded for a delivered shipment.", "code": "DELIVERY_FEE_NOT_REFUNDABLE" }` |
| `429 Too Many Requests` | Rate limit exceeded. | `{ "success": false, "message": "Too many requests. Please try again later." }` |
| `500 Internal Server Error` | Unexpected server/DB failure (sanitized). | `{ "success": false, "message": "An unexpected error occurred." }` |

---

## 9. Security Requirements

- **Strict RBAC (`T-13`):** Only `admin` with `manage_appeals` and `super_admin` may execute review/resolution/reject/close writes. `owner` is strictly **read-only** (`403` on writes).
- **Idempotency:** Required `Idempotency-Key` on refund-producing resolutions backed by `refunds.idempotency_key UNIQUE NOT NULL`.
- **Concurrency control:** Row-level `FOR UPDATE` locking on `order_appeals`, `orders`, `order_items`, and `deliveries` prevents double-resolution, concurrent over-refunding, or racing with `T-61` payout release.
- **No premature ledger or payout mutations:** Refunds are posted only after provider confirmation (`onRefundSucceeded`). `release_to_seller` restores `'held'` rather than bypassing `T-61` window checks.
- **Immutable audit & history:** Every transition logs `appeal_status_history` and `audit_logs` inside the same DB transaction. Never log secrets, raw provider payloads, or private storage paths.
- **Private evidence (`T-91`):** Reviewer evidence validated and served through short-lived signed URLs only.

---

## 10. Database Requirements

Uses existing ERD tables (no new tables or columns invented):
- **Updated:** `order_appeals` (§15.1), `orders` (§9.1)
- **Inserted (append-only):** `appeal_status_history` (§15.4), `appeal_evidence` (§15.3), `refunds` (§11.2), `refund_items` (§11.3), `refund_delivery_items` (§11.4), `escrow_transactions` (§12.2, only on provider confirmation via `T-58`), `order_status_history` (§9.4, via `T-51`), `notifications` (§19.2), `audit_logs` (§19.1)
- **Read / locked:** `appeal_items` (§15.2), `order_items` (§9.2), `deliveries` (§14.1), `delivery_items` (§14.2), `payments` (§11.1)

Key DB constraints (`T-03`):
- `refund_items` `UNIQUE (refund_id, order_item_id)`, `CHECK (refund_amount > 0)`, `CHECK (refunded_quantity >= 0)`, `CHECK (commission_reversed_amount >= 0)`
- `refund_delivery_items` `UNIQUE (refund_id, delivery_id)`, `CHECK (refund_amount > 0)`
- `refunds` `UNIQUE (refund_reference)`, `UNIQUE (idempotency_key)`, `CHECK (refund_amount > 0)`
- Confirm `refund_scope` CHECK enum literals (§3.1) before migration freeze.

---

## 11. Backend File Structure

```text
backend/src/features/appeals/
├── controllers/
│   ├── appeal.controller.js              # T-59 endpoints
│   └── appealAdmin.controller.js         # T-60 privileged queue & resolution handlers
├── routes/
│   ├── appeal.routes.js                  # T-59 routes
│   └── appealAdmin.routes.js             # T-60 routes + T-13 RBAC middleware
├── services/
│   ├── appealSubmission.service.js       # T-59
│   ├── appealResolution.service.js       # T-60 workflow, refund allocation & onRefundSucceeded
│   ├── appealEvidence.service.js         # Shared T-59/T-60 private storage helper (T-91)
│   └── appealQuery.service.js            # Shared query & admin queue projections
├── models/
│   ├── orderAppeal.model.js
│   ├── appealEvidence.model.js
│   ├── appealHistory.model.js
│   └── refundAllocation.model.js         # Parameterized SQL for refunds/items/delivery_items
├── validators/
│   └── appealResolution.validation.js    # Closed schemas, enums & Idempotency-Key check
└── utils/
    └── commissionReversal.js             # Exact santim half-away-from-zero calculator
```

---

## 12. Implementation Steps

1. Confirm §3 open items (`refund_scope` CHECK list, `T-51` transition additions for `partial_refund` and split shipments, final accounting postings).
2. Implement `commissionReversal.js` with exact integer minor-unit arithmetic and half-away-from-zero rounding + cumulative cap enforcement.
3. Implement `refundAllocation.model.js` for `refunds`, `refund_items`, and `refund_delivery_items` with parameterized queries and prior-refund summation helpers.
4. Implement `appealResolution.validation.js`.
5. Implement `appealResolution.service.js` covering `startReview`, `requestInfo`, `resumeReview`, `resolveAppeal`, `rejectAppeal`, `closeAppeal`, and `onRefundSucceeded`.
6. Extend `appealQuery.service.js` with paginated admin queue filtering.
7. Implement `appealAdmin.controller.js` and `appealAdmin.routes.js` with `T-13` RBAC enforcing read-only `owner` and `manage_appeals` for `admin`.
8. Integrate `onRefundSucceeded` hook with `T-62` refund confirmation workflow and `T-58` `postJournal`.
9. Write Vitest + Supertest tests (§13).

---

## 13. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `GET /api/admin/appeals` by admin (`manage_appeals`), super admin, owner | `200 OK` with filtered, paginated queue. |
| 2 | `POST .../review`, `request-info`, `resume-review` valid sequence | `200 OK`; `appeal_status_history`, `audit_logs`, and `notifications` inserted. |
| 3 | Invalid transition (e.g., `closed → under_review`, `resolved → submitted`) | `409 Conflict`. |
| 4 | Owner attempts any `POST /api/admin/appeals/*` write route | `403 Forbidden`. |
| 5 | Customer, seller, or admin without `manage_appeals` attempts queue/resolution | `403 Forbidden`. |
| 6 | Resolve with `release_to_seller` when all shipment windows expired | `200 OK`; `appeal_status = 'resolved'`, `orders.payout_eligibility_status = 'held'`, `orders.order_status = 'completed'` (via `T-51`). |
| 7 | Resolve with `release_to_seller` while a second shipment window is still open | `200 OK`; `orders.payout_eligibility_status = 'held'` (NOT `'eligible'`); `T-61` waits for remaining window. |
| 8 | Resolve with `partial_refund` (300.00 of 1000.00 item, 5% = 50.00 comm) | `200 OK`; `refunds` (`pending`), `refund_items` (`commission_reversed_amount = 15.00`); `orders.payout_eligibility_status` remains `'suspended'`; zero `escrow_transactions` rows until `T-62` confirms. |
| 9 | `onRefundSucceeded` called by `T-62` after provider confirms partial refund | Balanced `refund:<id>` journal posted (`D SELLER/held 285.00`, `D PLATFORM_COMMISSION 15.00`, `C PROVIDER_CLEARING 300.00`); `orders.payout_eligibility_status` restored to `'held'` for remaining `665.00`; `T-47` transitions payment to `'partially_refunded'`. |
| 10 | `onRefundSucceeded` called for full refund | Balanced `refund:<id>` journal posted; remaining `held = 0.00`; `payout_eligibility_status = 'not_eligible'`; `order_status = 'cancelled'`; payment `'refunded'`. |
| 11 | Attempt delivery-fee refund on a `delivered` shipment | `409 Conflict` (`DELIVERY_FEE_NOT_REFUNDABLE`). |
| 12 | Delivery-fee refund on an undelivered shipment | Allowed; `refund_delivery_items` inserted; `D DELIVERY_PAYABLE` leg posted on confirmation. |
| 13 | Repeated partial refunds hitting exact commission cap | Half-away-from-zero rounding exact; cumulative `commission_reversed_amount` never exceeds `order_items.commission_amount`. |
| 14 | Refund exceeding remaining refundable item or payment balance | `409 Conflict`; rollback. |
| 15 | Duplicate `POST .../resolve` with same `Idempotency-Key` | Idempotent `200 OK` (`repeated: true`); zero duplicate `refunds` rows. |
| 16 | Missing `Idempotency-Key` on `refund` / `partial_refund` | `400 Bad Request`. |
| 17 | `resolutionType = 'replacement'` | `400 Bad Request` (disabled per §3.2). |
| 18 | Concurrent resolve + `T-61` payout release attempt | Row locks ensure payout cannot release while appeal is open or refund pending. |
| 19 | Close appeal with `pending` refund | `409 Conflict`. |
| 20 | Reject appeal (`POST .../reject`) | `200 OK`; `appeal_status = 'rejected'`, `resolution_type = 'rejected'`, `orders.payout_eligibility_status = 'held'`. |
| 21 | Failed provider refund in `T-62` | `orders.payout_eligibility_status` stays `'suspended'`; zero `funds_refunded` rows posted. |
| 22 | `origMerch = 0.00` edge case | `commission_reversed_amount = 0.00` (no divide-by-zero). |

---

## 14. Acceptance Criteria

- [ ] Admin review queue supports filtering/pagination and enforces `manage_appeals` / `super_admin` / read-only `owner`.
- [ ] All write endpoints reject `customer`, `seller`, `owner`, and unpermitted `admin` with `403`.
- [ ] Appeal state transitions follow §4 strictly; invalid transitions return `409`.
- [ ] `resolve` supports `refund`, `partial_refund`, and `release_to_seller`; `reject` records `rejected`; `replacement` stays disabled pending specification.
- [ ] `Idempotency-Key` is required and enforced for refund-producing resolutions.
- [ ] Proportional commission reversal uses exact minor-unit half-away-from-zero rounding and never exceeds `order_items.commission_amount`.
- [ ] Shipment delivery fees can be refunded only when the shipment has not been delivered.
- [ ] No `funds_refunded` ledger journal is posted until `T-62` confirms provider refund completion via `onRefundSucceeded`.
- [ ] Payout eligibility stays `'suspended'` while any refund is `pending`/`processing`, and never jumps past `T-61` window checks.
- [ ] `appeal_status_history`, `audit_logs`, and `notifications` are created transactionally on every state change.
- [ ] Open items in §3 are reviewed prior to migration freeze / implementation.
- [ ] All Vitest and Supertest tests in §13 pass.

---

## 15. Dependencies

**Previous tasks:**
- `T-01`–`T-04`, `T-13` — Foundation, schema, constraints, API conventions, RBAC
- `T-47` — Payment State Management (`partially_refunded` / `refunded`)
- `T-51` — Order State Machine
- `T-52`–`T-53` — Shipments & delivery confirmation timestamps
- `T-58` — Escrow Ledger (`postJournal`, `getDerivedOrderBalances`)
- `T-59` — Customer Appeal Submission

**Related / consuming tasks:**
- `T-61` — Payout Eligibility Worker (releases `'held'` orders after resolution & window expiry)
- `T-62` — Payout and Refund Ledger (executes Telebirr refunds, calls `onRefundSucceeded`)
- `T-66` — Appeal Resolution Interface (frontend consumer of `/api/admin/appeals*`)
- `T-70` — Notification Service
- `T-91` — Secure File Storage
- `T-92` — Privileged Monitoring

---

## 16. Out of Scope

- Customer appeal submission & eligibility check (`T-59`).
- Telebirr refund API integration, callback handling, and retry logic (`T-45`, `T-62`).
- Checkout-level overpayment refund requests and Admin excess-refund review (`T-62`).
- Payout eligibility worker & nightly reconciliation (`T-61`).
- Replacement shipment fulfillment workflow (disabled pending Owner definition, §3.2).
- Admin appeal resolution frontend UI (`T-66`).

---

## 17. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-60-appeal-resolution

# Implement and test changes

git add .
git commit -m "[T-60] Implement appeal resolution"
git push origin feature/T-60-appeal-resolution
```

Create a Pull Request into `main`.

---

## 18. Completion and Approval

**Task ID:** `T-60`  
**Task Name:** Appeal Resolution  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-47`, `T-51`–`T-53`, `T-58`, and `T-59` are implemented and test-ready (plus `T-62`/`T-70`/`T-91` integrations).
- **Schema Dependency:** Approved draft tables in `db_ design.md` v1.4; `refund_scope` enum literals (§3.1), `T-51` alignment (§3.3), and final accounting postings (§3.8) remain pending confirmation prior to migration freeze.
