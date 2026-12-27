# Task: Product Detail API

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-27  
**Task Name:** Product Detail API  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13/T-24/T-25/T-26  
**Reference:** `/Technical_Architecture/backend/catalog/product-details.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the public product detail API for the Ethiopian Cultural Marketplace.

`GET /api/products/:id` returns full details for an approved product, including variants, media (images and linked videos), seller attribution, stock availability, delivery settings, and verified ratings/reviews.

---

## 1.1 Approved T-27 Decisions

### Visibility

Only products with status `approved` are returned. Non-approved products return `404 Not Found` (no existence disclosure).

### Included Data

- Product fields (name, description, price, currency, delivery settings, status).
- Category attribution (name; `slug` is a **schema gap / pending ERD change** — not in current ERD).
- Seller attribution (seller ID, shop name).
- Variants (SKU, name, price, stock, status).
- Images (URL, sort order, primary flag).
- Linked videos (approved videos only, T-36).
- Verified ratings (average rating, review count) from T-73/T-74.

### Stock

Variant-level stock is included. Product-level availability is derived from variant stock.

### Reviews

Only approved reviews are included in rating aggregation. Review count and average rating are computed.

---

## 2. API Documentation

### 2.1 Get Product Detail

**Endpoint:** `GET /api/products/:productId`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/products/:productId |
| Access | Public |
| Content-Type | application/json |
| Authentication | Not required |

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
    "sellerName": "Abebe Crafts",
    "categoryId": 1,
    "categoryName": "Traditional Ethiopian clothing",
    "categorySlug": "traditional-ethiopian-clothing",
    "name": "Habesha Kemis",
    "slug": "habesha-kemis",
    "description": "Traditional Ethiopian clothing.",
    "basePrice": 1200.00,
    "currency": "ETB",
    "deliveryFeeType": "free",
    "deliveryFee": 0.00,
    "status": "approved",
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
    ],
    "videos": [
      {
        "id": 1,
        "url": "https://storage.example.com/videos/1.mp4",
        "thumbnailUrl": "https://storage.example.com/videos/1-thumb.jpg",
        "duration": 45
      }
    ],
    "ratings": {
      "averageRating": 4.5,
      "reviewCount": 12
    },
    "createdAt": "2026-01-02T00:00:00Z",
    "updatedAt": "2026-01-03T00:00:00Z"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 404 | Product not found (or not approved) |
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
                │   └── productDetail.controller.js
                ├── routes/
                │   └── productDetail.routes.js
                ├── services/
                │   └── productDetail.service.js
                ├── validators/
                │   └── productDetail.validation.js
                └── models/
                    └── productDetail.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| productDetail.validation.js | Validate product ID path parameter |
| productDetail.controller.js | Handle product detail requests and responses |
| productDetail.service.js | Execute product detail business logic |
| productDetail.model.js | Handle product detail database queries |
| productDetail.routes.js | Define product detail endpoint and apply middleware |

---

## 4. Implementation Instructions

### Step 1: Validation

Implement validation in `productDetail.validation.js`.

Validate:

- `productId` path parameter is a positive integer.

Reject invalid values with `400 Bad Request`.

### Step 2: Model Operations

Implement database queries in `productDetail.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Responsibilities:

- Fetch product by ID with status = 'approved'.
- Fetch variants, images, approved videos, and rating aggregation.
- Fetch seller name and category name.
- Return null if product not found or not approved.

### Step 3: Service

Implement service in `productDetail.service.js`.

The service must:

1. Receive validated product ID.
2. Fetch product detail from model.
3. Return `404` if product not found or not approved (no existence disclosure).
4. Return safe product detail information.

### Step 4: Controller

Implement controller in `productDetail.controller.js`.

Responsibilities:

1. Extract product ID from `req.params`.
2. Call product detail service.
3. Return HTTP `200 OK` with product detail.
4. Return HTTP `404 Not Found` if product not found or not approved.
5. Pass unexpected errors to centralized error middleware.

### Step 5: Routes

In `productDetail.routes.js`, define:

```text
GET /api/products/:productId → getProductDetail
```

Connect the route to:

1. Validation middleware.
2. Controller.

The route must be publicly accessible and must not require authentication.

### Step 6: Database Requirements

Use the existing database design defined in T-02.

Queries must join:
- `products` → `sellers` (seller name)
- `products` → `categories` (category name, slug)
- `products` → `product_variants` (variants)
- `products` → `product_images` (images)
- `products` → `product_videos` (approved videos only)
- `products` → `product_reviews` (approved reviews for rating aggregation)

Ensure indexes exist on:
- `products.product_id`
- `products.product_status`
- `product_variants.product_id`
- `product_images.product_id`
- `product_videos.product_id`
- `product_reviews.product_id`

---

## 5. Detail Logic

1. Client sends a product detail request with product ID.
2. Validate product ID; reject invalid with `400`.
3. Fetch product with status = 'approved'.
4. If not found or not approved, return `404 Not Found`.
5. Fetch variants, images, approved videos, and rating aggregation.
6. Return HTTP `200 OK` with full product detail.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Product not found or not approved: return `404 Not Found`.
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
    A["Product Detail Request"]
    B["Validate Product ID"]
    C{"Valid?"}
    D["Return 400 Bad Request"]
    E["Fetch Product (status = approved)"]
    F{"Found?"}
    G["Return 404 Not Found"]
    H["Fetch Variants, Images, Videos, Ratings"]
    I["Return 200 OK with Full Detail"]
    J["Centralized Error Handling"]

    A --> B --> C
    C -- No --> D
    C -- Yes --> E --> F
    F -- No --> G
    F -- Yes --> H --> I
    E --> J
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-27-product-detail-api

# Make your changes

git add .
git commit -m "[T-27] Implement product detail API"

git push origin feature/T-27-product-detail-api
```

Create a Pull Request from:

`feature/T-27-product-detail-api`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Product detail endpoint returns full product data.
- [ ] Only approved products are returned.
- [ ] Non-approved or missing products return 404.
- [ ] Variants included with stock.
- [ ] Images included with sort order and primary flag.
- [ ] Approved videos included.
- [ ] Seller and category attribution included.
- [ ] Rating aggregation included.
- [ ] Delivery settings included.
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
| Get approved product detail | 200 OK; full product detail returned |
| Get non-approved product | 404 Not Found |
| Get missing product | 404 Not Found |
| Invalid product ID | 400 Bad Request |
| Variants included | Variants with stock returned |
| Images included | Images with sort order and primary flag returned |
| Approved videos included | Only approved videos returned |
| Seller attribution included | Seller name returned |
| Category attribution included | Category name and slug returned |
| Ratings included | Average rating and review count returned |
| Response inspection | No internal database details exposed |

Use the isolated test database defined by T-01. Tests must cover approved visibility, full detail assembly, validation, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Product detail API endpoint is implemented.
- [ ] Only approved products are returned.
- [ ] Non-approved or missing products return 404.
- [ ] Product detail includes variants with stock.
- [ ] Product detail includes images.
- [ ] Product detail includes approved videos.
- [ ] Product detail includes seller and category attribution.
- [ ] Product detail includes delivery settings.
- [ ] Product detail includes rating aggregation.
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
| T-26 | Public Product Search |

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `products`, `product_variants`, `product_images`, `product_videos`, `product_reviews`, `sellers`, and `categories` table structures.
- T-03 provides and verifies product seeds and database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-24 provides product management endpoints.
- T-25 provides product approval workflow; only approved products are returned.
- T-26 provides public product search.
- The database migration defining products and related tables has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-31 | Product Detail Page | Frontend product detail |
| T-33 | Secure Video Upload | Linked videos |
| T-36 | Public Video Feed API | Approved videos |
| T-73 | Verified Review Submission | Review data |
| T-74 | Review Moderation | Approved reviews |

---

## 12. Out of Scope

The following functionality is not implemented in T-27:

- Frontend product detail page (T-31).
- Video upload and processing (T-33/T-34).
- Review submission (T-73).
- Product search (T-26).
- Product management (T-24).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-27  
**Task Name:** Product Detail API  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, T-24, T-25, and T-26 are implemented and test-ready.

---

**Important:** T-27 implements the public product detail API. Only approved products are returned. Non-approved or missing products return 404 with no existence disclosure.
