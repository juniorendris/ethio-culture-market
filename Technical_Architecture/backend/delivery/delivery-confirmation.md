# Task: Delivery Confirmation

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 8 — Order Management and Delivery  
**Task ID:** T-53  
**Task Name:** Delivery Confirmation  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/delivery/delivery-confirmation.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-53` |
| Task Name | Delivery Confirmation |
| Milestone | 8 — Order Management and Delivery |
| Layer | Backend (API & Service) |
| Folder | `backend/src/features/delivery/` |
| Primary Tables | `deliveries`, `delivery_items`, `delivery_confirmation_otps`, `delivery_status_history`, `orders`, `order_status_history`, `checkouts`, `notifications` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-40`–`T-42`, `T-45`, `T-47`, `T-51`, and `T-52` are implemented and test-ready (`T-70` needed for SMS/notification delivery) |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §8.1, §9.1, §14.1, §14.4–14.5; no new tables/columns added) |

---

## 2. Objective

Implement **manual customer delivery confirmation per shipment** via one-time password (**OTP**) or **in-app confirmation**.

`T-53` is the **only** backend task permitted to:

- transition a shipment (`deliveries.delivery_status`) to `delivered`;
- record `deliveries.delivered_at`, `deliveries.delivery_confirmation_method`, `deliveries.delivery_confirmed_by_user_id`, and `deliveries.appeal_window_expires_at`;
- calculate each shipment's appeal deadline from the parent checkout's snapshotted `appeal_window_hours` (initially 24 hours);
- aggregate order-level delivery completion (`orders.delivered_at`, `orders.appeal_window_expires_at`, and `orders.order_status = 'delivered'` via `T-51`) once **every** shipment belonging to that seller order is customer-confirmed.

**Hard prohibitions:**

- **Never auto-confirm delivery** via a cron job, worker, timeout, or scheduled task.
- **Never allow a seller, courier, Admin, Super Admin, or Owner to confirm delivery on the customer's behalf.**
- **Never trigger seller payout eligibility** directly on delivery confirmation (payout release remains gated by appeal window expiry and `T-61`).

---

## 3. Source Conflict / Alignment Note (Per-Shipment Appeal Window)

> **Conflict noted across baseline documents (do not silently ignore):**
> - `Database Design (ERD)/db_ design.md` v1.4 §1.4 (*"Approved on 2026-12-21"*) explicitly records Owner approval that a **separate 24-hour appeal window** applies to **each shipment**, starting from that shipment's customer-confirmed `delivered_at`, and that the seller order's payout gate opens only when **every shipment** of that order is customer-confirmed, each shipment's window has elapsed, and no appeal is open or decided against the seller.
> - `MASTER_TASK_LIST.md` (`T-53`), `SRS v1.4` (`FR-26`), and `Project Scope v1.1` still contain earlier wording noting *"per-shipment window/payout aggregation remains pending Owner confirmation"*.
>
> This specification follows the **latest dated ERD Owner approval (2026-12-21)** while preserving the note that final sign-off on `SRS v1.4` and `Project Scope v1.1` remains pending.

---

## 4. API Endpoints

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 4.1 | `POST` | `/api/deliveries/:deliveryId/confirmation-otp` | Authenticated | Owning `customer` (and optionally authorized dispatch workflow / internal service when triggering OTP issuance on handover — see §6.2) |
| 4.2 | `POST` | `/api/deliveries/:deliveryId/confirm` | Authenticated | **Owning `customer` ONLY** (`seller`, `admin`, `super_admin`, `owner` denied with `403`) |
| 4.3 | `GET` | `/api/deliveries/:deliveryId/confirmation` | Authenticated | Owning `customer`, owning `seller`, `admin`/`super_admin` with `manage_deliveries`, read-only `owner` (never returns OTP plaintext or hash) |

All endpoints use `T-13` authentication and authorization middleware, `T-04` JSON response/error conventions, and the shared PostgreSQL pool (`src/database/connection.js`).

> **Note:** `T-53` does **not** expose any endpoint that returns an OTP code in an HTTP response. The OTP is delivered strictly to the customer's recipient phone (via `T-70` SMS outbox) / private customer channel.

---

## 5. Request and Response Contracts

### 5.1 Request / Issue Delivery Confirmation OTP

**Endpoint:** `POST /api/deliveries/:deliveryId/confirmation-otp`  
**Content-Type:** `application/json`  
**Authentication:** Required (`customer`, order owner)  
**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `deliveryId` | Integer | Yes | Positive integer shipment ID (`deliveries.delivery_id`). |

**Request body:** None (closed shape — reject unknown fields with `400`).

**Success Response:** `201 Created`

```json
{
  "success": true,
  "message": "Delivery confirmation code issued.",
  "data": {
    "deliveryId": 31,
    "expiresAt": "2026-01-04T12:15:00Z",
    "maxAttempts": 5,
    "maskedPhone": "+2519****5678"
  }
}
```

Do **not** return `otp`, `otpHash`, `otpId`, or the full unmasked `phoneNumber`.

---

### 5.2 Confirm Delivery (OTP or In-App)

**Endpoint:** `POST /api/deliveries/:deliveryId/confirm`  
**Content-Type:** `application/json`  
**Authentication:** Required (**owning `customer` only**)  
**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `deliveryId` | Integer | Yes | Positive integer shipment ID (`deliveries.delivery_id`). |

**Request body — OTP method (closed shape):**

```json
{
  "method": "otp",
  "otp": "482913",
  "notes": "Received in good condition."
}
```

**Request body — In-app method (closed shape):**

```json
{
  "method": "in_app",
  "notes": "Received directly from seller."
}
```

**Field requirements:**

| Field | Type | Required | Constraints |
|---|---|---|---|
| `method` | String | Yes | One of `otp` or `in_app` *(proposed normalized values matching `VARCHAR(20)` in ERD §14.1 — pending `T-03` `CHECK` confirmation)*. |
| `otp` | String | Conditional | **Required** when `method === 'otp'`; digits only (6 digits recommended — **pending Owner/security configuration confirmation**). **Forbidden (`400`)** when `method === 'in_app'`. |
| `notes` | String \| null | No | Optional customer note recorded in `delivery_status_history.notes`; max 1000 chars. |

Explicitly **rejected with `400 Bad Request`** if supplied: `deliveredAt`, `appealWindowExpiresAt`, `deliveryStatus`, `orderStatus`, `confirmedByUserId`, `customerId`, `sellerId`.

**Success Response:** `200 OK`

```json
{
  "success": true,
  "message": "Delivery confirmed.",
  "data": {
    "delivery": {
      "deliveryId": 31,
      "orderId": 12,
      "deliveryStatus": "delivered",
      "deliveryConfirmationMethod": "otp",
      "deliveredAt": "2026-01-04T12:05:10Z",
      "appealWindowExpiresAt": "2026-01-05T12:05:10Z"
    },
    "order": {
      "orderId": 12,
      "orderStatus": "delivered",
      "allShipmentsDelivered": true,
      "deliveredAt": "2026-01-04T12:05:10Z",
      "appealWindowExpiresAt": "2026-01-05T12:05:10Z"
    }
  }
}
```

When the seller order has remaining unconfirmed shipments:

- `delivery.deliveryStatus` is `"delivered"` and `delivery.appealWindowExpiresAt` is set for this shipment;
- `order.allShipmentsDelivered` is `false`;
- `order.orderStatus` remains `"dispatched"`, `order.deliveredAt` remains `null`, and `order.appealWindowExpiresAt` remains `null` (per `db_ design.md` §9.1 rules 11–12 and `T-51` §6 rules 3–4).

---

### 5.3 Get Shipment Confirmation Status

**Endpoint:** `GET /api/deliveries/:deliveryId/confirmation`  
**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `deliveryId` | Integer | Yes | Positive integer shipment ID. |

**Request body:** None.

**Success Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "deliveryId": 31,
    "orderId": 12,
    "deliveryStatus": "delivered",
    "confirmed": true,
    "deliveryConfirmationMethod": "otp",
    "deliveredAt": "2026-01-04T12:05:10Z",
    "appealWindowHours": 24,
    "appealWindowExpiresAt": "2026-01-05T12:05:10Z"
  }
}
```

Never expose `otp_hash`, `attempt_count` to sellers/unrelated users, or full `phone_number`.

---

## 6. Validation and Business Rules

### 6.1 Ownership & Role Enforcement

1. Resolve the authenticated customer via `customer_profiles.user_id`; never accept `customerId` from the client.
2. Verify `orders.customer_id === authenticatedCustomerId` for the shipment's parent order (`403 Forbidden` if owned by another customer; `404 Not Found` if missing).
3. Reject `seller`, `admin`, `super_admin`, and `owner` on `POST /api/deliveries/:deliveryId/confirm` with `403 Forbidden`.
4. Only shipments whose parent order has `payment_status = 'successful'` may be confirmed.

### 6.2 Eligible Shipment States for Confirmation

A shipment may be confirmed **only** when `deliveries.delivery_status` is in:

- `dispatched`
- `in_transit`

Confirmation rules for other states:

- `delivered` (already confirmed):
  - `POST .../confirmation-otp` → `409 Conflict`.
  - `POST .../confirm` → **idempotent `200 OK`** returning the stored confirmation record without altering `delivered_at`, `appeal_window_expires_at`, `updated_at`, or appending duplicate history rows.
- `preparing`, `awaiting_pickup`, `picked_up`, `failed`, `returned`, `cancelled` → `409 Conflict` (shipment is not in a confirmable handover state).

### 6.3 OTP Issuance, Hashing, Expiry & Attempt Limits

1. Recipient phone number is read from `order_delivery_addresses.recipient_phone` for the shipment's parent order (snapshot at checkout — never from arbitrary client input).
2. Generate a cryptographically random numeric OTP (`crypto.randomInt`).
3. Store **only** the secure hash in `delivery_confirmation_otps.otp_hash` (e.g., Argon2/bcrypt or keyed HMAC-SHA256 using server secret; never plaintext).
4. **Pending configuration (must not be hard-coded silently as Owner-approved):** OTP digit length (proposed: 6 digits), OTP TTL (proposed: 15 minutes), resend cooldown (proposed: 60 seconds), and rate limit per delivery/account. `max_attempts` defaults to `5` per the ERD (`db_ design.md` §14.5).
5. Issuing a new OTP invalidates any previous unused OTP for the same `delivery_id` (mark `expires_at = NOW()` or `used_at = NOW()` — **note:** do not set `verified_at` when invalidating).
6. **Verification checks (all required, inside the transaction with `FOR UPDATE` row lock):**
   - OTP row belongs to `delivery_id` AND `customer_id === authenticatedCustomerId`.
   - `used_at IS NULL` (cannot reuse a consumed OTP).
   - `expires_at > NOW()` (expired OTP rejected with `400`).
   - `attempt_count < max_attempts` (locked out once reached; reject with `429 Too Many Requests` or `409 Conflict` — use `429` consistently).
   - Constant-time / hash-verify comparison against `otp_hash`.
7. **On invalid OTP:** increment `attempt_count = attempt_count + 1` and **commit** that increment (do **not** roll back the failed attempt counter) before returning `400 Bad Request`.
8. **On valid OTP:** set `verified_at = NOW()` and `used_at = NOW()` inside the same transaction that marks the shipment `delivered`.
9. Deliver the OTP via a `notifications` outbox row created in the same transaction (`T-70` SMS worker).

### 6.4 Appeal Window Calculation

1. Read `appeal_window_hours` from the parent **`checkouts`** row (`checkouts.appeal_window_hours`, snapshotted from `appeal_window_setting_version_id` at checkout creation — **never** read the current live `system_settings` value, so later Owner setting changes never alter existing orders).
2. Set on the confirmed shipment (`deliveries`):
   - `delivery_status = 'delivered'`
   - `delivered_at = NOW()` (captured once as `confirmedAt` so both timestamps are identical)
   - `delivery_confirmation_method = method` (`'otp'` or `'in_app'`)
   - `delivery_confirmed_by_user_id = req.user.id`
   - `appeal_window_expires_at = confirmedAt + make_interval(hours => checkouts.appeal_window_hours)`
   - `updated_at = confirmedAt`
3. Append one row to `delivery_status_history` (`delivery_id`, `previous_status`, `'delivered'`, `changed_by_user_id = req.user.id`, `notes`).

### 6.5 Order-Level Aggregation (`T-51` Coordination)

Within the **same database transaction**, after updating the confirmed shipment:

1. Lock the parent `orders` row (`SELECT ... FOR UPDATE`) and inspect all sibling `deliveries` rows for `order_id`.
2. **If at least one sibling shipment is NOT `delivered`:**
   - Leave `orders.order_status` unchanged (`dispatched`).
   - Leave `orders.delivered_at` and `orders.appeal_window_expires_at` as `null`.
   - Do **not** append an `order_status_history` row.
   - Return `order.allShipmentsDelivered = false`.
   - *(Note: If a customer opens an appeal for an already-delivered shipment before all siblings arrive, `T-59` governs appeal eligibility using `deliveries.appeal_window_expires_at`.)*
3. **If ALL shipments belonging to the order have `delivery_status = 'delivered'` (per ERD §9.1 rule 11):**
   - Compute `orderDeliveredAt = MAX(deliveries.delivered_at)`.
   - Compute `orderAppealExpiresAt = MAX(deliveries.appeal_window_expires_at)`.
   - Set `orders.delivered_at = orderDeliveredAt`.
   - Set `orders.appeal_window_expires_at = orderAppealExpiresAt`.
   - If `orders.appeal_status === 'not_eligible'`, update `orders.appeal_status = 'eligible'`.
   - Keep `orders.payout_eligibility_status` unchanged (`'not_eligible'` / `'held'`) — **never** set `'eligible'` here (`T-61` owns payout eligibility after appeal windows elapse).
   - Call **`T-51`'s `transitionOrder(orderId, 'delivered', req.user.id, notes, transactionClient)`** to transition `orders.order_status` from `dispatched` → `delivered` and record the `order_status_history` row (`changed_by_user_id`).
   - Create customer and seller notification outbox rows (`notifications`, delivered by `T-70`) in the same transaction.

> **Edge case — cancelled/failed sibling shipment:** If an order has a `cancelled` or `returned` shipment alongside a `delivered` shipment, do **not** invent partial-order completion semantics here. Leave the parent order un-aggregated until the `T-51`/`T-62` cancellation/refund contract defines the aggregate rule (flagged in §14).

### 6.6 Backend Processing (Transactional — `POST /api/deliveries/:deliveryId/confirm`)

1. Authenticate caller and verify `role === 'customer'` (`T-13`).
2. Validate `deliveryId`, `method`, conditional `otp`, and `notes` (`T-04`).
3. Acquire a client from `src/database/connection.js` and `BEGIN`.
4. Lock `deliveries` row joined to `orders` and `checkouts` (`appeal_window_hours`) with `FOR UPDATE`.
5. If missing, roll back and return `404 Not Found`.
6. Verify `orders.customer_id === authenticatedCustomerId` (`403` otherwise).
7. Verify `orders.payment_status === 'successful'` (`409` otherwise).
8. If `deliveries.delivery_status === 'delivered'`, commit and return idempotent `200 OK`.
9. Verify `deliveries.delivery_status` is `dispatched` or `in_transit` (`409` otherwise).
10. If `method === 'otp'`:
    - Lock the latest unused `delivery_confirmation_otps` row for `(delivery_id, customer_id)` with `FOR UPDATE`.
    - Validate existence, not used, not expired, and `attempt_count < max_attempts`.
    - Verify `otp` hash. On mismatch: increment `attempt_count`, **`COMMIT`**, and return `400 Bad Request`.
    - On match: update `verified_at = confirmedAt`, `used_at = confirmedAt`.
11. Update `deliveries` with `delivered`, `confirmedAt`, `method`, `delivery_confirmed_by_user_id`, and `appeal_window_expires_at`.
12. Insert append-only `delivery_status_history` row.
13. Evaluate all sibling shipments for `order_id` (§6.5); if all are `delivered`, set aggregate timestamps/`appeal_status` and call `T-51` `transitionOrder(...)`.
14. Insert `notifications` outbox row(s) for customer & seller (`T-70`).
15. `COMMIT` and release the client in `finally`.

---

## 7. Possible API Outcomes and Error Responses

| Status | Condition | Safe Response Example |
|---|---|---|
| `200 OK` | Confirmation succeeded, idempotent repeat, or status retrieved | `{ "success": true, "message": "Delivery confirmed.", "data": { ... } }` |
| `201 Created` | Confirmation OTP generated and queued for SMS delivery | `{ "success": true, "message": "Delivery confirmation code issued.", "data": { ... } }` |
| `400 Bad Request` | Invalid ID/method, missing `otp` for `otp` method, `otp` supplied for `in_app` method, unknown/immutable fields, wrong/expired/missing OTP | `{ "success": false, "message": "Invalid or expired confirmation code." }` |
| `401 Unauthorized` | Missing, invalid, or expired JWT | `{ "success": false, "message": "Authentication required." }` |
| `403 Forbidden` | Non-customer role (`seller`, `admin`, `super_admin`, `owner`) attempting confirmation, or another customer's order/delivery | `{ "success": false, "message": "You do not have permission to perform this action." }` |
| `404 Not Found` | Delivery ID does not exist | `{ "success": false, "message": "Resource not found." }` |
| `409 Conflict` | Unpaid order, shipment not in `dispatched`/`in_transit`, OTP requested for already-delivered shipment | `{ "success": false, "message": "Delivery cannot be confirmed in its current state." }` |
| `429 Too Many Requests` | OTP max attempts (`5`) exceeded, or OTP resend cooldown / rate limit exceeded | `{ "success": false, "message": "Too many confirmation attempts. Please request a new code." }` |
| `500 Internal Server Error` | Unexpected server/database error | `{ "success": false, "message": "An unexpected error occurred." }` |

Never reveal whether a phone number exists, never echo back the OTP or `otp_hash`, and never expose SQL, constraint names, or stack traces.

---

## 8. Security Requirements

- Enforce `T-13` authentication and strict `customer` ownership on confirmation and OTP issuance.
- Resolve `customer_id` from `customer_profiles.user_id`; never trust client-supplied IDs.
- Generate OTPs using `crypto.randomInt` (never `Math.random`).
- Store only hashed OTPs in `delivery_confirmation_otps.otp_hash`; compare safely without timing leaks.
- Enforce OTP expiry, single-use (`used_at`), and `max_attempts` (`5`), committing failed-attempt increments so attackers cannot reset counters via rollback.
- Rate-limit OTP issuance and confirmation endpoints per user and delivery (in addition to `T-01` general API limits).
- Never return OTP codes or hashes in HTTP responses or write them to application logs.
- Use `checkouts.appeal_window_hours` (immutable snapshot) rather than live settings so no setting change can shorten or extend an existing order's appeal window.
- Never allow sellers, couriers, Admins, Super Admins, Owners, or background workers to invoke delivery confirmation or auto-confirm delivery.
- Use parameterized SQL exclusively and `FOR UPDATE` row locking to prevent concurrent double-confirmation or OTP replay races.

---

## 9. Database Requirements

All tables below exist in `Database Design (ERD)/db_ design.md` v1.4:

- **`delivery_confirmation_otps`** (§14.5): `otp_id` (PK), `delivery_id` (FK → `deliveries.delivery_id`), `customer_id` (FK → `customer_profiles.customer_id`), `phone_number` (`VARCHAR(20)`), `otp_hash` (`VARCHAR(255)`), `expires_at` (`TIMESTAMPTZ`), `attempt_count` (`DEFAULT 0`), `max_attempts` (`DEFAULT 5`), `verified_at` (`TIMESTAMPTZ NULL`), `used_at` (`TIMESTAMPTZ NULL`), `created_at`.
- **`deliveries`** (§14.1): updates `delivery_status` → `'delivered'`, `delivered_at`, `delivery_confirmation_method`, `delivery_confirmed_by_user_id` (FK → `users.user_id`), `appeal_window_expires_at`, `updated_at`.
- **`delivery_status_history`** (§14.4): append-only row (`delivery_id`, `previous_status`, `'delivered'`, `changed_by_user_id`, `notes`).
- **`checkouts`** (§8.1): read-only `appeal_window_hours` and `appeal_window_setting_version_id`.
- **`orders`** (§9.1): updates `delivered_at`, `appeal_window_expires_at`, `appeal_status` (`'eligible'`), and `order_status` (`'delivered'` via `T-51`) once all shipments are delivered. Never mutates `payout_eligibility_status` to `'eligible'`.
- **`order_status_history`** (§9.4): append-only row written by `T-51`'s `transitionOrder(...)` when parent order reaches `delivered`.
- **`notifications`** (§19.2): transactional outbox rows for OTP SMS and delivery-confirmation notices (`T-70`).

**Pending `T-03` constraint note:** Confirm the `CHECK` constraint list for `deliveries.delivery_confirmation_method` (`'otp'`, `'in_app'`) and recommended lookup index on `delivery_confirmation_otps(delivery_id, customer_id, created_at DESC)`.

---

## 10. Backend File Structure

Follows the `T-04` feature-folder convention inside `delivery/`:

```text
backend/
└── src/
    └── features/
        └── delivery/
            ├── controllers/
            │   └── delivery-confirmation.controller.js
            ├── services/
            │   └── delivery-confirmation.service.js
            ├── validators/
            │   └── delivery-confirmation.validation.js
            ├── models/
            │   └── delivery-confirmation.model.js
            └── routes/
                └── delivery-confirmation.routes.js
```

| File | Responsibility |
|---|---|
| `delivery-confirmation.controller.js` | Parse HTTP input, invoke service, return `T-04` JSON responses |
| `delivery-confirmation.service.js` | Ownership checks, OTP generation/hashing/verification, appeal-window calculation, `T-51` aggregation, outbox notifications |
| `delivery-confirmation.validation.js` | Closed-shape schema validation for `deliveryId`, `method`, `otp`, and `notes` |
| `delivery-confirmation.model.js` | Parameterized SQL with `FOR UPDATE` locking using `src/database/connection.js` |
| `delivery-confirmation.routes.js` | Route definitions with `T-13` auth/role middleware and rate limiting |

---

## 11. Implementation Steps

1. Create `delivery-confirmation.validation.js` enforcing closed shapes and conditional `otp` validation.
2. Create `delivery-confirmation.model.js` for OTP insert/invalidate/lock/increment/consume, delivery update, sibling lookup, and order aggregate update.
3. Create `delivery-confirmation.service.js`:
   - `issueConfirmationOtp(deliveryId, user)`: verify customer ownership, state (`dispatched`/`in_transit`), paid order, cooldown, invalidate previous unused OTPs, hash new OTP, insert row + SMS outbox row.
   - `confirmDelivery(deliveryId, payload, user)`: transactional lock, ownership & state checks, idempotency, OTP verification (committing failed attempt count), set `delivered` + `appeal_window_expires_at` from `checkouts.appeal_window_hours`, append `delivery_status_history`, aggregate parent order via `T-51` when all shipments are delivered, create notification outbox rows.
   - `getConfirmationStatus(deliveryId, user)`: role-scoped read projection with no sensitive OTP fields.
4. Create `delivery-confirmation.controller.js` and `delivery-confirmation.routes.js` and register in the central Express router.
5. Verify no background worker job in `pg-boss` (`T-01`) performs automatic delivery confirmation.

---

## 12. Testing Requirements

Use **Vitest** and **Supertest** against the isolated `T-01` test database:

- `401` on all endpoints when unauthenticated.
- `403` when `seller`, `admin`, `super_admin`, or `owner` calls `POST /api/deliveries/:deliveryId/confirm`.
- `403` when another customer attempts OTP issuance or confirmation.
- `404` for nonexistent `deliveryId`.
- `400` on invalid `method`, missing `otp` when `method = 'otp'`, `otp` provided when `method = 'in_app'`, or immutable fields supplied.
- `409` on unpaid order, `preparing`/`awaiting_pickup`/`picked_up`/`failed`/`returned`/`cancelled` shipment, and OTP request on an already-delivered shipment.
- **OTP happy path:** valid OTP marks shipment `delivered`, stores `verified_at`/`used_at`, records `delivery_confirmation_method = 'otp'` and `delivery_confirmed_by_user_id`, appends `delivery_status_history`, and never returns OTP/hash in response or logs.
- **OTP replay:** reusing a consumed OTP fails (`400`); confirming an already-delivered shipment returns idempotent `200` with unchanged `delivered_at` and no duplicate history.
- **OTP expiry:** expired OTP rejected with `400`.
- **OTP brute force:** wrong OTP returns `400` and **persists** `attempt_count + 1`; 6th attempt after reaching `max_attempts = 5` returns `429`.
- **OTP regeneration:** issuing a new OTP invalidates the old unused OTP.
- **In-app confirmation happy path:** marks shipment `delivered` with `delivery_confirmation_method = 'in_app'`.
- **Appeal deadline snapshot test:** changing live `appeal_window_hours` in `system_setting_versions` after checkout does **not** alter `appeal_window_expires_at` computed for an existing order (uses `checkouts.appeal_window_hours`).
- **Multi-shipment aggregation test:**
  - Confirming shipment 1 of 2 sets shipment 1 `delivered` and its deadline, while `orders.order_status` stays `dispatched` and `orders.delivered_at` / `appeal_window_expires_at` stay `null`.
  - Confirming shipment 2 of 2 transitions `orders.order_status` → `delivered` via `T-51`, appends `order_status_history`, sets `orders.delivered_at = MAX(...)`, `orders.appeal_window_expires_at = MAX(...)`, `orders.appeal_status = 'eligible'`, and leaves `orders.payout_eligibility_status` NOT `'eligible'`.
- **Concurrency test:** simultaneous `POST /confirm` requests for the same shipment produce exactly one `delivery_status_history` row and one `order_status_history` row.
- **Transaction rollback test:** failure in `delivery_status_history` or `T-51` rolls back both `deliveries` and `delivery_confirmation_otps.used_at`.
- **Negative test:** confirm no scheduled worker auto-confirms delivery.

---

## 13. Acceptance Criteria

- [ ] All three endpoints implemented under `backend/src/features/delivery/` following `T-04` and `T-13`.
- [ ] Only the owning customer can confirm delivery; all other roles receive `403`.
- [ ] Both `otp` and `in_app` confirmation work transactionally.
- [ ] OTPs are cryptographically generated, stored hashed only, expire, are single-use, and enforce `max_attempts = 5` with persisted failed attempts.
- [ ] OTP codes and hashes are never returned in responses or logged.
- [ ] `appeal_window_expires_at` is calculated from `checkouts.appeal_window_hours` (never live settings).
- [ ] Single-shipment and multi-shipment aggregation match `db_ design.md` §9.1 rules 11–12 and `T-51` §6 rules 3–4.
- [ ] `orders.payout_eligibility_status` is **not** set to `'eligible'` by `T-53`.
- [ ] Repeated confirmation is an idempotent `200` no-op without duplicate history rows.
- [ ] No auto-confirmation job exists anywhere in the API or worker.
- [ ] Vitest and Supertest tests (including concurrency, expiry, brute-force, and rollback) pass on the isolated test database.

---

## 14. Pending Owner / Configuration Decisions

- **OTP parameters:** exact digit length (proposed `6`), expiry TTL (proposed `15` min), resend cooldown (proposed `60` s), and hash algorithm selection.
- **Partial-cancelled sibling orders:** how `orders.order_status` and `orders.delivered_at` aggregate when an order has a mix of `delivered` and `cancelled`/`returned` shipments (coordinate with `T-51` and `T-62`).
- **`T-03` `CHECK` constraint:** confirm exact string enum `('otp', 'in_app')` for `deliveries.delivery_confirmation_method`.
- **Final baseline alignment:** confirm wording sync between `MASTER_TASK_LIST.md` (`T-53`), `SRS v1.4`, `Scope v1.1`, and the 2026-12-21 ERD approval (§3).
- **SMS provider selection (`T-70`):** required before OTP delivery works outside test doubles.

---

## 15. Dependencies

**Previous / blocking tasks**

| Task ID | Task Name | Relationship |
|---|---|---|
| `T-01` | Backend Project Foundation | Pool, config, worker (`pg-boss` for `T-70`), tests |
| `T-02` | Database Schema and Migrations | `deliveries`, `delivery_confirmation_otps`, `orders`, `checkouts`, history & notification tables |
| `T-03` | Database Constraints and Seed Data | Checks, indexes, `appeal_window_hours` initial seed |
| `T-04` | Shared API Infrastructure | Validation, errors, JSON contract |
| `T-13` | Role and Permission Enforcement | Auth, `customer` role, ownership checks |
| `T-40`–`T-42` | Checkout / Snapshots / Child Orders | Creates `checkouts.appeal_window_hours`, `orders`, `deliveries`, `order_delivery_addresses` |
| `T-45` / `T-47` | Telebirr Adapter / Payment State | Ensures `payment_status = 'successful'` |
| `T-51` | Order State Machine | Provides `transitionOrder(...)` for `dispatched → delivered` |
| `T-52` | Delivery Management | Moves shipments to `dispatched` / `in_transit` |

**Related / downstream tasks**

| Task ID | Task Name | Relationship |
|---|---|---|
| `T-54` | Courier Adapter | Moves partner-courier shipments to `dispatched`/`in_transit` (never `delivered`) |
| `T-57` | Delivery Tracking | Consumes confirmation status and triggers customer confirmation UI |
| `T-59` | Customer Appeal Submission | Enforces appeal window using `appeal_window_expires_at` |
| `T-61` | Payout Eligibility Worker | Waits until all shipments are confirmed and all appeal windows elapse |
| `T-70` | Notification Service | Delivers OTP SMS and delivery confirmation notifications from outbox |

---

## 16. Out of Scope

- Shipment metadata edits and non-`delivered` status transitions (`T-52`).
- External courier status sync (`T-54`).
- Automatic delivery confirmation after any timeout (explicitly prohibited).
- Customer appeal creation and evidence upload (`T-59`).
- Appeal resolution and refunds (`T-60`, `T-62`).
- Seller payout eligibility evaluation or release (`T-61`, `T-62`).
- SMS provider credentials and delivery worker implementation (`T-70`).
- Frontend tracking and confirmation UI (`T-57`).

---

## 17. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-53-delivery-confirmation

# Make your changes
git add .
git commit -m "[T-53] Implement delivery confirmation"

git push origin feature/T-53-delivery-confirmation
```

Create a Pull Request from `feature/T-53-delivery-confirmation` into `main`.

---

## 18. Completion and Approval

**Task ID:** `T-53`  
**Task Name:** Delivery Confirmation  
**Milestone:** 8 — Order Management and Delivery  
**Version:** 1.0

**Planning Status:** Finalized planning specification — Proposed (pending §14 items and `SRS v1.4` / `Scope v1.1`).  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-40`–`T-42`, `T-45`, `T-47`, `T-51`, and `T-52` are implemented and test-ready (`T-70` for live SMS OTP delivery).

---

**Important:** `T-53` is the sole authority for marking a shipment `delivered`, recording `delivered_at`, and starting each shipment's snapshotted appeal window. Delivery confirmation is strictly manual by the owning customer (OTP or in-app) — never automatic and never seller-confirmed.
