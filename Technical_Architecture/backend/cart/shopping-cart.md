# Task: Shopping Cart

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Task ID:** T-39  
**Task Name:** Shopping Cart  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13/T-24/T-28  
**Reference:** `/Technical_Architecture/backend/cart/shopping-cart.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the authenticated customer shopping cart for the Ethiopian Cultural Marketplace.

The cart supports add, quantity update, remove, subtotal, and live-stock operations across multiple sellers.

---

## 1.1 Approved T-39 Decisions

### Cart Ownership

One active cart per customer. Cart is customer-scoped and persisted server-side.

### Multi-Seller

A cart may contain products from multiple sellers. Items are grouped by seller at checkout.

### Stock Validation

Cart operations validate stock availability (available = stock - reserved). Insufficient stock prevents add/update.

### Price Snapshot

Cart displays current product price. Immutable price snapshot is created at checkout (T-40/T-41).

### Item Uniqueness

A cart line is unique per (cart, product, variant). Adding the same variant increments quantity.

### Quantity Limits

Per-item quantity must be >= 1 and <= available stock.

---

## 2. API Documentation

### 2.1 Get Cart

**Endpoint:** `GET /api/cart`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/cart |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `customer` |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "data": {
    "cartId": 1,
    "customerId": 5,
    "items": [
      {
        "itemId": 1,
        "productId": 1,
        "productName": "Habesha Kemis",
        "productSlug": "habesha-kemis",
        "variantId": 1,
        "variantName": "Red - Medium",
        "sku": "HK-RED-M",
        "unitPrice": 1200.00,
        "currency": "ETB",
        "quantity": 2,
        "lineSubtotal": 2400.00,
        "availableStock": 8,
        "sellerId": 10,
        "sellerName": "Abebe Crafts"
      }
    ],
    "subtotal": 2400.00,
    "currency": "ETB"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 401 | Authentication required |
| 403 | Insufficient permissions or not a customer |
| 500 | Unexpected server error |

---

### 2.2 Add Item to Cart

**Endpoint:** `POST /api/cart/items`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/cart/items |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `customer` |

**Request body:**

Example:

```json
{
  "productId": 1,
  "variantId": 1,
  "quantity": 2
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| productId | Integer | Yes | Approved product ID. |
| variantId | Integer | Yes | Variant ID belonging to the product. |
| quantity | Integer | Yes | Quantity to add; >= 1 and <= available stock. |

**Validation rules:**

1. Product must be `approved`.
2. Variant must belong to the product.
3. `quantity` must be >= 1 and <= available stock.
4. If the variant already exists in the cart, increment quantity (subject to available stock).

**Response**

**Successful response:** `201 Created`

Example:

```json
{
  "success": true,
  "message": "Item added to cart.",
  "data": {
    "cartId": 1,
    "itemId": 1
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid quantity or insufficient stock |
| 401 | Authentication required |
| 403 | Insufficient permissions or not a customer |
| 404 | Product or variant not found |
| 500 | Unexpected server error |

---

### 2.3 Update Item Quantity

**Endpoint:** `PATCH /api/cart/items/:itemId`

**Request**

| Property | Value |
|---|---|
| Method | PATCH |
| URL | /api/cart/items/:itemId |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `customer` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| itemId | Integer | Yes | The cart item ID. |

**Request body:**

Example:

```json
{
  "quantity": 3
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| quantity | Integer | Yes | New quantity; >= 1 and <= available stock. |

**Validation rules:**

1. The cart item must belong to the authenticated customer's cart.
2. `quantity` must be >= 1 and <= available stock.
3. Quantity of 0 is not allowed (use remove endpoint).

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Cart item updated.",
  "data": {
    "itemId": 1,
    "quantity": 3
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid quantity or insufficient stock |
| 401 | Authentication required |
| 403 | Insufficient permissions or item belongs to another customer |
| 404 | Cart item not found |
| 500 | Unexpected server error |

---

### 2.4 Remove Item from Cart

**Endpoint:** `DELETE /api/cart/items/:itemId`

**Request**

| Property | Value |
|---|---|
| Method | DELETE |
| URL | /api/cart/items/:itemId |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `customer` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| itemId | Integer | Yes | The cart item ID. |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Item removed from cart."
}
```

**Error responses:**

| Status | Description |
|---|---|
| 401 | Authentication required |
| 403 | Insufficient permissions or item belongs to another customer |
| 404 | Cart item not found |
| 500 | Unexpected server error |

---

### 2.5 Clear Cart

**Endpoint:** `DELETE /api/cart`

**Request**

| Property | Value |
|---|---|
| Method | DELETE |
| URL | /api/cart |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `customer` |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Cart cleared."
}
```

**Error responses:**

| Status | Description |
|---|---|
| 401 | Authentication required |
| 403 | Insufficient permissions or not a customer |
| 500 | Unexpected server error |

---

## 3. Backend File Structure

Use the existing backend architecture established in T-01.

```text
backend/
└── src/
    └── features/
        └── cart/
            ├── controllers/
            │   └── cart.controller.js
            ├── routes/
            │   └── cart.routes.js
            ├── services/
            │   └── cart.service.js
            ├── validators/
            │   └── cart.validation.js
            └── models/
                └── cart.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| cart.validation.js | Validate cart item input |
| cart.controller.js | Handle cart requests and responses |
| cart.service.js | Execute cart business logic and customer scoping |
| cart.model.js | Handle cart database operations |
| cart.routes.js | Define cart endpoints and apply middleware |

---

## 4. Implementation Instructions

### Step 1: Cart Validation

Implement validation in `cart.validation.js`.

Validate:

- `productId` is a positive integer.
- `variantId` is a positive integer.
- `quantity` is a positive integer >= 1.
- `itemId` path parameter is a positive integer.

Reject invalid input with `400 Bad Request`.

### Step 2: Cart Model Operations

Implement database operations in `cart.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Responsibilities:

- Find or create a cart for a customer.
- Find cart items by cart ID.
- Insert a cart item (or increment quantity if variant already exists). *(Validate `productId` from the request against `product_variants.product_id`; do **not** insert `product_id` into `cart_items`, as that column does not exist in the ERD.)*
- Update cart item quantity.
- Remove a cart item.
- Clear all cart items.
- Validate stock availability (available = stock - reserved).
- Return cart with items grouped and subtotals.

### Step 3: Cart Service

Implement service in `cart.service.js`.

The service must:

1. Receive validated cart input.
2. Verify the authenticated user's role is `customer` (T-13).
3. Verify product is `approved`.
4. Verify variant belongs to the product.
5. Validate stock availability.
6. Acquire a shared pool client and begin a transaction for multi-row operations.
7. Perform insert/update/remove through the same transaction client.
8. Commit; otherwise roll back.
9. Release the client in all paths.
10. Return safe cart information.

### Step 4: Cart Controller

Implement controller in `cart.controller.js`.

Responsibilities:

1. Extract parameters from `req.body` and `req.params`.
2. Call cart service.
3. Return HTTP `201 Created` for add, `200 OK` for others.
4. Return HTTP `404 Not Found` for missing items/products/variants.
5. Return HTTP `403 Forbidden` for cross-customer access.
6. Pass unexpected errors to centralized error middleware.

### Step 5: Cart Routes

In `cart.routes.js`, define:

```text
GET    /api/cart            → getCart
POST   /api/cart/items      → addItem
PATCH  /api/cart/items/:itemId → updateItem
DELETE /api/cart/items/:itemId → removeItem
DELETE /api/cart            → clearCart
```

Connect each route to authentication and authorization middleware (T-13, `customer` role).

### Step 6: Database Requirements

Use the existing database design defined in T-02.

**Existing tables (ERD-aligned):**

- `carts` (cart_id, customer_id, status, created_at, updated_at).
- `cart_items` (cart_item_id, cart_id, variant_id, quantity, added_at, updated_at). *(No `product_id` column on `cart_items` in ERD; product is resolved via `product_variants.product_id`.)*

**Database constraints:**

- Cart ID must be a primary key.
- Customer ID must reference `customer_profiles.customer_id`.
- `cart_item_id` must be a primary key.
- Cart ID must reference `carts.cart_id`.
- Variant ID must reference `product_variants.variant_id`.
- Quantity must be >= 1.
- Unique constraint on `(cart_id, variant_id)`.

---

## 5. Cart Logic

1. Client sends a cart operation request.
2. Apply authentication and customer role checks.
3. Validate input.
4. Verify product is approved and variant belongs to product.
5. Validate stock availability.
6. Acquire a shared pool client and begin a transaction (for multi-row ops).
7. Perform cart operation.
8. Commit; otherwise roll back.
9. Return HTTP response with cart data.
10. Release the database client.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Missing authentication: return `401 Unauthorized`.
- Non-customer: return `403 Forbidden`.
- Cross-customer access: return `403 Forbidden`.
- Missing product/variant/item: return `404 Not Found`.
- Insufficient stock: return `400 Bad Request`.
- Other errors: roll back and pass to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Enforce customer scoping on the backend.
- Never trust client-supplied customer_id or cart ownership.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Cart Request"]
    B["Authenticate User"]
    C["Check Customer Role"]
    D{"Is Customer?"}
    E["Return 403 Forbidden"]
    F["Validate Input"]
    G{"Valid?"}
    H["Return 400 Bad Request"]
    I["Check Product/Variant"]
    J{"Valid Product/Variant?"}
    K["Return 404 Not Found"]
    L["Check Stock Availability"]
    M{"Sufficient Stock?"}
    N["Return 400 Bad Request"]
    O["Acquire Shared Pool Client"]
    P["Begin Database Transaction"]
    Q["Execute Cart Operation"]
    R{"Success?"}
    S["Roll Back Transaction"]
    T["Centralized Error Handling"]
    U["Commit Transaction"]
    V["Return 200/201 OK"]
    W["Release Database Client"]

    A --> B --> C --> D
    D -- No --> E
    D -- Yes --> F --> G
    G -- No --> H
    G -- Yes --> I --> J
    J -- No --> K
    J -- Yes --> L --> M
    M -- No --> N
    M -- Yes --> O --> P --> Q --> R
    R -- No --> S --> T
    R -- Yes --> U --> V --> W
    P --> S
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-39-shopping-cart

# Make your changes

git add .
git commit -m "[T-39] Implement shopping cart"

git push origin feature/T-39-shopping-cart
```

Create a Pull Request from:

`feature/T-39-shopping-cart`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Get cart endpoint returns customer's cart.
- [ ] Add item endpoint works with valid input.
- [ ] Update item quantity endpoint works.
- [ ] Remove item endpoint works.
- [ ] Clear cart endpoint works.
- [ ] Duplicate variant increments quantity.
- [ ] Insufficient stock is rejected.
- [ ] Only approved products can be added.
- [ ] Cross-customer access is rejected.
- [ ] Unauthenticated requests are rejected with 401.
- [ ] Non-customer requests are rejected with 403.
- [ ] Missing item/product/variant returns 404.
- [ ] Database constraints enforce quantity >= 1.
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
| Get cart as customer | 200 OK; cart returned |
| Get cart as non-customer | 403 Forbidden |
| Add item with valid input | 201 Created; item added |
| Add duplicate variant | 201 Created; quantity incremented |
| Add item with insufficient stock | 400 Bad Request |
| Add non-approved product | 400 Bad Request or 404 |
| Update item quantity | 200 OK; quantity updated |
| Update item exceeding stock | 400 Bad Request |
| Remove item | 200 OK; item removed |
| Clear cart | 200 OK; cart emptied |
| Cross-customer item access | 403 Forbidden |
| Missing item | 404 Not Found |
| Unauthenticated request | 401 Unauthorized |
| Response inspection | No internal database details exposed |

Use the isolated test database defined by T-01. Tests must cover customer scoping, stock validation, duplicate handling, transaction rollback, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Shopping cart API is implemented.
- [ ] Get cart endpoint returns customer's cart with subtotals.
- [ ] Add item endpoint works with validation.
- [ ] Update item quantity endpoint works.
- [ ] Remove item endpoint works.
- [ ] Clear cart endpoint works.
- [ ] Duplicate variant increments quantity.
- [ ] Insufficient stock is rejected.
- [ ] Only approved products can be added.
- [ ] Cross-customer access is rejected.
- [ ] Unauthenticated requests return 401.
- [ ] Non-customer requests return 403.
- [ ] Missing item/product/variant returns 404.
- [ ] Database constraints enforce quantity >= 1.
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

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `carts` and `cart_items` table structures.
- T-03 provides and verifies database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-13 provides authentication and authorization middleware and the `customer` role check.
- T-24 provides product management; only approved products can be added.
- T-28 provides inventory management; stock availability is validated.
- The database migration defining carts and cart_items has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-40 | Multi-Seller Checkout | Consumes the cart |
| T-43 | Shopping Cart Page (Frontend) | Frontend cart interface |

---

## 12. Out of Scope

The following functionality is not implemented in T-39:

- Checkout (T-40/T-41/T-42).
- Frontend cart page (T-43).
- Product management (T-24).
- Inventory management (T-28).
- Payment processing (T-45/T-47).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-39  
**Task Name:** Shopping Cart  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, T-24, and T-28 are implemented and test-ready.

---

**Important:** T-39 implements the authenticated customer shopping cart. It supports multi-seller items, stock validation, and server-side persistence. Checkout is handled by T-40.
