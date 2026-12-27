# Task: Customer Order History

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 8 — Order Management and Delivery  
**Task ID:** T-49  
**Task Name:** Customer Order History  
**Version:** 1.1  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/orders/customer-order-history.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement authenticated customer order-history queries.

The API must:

- list customer orders beneath a parent checkout;
- show seller-specific child orders;
- return immutable purchase-time line-item snapshots;
- enforce customer ownership;
- provide pagination and safe filters;
- avoid exposing mutable catalog or internal financial data;
- remain read-only and independent of order state changes.

---

## 2. API Documentation

### 2.1 List Customer Orders

**Endpoint:** `GET /api/orders`

**Authentication:** Required

**Role:** `customer`

**Query parameters**

| Parameter | Type | Required | Default | Description |
|---|---|---|---:|---|
| page | Integer | No | 1 | Positive page number |
| limit | Integer | No | 20 | Page size from 1 to 100 |
| status | String | No | All | One approved order status |

The approved status filter values are the order status enum:

`pending_payment`, `confirmed`, `processing`, `dispatched`, `delivered`, `cancelled`, `disputed`, `completed`.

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
        "seller": {
          "sellerId": 10,
          "storeName": "Abebe Crafts"
        },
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

The list query must be scoped by the authenticated customer's profile and must never accept a customer ID as a query, body or route parameter.

### 2.2 Get Parent-Checkout Order Detail

**Endpoint:** `GET /api/orders/:orderId`

**Authentication:** Required

**Role:** `customer`

**Path parameters**

| Parameter | Type | Required | Description |
|---|---|---|---|
| orderId | Integer | Yes | Seller-specific order ID. |

**Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "checkout": {
      "checkoutId": 41,
      "status": "paid",
      "totalAmount": "2400.00",
      "currency": "ETB"
    },
    "order": {
      "orderId": 12,
      "orderNumber": "ORD-20260103-000012",
      "seller": {
        "sellerId": 10,
        "storeName": "Abebe Crafts"
      },
      "status": "confirmed",
      "paymentStatus": "successful",
      "subtotal": "2200.00",
        "deliveryTotal": "200.00",
        "totalAmount": "2400.00",
        "currency": "ETB",
        "placedAt": "2026-01-03T00:00:00Z",
        "confirmedAt": "2026-01-03T00:05:12Z"
    },
    "childOrders": [
      {
        "orderId": 12,
        "orderNumber": "ORD-20260103-000012",
        "seller": {
          "sellerId": 10,
          "storeName": "Abebe Crafts"
        },
        "status": "confirmed",
        "totalAmount": "2400.00",
        "currency": "ETB"
      }
    ],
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

The example `childOrders` array contains every seller-specific order belonging to the same checkout, not only the selected order. The selected order remains in the array and is identified by the requested `orderId`.

### 2.3 Error Responses

| Status | Description |
|---|---|
| 400 | Invalid pagination or status filter |
| 401 | Authentication required |
| 403 | Customer is not owner of the requested order |
| 404 | Order not found |
| 500 | Unexpected server error |

Cross-customer access must not leak whether an order exists. An implementation may return `404` for an order that is not owned instead of `403`; the selected response must remain consistent and documented.

---

## 3. Ownership and Query Rules

1. Resolve the customer ID from the authenticated principal.
2. Scope list queries to `orders.customer_id = authenticatedCustomerId`.
3. Resolve detail ownership before returning any checkout, sibling, item or address data.
4. List seller child orders only when they belong to the same checkout and the authenticated customer owns that checkout.
5. Use one transaction for detail reads that include sibling child orders and snapshots.
6. Return no mutable product, variant or catalog fields.
7. Return snapshots saved on `order_items` and `order_delivery_addresses`.
8. Do not expose commission settings or internal commission amounts to the customer.
9. Do not expose seller payout, escrow, internal payment verification or refund allocation data.
10. Mask or omit address fields if the approved customer privacy projection requires it.

---

## 4. Immutable Snapshot Projection

The detail response may use the following immutable fields:

- product name;
- variant SKU and variant name/details;
- quantity;
- purchase unit price;
- discounted merchandise amount;
- line subtotal;
- calculated delivery fee contribution;
- currency.

The implementation must not:

- join live product or live variant names over snapshot fields;
- rewrite or insert snapshots after order creation;
- expose commission rate or internal seller-margin calculations;
- calculate customer totals from live catalog prices.

The ERD snapshots remain authoritative. Customer-visible totals come from `orders.subtotal`, `orders.delivery_total`, `orders.total_amount`, and `currency`.

---

## 5. Pagination and Ordering

The order list must:

- default to page 1 and limit 20;
- accept a maximum limit of 100;
- reject invalid values with `400`;
- order by `placed_at DESC`, then `order_id DESC`;
- use keyset pagination only if explicitly adopted later; it must not silently change the documented page contract.

The count query and list query must use the same ownership and status filter.

---

## 6. Backend File Structure

```text
backend/
└── src/
    └── features/
        └── orders/
            ├── controllers/
            │   └── customer-order.controller.js
            ├── services/
            │   └── order-history.service.js
            ├── models/
            │   └── customer-order.model.js
            └── routes/
                └── customer-order.routes.js
```

### File Responsibilities

| File | Responsibility |
|---|---|
| `customer-order.controller.js` | Validate requests and return normalized API responses |
| `order-history.service.js` | Ownership checks, pagination, projection and sibling grouping |
| `customer-order.model.js` | Parameterized customer order database reads |
| `customer-order.routes.js` | Customer-authenticated order routes |

---

## 7. Implementation Instructions

1. Authenticate the customer through T-13 middleware.
2. Resolve the customer profile associated with the authenticated user.
3. Validate pagination and status filter values.
4. Use parameterized SQL for every ownership, pagination and detail query.
5. Read seller-specific orders from `orders`.
6. Join seller public profile fields only for the approved `shop_name` projection (serialized as `storeName` if kept by the public contract).
7. Read detail snapshots from `order_items` and `order_delivery_addresses`.
8. Fetch sibling child orders by `checkout_id` after ownership is verified.
9. Return immutable data exactly as snapshotted at checkout.
10. Record no state mutations in this task.
11. Apply T-04 JSON success and error conventions.
12. Return sanitized logs and responses; never expose internal SQL or provider details.

---

## 8. Dependencies

**Previous tasks**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |
| T-02 | Database Schema and Migrations |
| T-03 | Database Constraints and Seed Data |
| T-13 | Role and Permission Enforcement |
| T-40 | Multi-Seller Checkout |
| T-41 | Checkout Snapshot Persistence |
| T-42 | Seller Child-Order Creation |

**Related tasks**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-50 | Seller Order Fulfillment | Updates same order records |
| T-51 | Order State Machine | Owns valid order transitions |
| T-52 | Delivery Management | Adds shipment visibility used later |
| T-55 | Customer Order History Frontend | Consumes this API |

---

## 9. Testing Requirements

Test:

- unauthenticated list/detail requests;
- non-customer role rejection;
- list ownership scoping;
- no customer ID can be supplied by the caller;
- valid and invalid pagination;
- valid and invalid status filters;
- stable list ordering;
- cross-customer detail denial;
- detail of owned checkout with all sibling child orders;
- missing order ID;
- product and variant snapshot stability after source changes;
- address snapshot retrieval;
- no live catalog totals or names are projected;
- no commission, escrow or payout fields are exposed;
- parameterized SQL behavior;
- sanitized error responses;
- Vitest and Supertest coverage.

---

## 10. Acceptance Criteria

- [ ] Authenticated customer order list works with pagination.
- [ ] Status filter only accepts approved order statuses.
- [ ] List queries are scoped by the authenticated customer.
- [ ] Order detail shows the parent checkout and requested seller child order.
- [ ] Sibling seller child orders are visible only under the owned checkout.
- [ ] Immutable order-item snapshot fields are returned.
- [ ] Live product data does not replace purchase-time snapshots.
- [ ] Cross-customer access is rejected consistently.
- [ ] Internal financial and payout fields are not exposed.
- [ ] SQL is parameterized and errors are sanitized.
- [ ] Vitest and Supertest tests pass.

---

## 11. Out of Scope

- Seller order fulfillment (T-50).
- Order state transitions (T-51).
- Delivery operations (T-52/T-53).
- Customer order frontend (T-55).
- Refund, appeal or payout history.
- Editing order items or addresses.
- Mutating source product or variant records.
- Cross-seller access.

---

## 12. Completion Status

**Planning Status:** Proposed planning specification.  
**Implementation Status:** Not implemented.  
**Testing Status:** Not run.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-13, T-40, T-41 and T-42 are test-ready.
