# Task: Seller Child-Order Creation

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Task ID:** T-42  
**Task Name:** Seller Child-Order Creation  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/orders/seller-child-orders.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Atomically create one seller-specific order per seller under the parent customer checkout, with one or more planned shipments per order. Reject the complete checkout if any stock check fails.

This task runs inside the T-40 checkout transaction **before** T-41 inserts `order_items` and `delivery_items`, so that `orders.order_id` and `deliveries.delivery_id` exist to satisfy foreign-key constraints.

---

## 2. API Documentation

No standalone HTTP endpoint. T-42 is an internal step invoked within the T-40 checkout transaction.

### 2.1 Internal Service Method

**Method:** `createSellerChildOrders(transactionClient, checkoutId, orderGroups, settingVersions)`

**Authentication:** N/A (server-side, within T-40 transaction)

**Request body:** N/A (internal parameters)

| Parameter | Type | Required | Description |
|---|---|---|---|
| transactionClient | PoolClient | Yes | T-40 transaction client. |
| checkoutId | Integer | Yes | Parent checkout ID. |
| orderGroups | Array | Yes | Grouping from T-40: `{ orderId, sellerId, shipmentId, cartItemIds[] }`. |
| settingVersions | Object | Yes | Applicable setting versions (commission, delivery fee). |

**Response:** Success with created child orders and shipments. Failure rolls back the entire checkout.

---

## 3. Backend File Structure

```text
backend/
└── src/
    └── features/
        └── orders/
            ├── services/
            │   └── sellerChildOrder.service.js
            └── models/
                └── sellerChildOrder.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| sellerChildOrder.service.js | Orchestrate child-order and shipment creation within T-40 transaction |
| sellerChildOrder.model.js | Handle child-order and shipment database operations |

---

## 4. Implementation Instructions

### Step 1: Child-Order Service

Implement `sellerChildOrder.service.js`:

1. Receive the parent checkout ID, order groups, and setting versions from T-40.
2. For each seller (order group), create one child order linked to the parent checkout:
   - Set `checkout_id`, `customer_id`, `seller_id`.
   - Set `order_status = 'pending_payment'`.
   - Set `payment_status = 'pending'`.
   - Set `subtotal`, `delivery_total`, `commission_total`, `total_amount` from cart item snapshots.
   - Set `currency` from checkout.
   - Set `appeal_status = 'not_eligible'`.
   - Set `payout_eligibility_status = 'not_eligible'`.
3. Create one or more planned shipments per child order:
   - Set `order_id`, `seller_id`.
   - Set `delivery_fee_type`, `delivery_fee`, `delivery_fee_rule_version_id` from T-41 snapshot.
   - Set `delivery_model = 'seller_managed'` (default).
   - Set `delivery_status = 'preparing'` (ERD-aligned; `planned` is not in the ERD `delivery_status` enum — see schema gap note below).
4. Return the created `order_id` and `delivery_id` values to T-40 so T-41 can insert `order_items`, `delivery_items`, and `order_delivery_addresses` referencing those IDs.
5. All operations execute within the T-40 transaction; rollback on any failure.

### Step 2: Child-Order Model

Implement `sellerChildOrder.model.js`:

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Responsibilities:

- Insert child orders.
- Insert planned shipments.
- Link order items to child orders.
- Link shipment items to planned shipments.
- Return created child order and shipment IDs.

**Transaction requirement:**

All inserts must use the T-40 transaction client. No separate pool connections.

### Step 3: Database Requirements

Use the existing database design defined in T-02. **All table and column definitions below are subject to verification against the T-02 ERD.**

**Existing tables (ERD-aligned):**

- `orders` (order_id, checkout_id, order_number, customer_id, seller_id, order_status, payment_status, subtotal, delivery_total, commission_total, total_amount, currency, placed_at, confirmed_at, cancelled_at, cancellation_reason, delivered_at, appeal_window_expires_at, appeal_status, payout_eligibility_status, created_at, updated_at).
- `deliveries` (delivery_id, order_id, seller_id, delivery_fee_type, delivery_fee, delivery_fee_rule_version_id, currency, delivery_model, delivery_method, courier_provider_id, transport_provider, tracking_reference, delivery_status, dispatched_at, delivered_at, delivery_confirmation_method, delivery_confirmed_by_user_id, appeal_window_expires_at, delivery_notes, created_at, updated_at).
- `delivery_items` (delivery_id, order_item_id, quantity).

**Database constraints (ERD-verified):**

- Order ID must be a primary key.
- Checkout ID must reference `checkouts.checkout_id`.
- Customer ID must reference `customer_profiles.customer_id`.
- Seller ID must reference `seller_profiles.seller_id`.
- Order status must be one of the allowed values.
- Payment status must be one of the allowed values.
- Delivery ID must be a primary key.
- Order ID must reference `orders.order_id`.
- Seller ID must reference `seller_profiles.seller_id`.
- Delivery fee must be >= 0.
- Delivery item references must be valid.

**Schema gap note:** `T-40`/`T-42` use `planned` as an initial shipment label, while the current ERD (`db_ design.md` §14.1) defines `delivery_status` as `preparing`, `awaiting_pickup`, `picked_up`, `dispatched`, `in_transit`, `delivered`, `failed`, `returned`, `cancelled`. Use `preparing` until/unless the ERD adds `planned`.

---

## 5. Implementation Logic

1. T-40 calls the child-order service during checkout (before T-41).
2. For each seller, create one child order.
3. For each child order, create one or more planned shipments (`delivery_status = 'preparing'`).
4. Return created `order_id` and `delivery_id` values so T-41 inserts `order_items`, `delivery_items`, and `order_delivery_addresses`.
5. All inserts occur within the T-40 transaction.
6. On success, child orders, shipments, and T-41 snapshots commit together. On failure, roll back (T-40 handles rollback).

**Error handling:**

- Invalid child-order data: return error to T-40 (rolls back checkout).
- Database errors: roll back and pass to centralized error handling.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- No updates or deletes after creation (immutable).
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["T-40 Checkout Transaction"]
    B["For Each Seller Order Group"]
    C["Create Child Order"]
    D["Create Planned Shipments"]
    E["Link Order Items (T-41)"]
    F["Link Shipment Items (T-41)"]
    G{"All Created?"}
    H["Roll Back Transaction"]
    I["Centralized Error Handling"]
    J["Commit Transaction (T-40)"]

    A --> B --> C --> D --> E --> F --> G
    G -- No --> H --> I
    G -- Yes --> J
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-42-seller-child-order-creation

# Make your changes
git add .
git commit -m "[T-42] Implement seller child-order creation"

git push origin feature/T-42-seller-child-order-creation
```

Create a Pull Request from:

`feature/T-42-seller-child-order-creation`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Child orders created per seller.
- [ ] Planned shipments created per order.
- [ ] Order items linked to child orders.
- [ ] Shipment items linked to planned shipments.
- [ ] All inserts within T-40 transaction.
- [ ] Failed creation rolls back checkout.
- [ ] SQL queries are parameterized.
- [ ] Error responses do not expose internal details.
- [ ] Vitest and Supertest automated tests pass.
- [ ] All acceptance criteria are met.
```

---

## 9. Testing Requirements

Use Vitest for unit and integration testing and Supertest for HTTP endpoint tests, as required by T-01.

| Test | Expected Result |
|---|---|
| Checkout creates child orders | One order per seller |
| Checkout creates planned shipments | Shipments linked to orders |
| Order items linked | Items attached to correct order |
| Shipment items linked | Items attached to correct shipment |
| Failed creation rolls back | No partial data |
| Cross-seller isolation | Orders not mixed between sellers |

Use the isolated test database defined by T-01. Tests must cover child-order creation, shipment creation, linking, transaction rollback, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Seller child-order creation is implemented.
- [ ] One child order created per seller.
- [ ] One or more planned shipments per order.
- [ ] Order items linked to child orders.
- [ ] Shipment items linked to planned shipments.
- [ ] All inserts within T-40 transaction.
- [ ] Failed creation rolls back checkout.
- [ ] SQL queries are parameterized.
- [ ] Error responses do not expose internal details.
- [ ] Vitest and Supertest automated tests pass.
- [ ] Code follows the agreed T-01 architecture and database design.

---

## 11. Dependencies

**Previous task:**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |
| T-02 | Database Schema and Migrations |
| T-03 | Database Constraints and Seed Data |
| T-04 | Shared API Infrastructure |
| T-13 | Role and Permission Enforcement |
| T-40 | Multi-Seller Checkout |
| T-41 | Checkout Snapshot Persistence |

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `orders`, `deliveries`, `delivery_items` table structures.
- T-03 provides and verifies database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-13 provides authentication and authorization middleware.
- T-40 provides multi-seller checkout; child orders created during checkout.
- T-41 provides snapshot persistence; child orders consume snapshot rows.
- The database migration defining orders, deliveries, and delivery items has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-49 | Customer Order History | Reads child orders and snapshots |
| T-50 | Seller Order Fulfillment | Updates child order status |
| T-52 | Delivery Management | Manages shipments created here |

---

## 12. Out of Scope

The following functionality is not implemented in T-42:

- Checkout orchestration (T-40).
- Snapshot persistence details (T-41).
- Order history (T-49).
- Seller fulfillment (T-50).
- Delivery management (T-52).
- Escrow (T-58).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-42  
**Task Name:** Seller Child-Order Creation  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Version:** 1.0

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, T-40, and T-41 are implemented and test-ready.

---

**Important:** T-42 implements seller child-order creation. One seller-specific order is created per seller under the parent checkout, with one or more planned shipments per order. Child orders and shipments are created within the T-40 transaction and consume T-41 snapshot rows. Failed creation rolls back the entire checkout.
