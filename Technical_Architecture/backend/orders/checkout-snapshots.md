# Task: Checkout Snapshot Persistence

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Task ID:** T-41  
**Task Name:** Checkout Snapshot Persistence  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13/T-40  
**Reference:** `/backend/orders/checkout-snapshots.md` (proposed)  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Store immutable purchase-time snapshots during checkout.

Snapshots preserve product, variant, agreed discounted merchandise amount, delivery-fee rule/version and calculated shipment fee, commission rate/version and amount, currency, and parent-checkout data. Shipment contents and fees are locked before payment.

---

## 1.1 Approved T-41 Decisions

### Immutable Snapshots

All purchase-time data is stored as snapshots on order items and shipments. These snapshots are never updated after creation.

### Snapshot Fields

Per order item:
- Product name (snapshot).
- Variant SKU and name (snapshot).
- Unit price (snapshot).
- Discounted merchandise amount (agreed).
- Delivery fee type and amount (snapshot).
- Commission rate and amount (snapshot).
- Currency.
- Applicable system setting versions.

Per shipment:
- Delivery-fee rule/version (snapshot).
- Calculated shipment fee.
- Locked shipment contents (items and quantities).

### Locking

Shipment contents and fees are locked before payment. Once locked, they cannot be modified.

### Setting Versions

Applicable system setting versions (commission rate, delivery fee rule) are snapshotted at checkout time and stored on the order item / shipment.

---

## 2. API Documentation

### 2.1 Snapshot Creation (Internal — Checkout)

**Endpoint:** Internal service method (called by T-40 during checkout)

**Request (internal):**

| Property | Value |
|---|---|
| Method | Internal |
| Caller | T-40 Multi-Seller Checkout |
| Authentication | N/A (server-side) |

**Parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| checkoutId | Integer | Yes | The parent checkout. |
| cartItems | Array | Yes | Cart items to snapshot. |
| settingVersions | Object | Yes | Applicable setting versions (commission, delivery fee). |

**Response (internal):**

Returns success with created snapshots. Failure rolls back the entire checkout.

---

## 3. Backend File Structure

Use the existing backend architecture established in T-01.

```text
backend/
└── src/
    └── modules/
        └── orders/
            ├── services/
            │   └── checkoutSnapshot.service.js
            └── models/
                └── checkoutSnapshot.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| checkoutSnapshot.service.js | Orchestrate snapshot creation during checkout |
| checkoutSnapshot.model.js | Handle snapshot database operations |

---

## 4. Implementation Instructions

### Step 1: Snapshot Service

Implement `checkoutSnapshot.service.js`:

1. Receive checkout ID, cart items, and setting versions from T-40.
2. For each cart item, create an order item snapshot with:
   - Product name, variant SKU/name.
   - Unit price, quantity.
   - Discounted merchandise amount.
   - Delivery fee type and amount.
   - Commission rate and amount.
   - Currency.
   - Setting version references.
3. For each shipment, create a shipment snapshot with:
   - Delivery-fee rule/version.
   - Calculated shipment fee.
   - Locked item contents.
4. All inserts must occur within the T-40 transaction.

### Step 2: Snapshot Model

Implement `checkoutSnapshot.model.js`:

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Responsibilities:

- Insert order item snapshots.
- Insert shipment snapshots.
- Link snapshots to order items and shipments.
- Return created snapshot IDs.

**Transaction requirement:**

All snapshot inserts must use the T-40 transaction client. No separate pool connections.

### Step 3: Database Requirements

Use the existing database design defined in T-02.

**Existing tables:**

- `order_items` (item_id, order_id, product_id, variant_id, product_name, variant_sku, variant_name, unit_price, quantity, discounted_merchandise_amount, delivery_fee_type, delivery_fee, commission_rate, commission_amount, currency, setting_version_refs, created_at).
- `shipments` (shipment_id, order_id, delivery_fee_rule_version, calculated_fee, status, created_at, updated_at).
- `shipment_items` (shipment_id, order_item_id, quantity).

**Database constraints:**

- Order item ID must be a primary key.
- Order ID must reference orders.order_id.
- Product ID must reference products.product_id.
- Variant ID must reference product_variants.variant_id.
- Unit price must be > 0.
- Quantity must be >= 1.
- Shipment ID must be a primary key.
- Order ID must reference orders.order_id.
- Shipment item references must be valid.

**Recommended PostgreSQL constraints:**

```sql
CHECK (unit_price > 0)
CHECK (quantity >= 1)
CHECK (discounted_merchandise_amount >= 0)
CHECK (delivery_fee >= 0)
CHECK (commission_amount >= 0)
```

---

## 5. Snapshot Logic

1. T-40 calls the snapshot service during checkout.
2. For each cart item, create an order item snapshot.
3. For each shipment, create a shipment snapshot with locked contents.
4. All inserts occur within the T-40 transaction.
5. On success, snapshots are persisted. On failure, roll back (T-40 handles rollback).

**Error handling:**

- Invalid snapshot data: return error to T-40 (rolls back checkout).
- Database errors: roll back and pass to centralized error handling.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Snapshots are immutable; no updates or deletes.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["T-40 Checkout Transaction"]
    B["For Each Cart Item"]
    C["Create Order Item Snapshot"]
    D["For Each Shipment"]
    E["Create Shipment Snapshot"]
    F["Lock Shipment Contents"]
    G{"All Snapshots Created?"}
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

git checkout -b feature/T-41-checkout-snapshot-persistence

# Make your changes

git add .
git commit -m "[T-41] Implement checkout snapshot persistence"

git push origin feature/T-41-checkout-snapshot-persistence
```

Create a Pull Request from:

`feature/T-41-checkout-snapshot-persistence`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Order item snapshots are created with all fields.
- [ ] Shipment snapshots are created with fee rule and calculated fee.
- [ ] Shipment contents are locked.
- [ ] Setting versions are snapshotted.
- [ ] Snapshots are immutable (no updates/deletes).
- [ ] Snapshots are created within the T-40 transaction.
- [ ] Failed snapshot creation rolls back checkout.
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
| Checkout creates order item snapshots | Snapshots persisted with all fields |
| Checkout creates shipment snapshots | Fee rule and calculated fee persisted |
| Shipment contents locked | Contents match cart items |
| Setting versions snapshotted | Version references stored |
| Failed snapshot rolls back checkout | No partial data |
| Snapshots immutable | No update/delete operations permitted |
| Response inspection | No internal database details exposed |

Use the isolated test database defined by T-01. Tests must cover snapshot completeness, immutability, transaction rollback, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Checkout snapshot persistence is implemented.
- [ ] Order item snapshots include product, variant, price, discounted amount, delivery fee, commission, currency, setting versions.
- [ ] Shipment snapshots include fee rule/version and calculated fee.
- [ ] Shipment contents are locked before payment.
- [ ] Snapshots are immutable.
- [ ] Snapshots are created within the T-40 transaction.
- [ ] Failed snapshot creation rolls back checkout.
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

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `order_items`, `shipments`, `shipment_items` table structures.
- T-03 provides and verifies database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-40 provides multi-seller checkout; snapshots are created during checkout.
- The database migration defining order items, shipments, and shipment items has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-42 | Seller Child-Order Creation | Child orders with shipments |
| T-49 | Customer Order History | Reads snapshots |
| T-58 | Escrow Ledger | Uses snapshot amounts for escrow |

---

## 12. Out of Scope

The following functionality is not implemented in T-41:

- Checkout orchestration (T-40).
- Seller child-order creation details (T-42).
- Order history (T-49).
- Escrow (T-58).
- Refunds (T-62).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-41  
**Task Name:** Checkout Snapshot Persistence  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, and T-40 are implemented and test-ready.

---

**Important:** T-41 implements checkout snapshot persistence. All purchase-time data is stored as immutable snapshots on order items and shipments, including setting versions. Snapshots are created within the T-40 transaction.
