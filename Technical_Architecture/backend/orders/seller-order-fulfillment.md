# Task: Seller Order Fulfillment

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 8 — Order Management and Delivery  
**Task ID:** T-50  
**Task Name:** Seller Order Fulfillment  
**Version:** 1.3  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/orders/seller-order-fulfillment.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement owner-scoped seller order access and approved fulfillment state transitions without cross-seller access.

The API must:

- list a seller's orders with pagination;
- return a single seller order with immutable line-item snapshots;
- allow seller-initiated fulfillment status transitions;
- enforce seller ownership;
- avoid cross-seller access and data leakage;
- delegate transition validation and `order_status_history` writes to the order state machine (`T-51`).

---

## 2. API Documentation

### 2.1 List Seller Orders

**Endpoint:** `GET /api/seller/orders`

**Authentication:** Required

**Role:** `seller`

**Query parameters**

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| page | Integer | No | 1 | Positive page number |
| limit | Integer | No | 20 | Page size from 1 to 100 |
| status | String | No | All | One approved order status |

Approved status filter values:

`pending_payment`, `confirmed`, `processing`, `dispatched`, `delivered`, `cancelled`, `disputed`, `completed`.

**Request body:** None.

**Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "orders": [
      {
        "orderId": 12,
        "orderNumber": "ORD-20260103-000012",
        "checkoutId": 41,
        "status": "confirmed",
        "paymentStatus": "successful",
        "subtotal": "2200.00",
        "deliveryTotal": "200.00",
        "totalAmount": "2400.00",
        "currency": "ETB",
        "placedAt": "2026-01-03T00:00:00Z"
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

The list query must be scoped by the authenticated seller's profile, must never accept a seller ID as a query, body or route parameter, and must order results by `placed_at DESC`, then `order_id DESC`.

---

### 2.2 Get Seller Order Detail

**Endpoint:** `GET /api/seller/orders/:orderId`

**Authentication:** Required

**Role:** `seller`

**Path parameters**

| Parameter | Type | Required | Description |
|---|---|---|---|
| orderId | Integer | Yes | Seller-specific order ID. |

**Request body:** None.

**Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "order": {
      "orderId": 12,
      "orderNumber": "ORD-20260103-000012",
      "checkoutId": 41,
      "status": "confirmed",
      "paymentStatus": "successful",
      "subtotal": "2200.00",
      "deliveryTotal": "200.00",
      "totalAmount": "2400.00",
      "currency": "ETB",
      "placedAt": "2026-01-03T00:00:00Z",
      "confirmedAt": "2026-01-03T00:05:12Z"
    },
    "orderItems": [
      {
        "orderItemId": 55,
        "productName": "Handwoven Basket",
        "variantDetails": {
          "sku": "HWB-001",
          "name": "Medium"
        },
        "quantity": 2,
        "unitPrice": "1100.00",
        "discountedMerchandiseAmount": "2200.00",
        "calculatedDeliveryFee": "200.00",
        "lineSubtotal": "2200.00",
        "currency": "ETB"
      }
    ],
    "deliveryAddress": {
      "recipientName": "Abebe Kebede",
      "recipientPhone": "+251912345678",
      "region": "Addis Ababa",
      "city": "Addis Ababa",
      "subCityOrZone": "Bole",
      "woreda": "03",
      "houseNumber": "123"
    }
  }
}
```

The `orderItems` array contains immutable line-item snapshots captured at checkout time. The `deliveryAddress` is the delivery address snapshot. No child orders are returned in the single-seller view.

---

### 2.3 Update Fulfillment Status

**Endpoint:** `PATCH /api/seller/orders/:orderId/fulfillment`

**Authentication:** Required

**Role:** `seller`

**Path parameters**

| Parameter | Type | Required | Description |
|---|---|---|---|
| orderId | Integer | Yes | Seller-specific order ID. |

**Request body**

```json
{
  "orderStatus": "processing",
  "notes": "Seller began packing the order."
}
```

**Field requirements**

| Field | Type | Required | Description |
|---|---|---|---|
| orderStatus | String | Yes | One of `processing` or `dispatched`. |
| notes | String | No | Transition notes, maximum 2000 characters. |

**Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "order": {
      "orderId": 12,
      "orderNumber": "ORD-20260103-000012",
      "status": "processing",
      "paymentStatus": "successful",
      "subtotal": "2200.00",
      "deliveryTotal": "200.00",
      "totalAmount": "2400.00",
      "currency": "ETB",
      "placedAt": "2026-01-03T00:00:00Z",
      "confirmedAt": "2026-01-03T00:05:12Z"
    }
  }
}
```

---

### 2.4 Error Responses

| Status | Description |
|---|---|
| 400 | Invalid input or unknown/malformed status value |
| 401 | Authentication required |
| 403 | Seller is not owner of the requested order or not authorized for transition |
| 404 | Order not found |
| 409 | Invalid state transition from current order state |
| 500 | Unexpected server error |

Cross-seller access must return `403` consistently so an authenticated seller cannot perform another seller's ownership check or mutate sibling order data.

---

## 3. Ownership and Transition Rules

1. Resolve the seller ID from the authenticated principal via `seller_profiles.user_id`.
2. Scope all queries to `orders.seller_id = authenticatedSellerId`.
3. Resolve order ownership before returning any order, item, or address data.
4. Only the seller who owns the order may read or transition it.
5. Approved fulfillment transitions are enforced by T-51 via `transitionOrder(...)`. T-50 exposes only seller-initiated transitions.
6. Delegate state transition plus `order_status_history` recording (`changed_by_user_id`, old status, new status, notes) to T-51 inside a single database transaction.
7. Before transitioning an order from `processing` to `dispatched`, verify at least one shipment for that order in `deliveries` has `delivery_status = 'dispatched'` (per T-51 §6 rule 2).
8. Return no buyer-sensitive financial data beyond the seller's own order totals.
9. Do not expose escrow, payout eligibility, or internal customer payment details (only read-only `paymentStatus` is permitted).
10. Mask or omit address fields if the approved seller privacy projection requires it.

---

## 4. Approved Fulfillment Transitions

Transitions are enforced by T-51. T-50 exposes only the following seller-initiated transitions:

| From | To | Condition |
|---|---|---|
| `confirmed` | `processing` | Seller begins fulfillment |
| `processing` | `dispatched` | At least one shipment in `deliveries` for this order has `delivery_status = 'dispatched'` (per T-51 §6 rule 2) |

Payment verification (`pending_payment` → `confirmed`) is performed by T-45/T-47.

Customer-confirmed delivery (`dispatched` → `delivered`) is performed by T-53.

Order cancellation is not exposed by this endpoint unless a separately approved T-51 cancellation contract defines seller eligibility and refund effects.

Malformed or unknown status values are rejected with `400 Bad Request`; valid status values that are invalid transitions from the current state are rejected with `409 Conflict`.

---

## 5. Backend File Structure

```text
backend/
└── src/
    └── features/
        └── orders/
            ├── controllers/
            │   └── seller-order.controller.js
            ├── services/
            │   └── order-fulfillment.service.js
            ├── models/
            │   └── seller-order.model.js
            └── routes/
                └── seller-order.routes.js
```

### File Responsibilities

| File | Responsibility |
|---|---|
| `seller-order.controller.js` | Validate requests and return normalized API responses |
| `order-fulfillment.service.js` | Ownership checks, shipment precondition check, delegation to T-51 |
| `seller-order.model.js` | Parameterized seller order database reads |
| `seller-order.routes.js` | Seller-authenticated order routes |

---

## 6. Implementation Instructions

1. Authenticate the seller through T-13 middleware.
2. Resolve the seller profile from `seller_profiles.user_id`.
3. Validate input fields and transition target.
4. Verify the order belongs to the authenticated seller.
5. For `processing` → `dispatched`, verify at least one row in `deliveries` for the order has `delivery_status = 'dispatched'`.
6. Execute the order status update and `order_status_history` insert within one transaction by calling T-51's `transitionOrder(...)`.
7. Use parameterized SQL for every read and write.
8. Return sanitized order summary; never expose internal SQL or provider details.
9. Do not expose escrow, payout eligibility, or internal customer payment details (only read-only `paymentStatus` is permitted).
10. Apply T-04 JSON success and error conventions.

---

## 7. Security Requirements

- Authenticate every request through T-13 middleware.
- Resolve the seller profile from the authenticated principal; never accept a seller ID from the client.
- Scope all queries to the authenticated seller's orders.
- Resolve order ownership before returning any order, item, or address data.
- Cross-seller access must return `403` consistently.
- Do not expose escrow, payout eligibility, or internal customer payment details (only read-only `paymentStatus` is permitted).
- Do not expose internal SQL, provider details, or stack traces.
- Use parameterized SQL for every query.
- Enforce transaction safety for state transitions.

---

## 8. Database Requirements

Use the existing database design defined in T-02. **All table and column definitions below are subject to verification against the T-02 ERD.**

**Existing tables (ERD-aligned):**

- `orders` (order_id, checkout_id, order_number, customer_id, seller_id, order_status, payment_status, subtotal, delivery_total, commission_total, total_amount, currency, placed_at, confirmed_at, cancelled_at, cancellation_reason, delivered_at, appeal_window_expires_at, appeal_status, payout_eligibility_status, created_at, updated_at).
- `order_items` (order_item_id, order_id, checkout_item_id, variant_id, product_name, variant_details, sku, quantity, unit_price, product_delivery_fee_type, product_delivery_fee, delivery_fee_rule_version_id, calculated_delivery_fee, line_subtotal, discounted_merchandise_amount, commission_rate, commission_setting_version_id, commission_amount, created_at).
- `order_delivery_addresses` (order_delivery_address_id, order_id, source_address_id, recipient_name, recipient_phone, region, city, sub_city_or_zone, woreda, kebele, street_or_area, house_number, additional_details, created_at).
- `order_status_history` (history_id, order_id, old_status, new_status, changed_by_user_id, notes, created_at).
- `deliveries` (delivery_id, order_id, seller_id, delivery_status, ...) — read-only precondition check before transitioning to `dispatched`.
- `seller_profiles` (seller_id, user_id, shop_name, ...).

**Database constraints (ERD-verified):**

- Order ID must be a primary key.
- Seller ID must reference `seller_profiles.seller_id`.
- Order status must be one of the allowed values.
- Payment status must be one of the allowed values.
- Order status history must reference orders.order_id.
- Foreign key constraints must be enforced.

---

## 9. Dependencies

**Previous tasks**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |
| T-02 | Database Schema and Migrations |
| T-03 | Database Constraints and Seed Data |
| T-04 | Shared API Infrastructure |
| T-13 | Role and Permission Enforcement |
| T-40 | Multi-Seller Checkout |
| T-41 | Checkout Snapshot Persistence |
| T-42 | Seller Child-Order Creation |
| T-45 | Telebirr Adapter |
| T-47 | Payment State Management |
| T-51 | Order State Machine |
| T-52 | Delivery Management |

**Related tasks**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-49 | Customer Order History | Reads same order records |
| T-51 | Order State Machine | Enforces valid transitions and `order_status_history` writes via `transitionOrder(...)` |
| T-52 | Delivery Management | Provides `deliveries.delivery_status` precondition for `dispatched` |
| T-53 | Delivery Confirmation | Owns dispatched → delivered |
| T-56 | Seller Fulfillment Interface | Consumes this API |

---

## 10. Testing Requirements

Test:

- unauthenticated requests;
- non-seller role rejection;
- seller order list scoped to own orders only;
- no seller ID can be supplied by the caller;
- valid and invalid pagination;
- valid and invalid status filters;
- stable list ordering;
- cross-seller detail denial with `403`;
- missing order ID;
- each approved state transition;
- invalid transitions rejected;
- `order_status_history` row created on transition;
- transaction rollback on transition failure;
- no buyer financial or payout fields exposed;
- parameterized SQL behavior;
- sanitized error responses;
- Vitest and Supertest coverage.

---

## 11. Acceptance Criteria

- [ ] Authenticated seller order list works with pagination.
- [ ] List queries scoped by the authenticated seller.
- [ ] Order detail shows order and immutable line-item snapshots.
- [ ] Cross-seller access rejected consistently.
- [ ] Approved fulfillment transitions succeed.
- [ ] Invalid/unknown status values rejected with `400`; invalid transitions from current state rejected with `409`.
- [ ] `processing` → `dispatched` requires at least one dispatched shipment in `deliveries`.
- [ ] `order_status_history` recorded on every transition via T-51.
- [ ] State transitions executed within a transaction.
- [ ] No escrow, payout eligibility, or internal customer payment details exposed (read-only `paymentStatus` permitted).
- [ ] SQL parameterized and errors sanitized.
- [ ] Vitest and Supertest tests pass.

---

## 12. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-50-seller-order-fulfillment

# Make your changes
git add .
git commit -m "[T-50] Implement seller order fulfillment"

git push origin feature/T-50-seller-order-fulfillment
```

Create a Pull Request from:

`feature/T-50-seller-order-fulfillment`

into `main`.

---

## 13. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Seller order list works with pagination.
- [ ] List scoped by authenticated seller.
- [ ] Order detail returns immutable snapshots.
- [ ] Cross-seller access rejected with 403.
- [ ] Approved transitions succeed.
- [ ] Invalid transitions rejected.
- [ ] order_status_history recorded.
- [ ] State transitions in transaction.
- [ ] No buyer financial fields exposed.
- [ ] SQL queries parameterized.
- [ ] Error responses sanitized.
- [ ] Vitest and Supertest tests pass.
- [ ] All acceptance criteria met.
```

---

## 14. Out of Scope

- Order state machine definition (T-51).
- Delivery operations (T-52/T-53).
- Customer order history API (T-49).
- Seller order frontend.
- Refund, appeal or payout operations.
- Mutating order totals or snapshots.
- Cross-seller access.

---

## 15. Completion and Approval

**Task ID:** T-50  
**Task Name:** Seller Order Fulfillment  
**Milestone:** 8 — Order Management and Delivery  
**Version:** 1.3

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, T-40, T-41, T-42, T-45, T-47, T-51, and T-52 are implemented and test-ready.

---

**Important:** T-50 implements owner-scoped seller order access and approved fulfillment state transitions via T-51. All queries are scoped by the authenticated seller. Cross-seller access returns `403`. Moving an order to `dispatched` requires at least one dispatched shipment in `deliveries`. State transitions execute within a transaction with `order_status_history` recording. Only read-only `paymentStatus` is exposed; escrow, payout eligibility, and internal customer payment details remain hidden.
