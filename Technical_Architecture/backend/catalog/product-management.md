# Task: Seller Product Management

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-24  
**Task Name:** Seller Product Management  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13/T-23  
**Reference:** `/Technical_Architecture/backend/catalog/product-management.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement backend seller-owned product and variant management for the Ethiopian Cultural Marketplace.

Sellers can create, read, update, and remove their own product listings, including variants, images, pricing, and inventory. Only approved sellers may publish active products, and sellers may mutate only their own products and inventory.

Price must be greater than zero. Stock quantities cannot be negative. Products are linked to categories created in T-23.

---

## 1.1 Approved T-24 Decisions

### Product Lifecycle

Product status values:

- `draft` — product is being edited; not visible to customers.
- `active` — product is visible and purchasable (only for approved sellers).
- `inactive` — product is hidden but retained.
- `removed` — product is logically deleted; retained for historical order records.

### Variants

A product may have multiple variants (for example, size or color). Each variant has its own SKU, price, and stock quantity. Variant price must be greater than zero; variant stock must be non-negative.

### Images

Products support multiple image URLs. Images are stored through the secure file storage path defined in T-91; T-24 records image URLs and ordering only.

### Price Validation

Product base price and variant price must be greater than zero. Prices are stored in Ethiopian Birr (ETB) as the default currency.

### Inventory

Product-level and variant-level stock must be non-negative. Inventory updates are transactional and prevent overselling.

### Seller Isolation

Sellers can manage only products belonging to their own seller account. Cross-seller product access is rejected with `403 Forbidden`.

### Publishing Restriction

Only verified/approved sellers may set a product to `active`. Draft and inactive products do not require approval. T-20 enforces that only approved sellers can publish active products.

---

## 2. API Documentation

### 2.1 List Seller Products

**Endpoint:** `GET /api/seller/products`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/seller/products |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |

**Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| status | String | No | Filter by product status (`draft`, `active`, `inactive`, `removed`). |
| categoryId | Integer | No | Filter by category ID. |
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
      "id": 1,
      "sellerId": 10,
      "categoryId": 1,
      "name": "Habesha Kemis",
      "slug": "habesha-kemis",
      "description": "Traditional Ethiopian clothing.",
      "basePrice": 1200.00,
      "currency": "ETB",
      "deliveryFeeType": "free",
      "deliveryFee": 0.00,
      "status": "active",
      "createdAt": "2026-01-01T00:00:00Z",
      "updatedAt": "2026-01-01T00:00:00Z",
      "variants": [
        {
          "id": 1,
          "sku": "HK-RED-M",
          "name": "Red - Medium",
          "price": 1200.00,
          "stock": 10,
          "status": "active"
        }
      ],
      "images": [
        {
          "id": 1,
          "url": "https://storage.example.com/products/1/img1.jpg",
          "sortOrder": 1,
          "isPrimary": true
        }
      ]
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 25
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

### 2.2 Get Seller Product

**Endpoint:** `GET /api/seller/products/:productId`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/seller/products/:productId |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| productId | Integer | Yes | The ID of the product to retrieve. |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "data": {
    "id": 1,
    "sellerId": 10,
    "categoryId": 1,
    "name": "Habesha Kemis",
    "slug": "habesha-kemis",
    "description": "Traditional Ethiopian clothing.",
    "basePrice": 1200.00,
    "currency": "ETB",
    "status": "active",
    "createdAt": "2026-01-01T00:00:00Z",
    "updatedAt": "2026-01-01T00:00:00Z",
    "variants": [],
    "images": []
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 401 | Authentication required |
| 403 | Insufficient permissions or product belongs to another seller |
| 404 | Product not found |
| 500 | Unexpected server error |

---

### 2.3 Create Product

**Endpoint:** `POST /api/seller/products`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/seller/products |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |
| Permission | `manage_products` |

**Request body:**

Example:

```json
{
  "categoryId": 1,
  "name": "Habesha Kemis",
  "slug": "habesha-kemis",
  "description": "Traditional Ethiopian clothing.",
  "basePrice": 1200.00,
  "currency": "ETB",
  "deliveryFeeType": "free",
  "deliveryFee": 0.00,
  "status": "draft",
  "variants": [
    {
      "sku": "HK-RED-M",
      "name": "Red - Medium",
      "price": 1200.00,
      "stock": 10
    }
  ],
  "images": [
    {
      "url": "https://storage.example.com/products/img1.jpg",
      "sortOrder": 1,
      "isPrimary": true
    }
  ]
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| categoryId | Integer | Yes | Existing category ID created in T-23. |
| name | String | Yes | Product display name, trimmed, non-empty. |
| slug | String | No | URL-friendly identifier. Auto-generated from name when omitted. |
| description | String | No | Optional product description. |
| basePrice | Decimal | Yes | Base price, must be greater than zero. |
| currency | String | No | Currency code. Defaults to `ETB`. |
| deliveryFeeType | String | No | Delivery setting (`free` or `fixed`). Defaults to `free`. |
| deliveryFee | Decimal | No | Per-item delivery fee; `0` when `deliveryFeeType` is `free`. Defaults to `0`. |
| status | String | No | Product status. Defaults to `draft`. |
| variants | Array | No | Array of variant objects. |
| images | Array | No | Array of image objects. |

**Variant fields:**

| Field | Type | Required | Description |
|---|---|---|---|
| sku | String | Yes | Variant stock-keeping unit, unique within the product. |
| name | String | Yes | Variant display name. |
| price | Decimal | Yes | Variant price, must be greater than zero. |
| stock | Integer | No | Variant stock quantity, non-negative. Defaults to 0. |
| status | String | No | Variant status. Defaults to `active`. |

**Image fields:**

| Field | Type | Required | Description |
|---|---|---|---|
| url | String | Yes | Public image URL returned by T-91 (Secure File Storage) after upload. Not manually entered by the seller. |
| sortOrder | Integer | No | Image display order. |
| isPrimary | Boolean | No | Whether this is the primary image. |

**Validation rules:**

1. `categoryId` must reference an existing active category.
2. `name` must not be empty after trimming and must fit the column limit.
3. `slug`, when provided, must be unique among the seller's active products.
4. `basePrice` must be greater than zero.
5. `currency` must be a supported currency code; defaults to `ETB`.
6. `deliveryFeeType` must be `free` or `fixed`.
7. `deliveryFee` must be non-negative.
8. Combined rule: if `deliveryFeeType` is `free` then `deliveryFee` must be `0`; if `fixed` then `deliveryFee` must be greater than `0`.
9. `status` must be one of `draft`, `active`, `inactive`, `removed`.
7. Each variant `sku` must be unique within the product.
8. Each variant `price` must be greater than zero.
9. Each variant `stock` must be non-negative.
10. Only verified/approved sellers may set `status` to `active`.
11. Image URLs must be valid URLs obtained from T-91 (Secure File Storage); sellers upload images via the frontend, which returns the URL — sellers do not manually enter URLs.
12. Reject unexpected request fields with `400 Bad Request`.

**Response**

**Successful response:** `201 Created`

Example:

```json
{
  "success": true,
  "message": "Product created successfully.",
  "data": {
    "id": 1,
    "sellerId": 10,
    "categoryId": 1,
    "name": "Habesha Kemis",
    "slug": "habesha-kemis",
    "description": "Traditional Ethiopian clothing.",
    "basePrice": 1200.00,
    "currency": "ETB",
    "deliveryFeeType": "free",
    "deliveryFee": 0.00,
    "status": "draft",
    "createdAt": "2026-01-02T00:00:00Z",
    "updatedAt": "2026-01-02T00:00:00Z",
    "variants": [
      {
        "id": 1,
        "sku": "HK-RED-M",
        "name": "Red - Medium",
        "price": 1200.00,
        "stock": 10,
        "status": "active"
      }
    ],
    "images": [
      {
        "id": 1,
        "url": "https://storage.example.com/products/1/img1.jpg",
        "sortOrder": 1,
        "isPrimary": true
      }
    ]
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid product information |
| 401 | Authentication required |
| 403 | Insufficient permissions or seller not approved for active status |
| 404 | Category not found |
| 409 | Duplicate product slug or variant SKU |
| 500 | Unexpected server error |

---

### 2.4 Update Product

**Endpoint:** `PATCH /api/seller/products/:productId`

**Request**

| Property | Value |
|---|---|
| Method | PATCH |
| URL | /api/seller/products/:productId |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |
| Permission | `manage_products` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| productId | Integer | Yes | The ID of the product to update. |

**Request body:** Same field requirements as create. All fields are optional; at least one updatable field must be provided.

Example:

```json
{
  "name": "Habesha Kemis - Updated",
  "basePrice": 1300.00,
  "status": "active"
}
```

**Validation rules:**

1. The target product must exist and belong to the authenticated seller.
2. Updated `name` must not be empty after trimming.
3. Updated `slug` must be unique among the seller's active products, excluding the target.
4. Updated `basePrice`, when provided, must be greater than zero.
5. `deliveryFee`, when provided, must be greater than or equal to zero.
6. Combined rule: if `deliveryFeeType` is `free` then `deliveryFee` must be `0`; if `fixed` then `deliveryFee` must be greater than `0`.
7. Updated `categoryId`, when provided, must reference an existing active category.
6. Only verified/approved sellers may set `status` to `active`.
7. Variant price must be greater than zero; variant stock must be non-negative.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Product updated successfully.",
  "data": {
    "id": 1,
    "sellerId": 10,
    "categoryId": 1,
    "name": "Habesha Kemis - Updated",
    "slug": "habesha-kemis-updated",
    "description": "Traditional Ethiopian clothing.",
    "basePrice": 1300.00,
    "currency": "ETB",
    "deliveryFeeType": "free",
    "deliveryFee": 0.00,
    "status": "active",
    "createdAt": "2026-01-02T00:00:00Z",
    "updatedAt": "2026-01-03T00:00:00Z"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid product information |
| 401 | Authentication required |
| 403 | Insufficient permissions or product belongs to another seller |
| 404 | Product or category not found |
| 409 | Duplicate product slug or variant SKU |
| 500 | Unexpected server error |

---

### 2.5 Remove Product

**Endpoint:** `DELETE /api/seller/products/:productId`

**Request**

| Property | Value |
|---|---|
| Method | DELETE |
| URL | /api/seller/products/:productId |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |
| Permission | `manage_products` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| productId | Integer | Yes | The ID of the product to remove. |

**Request body:** None.

**Validation rules:**

1. The target product must exist and belong to the authenticated seller.
2. Products with active orders may be set to `removed` but historical order records retain the product snapshot.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Product removed successfully.",
  "data": {
    "id": 1,
    "status": "removed"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Cannot remove product |
| 401 | Authentication required |
| 403 | Insufficient permissions or product belongs to another seller |
| 404 | Product not found |
| 500 | Unexpected server error |

---

### 2.6 Update Product Inventory

**Endpoint:** `PATCH /api/seller/products/:productId/stock`

**Request**

| Property | Value |
|---|---|
| Method | PATCH |
| URL | /api/seller/products/:productId/stock |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |
| Permission | `manage_inventory` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| productId | Integer | Yes | The ID of the product. |

**Request body:**

Example:

```json
{
  "variantId": 1,
  "adjustment": 5,
  "reason": "restock"
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| variantId | Integer | No | Variant ID to adjust; omit for product-level stock. |
| adjustment | Integer | Yes | Stock adjustment (positive to add, negative to remove). |
| reason | String | No | Reason for the inventory adjustment. |

**Validation rules:**

1. The target product must exist and belong to the authenticated seller.
2. `variantId`, when provided, must reference a variant belonging to the product.
3. Resulting stock must not be negative.
4. `adjustment` must be a non-zero integer.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Inventory updated successfully.",
  "data": {
    "productId": 1,
    "variantId": 1,
    "previousStock": 5,
    "newStock": 10
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid inventory adjustment |
| 401 | Authentication required |
| 403 | Insufficient permissions or product belongs to another seller |
| 404 | Product or variant not found |
| 500 | Unexpected server error |

---

## 3. Backend File Structure

Use the existing backend architecture established in T-01.

```text
backend/
└── src/
    └── features/
        └── catalog/
            ├── products/
            │   ├── controllers/
            │   │   └── product.controller.js
            │   ├── routes/
            │   │   └── product.routes.js
            │   ├── services/
            │   │   └── product.service.js
            │   ├── validators/
            │   │   └── product.validation.js
            │   └── models/
            │       └── product.model.js
            ├── variants/
            │   ├── controllers/
            │   │   └── variant.controller.js
            │   ├── routes/
            │   │   └── variant.routes.js
            │   ├── services/
            │   │   └── variant.service.js
            │   ├── validators/
            │   │   │   └── variant.validation.js
            │   └── models/
            │       └── variant.model.js
            └── images/
                ├── controllers/
                │   └── image.controller.js
                ├── routes/
                │   └── image.routes.js
                ├── services/
                │   └── image.service.js
                └── models/
                    └── image.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| product.validation.js | Validate product create, update, and stock adjustment input |
| product.controller.js | Handle product requests and responses |
| product.service.js | Execute product business logic and seller-scoped data access |
| product.model.js | Handle product database operations |
| product.routes.js | Define product endpoints and apply middleware |
| variant.validation.js | Validate variant create and update input |
| variant.controller.js | Handle variant requests and responses |
| variant.service.js | Execute variant business logic |
| variant.model.js | Handle variant database operations |
| image.validation.js | Validate image create input |
| image.controller.js | Handle image requests and responses |
| image.service.js | Execute image business logic |
| image.model.js | Handle image database operations |
| product.routes.js | Define product endpoints and apply middleware |

The catalog module coordinates product operations; product management depends on category existence checks from T-23 and seller verification status from T-18/T-19.

---

## 4. Implementation Instructions

### Step 1: Product Validation

Implement product validation in `product.validation.js`.

Validate:

- Product name, slug, description, base price, currency, status, category ID.
- Variant SKU, name, price, stock, status.
- Image URL, sort order, primary flag.
- At least one updatable field for update operations.
- Unique slug among the seller's active products.
- Unique variant SKU within the product.

Additional requirements:

1. Trim product name and slug.
2. Reject empty names and values exceeding column limits.
3. Auto-generate slug from name when omitted; reject malformed slugs.
4. Verify `categoryId` references an existing active category.
5. Require `basePrice` greater than zero.
6. Require variant `price` greater than zero and `stock` non-negative.
7. Enforce seller ownership: the authenticated seller must own the product.
8. Only verified/approved sellers may set `status` to `active`.
9. Reject unexpected request fields with `400 Bad Request`.

Validation must execute before the product controller.

### Step 2: Product Model Operations

Implement product database operations in `product.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

Responsibilities:

- Find products by ID, slug, seller ID, and category ID.
- Insert a new product with variants and images.
- Update product fields by ID.
- Set product status to `removed` for soft deletion.
- Adjust product and variant stock transactionally.
- Check product ownership by seller ID.
- Return safe product information.

**Transaction requirement:**

Write operations that touch multiple rows (product, variants, images, stock adjustments) must accept a PostgreSQL transaction client so changes are atomic.

Do not execute separate pool connections while a transaction is active.

### Step 3: Product Service

Implement product service in `product.service.js`.

The service must:

1. Receive validated product information.
2. Verify the authenticated user's role is `seller` through the T-13 authorization layer.
3. Enforce seller isolation: sellers can manage only their own products.
4. Verify seller approval status before allowing `active` product status.
5. Normalize slug from name when not provided.
6. Check for duplicate slug among the seller's active products.
7. Validate category existence and active status.
8. Validate variant prices greater than zero and stock non-negative.
9. Acquire a client from the shared pool only after validation and authorization complete.
10. Begin a PostgreSQL transaction for multi-row operations.
11. Perform insert/update/remove through the same transaction client.
12. Commit only after all operations succeed; otherwise roll back.
13. Release the transaction client in all success and failure paths.
14. Return safe product information.

### Step 4: Product Controller

Implement product controller in `product.controller.js`.

Responsibilities:

1. Extract product information from `req.body` and `req.params`.
2. Call the appropriate product service method.
3. Return HTTP `201 Created` after successful creation.
4. Return HTTP `200 OK` after successful update, removal, or stock adjustment.
5. Return HTTP `404 Not Found` for missing products.
6. Return HTTP `403 Forbidden` for unauthorized or cross-seller access.
7. Pass unexpected errors to centralized error middleware.
8. Return only safe product information.

The controller must not contain database queries or business logic. It must not log sensitive request data.

### Step 5: Product Routes

In `product.routes.js`, define:

```text
GET    /api/seller/products                    → listProducts
GET    /api/seller/products/:productId         → getProduct
POST   /api/seller/products                    → createProduct
PATCH  /api/seller/products/:productId         → updateProduct
DELETE /api/seller/products/:productId         → removeProduct
PATCH  /api/seller/products/:productId/stock   → updateStock
```

Connect each route to:

1. Authentication middleware (`authenticate` from T-10/T-13).
2. Authorization middleware (`authorizeRoles("seller")` and `authorizePermission` from T-13).
3. Product validation middleware.
4. Product controller.

Final endpoints:

- `GET /api/seller/products` — authenticated seller.
- `GET /api/seller/products/:productId` — authenticated seller, ownership checked.
- `POST /api/seller/products` — authenticated seller, `manage_products` permission.
- `PATCH /api/seller/products/:productId` — authenticated seller, `manage_products` permission, ownership checked.
- `DELETE /api/seller/products/:productId` — authenticated seller, `manage_products` permission, ownership checked.
- `PATCH /api/seller/products/:productId/stock` — authenticated seller, `manage_inventory` permission, ownership checked (must delegate to T-28's inventory service so `stock_movements` and atomic stock checks stay consistent).

All write routes reject non-seller roles and cross-seller access with `403 Forbidden`.

### Step 6: Database Requirements

Use the existing database design defined in T-02 rather than creating different tables.

**Existing products table (with ERD column names and schema gaps noted):**

| Column | Purpose |
|---|---|
| product_id | Unique product identifier |
| seller_id | References `seller_profiles.seller_id` |
| category_id | Assigned via join table `product_categories` (not a column on `products` in current ERD) |
| product_name | Product display name (ERD name; exposed as `name` in API) |
| slug | **Schema gap / pending ERD change** — URL-friendly identifier (not in current ERD) |
| description | Optional product description |
| base_price | **Schema gap / pending ERD change** — pricing lives on `product_variants.price` in current ERD |
| currency | **Schema gap / pending ERD change** — `ETB` default is on checkout/order tables, not `products` |
| delivery_fee_type | Listing delivery setting (`free` or `fixed`) |
| delivery_fee | Configured fixed-fee value; `0` when `free` |
| product_status | Product status (`draft`, `pending_review`, `approved`, `rejected`, `inactive` in current ERD; `active`/`removed` are **not** ERD values) |
| created_at | Product creation timestamp |
| updated_at | Last product update timestamp |

**Existing product_variants table (ERD-aligned):**

| Column | Purpose |
|---|---|
| variant_id | Unique variant identifier |
| product_id | References `products.product_id` |
| sku | Variant stock-keeping unit (`UNIQUE`) |
| variant_name | Variant display name (ERD name) |
| price | Variant price, greater than zero |
| stock_quantity | Physical stock quantity, non-negative |
| reserved_quantity | Units reserved by active checkouts |
| created_at | Variant creation timestamp |
| updated_at | Last variant update timestamp |

**Existing product_images table (ERD-aligned):**

| Column | Purpose |
|---|---|
| image_id | Unique image identifier |
| product_id | References `products.product_id` |
| image_url | Storage reference (ERD name; exposed as `url` in API) |
| display_order | Image display order (ERD name; not `sort_order`) |
| is_primary | Whether this is the primary image |
| moderation_status | `pending`, `approved`, `rejected` |
| created_at | Image creation timestamp |

**Database constraints:**

- Product ID must be a primary key.
- Seller ID must reference `seller_profiles.seller_id`.
- Categories link via `product_categories` (`category_id` references `categories.category_id`).
- `product_name` must not be null.
- Variant `price` must be greater than zero.
- `product_status` must be one of `draft`, `pending_review`, `approved`, `rejected`, `inactive` (per current ERD).
- Variant ID must be a primary key.
- Product ID must reference `products.product_id`.
- SKU must be unique.
- Variant price must be greater than zero.
- `stock_quantity` and `reserved_quantity` must be non-negative, with `reserved_quantity <= stock_quantity`.
- Image ID must be a primary key.
- Product ID must reference `products.product_id`.

**Recommended PostgreSQL constraints:**

```sql
CHECK (base_price > 0)
CHECK (delivery_fee_type IN ('free', 'fixed'))
CHECK (delivery_fee >= 0)
CHECK ((delivery_fee_type = 'free' AND delivery_fee = 0) OR (delivery_fee_type = 'fixed' AND delivery_fee > 0))
CHECK (status IN ('draft', 'active', 'inactive', 'removed'))
CHECK (price > 0)
CHECK (stock >= 0)
```

Use unique indexes on slug scoped by seller_id and status = 'active' so inactive/removed products do not block slug reuse.

Use stable, distinct constraint names so the service can identify unique-constraint violations.

Use the existing database naming conventions and actual schema definitions when implementing these constraints.

---

## 5. Product Logic

The product management process follows these steps:

### Create Product

1. Client sends a product creation request.
2. Apply authentication and seller role checks; reject non-sellers.
3. Apply `manage_products` permission check.
4. Validate name, slug, description, base price, category ID, variants, and images; reject invalid input before database access.
5. Verify category exists and is active.
6. Verify seller is approved if setting `status` to `active`.
7. Check for duplicate slug among the seller's active products.
8. Acquire a shared pool client and begin a transaction.
9. Insert the product, variants, and images through the same transaction client.
10. Commit; otherwise roll back.
11. Return HTTP `201 Created` with safe product information.
12. Release the database client.

### Update Product

1. Client sends a product update request.
2. Apply authentication and seller role checks; reject non-sellers.
3. Apply `manage_products` permission check.
4. Verify the target product exists and belongs to the authenticated seller; return `404` or `403` otherwise.
5. Validate provided fields.
6. Verify updated slug remains unique among the seller's active products, excluding the target.
7. Verify updated category exists and is active.
8. Verify seller is approved if setting `status` to `active`.
9. Acquire a shared pool client and begin a transaction.
10. Update product fields.
11. Commit; otherwise roll back.
12. Return HTTP `200 OK` with safe product information.
13. Release the database client.

### Remove Product

1. Client sends a product removal request.
2. Apply authentication and seller role checks; reject non-sellers.
3. Apply `manage_products` permission check.
4. Verify the target product exists and belongs to the authenticated seller; return `404` or `403` otherwise.
5. Acquire a shared pool client and begin a transaction.
6. Set the product `status` to `removed`.
7. Commit; otherwise roll back.
8. Return HTTP `200 OK`.
9. Release the database client.

### Update Inventory

1. Client sends a stock adjustment request.
2. Apply authentication and seller role checks; reject non-sellers.
3. Apply `manage_inventory` permission check.
4. Verify the target product exists and belongs to the authenticated seller.
5. Verify variant belongs to the product when `variantId` is provided.
6. Validate resulting stock is non-negative.
7. Acquire a shared pool client and begin a transaction.
8. Adjust product or variant stock.
9. Commit; otherwise roll back.
10. Return HTTP `200 OK` with previous and new stock.
11. Release the database client.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Missing authentication: return `401 Unauthorized`.
- Non-seller or missing permission: return `403 Forbidden`.
- Cross-seller access: return `403 Forbidden`.
- Missing product, category, or variant: return `404 Not Found`.
- Duplicate slug or variant SKU: return `409 Conflict`.
- Negative stock: return `400 Bad Request`.
- Other errors: roll back and pass to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Enforce uniqueness through database constraints.
- Handle concurrent product and inventory operations safely.
- Roll back transactions when database operations fail.
- Enforce seller isolation on the backend; never trust client-supplied seller_id or product ownership.
- Only verified/approved sellers may publish active products.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Product Request"]
    B["Authenticate User"]
    C["Check Seller Role"]
    D{"Is Seller?"}
    E["Return 403 Forbidden"]
    F["Check Permission"]
    G{"Authorized?"}
    H["Return 403 Forbidden"]
    I["Validate Product Input"]
    J{"Input Valid?"}
    K["Return 400 Bad Request"]
    L["Check Product Ownership"]
    M{"Owned by Seller?"}
    N["Return 403 Forbidden"]
    O["Check Category and Seller Approval"]
    P{"Valid Category/Approval?"}
    Q["Return 400 Bad Request or 403 Forbidden"]
    R["Acquire Shared Pool Client"]
    S["Begin Database Transaction"]
    T["Execute Product Operation"]
    U{"Operation Success?"}
    V["Roll Back Transaction"]
    W["Centralized Error Handling"]
    X["Commit Transaction"]
    Y["Return 200 OK or 201 Created"]
    Z["Release Database Client"]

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
    U -- Yes --> X --> Y --> Z
    S --> V
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-24-seller-product-management

# Make your changes

git add .
git commit -m "[T-24] Implement seller product management"

git push origin feature/T-24-seller-product-management
```

Create a Pull Request from:

`feature/T-24-seller-product-management`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] List seller products endpoint returns only the authenticated seller's products.
- [ ] Get seller product endpoint returns a single product.
- [ ] Create product endpoint works with valid input.
- [ ] Update product endpoint works with valid input.
- [ ] Remove product endpoint sets status to `removed`.
- [ ] Update inventory endpoint adjusts stock and prevents negative stock.
- [ ] Product base price and variant price are greater than zero.
- [ ] Product and variant stock are non-negative.
- [ ] Product slug is unique among the seller's active products.
- [ ] Variant SKU is unique within the product.
- [ ] Category existence and active status are enforced.
- [ ] Only verified/approved sellers can set product status to `active`.
- [ ] Sellers cannot manage products belonging to other sellers.
- [ ] Unauthenticated requests are rejected with 401.
- [ ] Non-seller or missing permission requests are rejected with 403.
- [ ] Missing product, category, or variant returns 404.
- [ ] Duplicate slug or variant SKU returns 409.
- [ ] Database constraints enforce price > 0 and stock >= 0.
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

Use Vitest for unit and integration testing and Supertest for HTTP endpoint tests, as required by T-01. Postman may be used for optional manual checks but is not the primary automated test framework.

| Test | Expected Result |
|---|---|
| List products as seller | 200 OK; only the seller's products returned |
| List products as non-seller | 403 Forbidden |
| Get existing own product | 200 OK; product details returned |
| Get product belonging to another seller | 403 Forbidden |
| Get missing product | 404 Not Found |
| Create product with valid input | 201 Created; product persisted |
| Create product with base price <= 0 | 400 Bad Request |
| Create product with duplicate slug | 409 Conflict |
| Create product with inactive category | 400 Bad Request or 404 |
| Create product as non-seller | 403 Forbidden |
| Create product without authentication | 401 Unauthorized |
| Create active product as unapproved seller | 403 Forbidden |
| Update own product name and price | 200 OK; fields updated |
| Update product belonging to another seller | 403 Forbidden |
| Update product with negative variant stock | 400 Bad Request |
| Remove own product | 200 OK; status set to `removed` |
| Adjust stock resulting in negative stock | 400 Bad Request |
| Concurrent stock adjustments | Atomic; no overselling |
| Response inspection | No internal database details exposed |

Use the isolated test database defined by T-01. Tests must cover seller isolation, validation, price/stock constraints, category checks, seller approval for active status, transaction rollback, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Seller product management endpoint is implemented.
- [ ] Product listing returns only the authenticated seller's products.
- [ ] Product detail returns a single owned product.
- [ ] Product creation is implemented with validation.
- [ ] Product update is implemented with validation.
- [ ] Product removal sets status to `removed`.
- [ ] Product inventory adjustment is implemented with non-negative stock enforcement.
- [ ] Product base price and variant price are greater than zero.
- [ ] Product and variant stock are non-negative.
- [ ] Product slug is unique among the seller's active products.
- [ ] Variant SKU is unique within the product.
- [ ] Category existence and active status are enforced.
- [ ] Only verified/approved sellers can set product status to `active`.
- [ ] Sellers cannot manage products belonging to other sellers.
- [ ] Unauthenticated requests return 401.
- [ ] Non-seller or missing permission requests return 403.
- [ ] Missing product, category, or variant returns 404.
- [ ] Duplicate slug or variant SKU returns 409.
- [ ] Database constraints enforce price > 0 and stock >= 0.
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
| T-23 | Category Management |

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `products`, `product_variants`, and `product_images` table structures.
- T-03 provides and verifies product seeds and database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-13 provides authentication and authorization middleware and the `manage_products` and `manage_inventory` permission checks (seeded by T-03).
- T-23 provides category existence checks; products reference categories created in T-23.
- The database migration defining products, variants, images, and stable unique constraints has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-25 | Product Approval Workflow | Moderates product status transitions |
| T-26 | Public Product Search | Reads approved products |
| T-27 | Product Detail API | Public product details including variants |
| T-28 | Seller Inventory Management | Transactional stock updates |
| T-39 | Shopping Cart | References product stock and price |
| T-40 | Multi-Seller Checkout | Atomic stock reservation across products |

---

## 12. Out of Scope

The following functionality is not implemented in T-24:

- Public product listing and search (T-26/T-27).
- Product approval workflow (T-25).
- Image file upload and storage (T-91; T-24 records image URLs only).
- Shopping cart and checkout (T-39/T-40).
- Order creation (T-42).
- Frontend product management pages (T-32).
- Product video management (T-33/T-38).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-24  
**Task Name:** Seller Product Management  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, and T-23 are implemented and test-ready.

---

**Important:** T-24 creates the seller-owned product and variant foundation for the catalog. Product operations are backend-enforced with seller isolation and approved-seller publishing restrictions. Inventory management depends on category existence checks from T-23 and seller verification status from T-18/T-19.
