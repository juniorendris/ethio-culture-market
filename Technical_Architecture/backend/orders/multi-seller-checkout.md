# Task: Multi-Seller Checkout

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Task ID:** T-40  
**Task Name:** Multi-Seller Checkout  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13/T-24/T-28/T-39  
**Reference:** `/Technical_Architecture/backend/orders/multi-seller-checkout.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement multi-seller single-transaction checkout for the Ethiopian Cultural Marketplace.

`POST /api/checkouts` creates a parent checkout with atomic stock reservation for all sellers, address selection/creation, full cart re-validation, and seller-specific child orders.

---

## 1.1 Approved T-40 Decisions

### All-or-Nothing Validation

Checkout halts and prompts cart adjustment if any item in the cart has insufficient stock. All items must pass validation or the entire checkout fails.

### Stock Reservation

Stock is reserved atomically for a limited time (default 15 minutes) using `reserved_quantity`. A customer may hold at most 3 unpaid checkouts.

### Address

Customer selects an existing address or creates a new one at checkout.

### Parent Checkout

A parent checkout record groups all seller child orders under one transaction.

### Seller Child Orders

One seller-specific order is created per seller, with one or more planned shipments per order.

### Reservation Expiry

A worker (T-01) expires reservations after the TTL, releasing stock.

---

## 2. API Documentation

### 2.1 Create Checkout

**Endpoint:** `POST /api/checkouts`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/checkouts |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `customer` |

**Request body:**

Example:

```json
{
  "addressId": 2,
  "address": null
}
```

Or with a new address:

```json
{
  "addressId": null,
  "address": {
    "fullName": "Abebe Kebede",
    "phone": "+251912345678",
    "region": "Addis Ababa",
    "city": "Addis Ababa",
    "subCity": "Bole",
    "woreda": "03",
    "houseNumber": "123",
    "additionalDetails": "Near Bole Airport"
  }
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| addressId | Integer | Conditional | Existing address ID. Required if `address` is null. |
| address | Object | Conditional | New address object. Required if `addressId` is null. |

**Validation rules:**

1. At least one of `addressId` or `address` must be provided.
2. If `addressId` is provided, it must belong to the authenticated customer.
3. If `address` is provided, all required fields must be valid.
4. Cart must be non-empty.
5. All cart items must have sufficient available stock.
6. Customer must have fewer than 3 unpaid checkouts.
7. All products must be `approved`.

**Response**

**Successful response:** `201 Created`

Example:

```json
{
  "success": true,
  "message": "Checkout created successfully.",
  "data": {
    "checkoutId": 1,
    "status": "pending_payment",
    "reservationExpiresAt": "2026-01-03T00:15:00Z",
    "totalAmount": 2400.00,
    "currency": "ETB",
    "childOrders": [
      {
        "orderId": 1,
        "sellerId": 10,
        "sellerName": "Abebe Crafts",
        "subtotal": 2400.00,
        "shipments": [
          {
            "shipmentId": 1,
            "status": "planned"
          }
        ]
      }
    ]
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid checkout data or insufficient stock |
| 401 | Authentication required |
| 403 | Insufficient permissions or not a customer |
| 404 | Address not found |
| 409 | Too many unpaid checkouts |
| 500 | Unexpected server error |

---

### 2.2 Get Checkout

**Endpoint:** `GET /api/checkouts/:checkoutId`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/checkouts/:checkoutId |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `customer` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| checkoutId | Integer | Yes | The checkout ID. |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "data": {
    "checkoutId": 1,
    "status": "pending_payment",
    "reservationExpiresAt": "2026-01-03T00:15:00Z",
    "totalAmount": 2400.00,
    "currency": "ETB",
    "address": {
      "fullName": "Abebe Kebede",
      "phone": "+251912345678",
      "region": "Addis Ababa",
      "city": "Addis Ababa",
      "subCity": "Bole",
      "woreda": "03",
      "houseNumber": "123"
    },
    "childOrders": [
      {
        "orderId": 1,
        "sellerId": 10,
        "sellerName": "Abebe Crafts",
        "subtotal": 2400.00,
        "status": "pending_payment"
      }
    ]
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 401 | Authentication required |
| 403 | Insufficient permissions or checkout belongs to another customer |
| 404 | Checkout not found |
| 500 | Unexpected server error |

---

## 3. Backend File Structure

Use the existing backend architecture established in T-01.

```text
backend/
└── src/
    └── features/
        └── orders/
            ├── controllers/
            │   └── checkout.controller.js
            ├── routes/
            │   └── checkout.routes.js
            ├── services/
            │   └── checkout.service.js
            ├── validators/
            │   └── checkout.validation.js
            └── models/
                └── checkout.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| checkout.validation.js | Validate checkout input (address) |
| checkout.controller.js | Handle checkout requests and responses |
| checkout.service.js | Execute checkout business logic and atomic reservation |
| checkout.model.js | Handle checkout database operations |
| checkout.routes.js | Define checkout endpoints and apply middleware |

---

## 4. Implementation Instructions

### Step 1: Checkout Validation

Implement validation in `checkout.validation.js`.

Validate:

- `addressId` is a positive integer when provided.
- `address` object has required fields (fullName, phone, region, city) when provided. Optional `additionalDetails` maps to `customer_addresses.additional_details` / `order_delivery_addresses.additional_details` (no `landmark` column exists in the ERD).
- At least one of `addressId` or `address` is provided.
- Reject unknown request fields with `400 Bad Request`.

### Step 2: Checkout Model Operations

Implement database operations in `checkout.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Responsibilities:

- Find or create address for the customer.
- Fetch cart items for the customer.
- Verify all cart items have sufficient available stock.
- Reserve stock atomically for all cart items.
- Create parent checkout record.
- Create seller child orders.
- Create planned shipments.
- Return checkout with child orders and reservation expiry.

**Transaction requirement:**

All operations (stock reservation, checkout creation, child order creation, shipment creation) must occur within a single PostgreSQL transaction. If any step fails, roll back everything.

### Step 3: Checkout Service

Implement service in `checkout.service.js`.

The service must:

1. Receive validated checkout input.
2. Verify the authenticated user's role is `customer` (T-13).
3. Verify the customer has fewer than 3 unpaid checkouts.
4. Fetch and validate cart items (non-empty, all approved, sufficient stock).
5. Resolve address (existing or create new).
6. Acquire a shared pool client and begin a transaction.
7. Reserve stock atomically for all cart items (T-28 reserve method).
8. Create parent checkout record (`checkouts.checkout_status = 'pending_payment'`, `payment_deadline`).
9. Create seller child orders and planned shipments (`T-42` — must run before `T-41` so `order_id` and `delivery_id` satisfy foreign keys).
10. Persist immutable snapshots (`T-41` — inserts `order_items`, `delivery_items`, and `order_delivery_addresses`).
11. Commit; otherwise roll back (releasing any reservations).
12. Release the client in all paths.
13. Return safe checkout information with reservation expiry.

### Step 4: Checkout Controller

Implement controller in `checkout.controller.js`.

Responsibilities:

1. Extract checkout input from `req.body`.
2. Call checkout service.
3. Return HTTP `201 Created` after successful checkout.
4. Return HTTP `400 Bad Request` for invalid data or insufficient stock.
5. Return HTTP `409 Conflict` for too many unpaid checkouts.
6. Return HTTP `404 Not Found` for missing address.
7. Pass unexpected errors to centralized error middleware.

### Step 5: Checkout Routes

In `checkout.routes.js`, define:

```text
POST /api/checkouts         → createCheckout
GET  /api/checkouts/:checkoutId → getCheckout
```

Connect each route to authentication and authorization middleware (T-13, `customer` role).

### Step 6: Database Requirements

Use the existing database design defined in T-02.

**Existing tables (ERD-aligned):**

- `checkouts` (checkout_id, customer_id, cart_id, checkout_status, subtotal, delivery_total, commission_total, total_amount, currency, appeal_window_hours, appeal_window_setting_version_id, payment_deadline, created_at, updated_at). *(API field `reservationExpiresAt` maps to `payment_deadline` / `stock_reservations.expires_at`.)*
- `orders` (order_id, checkout_id, order_number, customer_id, seller_id, order_status, payment_status, subtotal, delivery_total, commission_total, total_amount, currency, created_at, updated_at).
- `deliveries` (delivery_id, order_id, seller_id, delivery_fee_type, delivery_fee, delivery_fee_rule_version_id, currency, delivery_model, delivery_status, created_at, updated_at).
- `delivery_items` (delivery_item_id, delivery_id, order_item_id, quantity, created_at).
- `checkout_items` / `order_items` (item snapshots).
- `customer_addresses` (selected delivery address snapshot copied into `order_delivery_addresses`).

**Database constraints:**

- Checkout ID must be a primary key.
- Customer ID must reference `customer_profiles.customer_id`.
- Source address ID (when selected from saved addresses) must reference `customer_addresses.address_id`.
- Order ID must be a primary key.
- Checkout ID must reference `checkouts.checkout_id`.
- Seller ID must reference `seller_profiles.seller_id`.
- Delivery ID must be a primary key.
- Order ID must reference `orders.order_id`.
- Status values must match the ERD enums (`checkout_status`, `order_status`, `delivery_status`).

**Reservation TTL:**

Default 15 minutes (configurable via system settings, T-82). Reservation expiry worker (T-01) releases expired reservations.

---

## 5. Checkout Logic

1. Client sends a checkout request with address.
2. Apply authentication and customer role checks.
3. Validate input.
4. Verify customer has fewer than 3 unpaid checkouts.
5. Fetch cart; verify non-empty and all items approved with sufficient stock.
6. Resolve address (existing or new).
7. Acquire a shared pool client and begin a transaction.
8. Reserve stock atomically for all cart items (T-28).
9. Create parent checkout record with `checkout_status = 'pending_payment'` and `payment_deadline` (exposed as `reservationExpiresAt` in JSON).
10. Create seller child orders and planned shipments (`T-42` — inserts `orders` and `deliveries` first so FKs exist).
11. Persist immutable snapshots (`T-41` — inserts `order_items`, `delivery_items`, and `order_delivery_addresses` using the `order_id` and `delivery_id` values created in step 10).
12. Commit; otherwise roll back (releasing reservations).
13. Return HTTP `201 Created` with checkout details.
14. Release the database client.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Missing authentication: return `401 Unauthorized`.
- Non-customer: return `403 Forbidden`.
- Insufficient stock: return `400 Bad Request`.
- Too many unpaid checkouts: return `409 Conflict`.
- Missing address: return `404 Not Found`.
- Other errors: roll back and pass to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Enforce customer scoping on the backend.
- Never trust client-supplied customer_id or cart ownership.
- Atomic stock reservation prevents overselling.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Checkout Request"]
    B["Authenticate User"]
    C["Check Customer Role"]
    D{"Is Customer?"}
    E["Return 403 Forbidden"]
    F["Validate Input"]
    G{"Valid?"}
    H["Return 400 Bad Request"]
    I["Check Unpaid Checkout Limit"]
    J{"Under Limit?"}
    K["Return 409 Conflict"]
    L["Fetch and Validate Cart"]
    M{"Cart Valid?"}
    N["Return 400 Bad Request"]
    O["Resolve Address"]
    P{"Address Valid?"}
    Q["Return 404 Not Found"]
    R["Acquire Shared Pool Client"]
    S["Begin Database Transaction"]
    T["Reserve Stock for All Items"]
    U{"All Reserved?"}
    V["Roll Back; Release Reservations"]
    W["Centralized Error Handling"]
    X["Create Parent Checkout"]
    Y["Create Seller Child Orders"]
    Z["Create Planned Shipments"]
    AA["Commit Transaction"]
    AB["Return 201 Created"]
    AC["Release Database Client"]

    A --> B --> C --> D
    D -- No --> E
    D -- Yes --> F --> G
    G -- No --> H
    G -- Yes --> I --> J
    J -- No --> K
    J -- Yes --> L --> M
    M -- No --> N
    M -- Yes --> O --> P
    P -- No --> Q
    P -- Yes --> R --> S --> T --> U
    U -- No --> V --> W
    U -- Yes --> X --> Y --> Z --> AA --> AB --> AC
    S --> V
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-40-multi-seller-checkout

# Make your changes

git add .
git commit -m "[T-40] Implement multi-seller checkout"

git push origin feature/T-40-multi-seller-checkout
```

Create a Pull Request from:

`feature/T-40-multi-seller-checkout`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Checkout endpoint creates parent checkout.
- [ ] Atomic stock reservation works for all items.
- [ ] Insufficient stock rejects entire checkout.
- [ ] Seller child orders are created per seller.
- [ ] Planned shipments are created.
- [ ] Address selection and creation work.
- [ ] Unpaid checkout limit (3) is enforced.
- [ ] Reservation expiry is set (15 minutes default).
- [ ] Reservation expiry worker releases stock.
- [ ] Cross-customer access is rejected.
- [ ] Unauthenticated requests are rejected with 401.
- [ ] Non-customer requests are rejected with 403.
- [ ] Missing address returns 404.
- [ ] Too many unpaid checkouts returns 409.
- [ ] Database constraints are enforced.
- [ ] Write operations use the shared PostgreSQL pool.
- [ ] Multi-row operations use database transactions.
- [ ] Failed transactions roll back.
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
| Create checkout with valid cart | 201 Created; checkout + child orders + shipments |
| Create checkout with insufficient stock | 400 Bad Request; no reservation |
| Create checkout with empty cart | 400 Bad Request |
| Create checkout exceeding unpaid limit | 409 Conflict |
| Create checkout with existing address | 201 Created; address linked |
| Create checkout with new address | 201 Created; address created |
| Get checkout as owner | 200 OK; checkout details |
| Get checkout as another customer | 403 Forbidden |
| Atomic reservation under concurrency | No overselling |
| Reservation expiry releases stock | Stock restored after TTL |
| Unauthenticated request | 401 Unauthorized |
| Non-customer request | 403 Forbidden |
| Response inspection | No internal database details exposed |

Use the isolated test database defined by T-01. Tests must cover atomic reservation, all-or-nothing validation, unpaid limit, address handling, transaction rollback, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Multi-seller checkout API is implemented.
- [ ] Checkout creates parent checkout with child orders.
- [ ] Atomic stock reservation works for all items.
- [ ] Insufficient stock rejects entire checkout.
- [ ] Seller child orders are created per seller.
- [ ] Planned shipments are created.
- [ ] Address selection and creation work.
- [ ] Unpaid checkout limit (3) is enforced.
- [ ] Reservation expiry is set and worker releases stock.
- [ ] Cross-customer access is rejected.
- [ ] Unauthenticated requests return 401.
- [ ] Non-customer requests return 403.
- [ ] Missing address returns 404.
- [ ] Too many unpaid checkouts returns 409.
- [ ] Database constraints are enforced.
- [ ] Write operations use the shared PostgreSQL pool.
- [ ] Multi-row operations use database transactions.
- [ ] Failed transactions roll back.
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
| T-24 | Seller Product Management |
| T-28 | Seller Inventory Management |
| T-39 | Shopping Cart |

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `checkouts`, `orders`, `deliveries`, `delivery_items`, `customer_addresses`, `carts`, `cart_items` table structures.
- T-03 provides and verifies database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-13 provides authentication and authorization middleware and the `customer` role check.
- T-24 provides product management; only approved products can be checked out.
- T-28 provides inventory management; stock reservation is used.
- T-39 provides the shopping cart; checkout consumes cart items.
- The database migration defining checkouts, orders, shipments, and addresses has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-41 | Checkout Snapshot Persistence | Stores immutable purchase snapshots |
| T-42 | Seller Child-Order Creation | Atomic child order creation |
| T-44 | Checkout Process (Frontend) | Frontend checkout interface |
| T-45 | Telebirr Adapter | Payment initiation |
| T-47 | Payment State Management | Payment state transitions |

---

## 12. Out of Scope

The following functionality is not implemented in T-40:

- Checkout snapshot persistence (T-41).
- Seller child-order creation details beyond basic creation (T-42).
- Frontend checkout page (T-44).
- Payment processing (T-45/T-47).
- Order management (T-49/T-50/T-51).
- Delivery management (T-52).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-40  
**Task Name:** Multi-Seller Checkout  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, T-24, T-28, and T-39 are implemented and test-ready.

---

**Important:** T-40 implements multi-seller single-transaction checkout. It atomically validates stock, reserves inventory, creates a parent checkout with seller child orders and planned shipments, and enforces the unpaid checkout limit.
