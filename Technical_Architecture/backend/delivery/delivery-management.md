# Task: Delivery Management

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 8 — Order Management and Delivery  
**Task ID:** T-52  
**Task Name:** Delivery Management  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/delivery/delivery-management.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-52` |
| Task Name | Delivery Management |
| Milestone | 8 — Order Management and Delivery |
| Layer | Backend (API & Service) |
| Folder | `backend/src/features/delivery/` |
| Primary Tables | `deliveries`, `delivery_items`, `courier_providers`, `delivery_status_history` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-40`–`T-42`, `T-45`, `T-47`, and `T-51` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §14.1–14.4; no new tables/columns added) |

---

## 2. Objective

Implement shipment-level delivery management supporting multiple **seller-managed**, **platform-coordinated**, and **partner-courier** shipments per seller-specific order.

Each shipment must maintain its own:

- delivery model, delivery method, courier/transport reference, and tracking reference;
- lifecycle status and append-only `delivery_status_history`;
- immutable fee-rule version snapshot, fee type, calculated fee, and currency (locked before payment by `T-40`/`T-41`/`T-42`);
- immutable assigned order-item quantities (`delivery_items`);
- customer confirmation fields (`delivered_at`, `delivery_confirmation_method`, `delivery_confirmed_by_user_id`, `appeal_window_expires_at`) — **populated strictly by `T-53`**, never by `T-52`.

---

## 3. API Endpoints

| # | Method | Path | Access | Allowed Roles / Permissions |
|---|---|---|---|---|
| 3.1 | `GET` | `/api/orders/:orderId/deliveries` | Authenticated | Owning `customer`, owning `seller`, `admin`/`super_admin` with `manage_deliveries`, read-only `owner` |
| 3.2 | `GET` | `/api/deliveries/:deliveryId` | Authenticated | Owning `customer`, owning `seller`, `admin`/`super_admin` with `manage_deliveries`, read-only `owner` |
| 3.3 | `PATCH` | `/api/deliveries/:deliveryId` | Authenticated | Owning `seller` (`seller_managed` / seller handover metadata) or `admin`/`super_admin` with `manage_deliveries` (`platform_coordinated` / staff support). `owner` denied (`403`). |
| 3.4 | `PATCH` | `/api/deliveries/:deliveryId/status` | Authenticated | Owning `seller` (`seller_managed`), `admin`/`super_admin` with `manage_deliveries` (`platform_coordinated` / staff override). `owner` and `customer` denied (`403`). **`delivered` is never allowed here (`T-53` only).** |
| 3.5 | `GET` | `/api/deliveries/:deliveryId/history` | Authenticated | Owning `customer`, owning `seller`, `admin`/`super_admin` with `manage_deliveries`, read-only `owner` |
| 3.6 | `GET` | `/api/courier-providers` | Authenticated | `seller`, `admin`/`super_admin` with `manage_deliveries`, read-only `owner` |

All endpoints use `T-13` authentication and authorization middleware, `T-04` JSON response/error conventions, and the shared PostgreSQL pool (`src/database/connection.js`).

> **Note on `T-03` default-deny:** `T-03` seeds the `manage_deliveries` permission definition without default role grants. Admin/Super Admin access requires an active explicit grant until an approved role-grant matrix exists.

---

## 4. Request and Response Contracts

### 4.1 List Shipments for an Order

**Endpoint:** `GET /api/orders/:orderId/deliveries`  
**Content-Type:** `application/json`  
**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `orderId` | Integer | Yes | Positive integer seller-specific order ID (`orders.order_id`). |

**Request body:** None.

**Success Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "orderId": 12,
    "deliveries": [
      {
        "deliveryId": 31,
        "orderId": 12,
        "sellerId": 10,
        "deliveryFeeType": "fixed",
        "deliveryFee": "80.00",
        "deliveryFeeRuleVersionId": 4,
        "currency": "ETB",
        "deliveryModel": "seller_managed",
        "deliveryMethod": "direct_delivery",
        "courierProvider": null,
        "transportProvider": null,
        "trackingReference": "TRK-20260104-0031",
        "deliveryStatus": "preparing",
        "dispatchedAt": null,
        "deliveredAt": null,
        "deliveryConfirmationMethod": null,
        "appealWindowExpiresAt": null,
        "items": [
          {
            "deliveryItemId": 44,
            "orderItemId": 55,
            "quantity": 2
          }
        ],
        "createdAt": "2026-01-03T00:00:00Z",
        "updatedAt": "2026-01-03T00:00:00Z"
      }
    ]
  }
}
```

Results are ordered by `created_at ASC, delivery_id ASC`.

---

### 4.2 Get Single Shipment Detail

**Endpoint:** `GET /api/deliveries/:deliveryId`  
**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `deliveryId` | Integer | Yes | Positive integer shipment ID (`deliveries.delivery_id`). |

**Request body:** None.

**Success Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "delivery": {
      "deliveryId": 31,
      "orderId": 12,
      "sellerId": 10,
      "deliveryFeeType": "fixed",
      "deliveryFee": "80.00",
      "deliveryFeeRuleVersionId": 4,
      "currency": "ETB",
      "deliveryModel": "partner_courier",
      "deliveryMethod": "courier_delivery",
      "courierProvider": {
        "courierProviderId": 2,
        "providerName": "Abyssinia Express"
      },
      "transportProvider": null,
      "trackingReference": "ABX-998877",
      "deliveryStatus": "dispatched",
      "dispatchedAt": "2026-01-04T09:15:00Z",
      "deliveredAt": null,
      "deliveryConfirmationMethod": null,
      "appealWindowExpiresAt": null,
      "deliveryNotes": "Left at courier hub.",
      "createdAt": "2026-01-03T00:00:00Z",
      "updatedAt": "2026-01-04T09:15:00Z"
    },
    "items": [
      {
        "deliveryItemId": 44,
        "orderItemId": 55,
        "quantity": 2
      }
    ]
  }
}
```

Do **not** expose `delivery_confirmation_otps`, raw courier API secrets, or internal escrow/payout fields.

---

### 4.3 Update Shipment Metadata

**Endpoint:** `PATCH /api/deliveries/:deliveryId`  
**Content-Type:** `application/json`  
**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `deliveryId` | Integer | Yes | Positive integer shipment ID. |

**Request body (closed shape — unknown/immutable fields rejected with `400`):**

```json
{
  "deliveryModel": "partner_courier",
  "deliveryMethod": "courier_delivery",
  "courierProviderId": 2,
  "transportProvider": null,
  "trackingReference": "ABX-998877",
  "deliveryNotes": "Packed in moisture-safe wrapping."
}
```

**Field requirements (at least one field required):**

| Field | Type | Required | Constraints |
|---|---|---|---|
| `deliveryModel` | String | No | One of `seller_managed`, `platform_coordinated`, `partner_courier`. |
| `deliveryMethod` | String \| null | No | One of `direct_delivery`, `transport_service`, `courier_delivery` (or `null`). |
| `courierProviderId` | Integer \| null | No | Required and must reference an `active` row in `courier_providers` when effective `deliveryModel === 'partner_courier'`. |
| `transportProvider` | String \| null | No | Trimmed, max 150 chars (`VARCHAR(150)`). |
| `trackingReference` | String \| null | No | Trimmed, max 150 chars (`VARCHAR(150)`). |
| `deliveryNotes` | String \| null | No | Max 2000 chars. |

Explicitly **rejected with `400 Bad Request`** if supplied: `deliveryFee`, `deliveryFeeType`, `deliveryFeeRuleVersionId`, `currency`, `orderId`, `sellerId`, `items`, `deliveryStatus`, `dispatchedAt`, `deliveredAt`, `deliveryConfirmationMethod`, `deliveryConfirmedByUserId`, `appealWindowExpiresAt`.

**Success Response:** `200 OK`

```json
{
  "success": true,
  "message": "Delivery details updated.",
  "data": {
    "delivery": {
      "deliveryId": 31,
      "orderId": 12,
      "deliveryModel": "partner_courier",
      "deliveryMethod": "courier_delivery",
      "courierProviderId": 2,
      "transportProvider": null,
      "trackingReference": "ABX-998877",
      "deliveryStatus": "preparing",
      "deliveryNotes": "Packed in moisture-safe wrapping.",
      "updatedAt": "2026-01-04T08:30:00Z"
    }
  }
}
```

---

### 4.4 Update Shipment Status

**Endpoint:** `PATCH /api/deliveries/:deliveryId/status`  
**Content-Type:** `application/json`  
**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `deliveryId` | Integer | Yes | Positive integer shipment ID. |

**Request body (closed shape):**

```json
{
  "deliveryStatus": "dispatched",
  "notes": "Handed over to Abyssinia Express."
}
```

**Field requirements:**

| Field | Type | Required | Constraints |
|---|---|---|---|
| `deliveryStatus` | String | Yes | Must be in the ERD enum: `preparing`, `awaiting_pickup`, `picked_up`, `dispatched`, `in_transit`, `failed`, `returned`, `cancelled`. Supplying `delivered` is **forbidden (`403`)** — only `T-53` customer confirmation may set `delivered`. |
| `notes` | String \| null | No | Optional explanation saved to `delivery_status_history.notes`; max 2000 chars. |

**Success Response:** `200 OK`

```json
{
  "success": true,
  "message": "Delivery status updated.",
  "data": {
    "delivery": {
      "deliveryId": 31,
      "orderId": 12,
      "previousStatus": "picked_up",
      "deliveryStatus": "dispatched",
      "dispatchedAt": "2026-01-04T09:15:00Z",
      "updatedAt": "2026-01-04T09:15:00Z"
    }
  }
}
```

---

### 4.5 Get Shipment Status History

**Endpoint:** `GET /api/deliveries/:deliveryId/history`  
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
    "history": [
      {
        "deliveryHistoryId": 101,
        "previousStatus": "preparing",
        "newStatus": "awaiting_pickup",
        "changedByUserId": 7,
        "notes": "Ready for pickup.",
        "createdAt": "2026-01-04T08:40:00Z"
      },
      {
        "deliveryHistoryId": 102,
        "previousStatus": "awaiting_pickup",
        "newStatus": "dispatched",
        "changedByUserId": 7,
        "notes": "Handed over to courier.",
        "createdAt": "2026-01-04T09:15:00Z"
      }
    ]
  }
}
```

Ordered by `created_at ASC, delivery_history_id ASC`.

---

### 4.6 List Courier Providers

**Endpoint:** `GET /api/courier-providers`  
**Query parameters:**

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `status` | String | No | `active` | One of `active`, `inactive`, `suspended`. Non-staff callers (`seller`) may query `active` only (`403` for other statuses). |

**Success Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "courierProviders": [
      {
        "courierProviderId": 2,
        "providerName": "Abyssinia Express",
        "providerStatus": "active"
      }
    ]
  }
}
```

Do not expose `contact_phone` / `contact_email` to sellers unless specifically approved for operational dispatch; return those fields only to authorized platform staff (`manage_deliveries`) or read-only `owner`.

---

## 5. Validation and Business Rules

### 5.1 Immutability & Pre-Payment Lock

1. Shipment contents (`delivery_items`), `delivery_fee_type`, `delivery_fee`, `delivery_fee_rule_version_id`, and `currency` are locked before payment (`T-40`/`T-41`/`T-42`).
2. `T-52` must **never** alter `delivery_fee`, `delivery_fee_type`, `delivery_fee_rule_version_id`, `currency`, or `delivery_items` quantities on a shipment.
3. If a paid shipment cannot be fulfilled as planned, do **not** silently alter or split it; follow the cancellation/refund workflow (`T-62`).
4. Cross-row invariant (enforced at creation in `T-41`/`T-42` and verified read-only here): every `delivery_items` row must belong to the same `orders.order_id` as its `deliveries` row, and summed quantities across shipments for an `order_item_id` must not exceed `order_items.quantity`.

### 5.2 Delivery Model Authorization & Courier Rules

1. `seller_managed`: controlled by the **owning seller** (resolved via `seller_profiles.user_id`; never accept `sellerId` from the client).
2. `platform_coordinated`: controlled by authorized staff holding `manage_deliveries`.
3. `partner_courier`: requires a non-null `courier_provider_id` referencing a `courier_providers` row with `provider_status = 'active'`. External status synchronization is owned by **`T-54`**.
4. **Owner accounts** have **read-only** access to all delivery endpoints; every write (`PATCH`) returns `403 Forbidden`.
5. **Metadata edits** (`PATCH /api/deliveries/:deliveryId`) are rejected with `409 Conflict` once `delivery_status` is `delivered`, `returned`, or `cancelled`.
6. Switching `delivery_model` from `partner_courier` to `seller_managed` or `platform_coordinated` clears `courier_provider_id` only if explicitly set to `null` (otherwise reject conflicting state with `400 Bad Request`).

### 5.3 Proposed Shipment Status Transition Matrix

> **Baseline note:** The ERD (`db_ design.md` §14.1) defines the nine allowed `delivery_status` values without prescribing an exact transition matrix. The matrix below is **proposed (pending Owner confirmation)** and follows the `T-50`/`T-51` lifecycle rules.

| From | Allowed To | Allowed Actor (`T-52`) | Notes |
|---|---|---|---|
| `preparing` | `awaiting_pickup`, `picked_up`, `dispatched`, `cancelled` | Owning seller (`seller_managed`) / Staff (`manage_deliveries`) | `cancelled` only before dispatch and subject to cancellation/refund rules (`T-62`) |
| `awaiting_pickup` | `picked_up`, `dispatched`, `cancelled` | Owning seller / Staff | |
| `picked_up` | `dispatched`, `failed`, `cancelled` | Owning seller / Staff | |
| `dispatched` | `in_transit`, `failed`, `returned` | Owning seller / Staff (or `T-54` courier sync) | Sets `dispatched_at = NOW()` on first transition to `dispatched` |
| `in_transit` | `failed`, `returned` | Owning seller / Staff (or `T-54` courier sync) | |
| `failed` | `awaiting_pickup`, `dispatched`, `returned`, `cancelled` | Owning seller / Staff | Re-attempt or terminal return/cancellation |
| `returned` | *(terminal)* | — | Reject further transitions with `409` |
| `cancelled` | *(terminal)* | — | Reject further transitions with `409` |
| `delivered` | *(terminal for `T-52`)* | — | Set **only by `T-53`** via customer OTP/in-app confirmation; `T-52` rejects all changes with `409` |

**Mandatory rules:**

- **Never auto-confirm delivery** and **never allow `T-52` (seller, courier, or Admin) to set `delivery_status = 'delivered'`** — reject with `403 Forbidden`.
- Only `T-53` writes `delivered_at`, `delivery_confirmation_method`, `delivery_confirmed_by_user_id`, and `appeal_window_expires_at`.
- **Idempotency:** repeating the current status is a no-op (returns `200 OK` without updating `updated_at` or inserting a duplicate `delivery_status_history` row).
- **Order precondition for `T-50`/`T-51`:** moving a shipment to `dispatched` requires the parent order's `payment_status = 'successful'` (and `order_status` in `confirmed`/`processing`/`dispatched`). Reject dispatch on an unpaid order with `409 Conflict`.
- **No silent parent mutation:** `T-52` updates `deliveries` and `delivery_status_history` only; parent `orders.order_status` transitions go through `T-50`/`T-51` (`dispatched` precondition) and `T-53` (aggregate `delivered` once every shipment is customer-confirmed).
- **Status vs. Conflict HTTP codes (aligned with `T-50`/`T-51`):**
  - Unknown/malformed status string → `400 Bad Request`.
  - Attempt to set `delivered` through `T-52` → `403 Forbidden`.
  - Valid status string that is disallowed from the current status → `409 Conflict`.

### 5.4 Backend Processing (Transactional)

For `PATCH /api/deliveries/:deliveryId/status`:

1. Authenticate caller and check role/permission (`T-13`).
2. Validate `deliveryId`, `deliveryStatus`, and `notes` (`T-04`).
3. Reject `deliveryStatus === 'delivered'` immediately with `403 Forbidden`.
4. Acquire a client from `src/database/connection.js` and `BEGIN`.
5. Lock the target `deliveries` row (`SELECT ... FOR UPDATE`) joined to `orders` (`payment_status`, `order_status`).
6. If missing, roll back and return `404 Not Found`.
7. Verify ownership / `delivery_model` authorization (`403 Forbidden` on mismatch or `owner` role).
8. Verify idempotency (same status → commit no-op and return `200 OK`).
9. Validate the transition against §5.3 (`409 Conflict` if invalid or if `→ dispatched` on an unpaid order).
10. Update `deliveries.delivery_status`, `dispatched_at` (when transitioning to `dispatched` and `dispatched_at IS NULL`), and `updated_at = NOW()`.
11. Insert one append-only row into `delivery_status_history` (`delivery_id`, `previous_status`, `new_status`, `changed_by_user_id`, `notes`).
12. Create notification outbox record if configured (`T-70` — same transaction, per ERD §25.2).
13. `COMMIT` and release the client in `finally`.

---

## 6. Possible API Outcomes and Error Responses

| Status | Condition | Safe Response Example |
|---|---|---|
| `200 OK` | Read, update, status transition, or idempotent no-op succeeded | `{ "success": true, "data": { ... } }` |
| `400 Bad Request` | Invalid ID, unknown status, empty patch body, unknown/immutable field supplied, missing `courierProviderId` for `partner_courier`, inactive/nonexistent courier provider | `{ "success": false, "message": "Validation failed.", "errors": [ { "field": "courierProviderId", "message": "An active courier provider is required for partner_courier deliveries." } ] }` |
| `401 Unauthorized` | Missing, invalid, or expired JWT | `{ "success": false, "message": "Authentication required." }` |
| `403 Forbidden` | Cross-seller/cross-customer access, missing `manage_deliveries` permission, `owner` write attempt, non-owner seller editing `platform_coordinated`, attempting to set `delivery_status = 'delivered'` | `{ "success": false, "message": "You do not have permission to perform this action." }` |
| `404 Not Found` | Order or delivery ID does not exist | `{ "success": false, "message": "Resource not found." }` |
| `409 Conflict` | Invalid status transition, editing metadata on terminal shipment (`delivered`/`returned`/`cancelled`), dispatching an unpaid order | `{ "success": false, "message": "This delivery status transition is not allowed from the current state." }` |
| `500 Internal Server Error` | Unexpected server/database error | `{ "success": false, "message": "An unexpected error occurred." }` |

Never expose SQL text, constraint names, stack traces, OTP hashes, courier credentials, or internal financial fields.

---

## 7. Security Requirements

- Enforce `T-13` authentication and RBAC on every route; never rely on frontend checks.
- Resolve seller identity from `seller_profiles.user_id` and customer identity from `customer_profiles.user_id`; never trust client-supplied `sellerId` or `customerId`.
- Enforce strict cross-seller and cross-customer isolation (`403 Forbidden` on existing resources owned by another user; `404 Not Found` when missing).
- Enforce Owner **read-only** operational scope on all mutation endpoints.
- Block any attempt to mark a shipment `delivered` or set confirmation timestamps outside `T-53`.
- Reject immutable fee/item fields in `PATCH` payloads so post-payment amounts cannot be tampered with.
- Use parameterized SQL exclusively and never construct dynamic SQL from request input.
- Never log or return `delivery_confirmation_otps`, courier API secrets, or full customer PII beyond authorized dispatch needs.
- Record every status change in append-only `delivery_status_history` with `changed_by_user_id`.

---

## 8. Database Requirements

All tables below are defined in `Database Design (ERD)/db_ design.md` v1.4 (§14.1–14.4) and managed by `T-02`/`T-03`:

- **`deliveries`:** `delivery_id` (PK), `order_id` (FK → `orders.order_id`), `seller_id` (FK → `seller_profiles.seller_id`), `delivery_fee_type` (`'free'` \| `'fixed'`), `delivery_fee` (`NUMERIC(12,2) >= 0`), `delivery_fee_rule_version_id` (FK → `system_setting_versions`), `currency` (default `'ETB'`), `delivery_model`, `delivery_method`, `courier_provider_id` (FK → `courier_providers.courier_provider_id`, nullable), `transport_provider`, `tracking_reference`, `delivery_status`, `dispatched_at`, `delivered_at`, `delivery_confirmation_method`, `delivery_confirmed_by_user_id` (FK → `users.user_id`, nullable), `appeal_window_expires_at`, `delivery_notes`, `created_at`, `updated_at`.
- **`delivery_items` (read-only in `T-52`):** `delivery_item_id` (PK), `delivery_id` (FK → `deliveries.delivery_id`), `order_item_id` (FK → `order_items.order_item_id`), `quantity` (`> 0`), `created_at`. Unique `(delivery_id, order_item_id)`.
- **`courier_providers` (read-only in `T-52`):** `courier_provider_id` (PK), `provider_name` (UNIQUE), `contact_phone`, `contact_email`, `provider_status` (`active`, `inactive`, `suspended`), `created_at`, `updated_at`.
- **`delivery_status_history` (append-only):** `delivery_history_id` (PK), `delivery_id` (FK → `deliveries.delivery_id`), `previous_status`, `new_status`, `changed_by_user_id` (FK → `users.user_id`, nullable), `notes`, `created_at`.

**Key constraints (`T-03`):**

- `CHECK ((delivery_fee_type = 'free' AND delivery_fee = 0) OR (delivery_fee_type = 'fixed' AND delivery_fee > 0))`
- Allowed `delivery_model`: `seller_managed`, `platform_coordinated`, `partner_courier`.
- Allowed `delivery_method`: `direct_delivery`, `transport_service`, `courier_delivery`.
- Allowed `delivery_status`: `preparing`, `awaiting_pickup`, `picked_up`, `dispatched`, `in_transit`, `delivered`, `failed`, `returned`, `cancelled`.
- `partner_courier` must reference an `active` `courier_providers` row.
- Indexes: `deliveries(order_id)`, `deliveries(seller_id, delivery_status)`, `delivery_items(delivery_id)`, `delivery_items(order_item_id)`, `delivery_status_history(delivery_id, created_at)`.

**Operations:**

- `T-52` does **not** insert or delete `deliveries` or `delivery_items` (those are created atomically in `T-40`/`T-42`/`T-41`).
- `T-52` updates mutable metadata and `delivery_status` (plus `dispatched_at`, `updated_at`) on `deliveries` and appends rows to `delivery_status_history` inside one transaction.

---

## 9. Backend File Structure

Follows the `T-04` feature-folder convention:

```text
backend/
└── src/
    └── features/
        └── delivery/
            ├── controllers/
            │   └── delivery.controller.js
            ├── services/
            │   └── delivery.service.js
            ├── validators/
            │   └── delivery.validation.js
            ├── models/
            │   └── delivery.model.js
            ├── utils/
            │   └── delivery-transition-rules.js
            └── routes/
                └── delivery.routes.js
```

| File | Responsibility |
|---|---|
| `delivery.controller.js` | Parse HTTP input, invoke service, return `T-04` JSON responses |
| `delivery.service.js` | Ownership checks, model authorization, courier checks, transactional updates + history |
| `delivery.validation.js` | Closed-shape schema validation for params, query, and patch payloads |
| `delivery.model.js` | Parameterized SQL using `src/database/connection.js` |
| `delivery-transition-rules.js` | Allowed shipment status transitions and role guard rules |
| `delivery.routes.js` | Route definitions with `T-13` auth/RBAC middleware |

---

## 10. Implementation Steps

1. Create `delivery-transition-rules.js` implementing the transition matrix in §5.3 (explicitly blocking `delivered`).
2. Create `delivery.validation.js` with closed-shape validators rejecting unknown and immutable fields.
3. Create `delivery.model.js` with parameterized queries for `deliveries`, `delivery_items`, `delivery_status_history`, and `courier_providers` (including `FOR UPDATE` locking).
4. Create `delivery.service.js` enforcing:
   - seller/customer ownership and `manage_deliveries` permission checks;
   - Owner read-only enforcement;
   - `partner_courier` active provider validation;
   - unpaid-order dispatch block;
   - transactional update + `delivery_status_history` append + idempotent no-op handling.
5. Create `delivery.controller.js` and `delivery.routes.js` mounted under `/api` using `T-04` async/error handlers.
6. Register `delivery.routes.js` in the central Express router.
7. Confirm `T-50` (`order-fulfillment.service.js`) queries `deliveries` to verify ≥1 row has `delivery_status = 'dispatched'` before transitioning the order to `dispatched`.

---

## 11. Testing Requirements

Use **Vitest** and **Supertest** against the isolated `T-01` test database:

- `401` on all endpoints when unauthenticated.
- `403` cross-seller access to another seller's order/delivery list, detail, history, update, and status endpoints.
- `403` cross-customer access to another customer's order deliveries.
- `403` when `owner` attempts `PATCH /api/deliveries/:deliveryId` or `PATCH /api/deliveries/:deliveryId/status`; `200` on `GET` endpoints.
- `403` when a seller attempts to modify a `platform_coordinated` delivery or an unauthorized Admin lacks `manage_deliveries`.
- `403` when any role (`seller`, `admin`, `super_admin`, `customer`) attempts to set `deliveryStatus: "delivered"` via `T-52`.
- `404` on nonexistent `orderId` or `deliveryId`.
- `400` on unknown status string, empty body, malformed IDs, or attempting to supply immutable fields (`deliveryFee`, `deliveryFeeType`, `deliveryFeeRuleVersionId`, `currency`, `items`, `deliveredAt`).
- `400` when `deliveryModel = 'partner_courier'` lacks `courierProviderId` or references an `inactive`/`suspended`/missing provider.
- `409` on invalid status transitions, editing a terminal shipment, or dispatching an unpaid order (`payment_status !== 'successful'`).
- Multi-shipment order returns all shipments with accurate per-shipment `delivery_items`, fee snapshot, and ordering.
- `dispatched_at` set once on transition to `dispatched` and preserved on subsequent transitions/retries.
- Idempotent repeated status returns `200` without duplicating `delivery_status_history` rows or changing `updated_at`.
- Transaction rollback test: simulated failure on `delivery_status_history` insert rolls back the `deliveries` update.
- `GET /api/courier-providers` hides contact phone/email from sellers and blocks non-`active` filters for sellers (`403`).
- SQL injection & sanitized error inspection (no SQL, constraint names, OTP hashes, or stack traces).
- Integration check verifying `T-50` rejects `processing → dispatched` until ≥1 shipment is `dispatched` in `deliveries`.

---

## 12. Acceptance Criteria

- [ ] All six endpoints implemented under `backend/src/features/delivery/` using `T-04` and `T-13` conventions.
- [ ] Multiple shipments per seller order are returned with immutable `delivery_items` and fee-rule snapshots.
- [ ] `seller_managed`, `platform_coordinated`, and `partner_courier` authorization rules are enforced server-side.
- [ ] `partner_courier` rejects missing, nonexistent, or non-active `courier_provider_id`.
- [ ] Immutable fee/item/confirmation fields cannot be modified via `T-52`.
- [ ] Setting `delivery_status = 'delivered'` via `T-52` is always rejected with `403`.
- [ ] Invalid transitions return `409`; unknown/malformed status values return `400`; repeated current status is an idempotent `200` no-op.
- [ ] Dispatching an unpaid order is rejected with `409`.
- [ ] Every status change appends one `delivery_status_history` row (`changed_by_user_id`) inside the same transaction.
- [ ] `T-50`'s `processing → dispatched` precondition is satisfied by a `dispatched` shipment in `deliveries`.
- [ ] Owner accounts are strictly read-only on all `T-52` routes.
- [ ] All SQL is parameterized and all error responses are sanitized.
- [ ] Vitest and Supertest tests pass on the isolated test database.

---

## 13. Dependencies

**Previous / blocking tasks**

| Task ID | Task Name | Relationship |
|---|---|---|
| `T-01` | Backend Project Foundation | Pool, config, logging, test harness |
| `T-02` | Database Schema and Migrations | `deliveries`, `delivery_items`, `courier_providers`, `delivery_status_history` |
| `T-03` | Database Constraints and Seed Data | Checks, indexes, `manage_deliveries` permission seed |
| `T-04` | Shared API Infrastructure | Validation, error handling, JSON response contract |
| `T-13` | Role and Permission Enforcement | Auth, RBAC, `manage_deliveries`, ownership guards |
| `T-40` | Multi-Seller Checkout | Creates checkout transaction |
| `T-41` | Checkout Snapshot Persistence | Inserts immutable `delivery_items` and fee snapshots |
| `T-42` | Seller Child-Order Creation | Inserts initial `orders` and `deliveries` (`preparing`) |
| `T-45` / `T-47` | Telebirr Adapter / Payment State | Sets `payment_status = 'successful'` required before dispatch |
| `T-51` | Order State Machine | Coordinates order-level vs. shipment-level states |

**Related / downstream tasks**

| Task ID | Task Name | Relationship |
|---|---|---|
| `T-50` | Seller Order Fulfillment | Reads `deliveries.delivery_status = 'dispatched'` before transitioning order to `dispatched` |
| `T-53` | Delivery Confirmation | Owns OTP/in-app customer confirmation, `delivered`, `delivered_at`, and `appeal_window_expires_at` |
| `T-54` | Courier Adapter | Syncs external courier statuses into `deliveries` / `delivery_status_history` |
| `T-56` | Seller Fulfillment Interface | Consumes seller shipment endpoints |
| `T-57` | Delivery Tracking | Consumes customer shipment & history endpoints |
| `T-62` | Payout and Refund Ledger | Handles unfulfillable-shipment cancellation/refund workflow |
| `T-70` | Notification Service | Delivers outbox notifications for shipment status updates |

---

## 14. Out of Scope

- Creating or deleting shipments / reassigning `delivery_items` after checkout creation (`T-40`/`T-41`/`T-42`).
- Changing delivery-fee calculation rules or recalculating shipment fees (`T-82` / `T-41`).
- Customer OTP generation/verification, in-app confirmation, setting `delivered` / `delivered_at` / `appeal_window_expires_at`, or auto-confirmation (`T-53`).
- External courier API integration, webhooks, and retry queues (`T-54`).
- Order-level state transitions (`T-50`/`T-51`).
- Refunds, cancellation financial entries, appeals, or payout release (`T-58`–`T-62`).
- Real-time GPS telemetry (Future Scope in `MASTER_TASK_LIST.md`).
- Admin CRUD for creating/suspending `courier_providers`.
- Frontend screens (`T-56`, `T-57`).

---

## 15. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-52-delivery-management

# Make your changes
git add .
git commit -m "[T-52] Implement delivery management"

git push origin feature/T-52-delivery-management
```

Create a Pull Request from `feature/T-52-delivery-management` into `main`.

---

## 16. Completion and Approval

**Task ID:** `T-52`  
**Task Name:** Delivery Management  
**Milestone:** 8 — Order Management and Delivery  
**Version:** 1.0

**Planning Status:** Finalized planning specification — Proposed (pending Owner confirmation of §5.3 transition matrix and `SRS v1.4` / `Scope v1.1`).  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-40`–`T-42`, `T-45`, `T-47`, and `T-51` are implemented and test-ready.

---

**Important:** `T-52` manages shipment metadata and non-delivery status transitions for `seller_managed`, `platform_coordinated`, and `partner_courier` shipments. Fee snapshots and assigned `delivery_items` are immutable after checkout creation. Only `T-53` may mark a shipment `delivered` or set `delivered_at` after manual customer confirmation.
