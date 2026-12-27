# Task: Customer Appeal Submission

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Task ID:** T-59  
**Task Name:** Customer Appeal Submission  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/escrow/customer-appeals.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-59` |
| Task Name | Customer Appeal Submission |
| Milestone | 9 — Appeals, Escrow, and Seller Payouts |
| Layer | Backend (API, Service, Transactional Payout Freeze) |
| Folder | `backend/src/features/appeals/` |
| Primary Tables | `order_appeals`, `appeal_items`, `appeal_evidence`, `appeal_status_history` |
| Referenced / Updated Tables | `orders`, `order_items`, `order_status_history`, `deliveries`, `delivery_items`, `checkouts`, `escrow_transactions` (read-only verification), `notifications`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-40`–`T-42`, `T-47`, `T-51`, `T-52`, `T-53`, and `T-58` are implemented and test-ready (`T-91` needed for private evidence file storage; `T-70` needed for notification dispatch) |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §1.4, §9.1, §14.1–14.2, §15.1–15.4, §19.1–19.2); multi-shipment single-appeal schema note and `T-51` transition conflict flagged in §3 |

---

## 2. Objective

Allow an authenticated, **owning Customer** to submit a dispute/appeal for a paid seller-specific order within the applicable **24-hour post-delivery appeal window** (using the checkout's snapshotted `appeal_window_hours`), linking the affected shipment and/or order item(s) plus supporting evidence, and **immediately freeze seller payout eligibility** for the affected order inside the same database transaction.

`T-59` is responsible for:

1. Checking whether an order (and its confirmed shipment(s) / order item(s)) is eligible for appeal submission.
2. Creating `order_appeals` records in status `submitted`, associating targeted item(s) in `appeal_items`, storing optional evidence metadata in `appeal_evidence`, and recording the initial row in `appeal_status_history`.
3. Enforcing the cross-table rule that every appeal identifies **at least one shipment (`delivery_id`) or at least one order item (`appeal_items`)**, and that every item belongs to the appeal's order (and shipment, when `delivery_id` is supplied).
4. Immediately freezing payout eligibility (`orders.payout_eligibility_status = 'suspended'`, `orders.appeal_status = 'open'`) inside the same atomic transaction so `T-61` cannot release funds to `eligible`.
5. Coordinating order state transition (`delivered → disputed`) through `T-51` when the order is in `delivered` state (see §3.2 for split-shipment conflict).
6. Allowing the owning customer to attach additional evidence while the appeal remains open (`submitted`, `under_review`, `awaiting_information`).
7. Creating outbox notification records (`notifications` with `notification_type = 'appeal_submitted'`) for the seller, authorized staff, and customer, plus an `audit_logs` record.
8. Providing read-only appeal lookup endpoints scoped by role and resource ownership (`customer`, `seller`, `admin` with `manage_appeals`, `super_admin`, read-only `owner`).

**Hard prohibitions:**

- **Never** allow a non-owning customer, seller, Admin, Super Admin, or Owner to submit a customer appeal on a customer's behalf (`403 Forbidden`).
- **Never** allow a customer to resolve, reject, close, or change `disputed_amount` on an appeal (resolution belongs exclusively to `T-60`).
- **Never** accept an appeal after the applicable shipment/order `appeal_window_expires_at` has passed.
- **Never** trust a client-supplied `customerId`, `sellerId`, or unvalidated `disputedAmount`.
- **Never** expose private evidence files via public URLs (`T-91`).
- **Never** allow deleting or overwriting evidence records during an active dispute.
- **Never** mutate `escrow_transactions` with a fake "frozen" row (there is no `frozen` balance bucket in ERD §12.2 — see §3.4).

---

## 3. Source Conflicts, Open Decisions, and Schema Gaps

The following discrepancies exist across baseline documents and **must not** be silently ignored or resolved by inventing unapproved schema/rules:

| # | Topic | Source Conflict / Schema Gap | Handling in `T-59` |
|---|---|---|---|
| 3.1 | **Appeal granularity across split shipments** | `MASTER_TASK_LIST.md` (`T-59`), `SRS v1.4` (`FR-26`), and `Project Scope v1.1` still contain earlier notes saying *"appeal granularity across split shipments remains pending confirmation."* However, `db_ design.md` v1.4 §1.4 (*Approved on 2026-12-21*) explicitly approves: **(a)** a separate 24-hour appeal window per shipment starting at customer-confirmed `deliveries.delivered_at`, and **(b)** keeping the rule of **at most one open appeal per seller-specific order** (`order_id WHERE appeal_status IN ('submitted','under_review','awaiting_information')`). Separate concurrent open appeals per shipment require a formal change request. | Follow the **latest dated Owner approval (2026-12-21)**: validate window per confirmed shipment and enforce one open appeal per `order_id`. Note SRS/Scope still await final sign-off. |
| 3.2 | **`T-51` order-state conflict on split shipments** | `T-51` (`order-state-machine.md` §3) only allows `orders.order_status` transition **`delivered → disputed`** (NOT `dispatched → disputed`). Under the per-shipment rule, Shipment 1 can be customer-confirmed with an active 24h appeal window while Shipment 2 is still `dispatched`/`in_transit` (so `orders.order_status` is still `'dispatched'`). | Do **not** invent a `dispatched → disputed` transition in `T-59`. When `orders.order_status === 'delivered'`, call `T-51` to transition `delivered → disputed`. When `orders.order_status === 'dispatched'` and the targeted shipment IS customer-confirmed within its window, leave `orders.order_status` unchanged while setting `orders.appeal_status = 'open'` and `orders.payout_eligibility_status = 'suspended'`. **Flag `T-51` for Owner/team alignment** on whether `dispatched → disputed` should be added. |
| 3.3 | **Multiple shipments in one appeal** | `MASTER_TASK_LIST.md` (`T-59`) refers to *"linking affected shipment(s) and/or order item(s)"* (plural). However, `db_ design.md` §15.1–15.2 provides only a single nullable `order_appeals.delivery_id` FK and `appeal_items(appeal_id, order_item_id)` (no `appeal_deliveries` junction table and no `delivery_id` column on `appeal_items`). | Do **not** invent a table or column. Under the current ERD schema, set `order_appeals.delivery_id` when the appeal targets a single shipment, or set `delivery_id = NULL` and list the affected `order_item_id` rows in `appeal_items` when targeting items across multiple shipments (requiring all targeted items' shipments to be eligible). Multi-shipment FK linking requires an approved ERD update. |
| 3.4 | **How "immediately freeze affected funds" works with `T-58`** | `escrow_transactions.balance_bucket` (ERD §12.2) contains **no** `frozen` or `disputed` bucket — while within the 24h window, funds sit in `SELLER / held`. | Freeze funds transactionally by updating **`orders.payout_eligibility_status = 'suspended'`** and **`orders.appeal_status = 'open'`** alongside inserting `order_appeals` (`submitted`). `T-61` blocks release whenever `payout_eligibility_status !== 'held'` **OR** any open row exists in `order_appeals`. Do not insert zero-effect or unapproved ledger rows. Confirm with `T-60`/`T-62` whether any partial undisputed release is ever permitted (currently one open appeal blocks the order's payout gate per ERD §1.4). |
| 3.5 | **Pre-confirmation `item_not_received` disputes** | `order_appeals.appeal_reason` includes `item_not_received`, yet `deliveries.appeal_window_expires_at` is `NULL` until the customer confirms delivery (`T-53`). If a seller never delivers a shipment, the customer should never confirm delivery they did not receive, leaving the 24h clock unstarted. | Document as an **unresolved business rule**: standard `T-59` submission requires customer-confirmed delivery with `NOW() <= appeal_window_expires_at`. Whether `item_not_received` / `delivery_problem` may be filed while a shipment is still `dispatched`/`in_transit`/`failed`/`returned` requires Owner confirmation (do **not** enable unapproved bypass logic silently). |
| 3.6 | **Evidence `evidence_type` casing & upload limits** | ERD §15.3 describes *"Image, video, document, or text"* without an explicit lowercase CHECK enum or file-size/count limits. | Use lowercase identifiers `image`, `video`, `document`, `text` (confirm in T-03). Proposed defaults (not yet Owner-approved): max `10` evidence items per appeal, images (`JPEG`/`PNG`/`WebP`) ≤ `10 MB`, video (`MP4`) ≤ `50 MB`, documents (`PDF`) ≤ `10 MB`, text description ≤ `2000` chars. |
| 3.7 | **Role-permission grants** | ERD §4.3 lists `manage_appeals` as an example permission; T-03 seeds definitions only, not role grants. | Backend checks `manage_appeals` for `admin`, grants read access to `super_admin` and read-only `owner`. Final Admin role-grant mapping remains pending Owner approval. |
| 3.8 | **Disputed amount formula with split items / fees** | Tax and discount allocation remain undefined (ERD §1.4). Also, delivery-fee refund eligibility requires no item in the shipment to be delivered. | Compute and cap `disputed_amount` server-side strictly from immutable `order_items` (`discounted_merchandise_amount`) and optional shipment `deliveries.delivery_fee` (when eligible), never exceeding `orders.total_amount`. |

---

## 4. API Endpoints

| # | Method | Path | Access | Allowed Roles / Permissions |
|---|---|---|---|---|
| 4.1 | `GET` | `/api/orders/:orderId/appeal-eligibility` | Authenticated | Owning `customer` only |
| 4.2 | `POST` | `/api/orders/:orderId/appeals` | Authenticated | Owning `customer` only |
| 4.3 | `POST` | `/api/appeals/:appealId/evidence` | Authenticated | Owning `customer` only (while appeal is open) |
| 4.4 | `GET` | `/api/appeals/me` | Authenticated | `customer` (own appeals only) |
| 4.5 | `GET` | `/api/orders/:orderId/appeals` | Authenticated | Owning `customer`, owning `seller`, `admin` with `manage_appeals`, `super_admin`, read-only `owner` |
| 4.6 | `GET` | `/api/appeals/:appealId` | Authenticated | Owning `customer`, owning `seller`, `admin` with `manage_appeals`, `super_admin`, read-only `owner` |

All endpoints use `T-13` auth/RBAC middleware, `T-04` JSON response/error conventions, parameterized SQL, and the shared pool from `src/database/connection.js`.

---

## 5. Request and Response Contracts

### 5.1 Check Order Appeal Eligibility

**Endpoint:** `GET /api/orders/:orderId/appeal-eligibility`  
**Access:** Authenticated  
**Allowed Roles:** Owning `customer` only (`403` for other customers, `seller`, `admin`, `super_admin`, `owner`).

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `orderId` | Integer | Yes | Positive integer `orders.order_id`. |

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "orderId": 41,
    "orderNumber": "ORD-2026-000041",
    "orderStatus": "delivered",
    "hasOpenAppeal": false,
    "openAppealId": null,
    "eligible": true,
    "reason": null,
    "shipments": [
      {
        "deliveryId": 31,
        "deliveryStatus": "delivered",
        "deliveredAt": "2026-01-04T12:05:10Z",
        "appealWindowExpiresAt": "2026-01-05T12:05:10Z",
        "windowOpen": true,
        "eligible": true,
        "ineligibleReason": null,
        "items": [
          {
            "orderItemId": 71,
            "productName": "Habesha Kemis",
            "quantity": 1,
            "discountedMerchandiseAmount": "1000.00"
          }
        ]
      }
    ]
  }
}
```

When ineligible (e.g., open appeal already exists or window expired), return `200 OK` with `eligible: false` and a clear `reason` (`"OPEN_APPEAL_EXISTS"`, `"APPEAL_WINDOW_EXPIRED"`, `"NOT_DELIVERED"`, `"PAYMENT_NOT_SUCCESSFUL"`, `"ORDER_CANCELLED"`, or `"ORDER_COMPLETED"`). Never expose commission, escrow balances, or payout fields to customers.

---

### 5.2 Submit Customer Appeal

**Endpoint:** `POST /api/orders/:orderId/appeals`  
**Access:** Authenticated  
**Allowed Roles:** Owning `customer` only  
**Content-Type:** `application/json`

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `orderId` | Integer | Yes | Positive integer `orders.order_id`. |

**Request body (closed schema — reject unknown fields with `400`):**

| Field | Type | Required | Allowed / Format | Description |
|---|---|---|---|---|
| `appealReason` | String | Yes | `item_not_received`, `item_damaged`, `wrong_item`, `incomplete_order`, `delivery_problem`, `other` | Appeal category (ERD §15.1). |
| `appealDescription` | String | Yes | Trimmed, `10..2000` chars | Customer explanation of the issue. |
| `deliveryId` | Integer \| Null | Conditional | Positive integer belonging to `orderId` | Affected shipment. **Required** if `orderItemIds` is empty/omitted. |
| `orderItemIds` | Integer[] | Conditional | Unique positive integers belonging to `orderId` (and to `deliveryId` if supplied), max 50 | Affected order items stored in `appeal_items`. **Required** if `deliveryId` is omitted/null. |
| `disputedAmount` | String \| Null | No | Decimal string `NUMERIC(12,2)`, `>= "0.00"` and `<=` server-computed cap | Optional requested disputed amount. If omitted, backend defaults to the server-computed affected amount (capped at `orders.total_amount`). |
| `evidence` | Object[] | No | Max `10` items (proposed default, §3.6) | Optional initial evidence entries. |
| `evidence[].evidenceType` | String | Yes (per item) | `image`, `video`, `document`, `text` | Evidence category. |
| `evidence[].evidenceReference` | String \| Null | Conditional | Valid private storage key issued by `T-91` (no `http://`/`https://` arbitrary URLs); required for `image`, `video`, `document`; must be `null` for `text`. | Protected storage reference. |
| `evidence[].evidenceDescription` | String \| Null | Conditional | Trimmed, `1..2000` chars; required for `text`, optional for media/document. | Explanation / text evidence body. |

**Example request JSON:**

```json
{
  "appealReason": "item_damaged",
  "appealDescription": "The embroidered sleeve arrived torn along the seam.",
  "deliveryId": 31,
  "orderItemIds": [71],
  "disputedAmount": "1000.00",
  "evidence": [
    {
      "evidenceType": "image",
      "evidenceReference": "private/appeals/tmp/2026/01/04/a1b2c3d4.jpg",
      "evidenceDescription": "Photo showing the torn sleeve immediately after opening."
    }
  ]
}
```

**Backend processing (single PostgreSQL transaction):**

1. Authenticate user (`T-13`), assert role is `customer`, resolve `customer_id` from `customer_profiles`.
2. Validate request body, closed schema, enums, lengths, array uniqueness, `deliveryId` / `orderItemIds` cross-requirement, decimal format of `disputedAmount`, and evidence entries (`400` on failure).
3. Verify any referenced `evidenceReference` belongs to a verified private upload owned by this user via `T-91` (`400`/`403` if invalid or owned by another user; move/confirm object ownership inside `T-91` private appeal prefix before final response).
4. `BEGIN` transaction.
5. Lock the `orders` row (`SELECT ... FROM orders WHERE order_id = $1 FOR UPDATE`).
   - Not found → `ROLLBACK`, return `404`.
   - `orders.customer_id !== authenticatedCustomerId` → `ROLLBACK`, return `403`.
   - `orders.payment_status` not in `('successful', 'partially_refunded')` → `ROLLBACK`, return `409`.
   - `orders.order_status` in `('cancelled', 'completed', 'pending_payment', 'confirmed', 'processing')` → `ROLLBACK`, return `409`.
6. Check for existing open appeal (`appeal_status IN ('submitted','under_review','awaiting_information')`) for `order_id` → if found, `ROLLBACK`, return `409 Conflict` (also backed by the partial unique index in ERD §15.1 / §26.1).
7. Validate `deliveryId` (if supplied) and `orderItemIds` (if supplied):
   - Lock targeted `deliveries` row(s) and verify `deliveries.order_id = orders.order_id`.
   - If both `deliveryId` and `orderItemIds` are supplied, verify every `order_item_id` is linked to `deliveryId` in `delivery_items`.
   - If `deliveryId` is `NULL` and only `orderItemIds` are supplied, resolve every shipment carrying those items from `delivery_items`.
   - Verify every targeted shipment satisfies `delivery_status = 'delivered'`, `delivered_at IS NOT NULL`, `appeal_window_expires_at IS NOT NULL`, AND `NOW() <= appeal_window_expires_at` (see §3.5 for unresolved pre-confirmation `item_not_received` note). If expired → `ROLLBACK`, return `409` (`APPEAL_WINDOW_EXPIRED`).
8. Compute server-side maximum disputable amount:
   - Sum `order_items.discounted_merchandise_amount` for targeted `orderItemIds` (or all items assigned to `deliveryId` if `orderItemIds` is omitted).
   - Never exceed `orders.total_amount`.
   - If `disputedAmount` is provided, assert `0.00 <= disputedAmount <= serverMaxAmount` (otherwise `400`). If omitted, set `disputedAmount = serverMaxAmount`.
9. Generate unique `appeal_number` (e.g., `APL-YYYY-NNNNNN`).
10. `INSERT` into `order_appeals` (`appeal_status = 'submitted'`, `submitted_at = NOW()`, `order_id`, `delivery_id`, `customer_id`, `seller_id = orders.seller_id`, `appeal_reason`, `appeal_description`, `disputed_amount`).
11. `INSERT` one row per targeted `order_item_id` into `appeal_items` (when `orderItemIds` supplied, or derived from `delivery_items` for `deliveryId` so item targets are explicitly captured).
12. `INSERT` evidence rows (if any) into `appeal_evidence` (`submitted_by_user_id = req.user.userId`).
13. `INSERT` initial status history row into `appeal_status_history` (`previous_status = NULL`, `new_status = 'submitted'`, `changed_by_user_id = req.user.userId`, `notes = 'Appeal submitted by customer.'`).
14. Freeze payout eligibility atomically on `orders`:
    - Set `orders.appeal_status = 'open'`, `orders.payout_eligibility_status = 'suspended'`, `orders.updated_at = NOW()`.
    - If `orders.order_status === 'delivered'`, call `T-51` `transitionOrder(orderId, 'disputed', req.user.userId, 'Customer appeal submitted.', client)` (see §3.2 for `dispatched` state alignment note).
15. Verify no payout has already been released (`orders.payout_eligibility_status` prior to update must NOT be `'paid'` or `'processing'`; if `'paid'` or `'processing'`, `ROLLBACK` and return `409 Conflict`!).
16. `INSERT` outbox rows into `notifications` (`notification_type = 'appeal_submitted'`, `related_entity_type = 'order_appeal'`, `related_entity_id = appeal_id`) for:
    - the customer (confirmation receipt),
    - the seller (`seller_profiles.user_id`),
    - authorized Admin/Super Admin queue (via `T-70` recipient resolution).
17. `INSERT` row into `audit_logs` (`actor_user_id = req.user.userId`, `action = 'appeal.submitted'`, `target_user_id = sellerUserId`, `entity_type = 'order_appeal'`, `entity_id = appeal_id`, sanitized `details` containing `orderId`, `deliveryId`, `appealReason`, `disputedAmount` — no PII or private storage keys).
18. `COMMIT` transaction and return `201 Created`.

**Success response — `201 Created`**

```json
{
  "success": true,
  "message": "Appeal submitted successfully. Payout for this order has been frozen pending review.",
  "data": {
    "appealId": 14,
    "appealNumber": "APL-2026-000014",
    "orderId": 41,
    "deliveryId": 31,
    "orderItemIds": [71],
    "appealReason": "item_damaged",
    "appealDescription": "The embroidered sleeve arrived torn along the seam.",
    "appealStatus": "submitted",
    "disputedAmount": "1000.00",
    "currency": "ETB",
    "evidenceCount": 1,
    "submittedAt": "2026-01-04T15:20:00Z"
  }
}
```

Do **not** expose `sellerId` payout details, escrow balances, commission amounts, or raw private storage keys (only metadata or short-lived signed URLs from `T-91` when viewing evidence).

---

### 5.3 Add Evidence to Open Appeal

**Endpoint:** `POST /api/appeals/:appealId/evidence`  
**Access:** Authenticated  
**Allowed Roles:** Owning `customer` only  
**Content-Type:** `application/json`

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `appealId` | Integer | Yes | Positive integer `order_appeals.appeal_id`. |

**Request body (closed schema):**

| Field | Type | Required | Allowed / Format | Description |
|---|---|---|---|---|
| `evidenceType` | String | Yes | `image`, `video`, `document`, `text` | Evidence category. |
| `evidenceReference` | String \| Null | Conditional | Verified `T-91` private storage key (required for non-`text`; `null` for `text`) | Protected object reference. |
| `evidenceDescription` | String \| Null | Conditional | Trimmed `1..2000` chars (required for `text`; optional otherwise) | Explanation / text body. |

**Backend processing:**
1. Authenticate as `customer`, validate request body (`400`).
2. Lock `order_appeals` row (`FOR UPDATE`). Return `404` if missing, `403` if `customer_id !== authenticatedCustomerId`.
3. Assert `appeal_status IN ('submitted', 'under_review', 'awaiting_information')`. Return `409 Conflict` for `resolved`, `rejected`, or `closed`.
4. Count existing rows in `appeal_evidence` for `appeal_id`; enforce proposed max limit (`10`; `409`/`400` if exceeded).
5. Validate `evidenceReference` ownership via `T-91`.
6. `INSERT` into `appeal_evidence`; insert `notifications` row (`appeal_updated`) for assigned reviewer / seller as appropriate; `COMMIT`.

**Success response — `201 Created`**

```json
{
  "success": true,
  "message": "Evidence added to appeal.",
  "data": {
    "evidenceId": 39,
    "appealId": 14,
    "evidenceType": "image",
    "evidenceDescription": "Close-up of the torn stitching.",
    "submittedAt": "2026-01-04T16:05:12Z"
  }
}
```

---

### 5.4 List Own Appeals (Customer)

**Endpoint:** `GET /api/appeals/me`  
**Access:** Authenticated  
**Allowed Roles:** `customer` only

**Query parameters:** `status` (optional valid `appeal_status`), `page` (default `1`, `>= 1`), `limit` (default `20`, `1..100`).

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
        "appealReason": "item_damaged",
        "appealStatus": "submitted",
        "disputedAmount": "1000.00",
        "currency": "ETB",
        "resolutionType": null,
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

### 5.5 List Appeals for an Order

**Endpoint:** `GET /api/orders/:orderId/appeals`  
**Access:** Authenticated  
**Allowed Roles:** Owning `customer`, owning `seller`, `admin` with `manage_appeals`, `super_admin`, read-only `owner`.

**Backend processing:**
- Verify order exists (`404`).
- Enforce role/ownership (`403` for non-owning customer/seller or admin missing `manage_appeals`).
- Return appeals ordered by `submitted_at DESC, appeal_id DESC` (most recent first).

**Success response — `200 OK`**: `{ "success": true, "data": { "orderId": 41, "items": [...] } }`.

---

### 5.6 Get Appeal Details

**Endpoint:** `GET /api/appeals/:appealId`  
**Access:** Authenticated  
**Allowed Roles:** Owning `customer`, owning `seller`, `admin` with `manage_appeals`, `super_admin`, read-only `owner`.

**Backend processing:**
- Load `order_appeals` joined with `appeal_items`, `appeal_evidence`, `appeal_status_history`, and `orders.order_number` / `orders.currency`.
- Verify authorization (`403` for unauthorized user or cross-tenant customer/seller).
- Generate short-lived **signed download URLs** through `T-91` for non-`text` evidence entries (never return raw private bucket paths or public URLs).
- Omit internal reviewer PII from customer/seller responses where unnecessary.

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "appealId": 14,
    "appealNumber": "APL-2026-000014",
    "orderId": 41,
    "orderNumber": "ORD-2026-000041",
    "deliveryId": 31,
    "appealReason": "item_damaged",
    "appealDescription": "The embroidered sleeve arrived torn along the seam.",
    "appealStatus": "submitted",
    "disputedAmount": "1000.00",
    "currency": "ETB",
    "resolutionType": null,
    "resolutionNotes": null,
    "items": [
      {
        "orderItemId": 71,
        "productName": "Habesha Kemis",
        "quantity": 1,
        "discountedMerchandiseAmount": "1000.00"
      }
    ],
    "evidence": [
      {
        "evidenceId": 38,
        "evidenceType": "image",
        "signedUrl": "https://storage.example/signed/...",
        "evidenceDescription": "Photo showing the torn sleeve immediately after opening.",
        "submittedAt": "2026-01-04T15:20:00Z"
      }
    ],
    "statusHistory": [
      {
        "previousStatus": null,
        "newStatus": "submitted",
        "notes": "Appeal submitted by customer.",
        "createdAt": "2026-01-04T15:20:00Z"
      }
    ],
    "submittedAt": "2026-01-04T15:20:00Z",
    "resolvedAt": null
  }
}
```

---

## 6. Possible API Outcomes and Error Responses

| HTTP Status | Condition | Example Response |
|---|---|---|
| `200 OK` | Eligibility check, list, or detail retrieved. | See §5. |
| `201 Created` | Appeal submitted or evidence added. | See §5.2–5.3. |
| `400 Bad Request` | Invalid path ID, unknown field, invalid `appealReason`/`evidenceType`, description too short/long, neither `deliveryId` nor `orderItemIds` provided, `disputedAmount` negative/malformed/above cap, arbitrary external evidence URL. | `{ "success": false, "message": "Validation failed.", "errors": [...] }` |
| `401 Unauthorized` | Missing, invalid, or expired token. | `{ "success": false, "message": "Authentication required." }` |
| `403 Forbidden` | Non-owning customer/seller, seller/staff calling submit/add-evidence, admin missing `manage_appeals`, unauthorized evidence key. | `{ "success": false, "message": "You do not have permission to perform this action." }` |
| `404 Not Found` | Order, appeal, or referenced shipment/item does not exist. | `{ "success": false, "message": "Resource not found." }` |
| `409 Conflict` | Open appeal already exists for this order; appeal window expired; shipment not delivered/confirmed; order already paid out / processing / cancelled / completed; item not assigned to specified `deliveryId`; appeal already closed for new evidence; max evidence count reached. | `{ "success": false, "message": "Appeal cannot be submitted for this order in its current state.", "code": "APPEAL_WINDOW_EXPIRED" }` |
| `429 Too Many Requests` | Rate limit exceeded. | `{ "success": false, "message": "Too many requests. Please try again later." }` |
| `500 Internal Server Error` | Unexpected server/database failure (sanitized). | `{ "success": false, "message": "An unexpected error occurred." }` |
| `503 Service Unavailable` | Private object storage (`T-91`) temporarily unavailable when verifying evidence or signing URLs. | `{ "success": false, "message": "Evidence storage service is temporarily unavailable." }` |

---

## 7. Security Requirements

- **Strict ownership & RBAC (`T-13`):** Only the owning `customer` may call eligibility, submit, or customer add-evidence endpoints; cross-customer and cross-seller reads return `403`.
- **Single-open-appeal DB backstop:** Partial unique index prevents concurrent double-submissions even under race conditions; service maps unique-violation `23505` to `409 Conflict`.
- **Server-side window & amount checks:** Never rely on client clock or client-computed `disputedAmount`; always evaluate `NOW() <= deliveries.appeal_window_expires_at` using PostgreSQL server time and immutable `order_items` snapshots.
- **Private evidence protection (`T-91`):**
  - Store uploads in a non-public bucket with MIME/magic-byte verification and size limits.
  - Reject arbitrary external URLs in `evidenceReference`.
  - Serve media exclusively through short-lived signed URLs checked against appeal authorization.
  - Prevent deletion of evidence rows during an active appeal.
- **Data minimization:** Never return escrow balances, commission totals, payout states, or internal storage keys to customers.
- **Auditability & outbox safety:** Record submission in `audit_logs` and outbox notifications in `notifications` inside the same DB transaction so rolled-back appeals never emit notifications.

---

## 8. Database Requirements

Primary tables (no new tables or columns invented — aligned with `db_ design.md` v1.4 §15.1–15.4):

1. **`order_appeals` (§15.1):** `appeal_id`, `order_id`, `delivery_id` (nullable), `customer_id`, `seller_id`, `appeal_number` (unique), `appeal_reason`, `appeal_description`, `appeal_status`, `disputed_amount` (`NUMERIC(12,2)`), `resolution_type`, `resolution_notes`, `reviewed_by_user_id`, `submitted_at`, `resolved_at`, `created_at`, `updated_at`.
   - Required CHECK constraints:
     - `appeal_status IN ('submitted','under_review','awaiting_information','resolved','rejected','closed')`
     - `disputed_amount >= 0`
   - Required partial unique index (ERD §26.1):
     - `UNIQUE (order_id) WHERE appeal_status IN ('submitted','under_review','awaiting_information')`
2. **`appeal_items` (§15.2):** `appeal_item_id`, `appeal_id`, `order_item_id`, `created_at`.
   - Required unique constraint: `UNIQUE (appeal_id, order_item_id)`.
3. **`appeal_evidence` (§15.3):** `evidence_id`, `appeal_id`, `submitted_by_user_id`, `evidence_type`, `evidence_reference`, `evidence_description`, `submitted_at`.
4. **`appeal_status_history` (§15.4):** `appeal_history_id`, `appeal_id`, `previous_status`, `new_status`, `changed_by_user_id`, `notes`, `created_at` (append-only).

Referenced / updated tables:
- **`orders` (§9.1):** Locked `FOR UPDATE`; updates `appeal_status = 'open'`, `payout_eligibility_status = 'suspended'`, and (when `order_status === 'delivered'`) `order_status = 'disputed'` via `T-51` (+ `order_status_history`).
- **`deliveries` (§14.1) & `delivery_items` (§14.2):** Read-only validation of shipment ownership, `delivery_status`, `delivered_at`, `appeal_window_expires_at`, and item-to-shipment assignment.
- **`order_items` (§9.2):** Read-only snapshot lookup of `discounted_merchandise_amount` for server-side `disputed_amount` cap.
- **`notifications` (§19.2) & `audit_logs` (§19.1):** Transactional inserts on submission.

---

## 9. Backend File Structure

```text
backend/src/features/appeals/
├── controllers/
│   └── appeal.controller.js          # HTTP handlers (§5)
├── routes/
│   └── appeal.routes.js              # Route wiring + T-13 auth/RBAC middleware
├── services/
│   ├── appealSubmission.service.js   # Eligibility checks, atomic submit & payout freeze
│   ├── appealEvidence.service.js     # Private storage verification (T-91) & signed URLs
│   └── appealQuery.service.js        # Scoped read projections & pagination
├── models/
│   ├── orderAppeal.model.js          # Parameterized SQL for order_appeals & appeal_items
│   ├── appealEvidence.model.js       # Parameterized SQL for appeal_evidence
│   └── appealHistory.model.js        # Parameterized SQL for appeal_status_history
├── validators/
│   └── appeal.validation.js          # Closed request schemas, enums & pagination rules
└── utils/
    └── appealNumber.js               # Unique APL-YYYY-NNNNNN reference generator
```

---

## 10. Implementation Steps

1. Confirm `T-02`/`T-03` migrations include `order_appeals`, `appeal_items`, `appeal_evidence`, `appeal_status_history`, CHECK constraints, and the partial unique index enforcing one open appeal per `order_id`.
2. Resolve open items in §3.2 (`T-51` `dispatched → disputed`), §3.5 (pre-confirmation `item_not_received`), and §3.6 (`evidence_type` CHECK enum & upload limits).
3. Implement `appeal.validation.js` and `appealNumber.js`.
4. Implement `orderAppeal.model.js`, `appealEvidence.model.js`, and `appealHistory.model.js` with parameterized queries.
5. Implement `appealEvidence.service.js` integrating with `T-91` private storage validation and short-lived signed URL generation.
6. Implement `appealSubmission.service.js` with row-level `FOR UPDATE` locking, server-side window/item/amount checks, transactional payout freeze (`orders.payout_eligibility_status = 'suspended'`), `T-51` order transition when `order_status === 'delivered'`, `notifications` outbox inserts, and `audit_logs` insert.
7. Implement `appealQuery.service.js` with role-specific projections and signed evidence URLs.
8. Wire `appeal.controller.js` and `appeal.routes.js` under `/api` (matching `/api/orders/:orderId/...` and `/api/appeals/...`).
9. Write comprehensive Vitest + Supertest tests (§11).

---

## 11. Testing Requirements

Use **Vitest** and **Supertest** against the isolated test PostgreSQL database. Verify both HTTP responses **and** persisted DB rows:

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Eligible customer submits appeal within 24h for delivered shipment + item | `201 Created`; `order_appeals` (`submitted`), `appeal_items`, `appeal_evidence`, `appeal_status_history`, `notifications`, and `audit_logs` created; `orders.appeal_status = 'open'`, `orders.payout_eligibility_status = 'suspended'`, `orders.order_status = 'disputed'`. |
| 2 | Submit appeal with `deliveryId` only (no `orderItemIds`) | `201 Created`; `appeal_items` populated from `delivery_items`. |
| 3 | Submit appeal with `orderItemIds` only (`deliveryId = null`) | `201 Created`; all shipments carrying those items validated within window. |
| 4 | Submit appeal with neither `deliveryId` nor `orderItemIds` | `400 Bad Request`. |
| 5 | Submit appeal with item belonging to another order or another shipment | `400`/`409` rejected; nothing written. |
| 6 | Submit appeal after `appeal_window_expires_at` has passed | `409 Conflict` (`APPEAL_WINDOW_EXPIRED`); order untouched. |
| 7 | Submit appeal on unconfirmed/undelivered shipment (`appeal_window_expires_at IS NULL`) | `409 Conflict` (unless Owner later approves §3.5 exception). |
| 8 | Submit second appeal while first is still open | `409 Conflict`; single-open-appeal partial unique index enforced. |
| 9 | Concurrent double-submission for same `orderId` | Exactly one `201 Created`, the other `409 Conflict`; no duplicate rows. |
| 10 | Split-shipment order: Shipment 1 confirmed (`windowOpen`), Shipment 2 still `dispatched` | Per §3.2: `201 Created`, `orders.appeal_status = 'open'`, `orders.payout_eligibility_status = 'suspended'`. Verify `T-61` cannot release funds. |
| 11 | Order already `paid` or `processing` payout | `409 Conflict`; cannot freeze already-paid funds. |
| 12 | `disputedAmount` > server-computed cap or negative or malformed | `400 Bad Request`. |
| 13 | External URL passed as `evidenceReference` | `400 Bad Request`. |
| 14 | Add evidence to own open appeal | `201 Created`; row added to `appeal_evidence`. |
| 15 | Add evidence to closed/resolved appeal or exceeding max count | `409 Conflict` / `400 Bad Request`. |
| 16 | Non-owning customer, seller, admin, super admin, or owner tries `POST /appeals` | `403 Forbidden`. |
| 17 | `GET /appeals/:appealId` by owning customer, owning seller, admin (`manage_appeals`), super admin, owner | `200 OK` with short-lived signed evidence URLs (never raw private keys). |
| 18 | `GET /appeals/:appealId` by unrelated customer/seller or admin without `manage_appeals` | `403 Forbidden`. |
| 19 | DB failure mid-transaction | Full rollback — no orphan `order_appeals`, notifications, or audit rows. |
| 20 | `GET /api/orders/:orderId/appeal-eligibility` when eligible / expired / open appeal | `200 OK` with accurate `eligible` boolean and `reason`. |
| 21 | Unauthenticated requests to all routes | `401 Unauthorized`. |
| 22 | SQL injection / unknown fields / invalid enums | `400 Bad Request`; parameterized SQL prevents injection. |

---

## 12. Acceptance Criteria

- [ ] Only the owning `customer` can check eligibility, submit an appeal, or add evidence.
- [ ] Every appeal enforces at least one `delivery_id` or one `appeal_items` record, belonging to the same order (and shipment when `delivery_id` is specified).
- [ ] Appeal window is checked server-side against `deliveries.appeal_window_expires_at` (derived from snapshotted `checkouts.appeal_window_hours`).
- [ ] At most one open appeal per seller order is enforced both in service code and by the DB partial unique index.
- [ ] Submitting an appeal atomically sets `orders.appeal_status = 'open'` and `orders.payout_eligibility_status = 'suspended'`, blocking `T-61` payout release.
- [ ] `orders.order_status` transitions `delivered → disputed` via `T-51` when order is in `delivered` state.
- [ ] `disputed_amount` is server-validated and never exceeds `orders.total_amount`.
- [ ] Evidence uses `T-91` private storage references only and is served via short-lived signed URLs (never public URLs).
- [ ] `appeal_status_history`, `notifications` (`appeal_submitted`), and `audit_logs` are written in the same transaction.
- [ ] Read endpoints enforce `T-13` RBAC (`manage_appeals` for Admin, read-only Owner, Super Admin, owning Customer/Seller).
- [ ] No resolution/rejection/refund mutations exist in `T-59` (`T-60` owns those).
- [ ] Open items in §3 (especially §3.2 `T-51` split-shipment conflict and §3.5 pre-confirmation `item_not_received`) are reviewed before implementation.
- [ ] All Vitest and Supertest tests in §11 pass.

---

## 13. Dependencies

**Previous tasks:**
- `T-01` — Backend Project Foundation
- `T-02` — Database Schema and Migrations (`order_appeals`, `appeal_items`, `appeal_evidence`, `appeal_status_history`)
- `T-03` — Database Constraints and Seed Data (partial unique index, CHECK constraints, permission definitions)
- `T-04` — Shared API Infrastructure
- `T-13` — Role and Permission Enforcement (`manage_appeals`, ownership checks)
- `T-40`–`T-42`, `T-47` — Checkout, snapshots, child orders, verified payment
- `T-51` — Order State Machine (`delivered → disputed`)
- `T-52`–`T-53` — Deliveries & customer delivery confirmation (`appeal_window_expires_at`)
- `T-58` — Escrow Ledger (`held` payout gating)

**Related / consuming tasks:**
- `T-60` — Appeal Resolution (admin review, `resolved` / `rejected` / `closed`, refund/release decisions)
- `T-61` — Payout Eligibility Worker (respects `orders.payout_eligibility_status = 'suspended'` and open appeals)
- `T-64` — Customer Appeal Page (frontend consumer of `/api/orders/:orderId/appeal-eligibility`, `POST .../appeals`, `POST .../evidence`)
- `T-66` — Appeal Resolution Interface (consumes appeal detail/evidence endpoints)
- `T-70` — Notification Service (delivers `appeal_submitted` / `appeal_updated` outbox rows)
- `T-91` — Secure File Storage (private evidence storage & signed URLs)

---

## 14. Out of Scope

- Appeal review, status transitions to `under_review`/`awaiting_information`/`resolved`/`rejected`/`closed`, and resolution decisions (`refund`, `partial_refund`, `release_to_seller`) — **`T-60`**.
- Executing refunds or posting refund/release journals — **`T-60` / `T-62`**.
- Payout eligibility worker scheduling — **`T-61`**.
- Customer-facing and Admin-facing UI pages — **`T-64` / `T-66`**.
- Direct seller response/counter-evidence workflow (not defined in ERD/SRS v1.4; requires change request if added).
- Binary file upload endpoint/bucket provisioning — **`T-91`**.

---

## 15. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-59-customer-appeals

# Implement and test changes

git add .
git commit -m "[T-59] Implement customer appeal submission"
git push origin feature/T-59-customer-appeals
```

Create a Pull Request into `main`.

---

## 16. Completion and Approval

**Task ID:** `T-59`  
**Task Name:** Customer Appeal Submission  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-40`–`T-42`, `T-47`, `T-51`–`T-53`, and `T-58` are implemented and test-ready (plus `T-91`/`T-70` integrations).
- **Schema Dependency:** `order_appeals`, `appeal_items`, `appeal_evidence`, `appeal_status_history` approved as draft in `db_ design.md` v1.4; §3.2 (`T-51` split-shipment state transition), §3.3 (multi-shipment FK note), §3.5 (`item_not_received`), and §3.6 (`evidence_type` enum/limits) require confirmation prior to implementation.
