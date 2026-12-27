# Task: Public Video Feed API

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 5 — Product Video Feed  
**Task ID:** T-36  
**Task Name:** Public Video Feed API  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-33/T-34/T-35  
**Reference:** `/Technical_Architecture/backend/catalog/video-feed.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the public video feed API for the Ethiopian Cultural Marketplace.

The feed serves paginated approved + ready videos with chronological, category, or popularity discovery and direct tagged-product navigation.

---

## 1.1 Approved T-36 Decisions

### Visibility

Only videos with `moderation_status = 'approved'` AND `processing_status = 'ready'` are returned.

### Discovery Modes

- `chronological` — newest first (default).
- `category` — filter by product category.
- `popularity` — order by engagement (views/likes) descending.

### Pagination

Paginated results with metadata. Default page 1, limit 20, max 100.

### Product Navigation

Each video includes its linked `productId` and basic product info for direct navigation.

---

## 2. API Documentation

### 2.1 Get Public Video Feed

**Endpoint:** `GET /api/videos`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/videos |
| Access | Public |
| Content-Type | application/json |
| Authentication | Not required |

**Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| mode | String | No | Discovery mode: `chronological` (default), `category`, `popularity`. |
| categoryId | Integer | No | Filter by product category (used with `mode=category`). |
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
      "videoId": 1,
      "productId": 1,
      "productTitle": "Habesha Kemis",
      "productSlug": "habesha-kemis",
      "sellerId": 10,
      "sellerName": "Abebe Crafts",
      "videoUrl": "https://stream.example.com/processed/1.m3u8",
      "thumbnailUrl": "https://storage.example.com/videos/1-thumb.jpg",
      "durationSeconds": 45,
      "uploadedAt": "2026-01-03T00:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 50
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid query parameters |
| 500 | Unexpected server error |

---

### 2.2 Get Video by ID

**Endpoint:** `GET /api/videos/:videoId`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/videos/:videoId |
| Access | Public |
| Content-Type | application/json |
| Authentication | Not required |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| videoId | Integer | Yes | The video ID. |

**Request body:** None.

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "data": {
    "videoId": 1,
    "productId": 1,
    "productTitle": "Habesha Kemis",
    "productSlug": "habesha-kemis",
    "sellerId": 10,
    "sellerName": "Abebe Crafts",
    "videoUrl": "https://stream.example.com/processed/1.m3u8",
    "thumbnailUrl": "https://storage.example.com/videos/1-thumb.jpg",
    "durationSeconds": 45,
    "uploadedAt": "2026-01-03T00:00:00Z"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 404 | Video not found (or not approved/ready) |
| 500 | Unexpected server error |

---

## 3. Backend File Structure

Use the existing backend architecture established in T-01.

```text
backend/
└── src/
    └── features/
        └── catalog/
            └── videos/
                ├── controllers/
                │   └── videoFeed.controller.js
                ├── routes/
                │   └── videoFeed.routes.js
                ├── services/
                │   └── videoFeed.service.js
                ├── validators/
                │   └── videoFeed.validation.js
                └── models/
                    └── videoFeed.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| videoFeed.validation.js | Validate query parameters |
| videoFeed.controller.js | Handle feed requests and responses |
| videoFeed.service.js | Execute feed business logic |
| videoFeed.model.js | Handle feed database queries |
| videoFeed.routes.js | Define feed endpoints and apply middleware |

---

## 4. Implementation Instructions

### Step 1: Feed Validation

Implement validation in `videoFeed.validation.js`.

Validate:

- `mode` is one of `chronological`, `category`, `popularity`.
- `categoryId` is a positive integer when provided.
- `page` and `limit` are positive integers within bounds.

Reject invalid values with `400 Bad Request`.

### Step 2: Feed Model Operations

Implement database queries in `videoFeed.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Responsibilities:

- Fetch approved + ready videos.
- Apply category filter when `mode=category`.
- Apply sorting by mode.
- Join product and seller info.
- Paginate results.
- Return total count.

### Step 3: Feed Service

Implement service in `videoFeed.service.js`.

The service must:

1. Receive validated query parameters.
2. Delegate to feed model.
3. Return paginated results with metadata.
4. Never expose non-approved/non-ready videos.

### Step 4: Feed Controller

Implement controller in `videoFeed.controller.js`.

Responsibilities:

1. Extract query parameters from `req.query`.
2. Call feed service.
3. Return HTTP `200 OK` with results and metadata.
4. Return HTTP `404 Not Found` for missing/non-public video.
5. Pass unexpected errors to centralized error middleware.

### Step 5: Feed Routes

In `videoFeed.routes.js`, define:

```text
GET /api/videos          → getVideoFeed
GET /api/videos/:videoId → getVideoById
```

Connect the routes to validation and controller. Routes must be publicly accessible.

### Step 6: Database Requirements

Use the existing database design defined in T-02.

Ensure indexes exist on:
- `product_videos.moderation_status`
- `product_videos.processing_status` (**schema gap / pending ERD change** — not in current ERD)
- `product_videos.uploaded_at`
- `product_videos.product_id`
- `product_videos.display_order`

---

## 5. Feed Logic

1. Client sends a feed request with optional mode/category/pagination.
2. Validate query parameters; reject invalid with `400`.
3. Fetch approved + ready videos.
4. Apply mode-based sorting and category filtering.
5. Paginate results.
6. Return HTTP `200 OK` with results and metadata.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Missing/non-public video: return `404 Not Found`.
- Other errors: pass to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Never return non-approved/non-ready videos.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Feed Request"]
    B["Validate Query Parameters"]
    C{"Valid?"}
    D["Return 400 Bad Request"]
    E["Fetch approved + ready videos"]
    F["Apply mode sort and category filter"]
    G["Paginate results"]
    H["Return 200 OK with Results and Meta"]
    I["Centralized Error Handling"]

    A --> B --> C
    C -- No --> D
    C -- Yes --> E --> F --> G --> H
    E --> I
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-36-public-video-feed-api

# Make your changes

git add .
git commit -m "[T-36] Implement public video feed API"

git push origin feature/T-36-public-video-feed-api
```

Create a Pull Request from:

`feature/T-36-public-video-feed-api`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Feed endpoint returns only approved + ready videos.
- [ ] Chronological mode sorts newest first.
- [ ] Category mode filters by category.
- [ ] Popularity mode sorts by engagement.
- [ ] Pagination works with metadata.
- [ ] Video by ID returns single video.
- [ ] Non-public video returns 404.
- [ ] Invalid query parameters return 400.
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
| Feed with no filters | 200 OK; approved + ready videos returned |
| Feed with mode=chronological | 200 OK; newest first |
| Feed with mode=category | 200 OK; filtered by category |
| Feed with mode=popularity | 200 OK; sorted by engagement |
| Feed pagination | 200 OK; correct page returned |
| Get video by ID (public) | 200 OK; video returned |
| Get non-public video by ID | 404 Not Found |
| Invalid mode value | 400 Bad Request |
| Response inspection | No internal database details exposed |

Use the isolated test database defined by T-01. Tests must cover visibility enforcement, discovery modes, pagination, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Public video feed API is implemented.
- [ ] Only approved + ready videos are returned.
- [ ] Chronological, category, and popularity modes work.
- [ ] Pagination works with metadata.
- [ ] Video by ID returns single public video.
- [ ] Non-public video returns 404.
- [ ] Invalid query parameters return 400.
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
| T-33 | Secure Video Upload |
| T-34 | Video Processing Pipeline |
| T-35 | Video Moderation |

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `product_videos` table structure.
- T-03 provides and verifies database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-33 provides secure video upload.
- T-34 provides video processing pipeline.
- T-35 provides video moderation.
- The database migration defining `product_videos` has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-37 | Public Short-Video Feed (Frontend) | Frontend feed consuming this API |
| T-38 | Seller Video Management (Frontend) | Frontend upload/status interface |

---

## 12. Out of Scope

The following functionality is not implemented in T-36:

- Video upload (T-33).
- Video processing (T-34).
- Video moderation (T-35).
- Frontend video feed (T-37).
- Frontend video management (T-38).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-36  
**Task Name:** Public Video Feed API  
**Milestone:** 5 — Product Video Feed  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-33, T-34, and T-35 are implemented and test-ready.

---

**Important:** T-36 implements the public video feed API. Only approved + ready videos are served. Discovery modes include chronological, category, and popularity.
