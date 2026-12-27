# Task: Video Moderation

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 5 — Product Video Feed  
**Task ID:** T-35  
**Task Name:** Video Moderation  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13/T-33/T-34  
**Reference:** `/Technical_Architecture/backend/catalog/video-moderation.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement video moderation for the Ethiopian Cultural Marketplace.

Videos move through `pending`, `approved`, `rejected`, `hidden`, and `removed` states with immutable moderation history and staff audit records. Only approved + ready videos are publicly displayed.

---

## 1.1 Approved T-35 Decisions

### Video Lifecycle States

- `pending` — uploaded/processed; awaiting review.
- `approved` — approved by staff; publicly visible (if also `ready`).
- `rejected` — rejected by staff; seller may revise/resubmit.
- `hidden` — temporarily hidden (e.g., policy review).
- `removed` — logically deleted.

### Visibility

Only videos with `moderation_status = 'approved'` AND `processing_status = 'ready'` *(note: `processing_status` is a **schema gap / pending ERD change** — not present on `product_videos` in the current ERD)* are publicly displayed.

### Moderation History

Every approve/reject/hide action creates an immutable record. History is append-only.

### Permissions

Admins/Super Admins with `moderate_product_videos` permission review videos. Owner has read-only visibility.

---

## 2. API Documentation

### 2.1 List Pending Videos (Admin)

**Endpoint:** `GET /api/admin/videos`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/admin/videos |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `admin`, `super_admin`, `owner` |
| Permission | `moderate_product_videos` |

**Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| status | String | No | Filter by moderation status. Defaults to `pending`. |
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
      "sellerId": 10,
      "productName": "Habesha Kemis",
      "status": "pending",
      "processingStatus": "ready",
      "thumbnailUrl": "https://storage.example.com/videos/1-thumb.jpg",
      "durationSeconds": 45,
      "uploadedAt": "2026-01-03T00:00:00Z"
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

### 2.2 Approve Video

**Endpoint:** `POST /api/admin/videos/:videoId/approve`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/admin/videos/:videoId/approve |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `admin`, `super_admin` |
| Permission | `moderate_product_videos` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| videoId | Integer | Yes | The video ID. |

**Request body:**

Example:

```json
{
  "reviewNotes": "Video meets guidelines."
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| reviewNotes | String | No | Optional review feedback. |

**Response**

**Successful response:** `200 OK`

Example:

```json
{
  "success": true,
  "message": "Video approved.",
  "data": {
    "videoId": 1,
    "status": "approved"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Video not in approvable state |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Video not found |
| 500 | Unexpected server error |

---

### 2.3 Reject Video

**Endpoint:** `POST /api/admin/videos/:videoId/reject`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/admin/videos/:videoId/reject |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `admin`, `super_admin` |
| Permission | `moderate_product_videos` |

**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| videoId | Integer | Yes | The video ID. |

**Request body:**

Example:

```json
{
  "reviewNotes": "Contains prohibited content."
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
  "message": "Video rejected.",
  "data": {
    "videoId": 1,
    "status": "rejected"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Video not in rejectable state or missing review notes |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Video not found |
| 500 | Unexpected server error |

---

### 2.4 Hide Video

**Endpoint:** `POST /api/admin/videos/:videoId/hide`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/admin/videos/:videoId/hide |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `admin`, `super_admin` |
| Permission | `moderate_product_videos` |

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
  "message": "Video hidden.",
  "data": {
    "videoId": 1,
    "status": "hidden"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Video not in hiddable state |
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Video not found |
| 500 | Unexpected server error |

---

### 2.5 Get Video Moderation History

**Endpoint:** `GET /api/admin/videos/:videoId/history`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/admin/videos/:videoId/history |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `admin`, `super_admin`, `owner` |
| Permission | `moderate_product_videos` |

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
  "data": [
    {
      "moderationId": 1,
      "videoId": 1,
      "reviewedByUserId": 5,
      "decision": "rejected",
      "reviewNotes": "Contains prohibited content.",
      "reviewedAt": "2026-01-03T00:00:00Z"
    },
    {
      "moderationId": 2,
      "reviewedByUserId": 5,
      "decision": "approved",
      "reviewNotes": "Revised version acceptable.",
      "reviewedAt": "2026-01-04T00:00:00Z"
    }
  ]
}
```

**Error responses:**

| Status | Description |
|---|---|
| 401 | Authentication required |
| 403 | Insufficient permissions |
| 404 | Video not found |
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
                │   └── videoModeration.controller.js
                ├── routes/
                │   └── videoModeration.routes.js
                ├── services/
                │   └── videoModeration.service.js
                ├── validators/
                │   └── videoModeration.validation.js
                └── models/
                    └── videoModeration.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| videoModeration.validation.js | Validate moderation input |
| videoModeration.controller.js | Handle moderation requests and responses |
| videoModeration.service.js | Execute moderation business logic and permission checks |
| videoModeration.model.js | Handle moderation database operations |
| videoModeration.routes.js | Define moderation endpoints and apply middleware |

---

## 4. Implementation Instructions

### Step 1: Moderation Validation

Implement validation in `videoModeration.validation.js`.

Validate:

- `videoId` path parameter is a positive integer.
- `reviewNotes` for rejection (required, non-empty).
- `reviewNotes` for approval (optional).
- Reject unexpected request fields with `400 Bad Request`.

### Step 2: Moderation Model Operations

Implement database operations in `videoModeration.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Responsibilities:

- Find video by ID.
- Update video `moderation_status`.
- Insert moderation history record.
- Fetch moderation history by video ID.
- Fetch pending videos with pagination.

**Transaction requirement:**

Status update and history insert must use the same PostgreSQL transaction client.

### Step 3: Moderation Service

Implement service in `videoModeration.service.js`.

The service must:

1. Verify the authenticated user's role and `moderate_product_videos` permission (T-13).
2. Verify the target video exists.
3. Verify the video is in the correct state for the requested transition.
   - Approve: `pending` → `approved`.
   - Reject: `pending` → `rejected`.
   - Hide: `approved` → `hidden`.
4. Acquire a shared pool client and begin a transaction.
5. Update video status and insert moderation history record (for approve/reject).
6. Commit; otherwise roll back.
7. Release the client in all paths.
8. Return safe video information.

### Step 4: Moderation Controller

Implement controller in `videoModeration.controller.js`.

Responsibilities:

1. Extract video ID and body from request.
2. Call moderation service.
3. Return HTTP `200 OK` after successful operations.
4. Return HTTP `404 Not Found` for missing videos.
5. Return HTTP `403 Forbidden` for unauthorized access.
6. Pass unexpected errors to centralized error middleware.

### Step 5: Moderation Routes

In `videoModeration.routes.js`, define:

```text
GET    /api/admin/videos                     → listPendingVideos
POST   /api/admin/videos/:videoId/approve     → approveVideo
POST   /api/admin/videos/:videoId/reject      → rejectVideo
POST   /api/admin/videos/:videoId/hide        → hideVideo
GET    /api/admin/videos/:videoId/history     → getVideoHistory
```

Connect each route to authentication and authorization middleware (T-13, `moderate_product_videos` permission).

### Step 6: Database Requirements

Use the existing database design defined in T-02.

The `product_videos` table stores `moderation_status` and moderation history. Ensure:

- Moderation status values: `pending`, `approved`, `rejected`, `hidden`, `removed`.
- Moderation history records are append-only (no updates or deletes).
- Only approved + ready videos are publicly displayed.

---

## 5. Moderation Logic

### Approve Video

1. Client sends an approve request.
2. Apply authentication and `moderate_product_videos` permission checks.
3. Verify the video exists.
4. Verify the video is in `pending` state.
5. Acquire a shared pool client and begin a transaction.
6. Set video `moderation_status` to `approved`.
7. Insert a moderation history record with decision `approved`.
8. Commit; otherwise roll back.
9. Return HTTP `200 OK`.
10. Release the database client.

### Reject Video

1. Client sends a reject request.
2. Apply authentication and `moderate_product_videos` permission checks.
3. Verify the video exists.
4. Verify the video is in `pending` state.
5. Validate review notes are provided.
6. Acquire a shared pool client and begin a transaction.
7. Set video `moderation_status` to `rejected`.
8. Insert a moderation history record with decision `rejected` and review notes.
9. Commit; otherwise roll back.
10. Return HTTP `200 OK`.
11. Release the database client.

### Hide Video

1. Client sends a hide request.
2. Apply authentication and `moderate_product_videos` permission checks.
3. Verify the video exists.
4. Verify the video is in `approved` state.
5. Acquire a shared pool client and begin a transaction.
6. Set video `moderation_status` to `hidden`.
7. Insert a moderation history record with decision `hidden`.
8. Commit; otherwise roll back.
9. Return HTTP `200 OK`.
10. Release the database client.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Missing authentication: return `401 Unauthorized`.
- Missing permission: return `403 Forbidden`.
- Missing video: return `404 Not Found`.
- Invalid state transition: return `400 Bad Request`.
- Other errors: roll back and pass to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Enforce state transitions on the backend.
- Moderation history is append-only.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Moderation Request"]
    B["Authenticate User"]
    C["Check Permission"]
    D{"Authorized?"}
    E["Return 403 Forbidden"]
    F["Validate Input"]
    G{"Input Valid?"}
    H["Return 400 Bad Request"]
    I["Check Video Exists"]
    J{"Video Found?"}
    K["Return 404 Not Found"]
    L["Check State Transition"]
    M{"Valid Transition?"}
    N["Return 400 Bad Request"]
    O["Acquire Shared Pool Client"]
    P["Begin Database Transaction"]
    Q["Update Video Status"]
    R["Insert Moderation History"]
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

git checkout -b feature/T-35-video-moderation

# Make your changes

git add .
git commit -m "[T-35] Implement video moderation"

git push origin feature/T-35-video-moderation
```

Create a Pull Request from:

`feature/T-35-video-moderation`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] List pending videos endpoint works.
- [ ] Approve video endpoint works.
- [ ] Reject video endpoint requires review notes.
- [ ] Hide video endpoint works.
- [ ] Moderation history is append-only.
- [ ] Only approved + ready videos are publicly displayed.
- [ ] Invalid state transitions return 400.
- [ ] Unauthenticated requests are rejected with 401.
- [ ] Missing permission requests are rejected with 403.
- [ ] Missing video returns 404.
- [ ] Database constraints enforce status values.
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
| List pending videos as Admin | 200 OK; pending videos returned |
| Approve pending video | 200 OK; status becomes approved |
| Reject pending video with notes | 200 OK; status becomes rejected |
| Reject pending video without notes | 400 Bad Request |
| Hide approved video | 200 OK; status becomes hidden |
| Get moderation history | 200 OK; history returned |
| Only approved + ready videos public | Non-approved/non-ready excluded |
| Unauthenticated request | 401 Unauthorized |
| Missing permission | 403 Forbidden |
| Missing video | 404 Not Found |
| Response inspection | No internal database details exposed |

Use the isolated test database defined by T-01. Tests must cover state transitions, permission enforcement, append-only history, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Video moderation is implemented.
- [ ] List pending videos endpoint works.
- [ ] Approve video endpoint works.
- [ ] Reject video endpoint requires review notes.
- [ ] Hide video endpoint works.
- [ ] Moderation history is append-only.
- [ ] Only approved + ready videos are publicly displayed.
- [ ] Invalid state transitions return 400.
- [ ] Unauthenticated requests return 401.
- [ ] Missing permission requests return 403.
- [ ] Missing video returns 404.
- [ ] Database constraints enforce status values.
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
| T-33 | Secure Video Upload |
| T-34 | Video Processing Pipeline |

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `product_videos` table structure.
- T-03 provides and verifies database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-13 provides authentication and authorization middleware and the `moderate_product_videos` permission check.
- T-33 provides secure video upload.
- T-34 provides video processing pipeline.
- The database migration defining `product_videos` has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-36 | Public Video Feed API | Serves approved + ready videos |
| T-37 | Public Short-Video Feed (Frontend) | Frontend feed |
| T-38 | Seller Video Management (Frontend) | Frontend moderation status |
| T-76 | Review Moderation Interface | Frontend moderation UI |

---

## 12. Out of Scope

The following functionality is not implemented in T-35:

- Video upload (T-33).
- Video processing (T-34).
- Public video feed (T-36).
- Frontend moderation interfaces (T-76).
- Product management (T-24).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-35  
**Task Name:** Video Moderation  
**Milestone:** 5 — Product Video Feed  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, T-33, and T-34 are implemented and test-ready.

---

**Important:** T-35 implements video moderation. Only approved + ready videos are publicly displayed. Moderation history is append-only.
