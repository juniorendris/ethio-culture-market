# Task: Product Approval Workflow

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-25  
**Task Name:** Product Approval Workflow  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13/T-24  
**Reference:** `/Technical_Architecture/backend/catalog/product-moderation.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the product approval workflow for the Ethiopian Cultural Marketplace.

Products move through `pending_review`, `approved`, `rejected`, `inactive`, and `removed` states. Only approved products become publicly visible. Admins/Super Admins with the `approve_products` permission review pending products and record a decision with notes. All decisions are append-only audit records.

---

## 1.1 Approved T-25 Decisions

### Product Lifecycle States

Product status values (from T-24 plus approval):

- `draft` — being edited by seller; not submitted for review.
- `pending_review` — submitted by seller; awaiting Admin review.
- `approved` — approved by Admin; publicly visible.
- `rejected` — rejected by Admin; seller may revise and resubmit.
- `inactive` — hidden by seller or Admin; not publicly visible.
- `removed` — logically deleted.

### Submission

A seller submits a `draft` product for review, transitioning it to `pending_review`. Only `draft` or `rejected` products can be submitted.

### Approval

An Admin/Super Admin with `approve_products` permission approves a `pending_review` product, transitioning it to `approved`. Approval creates an append-only record in `product_approval_history`.

### Rejection

An Admin/Super Admin with `approve_products` permission rejects a `pending_review` product, transitioning it to `rejected` and providing review notes. Rejection creates an append-only record in `product_approval_history`.

### Resubmission

A seller may revise a `rejected` product and resubmit it for review, transitioning it back to `pending_review`.

### Removal

A seller or Admin may remove a product, transitioning it to `removed`. Removed products are retained for historical order records.

### Moderation History

Every approval and rejection creates an immutable record in `product_approval_history`. History is append-only and cannot be modified or deleted.

### Visibility

Only `approved` products are visible in public product listing and search endpoints. `draft`, `pending_review`, `rejected`, `inactive`, and `removed` products are not publicly visible.

---

## 2. API Documentation

### 2.1 Submit Product for Review

**Endpoint:** `POST /api/seller/products/:productId/submit`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/seller/products/:productId/submit |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |
| Permission | `manage_products` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| productId | Integer | Yes | The ID of the product to submit. |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Product submitted for review.",
  "data": {
    "id": 1,
    "status": "pending_review"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Product not in submittable state |
| 401 | Authentication required |
| 403 | Insufficient permissions or product belongs to another seller |
| 404 | Product not found |
| 500 | Unexpected server error |

---

### 2.2 Approve Product

**Endpoint:** `POST /api/admin/products/:productId/approve`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/admin/products/:productId/approve |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `admin`, `super_admin` |
| Permission | `approve_products` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| productId | Integer | Yes | The ID of the product to approve. |

**Request body:**

Example:

```json
{
  "reviewNotes": "Product meets all requirements."
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| reviewNotes | String | No | Optional feedback from the reviewer. |

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Product approved successfully.",
  "data": {
    "id": 1,
    "status": "approved"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Product not in approvable state |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Product not found |
| 500 | Unexpected server error |

---

### 2.3 Reject Product

**Endpoint:** `POST /api/admin/products/:productId/reject`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/admin/products/:productId/reject |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `admin`, `super_admin` |
| Permission | `approve_products` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| productId | Integer | Yes | The ID of the product to reject. |

**Request body:**

Example:

```json
{
  "reviewNotes": "Images do not meet quality standards."
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| reviewNotes | String | Yes | Feedback explaining the rejection reason. |

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Product rejected.",
  "data": {
    "id": 1,
    "status": "rejected"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Product not in rejectable state or missing review notes |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Product not found |
| 500 | Unexpected server error |

---

### 2.4 Get Product Moderation History

**Endpoint:** `GET /api/admin/products/:productId/history`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/admin/products/:productId/history |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `admin`, `super_admin`, `owner` |
| Permission | `approve_products` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| productId | Integer | Yes | The ID of the product. |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "data": [
    {
      "approvalId": 1,
      "productId": 1,
      "reviewedByUserId": 5,
      "decision": "rejected",
      "reviewNotes": "Images do not meet quality standards.",
      "reviewedAt": "2026-01-02T00:00:00Z"
    },
    {
      "approvalId": 2,
      "reviewedByUserId": 5,
      "decision": "approved",
      "reviewNotes": "Product meets all requirements.",
      "reviewedAt": "2026-01-03T00:00:00Z"
    }
  ]
}
```

**Error responses:**

| Status | Description |
|---|---|
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Product not found |
| 500 | Unexpected server error |

---

### 2.5 List Pending Products (Admin)

**Endpoint:** `GET /api/admin/products`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/admin/products |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `admin`, `super_admin`, `owner` |
| Permission | `approve_products` |

**Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| status | String | No | Filter by product status. Defaults to `pending_review`. |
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
      "basePrice": 1200.00,
      "currency": "ETB",
      "status": "pending_review",
      "createdAt": "2026-01-02T00:00:00Z",
      "updatedAt": "2026-01-02T00:00:00Z"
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
| 403 | Insufficient permissions |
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
                │   └── productModeration.controller.js
                ├── routes/
                │   └── productModeration.routes.js
                ├── services/
                │   └── productModeration.service.js
                ├── validators/
                │   └── productModeration.validation.js
                └── models/
                    └── productModeration.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| productModeration.validation.js | Validate approval/rejection input |
| productModeration.controller.js | Handle moderation requests and responses |
| productModeration.service.js | Execute moderation business logic and permission checks |
| productModeration.model.js | Handle moderation database operations |
| productModeration.routes.js | Define moderation endpoints and apply middleware |

The catalog module coordinates product moderation; T-24 product management and T-23 category management are prerequisites.

---

## 4. Implementation Instructions

### Step 1: Moderation Validation

Implement moderation validation in `productModeration.validation.js`.

Validate:

- Product ID path parameter.
- `reviewNotes` for rejection (required, non-empty).
- `reviewNotes` for approval (optional).

Additional requirements:

1. Trim review notes.
2. Reject empty rejection notes.
3. Reject unexpected request fields with `400 Bad Request`.

Validation must execute before the moderation controller.

### Step 2: Moderation Model Operations

Implement moderation database operations in `productModeration.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

Responsibilities:

- Find product by ID.
- Update product status.
- Insert approval history record.
- Fetch approval history by product ID.
- Fetch pending products with pagination.

**Transaction requirement:**

Status update and history insert must use the same PostgreSQL transaction client.

### Step 3: Moderation Service

Implement moderation service in `productModeration.service.js`.

The service must:

1. Receive validated moderation input.
2. Verify the authenticated user's role and `approve_products` permission through T-13.
3. Verify the target product exists.
4. Verify the product is in the correct state for the requested transition.
   - Submit: `draft` or `rejected` → `pending_review`.
   - Approve: `pending_review` → `approved`.
   - Reject: `pending_review` → `rejected`.
5. Acquire a client from the shared pool and begin a transaction.
6. Update product status and insert approval history record (for approve/reject).
7. Commit; otherwise roll back.
8. Release the transaction client in all paths.
9. Return safe product or history information.

### Step 4: Moderation Controller

Implement moderation controller in `productModeration.controller.js`.

Responsibilities:

1. Extract product ID and body from request.
2. Call the appropriate moderation service method.
3. Return HTTP `200 OK` after successful operations.
4. Return HTTP `404 Not Found` for missing products.
5. Return HTTP `403 Forbidden` for unauthorized access.
6. Pass unexpected errors to centralized error middleware.

### Step 5: Moderation Routes

In `productModeration.routes.js`, define:

```text
POST   /api/seller/products/:productId/submit     → submitProduct
POST   /api/admin/products/:productId/approve      → approveProduct
POST   /api/admin/products/:productId/reject       → rejectProduct
GET    /api/admin/products/:productId/history      → getProductHistory
GET    /api/admin/products                         → listPendingProducts
```

Connect each route to:

1. Authentication middleware.
2. Authorization middleware (`authorizeRoles`, `authorizePermission` from T-13).
3. Moderation validation middleware.
4. Moderation controller.

### Step 6: Database Requirements

Use the existing database design defined in T-02.

**Existing product_approval_history table:**

| Column | Purpose |
|---|---|
| approval_id | Unique approval record identifier |
| product_id | References products.product_id |
| reviewed_by_user_id | References users.user_id (reviewing Admin) |
| decision | `approved` or `rejected` |
| review_notes | Optional reviewer feedback |
| reviewed_at | Review timestamp |

**Database constraints:**

- Approval ID must be a primary key.
- Product ID must reference products.product_id.
- Reviewed by user ID must reference users.user_id.
- Decision must be `approved` or `rejected`.
- Approval history records are append-only (no updates or deletes).

---

## 5. Moderation Logic

### Submit Product

1. Client sends a submit request.
2. Apply authentication and seller role checks.
3. Verify the product exists and belongs to the authenticated seller.
4. Verify the product is in `draft` or `rejected` state.
5. Acquire a shared pool client and begin a transaction.
6. Set product status to `pending_review`.
7. Commit; otherwise roll back.
8. Return HTTP `200 OK`.
9. Release the database client.

### Approve Product

1. Client sends an approve request.
2. Apply authentication and `approve_products` permission checks.
3. Verify the product exists.
4. Verify the product is in `pending_review` state.
5. Acquire a shared pool client and begin a transaction.
6. Set product status to `approved`.
7. Insert an approval history record with decision `approved`.
8. Commit; otherwise roll back.
9. Return HTTP `200 OK`.
10. Release the database client.

### Reject Product

1. Client sends a reject request.
2. Apply authentication and `approve_products` permission checks.
3. Verify the product exists.
4. Verify the product is in `pending_review` state.
5. Validate review notes are provided.
6. Acquire a shared pool client and begin a transaction.
7. Set product status to `rejected`.
8. Insert an approval history record with decision `rejected` and review notes.
9. Commit; otherwise roll back.
10. Return HTTP `200 OK`.
11. Release the database client.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Missing authentication: return `401 Unauthorized`.
- Missing permission: return `403 Forbidden`.
- Cross-seller access: return `403 Forbidden`.
- Missing product: return `404 Not Found`.
- Invalid state transition: return `400 Bad Request`.
- Other errors: roll back and pass to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Enforce state transitions on the backend.
- Approval history is append-only; never allow modification or deletion.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Moderation Request"]
    B["Authenticate User"]
    C["Check Role and Permission"]
    D{"Authorized?"}
    E["Return 403 Forbidden"]
    F["Validate Input"]
    G{"Input Valid?"}
    H["Return 400 Bad Request"]
    I["Check Product Exists"]
    J{"Product Found?"}
    K["Return 404 Not Found"]
    L["Check State Transition"]
    M{"Valid Transition?"}
    N["Return 400 Bad Request"]
    O["Acquire Shared Pool Client"]
    P["Begin Database Transaction"]
    Q["Update Product Status"]
    R["Insert Approval History"]
    S{"Success?"}
    T["Roll Back Transaction"]
    U["Centralized Error Handling"]
    V["Commit Transaction"]
    W["Return 200 OK"]
    X["Release Database Client"]

    A --> B --> C --> D
    D -- No --> E
    D -- Yes --> F --> G
    G -- No --> H
    G -- Yes --> I --> J
    J -- No --> K
    J -- Yes --> L --> M
    M -- No --> N
    M -- Yes --> O --> P --> Q --> R --> S
    S -- No --> T --> U
    S -- Yes --> V --> W --> X
    P --> T
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-25-product-approval-workflow

# Make your changes

git add .
git commit -m "[T-25] Implement product approval workflow"

git push origin feature/T-25-product-approval-workflow
```

Create a Pull Request from:

`feature/T-25-product-approval-workflow`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Submit product endpoint transitions draft/rejected to pending_review.
- [ ] Approve product endpoint transitions pending_review to approved.
- [ ] Reject product endpoint transitions pending_review to rejected.
- [ ] Rejection requires review notes.
- [ ] Approval history record is created for each decision.
- [ ] Approval history is append-only.
- [ ] Only approved products are publicly visible.
- [ ] Invalid state transitions return 400.
- [ ] Non-approved sellers cannot publish active products.
- [ ] Unauthenticated requests are rejected with 401.
- [ ] Missing permission requests are rejected with 403.
- [ ] Cross-seller submission is rejected with 403.
- [ ] Missing product returns 404.
- [ ] Database constraints enforce decision values.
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
| Submit draft product | 200 OK; status becomes `pending_review` |
| Submit rejected product | 200 OK; status becomes `pending_review` |
| Submit already approved product | 400 Bad Request |
| Approve pending product | 200 OK; status becomes `approved` |
| Approve non-pending product | 400 Bad Request |
| Reject pending product with notes | 200 OK; status becomes `rejected` |
| Reject pending product without notes | 400 Bad Request |
| Reject non-pending product | 400 Bad Request |
| Get moderation history | 200 OK; history returned in order |
| List pending products as Admin | 200 OK; pending products returned |
| List pending products as non-admin | 403 Forbidden |
| Only approved products visible publicly | Unapproved products excluded from public listing |
| Approval history append-only | No update or delete operations permitted |
| Unauthenticated request | 401 Unauthorized |
| Missing permission | 403 Forbidden |
| Cross-seller submit | 403 Forbidden |
| Missing product | 404 Not Found |

Use the isolated test database defined by T-01. Tests must cover state transitions, permission enforcement, seller isolation, append-only history, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Product approval workflow is implemented.
- [ ] Submit product endpoint transitions draft/rejected to pending_review.
- [ ] Approve product endpoint transitions pending_review to approved.
- [ ] Reject product endpoint transitions pending_review to rejected.
- [ ] Rejection requires review notes.
- [ ] Approval history record is created for each decision.
- [ ] Approval history is append-only.
- [ ] Only approved products are publicly visible.
- [ ] Invalid state transitions return 400.
- [ ] Non-approved sellers cannot publish active products.
- [ ] Unauthenticated requests return 401.
- [ ] Missing permission requests return 403.
- [ ] Cross-seller submission is rejected with 403.
- [ ] Missing product returns 404.
- [ ] Database constraints enforce decision values.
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
- T-02 defines the `products` and `product_approval_history` table structures.
- T-03 provides and verifies database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-13 provides authentication and authorization middleware and the `approve_products` permission check.
- T-24 provides product management endpoints that feed into the approval workflow.
- The database migration defining products and approval history has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-26 | Public Product Search | Reads only approved products |
| T-27 | Product Detail API | Returns approved product details |
| T-30 | Public Product Catalog | Displays approved products |
| T-32 | Seller Product Management (Frontend) | Seller submit interface |

---

## 12. Out of Scope

The following functionality is not implemented in T-25:

- Public product listing and search (T-26/T-27).
- Frontend moderation interfaces (T-76).
- Product video moderation (T-35).
- Seller product CRUD (T-24).
- Category management (T-23).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-25  
**Task Name:** Product Approval Workflow  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, and T-24 are implemented and test-ready.

---

**Important:** T-25 implements the product approval workflow. Only approved products become publicly visible. Approval history is append-only and cannot be modified or deleted.
