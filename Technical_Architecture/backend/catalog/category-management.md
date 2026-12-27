# Task: Category Management

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-23  
**Task Name:** Category Management  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13  
**Reference:** `/Technical_Architecture/backend/catalog/category-management.md` (proposed)  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement backend category management for the Ethiopian Cultural Marketplace product catalog.

The system must support category create, update, ordering, and lifecycle operations with backend-enforced permission checks. Owner accounts have read-only visibility into categories and cannot create, update, or remove them.

Categories organize Ethiopian cultural products into the six Owner-approved root categories seeded by T-03: Traditional Clothing, Handicrafts and Jewelry, Home Decor and Furnishings, Coffee, Tea and Spices, Traditional Musical Instruments, and Books and Art.

Category hierarchy is supported through an optional parent category reference. Lifecycle operations control whether a category is active and discoverable.

---

## 1.1 Approved T-23 Decisions

### Category Lifecycle

Category status values:

- `active` — category is discoverable and may be referenced by products.
- `inactive` — category is hidden from public discovery but retained for historical records.
- `removed` — *(schema gap / pending ERD change: current ERD `categories.status` allows only `active` and `inactive`)* category is logically deleted; no new products may reference it.

Only `active` categories are returned by public category listing endpoints.

### Ordering

Categories expose a `sort_order` field *(schema gap / pending ERD change: not present on `categories` in the current ERD)* used to control display order in public listings and admin interfaces. Lower values sort first. Reordering updates `sort_order` for affected categories within the same parent scope.

### Hierarchy

Categories may reference a `parent_category_id` to form a tree. A category must not reference itself, and category references must not form cycles. Root categories have `parent_category_id = NULL`.

The six Owner-approved initial seed categories are root categories seeded by T-03.

### Read-Only Owner Visibility

Owner accounts may read categories through public or read-only admin endpoints but may not create, update, reorder, or remove categories. Owner read-only access does not grant operational write permissions.

---

## 2. API Documentation

### 2.1 List Categories

**Endpoint:** `GET /api/categories`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/categories |
| Access | Public |
| Content-Type | application/json |
| Authentication | Not required |

**Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| parentId | Integer | No | Filter categories by parent category ID; omit for root categories. |
| status | String | No | Filter by category status (`active`, `inactive`, `removed`). Defaults to `active`. |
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
      "name": "Traditional Ethiopian clothing",
      "slug": "traditional-ethiopian-clothing",
      "description": null,
      "parentId": null,
      "sortOrder": 1,
      "status": "active",
      "createdAt": "2026-01-01T00:00:00Z",
      "updatedAt": "2026-01-01T00:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 5
  }
}
```

**Error responses:** None expected beyond standard 500.

---

### 2.2 Get Category

**Endpoint:** `GET /api/categories/:categoryId`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/categories/:categoryId |
| Access | Public |
| Content-Type | application/json |
| Authentication | Not required |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| categoryId | Integer | Yes | The ID of the category to retrieve. |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "Traditional Ethiopian clothing",
    "slug": "traditional-ethiopian-clothing",
    "description": "Habesha kemis and related traditional garments.",
    "parentId": null,
    "sortOrder": 1,
    "status": "active",
    "createdAt": "2026-01-01T00:00:00Z",
    "updatedAt": "2026-01-01T00:00:00Z"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 404 | Category not found |
| 500 | Unexpected server error |

---

### 2.3 Create Category

**Endpoint:** `POST /api/categories`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/categories |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Permission | `manage_categories` |

**Request body:**

Example:

```json
{
  "name": "Handmade crafts",
  "slug": "handmade-crafts",
  "description": "Handcrafted Ethiopian cultural items.",
  "parentId": null,
  "sortOrder": 3
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| name | String | Yes | Category display name, trimmed, non-empty. |
| slug | String | No | URL-friendly identifier. Auto-generated from name when omitted. |
| description | String | No | Optional category description. |
| parentId | Integer | No | Existing parent category ID for nested categories. |
| sortOrder | Integer | No | Display order, non-negative. Defaults to next available in parent scope. |

**Validation rules:**

1. `name` must not be empty after trimming and must fit the `name` column limit.
2. `name` must be unique among active categories sharing the same `parentId`.
3. `slug`, when provided, must be URL-friendly and unique among active categories sharing the same `parentId`.
4. `description`, when provided, must fit the `description` column limit.
5. `parentId`, when provided, must reference an existing category and must not create a self-reference or cycle.
6. `sortOrder`, when provided, must be a non-negative integer.

**Response**

**Successful response:** `201 Created`

Example:

```json
{
  "success": true,
  "message": "Category created successfully.",
  "data": {
    "id": 6,
    "name": "Handmade crafts",
    "slug": "handmade-crafts",
    "description": "Handcrafted Ethiopian cultural items.",
    "parentId": null,
    "sortOrder": 3,
    "status": "active",
    "createdAt": "2026-01-02T00:00:00Z",
    "updatedAt": "2026-01-02T00:00:00Z"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid category information |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Parent category not found |
| 409 | Duplicate category name or slug |
| 500 | Unexpected server error |

---

### 2.4 Update Category

**Endpoint:** `PUT /api/categories/:categoryId`

**Request**

| Property | Value |
|---|---|
| Method | PUT |
| URL | /api/categories/:categoryId |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Permission | `manage_categories` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| categoryId | Integer | Yes | The ID of the category to update. |

**Request body:** Same field requirements as create. All fields are optional; at least one updatable field must be provided.

Example:

```json
{
  "name": "Traditional Ethiopian clothing",
  "description": "Updated description.",
  "sortOrder": 1
}
```

**Validation rules:**

1. The target category must exist.
2. Updated `name` must be unique among active categories sharing the same `parentId`, excluding the target category.
3. Updated `slug` must be unique among active categories sharing the same `parentId`, excluding the target category.
4. Updated `parentId` must not create a self-reference or cycle and must not move a category under one of its own descendants.
5. `sortOrder` must be a non-negative integer.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Category updated successfully.",
  "data": {
    "id": 1,
    "name": "Traditional Ethiopian clothing",
    "slug": "traditional-ethiopian-clothing",
    "description": "Updated description.",
    "parentId": null,
    "sortOrder": 1,
    "status": "active",
    "createdAt": "2026-01-01T00:00:00Z",
    "updatedAt": "2026-01-03T00:00:00Z"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid category information |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Category not found |
| 409 | Duplicate category name or slug |
| 500 | Unexpected server error |

---

### 2.5 Reorder Categories

**Endpoint:** `PATCH /api/categories/:categoryId/order`

**Request**

| Property | Value |
|---|---|
| Method | PATCH |
| URL | /api/categories/:categoryId/order |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Permission | `manage_categories` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| categoryId | Integer | Yes | The ID of the category to reorder. |

**Request body:**

```json
{
  "sortOrder": 2
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| sortOrder | Integer | Yes | New display order within the parent scope. |

**Validation rules:**

1. The target category must exist.
2. `sortOrder` must be a non-negative integer.
3. Reordering adjusts `sort_order` for sibling categories within the same parent scope to preserve unique ordering.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Category order updated successfully.",
  "data": {
    "id": 1,
    "sortOrder": 2,
    "status": "active"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid category information |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Category not found |
| 500 | Unexpected server error |

---

### 2.6 Remove / Deactivate Category

**Endpoint:** `DELETE /api/categories/:categoryId`

**Request**

| Property | Value |
|---|---|
| Method | DELETE |
| URL | /api/categories/:categoryId |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Permission | `manage_categories` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| categoryId | Integer | Yes | The ID of the category to remove. |

**Request body:** None.

**Validation rules:**

1. The target category must exist.
2. A category with active child categories cannot be removed until its children are removed or re-parented.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Category removed successfully.",
  "data": {
    "id": 1,
    "status": "removed"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Cannot remove category with active children |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Category not found |
| 500 | Unexpected server error |

---
| Method | DELETE |
| URL | /api/categories/:categoryId |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Permission | `manage_categories` |

**Behavior:** Sets the category status to `removed` (soft delete). Products referencing the category are not automatically re-categorized; product-category validation is enforced separately by product management tasks.

**Validation rules:**

1. The target category must exist.
2. A category with active child categories cannot be removed until its children are removed or re-parented.

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Category removed successfully.",
  "data": {
    "id": 1,
    "status": "removed"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Cannot remove category with active children |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Category not found |
| 500 | Unexpected server error |

---

## 3. Backend File Structure

Use the existing backend architecture established in T-01.

```text
backend/
└── src/
    └── features/
        └── catalog/
            ├── categories/
            │   ├── controllers/
            │   │   └── category.controller.js
            │   ├── routes/
            │   │   └── category.routes.js
            │   ├── services/
            │   │   └── category.service.js
            │   ├── validators/
            │   │   └── category.validation.js
            │   └── models/
            │       └── category.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| category.validation.js | Validate category create, update, reorder, and remove input |
| category.controller.js | Handle category requests and responses |
| category.service.js | Execute category business logic and permission-aware data access |
| category.model.js | Handle category database operations |
| category.routes.js | Define category endpoints and apply middleware |

The catalog module coordinates category operations; product management tasks (T-24) depend on category existence checks.

---

## 4. Implementation Instructions

### Step 1: Category Validation

Implement category validation in `category.validation.js`.

Validate:

- Category name, slug, description, parent ID, and sort order.
- At least one updatable field for update operations.
- Unique name and slug within the same parent scope.
- Parent category existence and cycle prevention.
- Non-negative sort order.

Additional requirements:

1. Trim category name and slug.
2. Reject empty names and values exceeding column limits.
3. Auto-generate slug from name when omitted; reject malformed slugs.
4. Verify `parentId` references an existing category.
5. Prevent self-references and category cycles.
6. Require non-negative integer `sortOrder`.
7. Reject unexpected request fields with `400 Bad Request`.

Validation must execute before the category controller.

### Step 2: Category Model Operations

Implement category database operations in `category.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

Responsibilities:

- Find categories by ID, slug, name, and parent ID.
- Insert a new category.
- Update category fields by ID.
- Update `sort_order` for sibling categories during reordering.
- Set category status to `removed` for soft deletion.
- Check for active child categories before removal.
- Return safe category information.

**Transaction requirement:**

Write operations that touch multiple rows (for example, reordering siblings) must accept a PostgreSQL transaction client so changes are atomic.

Do not execute separate pool connections while a transaction is active.

### Step 3: Category Service

Implement category service in `category.service.js`.

The service must:

1. Receive validated category information.
2. Verify the authenticated user's role and permissions through the T-13 authorization layer.
3. Enforce Owner read-only visibility: reject create, update, reorder, and remove requests from Owner accounts.
4. Normalize slug from name when not provided.
5. Check for duplicate name and slug within the same parent scope.
6. Validate parent category existence and cycle prevention.
7. Acquire a client from the shared pool only after validation and authorization complete.
8. Begin a PostgreSQL transaction for multi-row operations.
9. Perform insert/update/reorder/remove through the same transaction client.
10. Commit only after all operations succeed; otherwise roll back.
11. Release the transaction client in all success and failure paths.
12. Return safe category information.

### Step 4: Category Controller

Implement category controller in `category.controller.js`.

Responsibilities:

1. Extract category information from `req.body` and `req.params`.
2. Call the appropriate category service method.
3. Return HTTP `201 Created` after successful creation.
4. Return HTTP `200 OK` after successful update, reorder, or removal.
5. Return HTTP `404 Not Found` for missing categories.
6. Return HTTP `403 Forbidden` for unauthorized or Owner write attempts.
7. Pass unexpected errors to centralized error middleware.
8. Return only safe category information.

The controller must not contain database queries or business logic. It must not log sensitive request data.

### Step 5: Category Routes

In `category.routes.js`, define:

```text
GET    /api/categories                    → listCategories
GET    /api/categories/:categoryId        → getCategory
POST   /api/categories                    → createCategory
PUT    /api/categories/:categoryId        → updateCategory
PATCH  /api/categories/:categoryId/order  → reorderCategory
DELETE /api/categories/:categoryId        → removeCategory
```

Connect each route to:

1. Authentication middleware (`authenticate` from T-13/T-10) for write routes.
2. Authorization middleware (`authorizePermission` / `authorizeRoles` from T-13) for write routes.
3. Category validation middleware.
4. Category controller.

Final endpoints:

- `GET /api/categories` — public.
- `GET /api/categories/:categoryId` — public.
- `POST /api/categories` — authenticated, `manage_categories` permission.
- `PUT /api/categories/:categoryId` — authenticated, `manage_categories` permission.
- `PATCH /api/categories/:categoryId/order` — authenticated, `manage_categories` permission.
- `DELETE /api/categories/:categoryId` — authenticated, `manage_categories` permission.

Write routes must reject Owner accounts with `403 Forbidden` because Owner category access is read-only.

### Step 6: Database Requirements

Use the existing database design defined in T-02 rather than creating a different categories table.

**Existing categories table (with schema gaps noted):**

| Column | Purpose |
|---|---|
| category_id | Unique category identifier |
| category_name | Category display name (ERD name; exposed as `name` in API) |
| slug | **Schema gap / pending ERD change** — URL-friendly identifier (not in current ERD) |
| description | Optional category description |
| parent_category_id | References `categories.category_id`, nullable for root categories |
| sort_order | **Schema gap / pending ERD change** — display order (not in current ERD) |
| status | Category status (`active`, `inactive` in current ERD; `removed` is a **schema gap / pending ERD change**) |
| created_at | Category creation timestamp |
| updated_at | Last category update timestamp |

> **ERD alignment note:** Do not assume `slug`, `sort_order`, or `status = 'removed'` exist in PostgreSQL until approved and added to `db_ design.md` and `T-02`/`T-03`.

**Database constraints:**

- Category ID must be a primary key.
- Name must not be null.
- Slug must be unique within the same parent scope when provided.
- `parent_category_id` must reference `categories.category_id` when provided.
- `sort_order` must be non-negative.
- `status` must be one of `active`, `inactive`, `removed`.
- Default status is `active`.
- Category name must be unique within the same parent scope among active categories.

**Recommended PostgreSQL constraints:**

```sql
CHECK (sort_order >= 0)
CHECK (status IN ('active', 'inactive', 'removed'))
```

Use unique indexes on normalized name and slug scoped by `parent_category_id` and `status = 'active'` so inactive/removed categories do not block reuse.

Use stable, distinct constraint names so the service can identify unique-constraint violations.

Use the existing database naming conventions and actual schema definitions when implementing these constraints.

---

## 5. Category Logic

The category management process follows these steps:

### Create Category

1. Client sends a category creation request.
2. Apply authentication and `manage_categories` permission checks; reject unauthenticated or unauthorized requests, including Owner accounts.
3. Validate name, slug, description, parent ID, and sort order; reject invalid input before database access.
4. Verify parent category existence when `parentId` is provided.
5. Prevent self-references and cycles.
6. Check for duplicate name and slug within the same parent scope among active categories.
7. Acquire a shared pool client and begin a transaction.
8. Insert the category with `status = 'active'`.
9. Commit; otherwise roll back.
10. Return HTTP `201 Created` with safe category information.
11. Release the database client.

### Update Category

1. Client sends a category update request.
2. Apply authentication and `manage_categories` permission checks; reject Owner accounts.
3. Verify the target category exists; return `404` otherwise.
4. Validate provided fields.
5. Verify updated name and slug remain unique within the same parent scope, excluding the target.
6. Verify updated `parentId` does not create a cycle or self-reference.
7. Acquire a shared pool client and begin a transaction.
8. Update category fields.
9. Commit; otherwise roll back.
10. Return HTTP `200 OK` with safe category information.
11. Release the database client.

### Reorder Category

1. Client sends a reorder request with a new `sortOrder`.
2. Apply authentication and `manage_categories` permission checks; reject Owner accounts.
3. Verify the target category exists; return `404` otherwise.
4. Validate `sortOrder` is a non-negative integer.
5. Acquire a shared pool client and begin a transaction.
6. Update the target category's `sort_order` and adjust sibling `sort_order` values within the same parent scope.
7. Commit; otherwise roll back.
8. Return HTTP `200 OK`.
9. Release the database client.

### Remove Category

1. Client sends a category removal request.
2. Apply authentication and `manage_categories` permission checks; reject Owner accounts.
3. Verify the target category exists; return `404` otherwise.
4. Reject removal if the category has active child categories.
5. Acquire a shared pool client and begin a transaction.
6. Set the category `status` to `removed`.
7. Commit; otherwise roll back.
8. Return HTTP `200 OK`.
9. Release the database client.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Missing authentication: return `401 Unauthorized`.
- Missing permission or Owner write attempt: return `403 Forbidden`.
- Missing category: return `404 Not Found`.
- Duplicate name or slug: return `409 Conflict`.
- Category with active children: return `400 Bad Request`.
- Other errors: roll back and pass to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Enforce uniqueness through database constraints.
- Handle concurrent category operations safely.
- Roll back transactions when database operations fail.
- Enforce Owner read-only visibility on the backend; never trust frontend role claims.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Category Request"]
    B["Authenticate User"]
    C["Check Permission and Owner Read-Only"]
    D{"Authorized?"}
    E["Return 403 Forbidden"]
    F["Validate Category Input"]
    G{"Input Valid?"}
    H["Return 400 Bad Request"]
    I["Check Target Category Exists"]
    J{"Category Found?"}
    K["Return 404 Not Found"]
    L["Check Duplicate Name/Slug and Parent"]
    M{"Duplicate or Invalid Parent?"}
    N["Return 409 Conflict or 400 Bad Request"]
    O["Acquire Shared Pool Client"]
    P["Begin Database Transaction"]
    Q["Execute Category Operation"]
    R{"Operation Success?"}
    S["Roll Back Transaction"]
    T["Centralized Error Handling"]
    U["Commit Transaction"]
    V["Return 200 OK or 201 Created"]
    W["Release Database Client"]

    A --> B --> C --> D
    D -- No --> E
    D -- Yes --> F --> G
    G -- No --> H
    G -- Yes --> I --> J
    J -- No --> K
    J -- Yes --> L --> M
    M -- Yes --> N
    M -- No --> O --> P --> Q --> R
    R -- No --> S --> T
    R -- Yes --> U --> V --> W
    P --> S
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-23-category-management

# Make your changes

git add .
git commit -m "[T-23] Implement category management"

git push origin feature/T-23-category-management
```

Create a Pull Request from:

`feature/T-23-category-management`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Category list endpoint returns active categories.
- [ ] Category detail endpoint returns a single category.
- [ ] Create category endpoint works with valid input.
- [ ] Update category endpoint works with valid input.
- [ ] Reorder category endpoint updates sort order.
- [ ] Remove category endpoint sets status to `removed`.
- [ ] Category name and slug are unique within parent scope.
- [ ] Parent category existence and cycle prevention are enforced.
- [ ] Sort order is non-negative.
- [ ] Owner accounts cannot create, update, reorder, or remove categories.
- [ ] Unauthenticated write requests are rejected with 401.
- [ ] Missing permission write requests are rejected with 403.
- [ ] Missing category returns 404.
- [ ] Duplicate name or slug returns 409.
- [ ] Category with active children cannot be removed.
- [ ] Database constraints enforce uniqueness and status values.
- [ ] Write operations use the shared PostgreSQL pool.
- [ ] Multi-row operations use transactions.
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
| List active categories | 200 OK; only active categories returned |
| List categories with parentId filter | 200 OK; categories under the parent returned |
| Get existing category | 200 OK; category details returned |
| Get missing category | 404 Not Found |
| Create category with valid input | 201 Created; category persisted |
| Create category with duplicate name in same parent | 409 Conflict |
| Create category with invalid parentId | 400 Bad Request or 404 |
| Create category with self-referencing parent | 400 Bad Request |
| Create category as Owner | 403 Forbidden |
| Create category without authentication | 401 Unauthorized |
| Update category name and slug | 200 OK; fields updated |
| Update category with duplicate slug | 409 Conflict |
| Reorder category sort order | 200 OK; sort order updated |
| Remove category with no children | 200 OK; status set to `removed` |
| Remove category with active children | 400 Bad Request |
| Remove category as Owner | 403 Forbidden |
| Sort order must be non-negative | 400 Bad Request for negative values |
| Concurrent category creates | One succeeds; duplicate receives 409 |
| Response inspection | No internal database details exposed |

Use the isolated test database defined by T-01. Tests must cover public read access, authenticated write access, Owner read-only enforcement, validation, uniqueness, parent/cycle handling, transaction rollback, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Category management endpoint is implemented.
- [ ] Public category listing returns active categories.
- [ ] Public category detail returns a single category.
- [ ] Category creation is implemented with validation.
- [ ] Category update is implemented with validation.
- [ ] Category reordering is implemented.
- [ ] Category removal sets status to `removed`.
- [ ] Category name and slug are unique within parent scope.
- [ ] Parent category existence and cycle prevention are enforced.
- [ ] Owner accounts have read-only visibility; write attempts return 403.
- [ ] Unauthenticated write requests return 401.
- [ ] Missing permission write requests return 403.
- [ ] Missing category returns 404.
- [ ] Duplicate name or slug returns 409.
- [ ] Category with active children cannot be removed.
- [ ] Database constraints enforce uniqueness, status, and non-negative sort order.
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

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `categories` table structure.
- T-03 provides and verifies category seeds and database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-13 provides authentication and authorization middleware and the `manage_categories` permission check (seeded by T-03).
- The database migration defining `categories`, category seeds, and stable unique constraints has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-24 | Seller Product Management | References categories for product classification |
| T-26 | Public Product Search | Filters products by category |
| T-27 | Product Detail API | Includes category attribution |
| T-30 | Public Product Catalog | Category filtering |

---

## 12. Out of Scope

The following functionality is not implemented in T-23:

- Product management (T-24).
- Product-category assignment beyond category existence.
- Category-based product search (T-26).
- Frontend category pages (T-29/T-30).
- Category migration of existing products.
- Nested category display beyond parent/child relationship.
- Category import/export.

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-23  
**Task Name:** Category Management  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, and T-13 are implemented and test-ready.

---

**Important:** T-23 creates the category foundation for the product catalog. Category operations are backend-enforced with Owner read-only visibility. Product management depends on category existence checks implemented here.
