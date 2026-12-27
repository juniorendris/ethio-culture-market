# Task: Public Product Search

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-26  
**Task Name:** Public Product Search  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13/T-24/T-25  
**Reference:** `/Technical_Architecture/backend/catalog/product-search.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement public product search for the Ethiopian Cultural Marketplace.

Customers can search approved products by keyword, category, price range, and stock availability with pagination. Only `approved` products are returned. Queries are backed by indexed database fields.

---

## 1.1 Approved T-26 Decisions

### Visibility

Only products with status `approved` are returned by public search. Draft, pending, rejected, inactive, and removed products are excluded.

### Keyword Search

Keyword search matches product name and description using case-insensitive partial matching (`ILIKE`).

### Category Filter

Filter by `categoryId`. When provided, only products in that category are returned. Nested category filtering is not required for v1.0.

### Price Range Filter

Filter by `minPrice` and `maxPrice` against the product base price. Both bounds are inclusive.

### Stock Availability Filter

Filter by `inStock` boolean. When `true`, only products with at least one variant having stock > 0 are returned. When `false` or omitted, no stock filter is applied.

### Sorting

Sort by `sortBy` field (`price`, `name`, `createdAt`) and `sortOrder` (`asc`, `desc`). Default sort is `createdAt` descending (newest first).

### Pagination

Paginate results using `page` and `limit`. Default page is 1; default limit is 20; maximum limit is 100.

### Response Shape

Each result includes product summary fields, primary image, and seller attribution. Full product details are fetched via T-27 (Product Detail API).

---

## 2. API Documentation

### 2.1 Search Products

**Endpoint:** `GET /api/products`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/products |
| Access | Public |
| Content-Type | application/json |
| Authentication | Not required |

**Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| q | String | No | Keyword search on product name and description. |
| categoryId | Integer | No | Filter by category ID. |
| minPrice | Decimal | No | Minimum base price (inclusive). |
| maxPrice | Decimal | No | Maximum base price (inclusive). |
| inStock | Boolean | No | When `true`, only products with stock > 0. |
| sortBy | String | No | Sort field: `price`, `name`, `createdAt`. Default `createdAt`. |
| sortOrder | String | No | Sort direction: `asc` or `desc`. Default `desc`. |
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
      "sellerName": "Abebe Crafts",
      "categoryId": 1,
      "categoryName": "Traditional Ethiopian clothing",
      "name": "Habesha Kemis",
      "slug": "habesha-kemis",
      "description": "Traditional Ethiopian clothing.",
      "basePrice": 1200.00,
      "currency": "ETB",
      "deliveryFeeType": "free",
      "deliveryFee": 0.00,
      "primaryImage": "https://storage.example.com/products/1/img1.jpg",
      "inStock": true,
      "createdAt": "2026-01-02T00:00:00Z"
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
| 400 | Invalid query parameters |
| 500 | Unexpected server error |

---

## 3. Backend File Structure

Use the existing backend architecture established in T-01.

```text
backend/
└── src/
    └── features/
        └── catalog/
            └── products/
                ├── controllers/
                │   └── productSearch.controller.js
                ├── routes/
                │   └── productSearch.routes.js
                ├── services/
                │   └── productSearch.service.js
                ├── validators/
                │   └── productSearch.validation.js
                └── models/
                    └── productSearch.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| productSearch.validation.js | Validate query parameters |
| productSearch.controller.js | Handle search requests and responses |
| productSearch.service.js | Execute search business logic |
| productSearch.model.js | Handle search database queries |
| productSearch.routes.js | Define search endpoint and apply middleware |

---

## 4. Implementation Instructions

### Step 1: Search Validation

Implement search validation in `productSearch.validation.js`.

Validate:

- `q` keyword (optional, trimmed).
- `categoryId` (optional, positive integer).
- `minPrice` and `maxPrice` (optional, non-negative decimals).
- `inStock` (optional, boolean).
- `sortBy` (optional, one of `price`, `name`, `createdAt`).
- `sortOrder` (optional, `asc` or `desc`).
- `page` and `limit` (optional, positive integers within bounds).

Additional requirements:

1. Reject invalid `sortBy` or `sortOrder` values with `400 Bad Request`.
2. Reject `minPrice` > `maxPrice` with `400 Bad Request`.
3. Reject `limit` > 100 with `400 Bad Request`.
4. Reject unknown query parameters with `400 Bad Request`.

Validation must execute before the search controller.

### Step 2: Search Model Operations

Implement search database queries in `productSearch.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

Responsibilities:

- Build parameterized query with dynamic filters.
- Filter by status = 'approved' always.
- Apply keyword ILIKE on name and description.
- Apply category, price range, and stock filters.
- Apply sorting and pagination.
- Return product summary with primary image and seller name.
- Return total count for pagination.

**Indexing requirement:**

Queries must use indexed columns. Ensure indexes exist on:
- `products.product_status`
- `products.category_id`
- `products.base_price`
- `products.created_at`
- `products.product_name` (for ILIKE, consider trigram index)

### Step 3: Search Service

Implement search service in `productSearch.service.js`.

The service must:

1. Receive validated query parameters.
2. Delegate to search model.
3. Return paginated results with metadata.
4. Never expose non-approved products.

### Step 4: Search Controller

Implement search controller in `productSearch.controller.js`.

Responsibilities:

1. Extract query parameters from `req.query`.
2. Call search service.
3. Return HTTP `200 OK` with results and pagination metadata.
4. Pass unexpected errors to centralized error middleware.

### Step 5: Search Routes

In `productSearch.routes.js`, define:

```text
GET /api/products → searchProducts
```

Connect the route to:

1. Search validation middleware.
2. Search controller.

The route must be publicly accessible and must not require authentication.

### Step 6: Database Requirements

Use the existing database design defined in T-02.

**Indexes required:**

```sql
CREATE INDEX idx_products_status ON products(product_status);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_price ON products(base_price);
CREATE INDEX idx_products_created ON products(created_at DESC);
CREATE INDEX idx_products_name_trgm ON products USING gin (product_name gin_trgm_ops);
```

Trigram index requires the `pg_trgm` extension.

---

## 5. Search Logic

1. Client sends a search request with optional filters.
2. Validate query parameters; reject invalid input with `400`.
3. Build parameterized query with filters.
4. Always filter `product_status = 'approved'`.
5. Apply keyword, category, price, and stock filters.
6. Apply sorting and pagination.
7. Return results with pagination metadata.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Other errors: pass to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Never return non-approved products.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Search Request"]
    B["Validate Query Parameters"]
    C{"Valid?"}
    D["Return 400 Bad Request"]
    E["Build Parameterized Query"]
    F["Filter status = approved"]
    G["Apply Keyword/Category/Price/Stock Filters"]
    H["Apply Sorting and Pagination"]
    I["Execute Query"]
    J["Return 200 OK with Results and Meta"]
    K["Centralized Error Handling"]

    A --> B --> C
    C -- No --> D
    C -- Yes --> E --> F --> G --> H --> I --> J
    I --> K
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-26-public-product-search

# Make your changes

git add .
git commit -m "[T-26] Implement public product search"

git push origin feature/T-26-public-product-search
```

Create a Pull Request from:

`feature/T-26-public-product-search`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Search endpoint returns only approved products.
- [ ] Keyword search matches name and description.
- [ ] Category filter works.
- [ ] Price range filter works (inclusive bounds).
- [ ] Stock availability filter works.
- [ ] Sorting works (price, name, createdAt; asc/desc).
- [ ] Pagination works with correct metadata.
- [ ] Default sort is createdAt desc.
- [ ] Invalid query parameters return 400.
- [ ] minPrice > maxPrice returns 400.
- [ ] limit > 100 returns 400.
- [ ] Unknown query parameters return 400.
- [ ] Indexes exist on status, category, price, createdAt, name.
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
| Search with no filters | 200 OK; approved products returned |
| Search with keyword | 200 OK; matching products returned |
| Search with categoryId | 200 OK; products in category returned |
| Search with minPrice/maxPrice | 200 OK; products in price range returned |
| Search with inStock=true | 200 OK; only in-stock products returned |
| Search with sortBy and sortOrder | 200 OK; correctly sorted |
| Search with page and limit | 200 OK; correct page returned |
| Search returns only approved products | Non-approved products excluded |
| Invalid sortBy value | 400 Bad Request |
| minPrice > maxPrice | 400 Bad Request |
| limit > 100 | 400 Bad Request |
| Unknown query parameter | 400 Bad Request |
| Empty result set | 200 OK; empty data array |
| Response inspection | No internal database details exposed |

Use the isolated test database defined by T-01. Tests must cover all filter combinations, pagination, sorting, visibility enforcement, validation, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Public product search endpoint is implemented.
- [ ] Only approved products are returned.
- [ ] Keyword search matches product name and description.
- [ ] Category filter works.
- [ ] Price range filter works with inclusive bounds.
- [ ] Stock availability filter works.
- [ ] Sorting works for price, name, and createdAt in both directions.
- [ ] Pagination works with correct metadata.
- [ ] Default sort is createdAt descending.
- [ ] Invalid query parameters return 400.
- [ ] Database indexes exist for search performance.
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
| T-25 | Product Approval Workflow |

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `products`, `product_variants`, `product_images`, `product_categories`, and `sellers` table structures.
- T-03 provides and verifies product seeds and database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-13 provides authentication and authorization middleware (not required for public search, but used for admin endpoints).
- T-24 provides product management endpoints.
- T-25 provides product approval workflow; only approved products are searchable.
- The database migration defining products and indexes has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-27 | Product Detail API | Public product detail by ID |
| T-29 | Public Landing Page | Featured approved products |
| T-30 | Public Product Catalog | Frontend search interface |
| T-31 | Product Detail Page | Frontend product detail |

---

## 12. Out of Scope

The following functionality is not implemented in T-26:

- Product detail by ID (T-27).
- Frontend search interface (T-30).
- Seller product management (T-24).
- Product approval workflow (T-25).
- Advanced search (faceted, full-text, fuzzy).
- Product recommendations.

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-26  
**Task Name:** Public Product Search  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, T-24, and T-25 are implemented and test-ready.

---

**Important:** T-26 implements public product search. Only approved products are returned. Queries are parameterized and backed by indexed database fields.
