# Task: Seller Inventory Management

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-28  
**Task Name:** Seller Inventory Management  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13/T-24/T-25/T-26/T-27  
**Reference:** `/Technical_Architecture/backend/catalog/inventory-management.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement transactional inventory management for the Ethiopian Cultural Marketplace.

Sellers manage stock quantities for their products and variants. The system prevents negative inventory, supports stock reservations during checkout, records stock movements, and enforces stock ceilings. All stock operations are atomic and safe under concurrency.

---

## 1.1 Approved T-28 Decisions

### Stock Model

Inventory is tracked at the variant level (`product_variants.stock_quantity` and `reserved_quantity`). Product-level availability is derived from variant stock.

### Stock Ceiling

Each variant has a `stock_ceiling` defining the maximum allowed stock quantity. Updates that would exceed the ceiling are rejected.

### Reservations

During checkout, stock is reserved atomically using `reserved_quantity`. Available stock = `stock_quantity - reserved_quantity`. A reservation succeeds only if available stock >= requested quantity.

### Stock Movements

Every stock change creates an immutable record in `stock_movements` with reason, quantity, and actor.

### Negative Inventory Prevention

Stock quantity and available stock can never go below zero. Database constraints and atomic SQL guards enforce this.

### Concurrency

Stock updates use atomic SQL statements with row-level locking. Concurrent operations are serialized per variant.

---

## 2. API Documentation

### 2.1 Get Inventory

**Endpoint:** `GET /api/seller/inventory`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/seller/inventory |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |

**Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| productId | Integer | No | Filter by product ID. |
| lowStock | Boolean | No | When `true`, only variants below a threshold. |
| page | Integer | No | Page number, default 1. |
| limit | Integer | No | Page size, default 20, maximum 100. |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "data": [
    {
      "productId": 1,
      "productName": "Habesha Kemis",
      "variantId": 1,
      "sku": "HK-RED-M",
      "variantName": "Red - Medium",
      "stockQuantity": 10,
      "reservedQuantity": 2,
      "availableQuantity": 8,
      "stockCeiling": 50,
      "lowStock": false
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 5
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 401 | Authentication required |
| 403 | Insufficient permissions or not a seller |
| 500 | Unexpected server error |

---

### 2.2 Update Stock

**Endpoint:** `PATCH /api/seller/inventory/:variantId`

**Request**

| Property | Value |
|---|---|
| Method | PATCH |
| URL | /api/seller/inventory/:variantId |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |
| Permission | `manage_inventory` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| variantId | Integer | Yes | The ID of the variant to update. |

**Request body:**

Example:

```json
{
  "adjustment": 5,
  "reason": "restock",
  "stockCeiling": 50
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| adjustment | Integer | Yes | Stock adjustment (positive to add, negative to remove). |
| reason | String | No | Reason for the adjustment (e.g., `restock`, `correction`, `damage`). |
| stockCeiling | Integer | No | Updated stock ceiling. Must be >= current stock. |

**Validation rules:**

1. The variant must exist and belong to the authenticated seller's product.
2. `adjustment` must be a non-zero integer.
3. Resulting stock must not be negative.
4. Resulting stock must not exceed `stockCeiling`.
5. `stockCeiling`, when provided, must be >= resulting stock.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Inventory updated successfully.",
  "data": {
    "variantId": 1,
    "previousStock": 10,
    "newStock": 15,
    "reservedQuantity": 2,
    "availableQuantity": 13
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid adjustment or ceiling exceeded |
| 401 | Authentication required |
| 403 | Insufficient permissions or variant belongs to another seller |
| 404 | Variant not found |
| 500 | Unexpected server error |

---

### 2.3 Reserve Stock (Internal — Checkout)

**Endpoint:** Internal service method (called by T-40 Multi-Seller Checkout)

**Request (internal):**

| Property | Value |
|---|---|
| Method | Internal |
| Caller | T-40 Multi-Seller Checkout |
| Authentication | N/A (server-side) |

**Parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| variantId | Integer | Yes | The variant to reserve. |
| quantity | Integer | Yes | Quantity to reserve. |
| checkoutId | Integer | Yes | The checkout reserving the stock. |

**Response (internal):**

Returns success with reserved quantity, or failure if insufficient available stock.

**Error conditions:**

| Condition | Result |
|---|---|
| Insufficient available stock | Reservation fails; checkout rolled back |
| Variant not found | Reservation fails; checkout rolled back |
| Ceiling exceeded | Not applicable (reservation does not change stock_quantity) |

---

### 2.4 Release Reservation (Internal — Payment/Expiry)

**Endpoint:** Internal service method (called by T-45/T-47 on payment failure/expiry)

**Request (internal):**

| Property | Value |
|---|---|
| Method | Internal |
| Caller | Payment state management / reservation expiry worker |
| Authentication | N/A (server-side) |

**Parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| variantId | Integer | Yes | The variant to release. |
| quantity | Integer | Yes | Quantity to release. |
| checkoutId | Integer | Yes | The checkout releasing the reservation. |

**Response (internal):**

Returns success with released quantity.

---

### 2.5 Get Stock Movements

**Endpoint:** `GET /api/seller/inventory/:variantId/movements`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/seller/inventory/:variantId/movements |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| variantId | Integer | Yes | The variant ID. |

**Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| page | Integer | No | Page number, default 1. |
| limit | Integer | No | Page size, default 20, maximum 100. |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "data": [
    {
      "movementId": 1,
      "variantId": 1,
      "changeType": "restock",
      "quantityChange": 5,
      "previousStock": 10,
      "newStock": 15,
      "actorUserId": 10,
      "createdAt": "2026-01-03T00:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 3
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 401 | Authentication required |
| 403 | Insufficient permissions or variant belongs to another seller |
| 404 | Variant not found |
| 500 | Unexpected server error |

---

## 3. Backend File Structure

Use the existing backend architecture established in T-01.

```text
backend/
└── src/
    └── features/
        └── catalog/
            └── inventory/
                ├── controllers/
                │   └── inventory.controller.js
                ├── routes/
                │   └── inventory.routes.js
                ├── services/
                │   └── inventory.service.js
                ├── validators/
                │   └── inventory.validation.js
                └── models/
                    └── inventory.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| inventory.validation.js | Validate stock adjustment input |
| inventory.controller.js | Handle inventory requests and responses |
| inventory.service.js | Execute inventory business logic and seller scoping |
| inventory.model.js | Handle inventory database operations |
| inventory.routes.js | Define inventory endpoints and apply middleware |

---

## 4. Implementation Instructions

### Step 1: Inventory Validation

Implement validation in `inventory.validation.js`.

Validate:

- `adjustment` is a non-zero integer.
- `stockCeiling` is a non-negative integer when provided.
- `variantId` path parameter is a positive integer.
- `reason` is a non-empty string when provided.

Reject invalid input with `400 Bad Request`.

### Step 2: Inventory Model Operations

Implement database operations in `inventory.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Responsibilities:

- Fetch inventory by seller (with pagination).
- Fetch variant by ID with ownership check.
- Update stock quantity atomically with ceiling check.
- Reserve stock atomically (`reserved_quantity += qty WHERE stock_quantity - reserved_quantity >= qty`).
- Release reservation atomically (`reserved_quantity -= qty`).
- Insert inventory movement record.
- Fetch stock movements by variant.

**Transaction requirement:**

Stock update and movement insert must use the same PostgreSQL transaction client. Reservation and release operations must be atomic SQL statements.

### Step 3: Inventory Service

Implement service in `inventory.service.js`.

The service must:

1. Receive validated inventory input.
2. Verify the authenticated user's role is `seller` through T-13.
3. Enforce seller isolation: sellers manage only their own variants.
4. Verify ceiling constraints.
5. Acquire a client from the shared pool and begin a transaction.
6. Update stock and insert movement record.
7. Commit; otherwise roll back.
8. Release the client in all paths.
9. Return safe inventory information.

### Step 4: Inventory Controller

Implement controller in `inventory.controller.js`.

Responsibilities:

1. Extract parameters from `req.params`, `req.body`, `req.query`.
2. Call inventory service.
3. Return HTTP `200 OK` with inventory data.
4. Return HTTP `404 Not Found` for missing variants.
5. Return HTTP `403 Forbidden` for cross-seller access.
6. Pass unexpected errors to centralized error middleware.

### Step 5: Inventory Routes

In `inventory.routes.js`, define:

```text
GET    /api/seller/inventory                    → getInventory
PATCH  /api/seller/inventory/:variantId         → updateStock
GET    /api/seller/inventory/:variantId/movements → getMovements
```

Connect each route to:

1. Authentication middleware.
2. Authorization middleware (`authorizeRoles("seller")`, `authorizePermission("manage_inventory")`).
3. Validation middleware.
4. Controller.

### Step 6: Database Requirements

Use the existing database design defined in T-02.

**Existing tables (with schema gap noted):**

- `product_variants`: `stock_quantity`, `reserved_quantity`. *(`stock_ceiling` is a **schema gap / pending ERD change** — not present on `product_variants` in the current ERD.)*
- `stock_movements`: movement records (ERD table name; not `inventory_movements`).

> **ERD alignment note:** Do not add or rely on `product_variants.stock_ceiling` in migrations until approved and added to `db_ design.md` and `T-02`/`T-03`.

**Database constraints:**

```sql
CHECK (stock_quantity >= 0)
CHECK (reserved_quantity >= 0)
CHECK (reserved_quantity <= stock_quantity)
CHECK (stock_quantity <= stock_ceiling)
```

**Atomic reservation SQL:**

```sql
UPDATE product_variants
SET reserved_quantity = reserved_quantity + :qty
WHERE variant_id = :id
  AND stock_quantity - reserved_quantity >= :qty;
```

Zero rows updated means insufficient stock.

---

## 5. Inventory Logic

### Update Stock

1. Client sends a stock adjustment request.
2. Apply authentication and seller role checks.
3. Verify the variant exists and belongs to the authenticated seller.
4. Validate resulting stock is non-negative and within ceiling.
5. Acquire a shared pool client and begin a transaction.
6. Update `stock_quantity`.
7. Insert a `stock_movements` record.
8. Commit; otherwise roll back.
9. Return HTTP `200 OK` with previous and new stock.
10. Release the database client.

### Reserve Stock (Checkout)

1. T-40 calls the reserve method with variant ID, quantity, and checkout ID.
2. Execute atomic reservation SQL.
3. If zero rows updated, return failure (insufficient stock).
4. Return success.

### Release Reservation

1. Payment fails or reservation expires.
2. Execute atomic release SQL (`reserved_quantity -= qty`).
3. Return success.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Missing authentication: return `401 Unauthorized`.
- Cross-seller access: return `403 Forbidden`.
- Missing variant: return `404 Not Found`.
- Negative stock or ceiling exceeded: return `400 Bad Request`.
- Other errors: roll back and pass to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Enforce stock constraints at the database level.
- Never trust client-supplied seller or variant ownership.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Inventory Request"]
    B["Authenticate User"]
    C["Check Seller Role"]
    D{"Is Seller?"}
    E["Return 403 Forbidden"]
    F["Validate Input"]
    G{"Valid?"}
    H["Return 400 Bad Request"]
    I["Check Variant Ownership"]
    J{"Owned by Seller?"}
    K["Return 403 Forbidden"]
    L["Acquire Shared Pool Client"]
    M["Begin Database Transaction"]
    N["Update Stock Quantity"]
    O["Insert Movement Record"]
    P{"Success?"}
    Q["Roll Back Transaction"]
    R["Centralized Error Handling"]
    S["Commit Transaction"]
    T["Return 200 OK"]
    U["Release Database Client"]

    A --> B --> C --> D
    D -- No --> E
    D -- Yes --> F --> G
    G -- No --> H
    G -- Yes --> I --> J
    J -- No --> K
    J -- Yes --> L --> M --> N --> O --> P
    P -- No --> Q --> R
    P -- Yes --> S --> T --> U
    M --> Q
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-28-seller-inventory-management

# Make your changes

git add .
git commit -m "[T-28] Implement seller inventory management"

git push origin feature/T-28-seller-inventory-management
```

Create a Pull Request from:

`feature/T-28-seller-inventory-management`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Get inventory endpoint returns seller's variants.
- [ ] Update stock endpoint adjusts stock.
- [ ] Stock movement record is created.
- [ ] Negative stock is prevented.
- [ ] Stock ceiling is enforced.
- [ ] Reservation is atomic (zero rows = insufficient stock).
- [ ] Release reservation works.
- [ ] Concurrent operations are safe.
- [ ] Sellers cannot manage other sellers' inventory.
- [ ] Unauthenticated requests are rejected with 401.
- [ ] Non-seller requests are rejected with 403.
- [ ] Missing variant returns 404.
- [ ] Database constraints enforce stock >= 0 and reserved <= stock.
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
| Get inventory as seller | 200 OK; seller's variants returned |
| Get inventory as non-seller | 403 Forbidden |
| Update stock with positive adjustment | 200 OK; stock increased, movement recorded |
| Update stock with negative adjustment | 200 OK; stock decreased, movement recorded |
| Update stock resulting in negative | 400 Bad Request |
| Update stock exceeding ceiling | 400 Bad Request |
| Reserve stock with sufficient available | Success; reserved_quantity increased |
| Reserve stock with insufficient available | Failure; zero rows updated |
| Release reservation | Success; reserved_quantity decreased |
| Concurrent reservations | Atomic; no overselling |
| Cross-seller inventory access | 403 Forbidden |
| Missing variant | 404 Not Found |
| Response inspection | No internal database details exposed |

Use the isolated test database defined by T-01. Tests must cover seller isolation, atomic operations, concurrency, ceiling enforcement, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Seller inventory management is implemented.
- [ ] Get inventory endpoint returns seller's variants.
- [ ] Update stock endpoint adjusts stock atomically.
- [ ] Stock movement record is created for each change.
- [ ] Negative stock is prevented.
- [ ] Stock ceiling is enforced.
- [ ] Reservation is atomic and safe under concurrency.
- [ ] Release reservation works correctly.
- [ ] Sellers cannot manage other sellers' inventory.
- [ ] Unauthenticated requests return 401.
- [ ] Non-seller requests return 403.
- [ ] Missing variant returns 404.
- [ ] Database constraints enforce stock >= 0 and reserved <= stock.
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

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `product_variants` and `stock_movements` table structures.
- T-03 provides and verifies database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-13 provides authentication and authorization middleware and the `manage_inventory` permission check (seeded by T-03).
- T-24 provides product and variant management endpoints.
- The database migration defining variants, stock fields, and inventory movements has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-40 | Multi-Seller Checkout | Uses reserve/release stock |
| T-45 | Telebirr Adapter | Triggers release on payment failure |
| T-47 | Payment State Management | Triggers release on expiry |
| T-96 | Seller Dashboard API | Inventory status data |

---

## 12. Out of Scope

The following functionality is not implemented in T-28:

- Product CRUD (T-24).
- Product approval workflow (T-25).
- Public product search (T-26).
- Checkout and order creation (T-40/T-42).
- Payment processing (T-45/T-47).
- Frontend inventory pages (T-32/T-56).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-28  
**Task Name:** Seller Inventory Management  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, and T-24 are implemented and test-ready.

---

**Important:** T-28 implements transactional inventory management. Stock operations are atomic and safe under concurrency. Negative inventory is prevented at both application and database levels.
