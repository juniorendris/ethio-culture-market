# Task: Secure Video Upload

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 5 — Product Video Feed  
**Task ID:** T-33  
**Task Name:** Secure Video Upload  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-13/T-24  
**Reference:** `/Technical_Architecture/backend/catalog/video-upload.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement secure vertical video upload for the Ethiopian Cultural Marketplace.

Approved sellers may upload short vertical videos linked to their own products, with signed storage, MIME and size validation, and product-link association.

---

## 1.1 Approved T-33 Decisions

### Upload Limits

- Maximum file size: 100 MB.
- Maximum duration: 60 seconds (default).
- Accepted MIME types: `video/mp4`, `video/quicktime`, `video/webm` (configurable).

### Storage

Videos are stored in private object storage (T-91). Upload uses signed URLs or presigned multipart upload. Raw files are never served directly; playback uses processed/streaming output (T-34).

### Product Link

Each video must be associated with exactly one product owned by the uploading seller. Video ownership must match the seller who owns the product.

### Moderation

Newly uploaded videos enter `pending` moderation status (T-35). Only approved videos are publicly displayed.

### Processing

Upload completion triggers the processing pipeline (T-34) for transcoding and playback-safe delivery.

---

## 2. API Documentation

### 2.1 Initiate Video Upload

**Endpoint:** `POST /api/seller/videos/upload`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/seller/videos/upload |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |
| Permission | `manage_product_videos` |

**Request body:**

Example:

```json
{
  "productId": 1,
  "fileName": "showcase.mp4",
  "mimeType": "video/mp4",
  "fileSizeBytes": 12582912,
  "durationSeconds": 45
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| productId | Integer | Yes | Existing product owned by the seller. |
| fileName | String | Yes | Original file name. |
| mimeType | String | Yes | MIME type; must be an approved video type. |
| fileSizeBytes | Integer | Yes | File size in bytes; must be <= 100 MB. |
| durationSeconds | Integer | Yes | Duration in seconds; must be <= 60. |

**Validation rules:**

1. `productId` must reference a product owned by the authenticated seller.
2. `mimeType` must be one of the approved types.
3. `fileSizeBytes` must be > 0 and <= 100 MB.
4. `durationSeconds` must be > 0 and <= 60.
5. Only verified/approved sellers may upload videos (T-20).

**Response**

**Successful response:** `201 Created`

Example:

```json
{
  "success": true,
  "message": "Video upload initiated.",
  "data": {
    "videoId": 1,
    "productId": 1,
    "uploadUrl": "https://storage.example.com/signed-upload/...",
    "expiresAt": "2026-01-03T00:15:00Z"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Invalid upload parameters |
| 401 | Authentication required |
| 403 | Insufficient permissions or seller not approved |
| 404 | Product not found |
| 413 | File too large |
| 415 | Unsupported media type |
| 500 | Unexpected server error |

---

### 2.2 Confirm Upload Completion

**Endpoint:** `POST /api/seller/videos/:videoId/complete`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/seller/videos/:videoId/complete |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |
| Permission | `manage_product_videos` |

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
  "message": "Upload completed; processing started.",
  "data": {
    "videoId": 1,
    "status": "processing"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Upload not completed or invalid state |
| 401 | Authentication required |
| 403 | Insufficient permissions or video belongs to another seller |
| 404 | Video not found |
| 500 | Unexpected server error |

---

### 2.3 Get Seller Videos

**Endpoint:** `GET /api/seller/videos`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/seller/videos |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |

**Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| productId | Integer | No | Filter by product ID. |
| status | String | No | Filter by moderation status. |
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
      "status": "pending",
      "durationSeconds": 45,
      "thumbnailUrl": "https://storage.example.com/videos/1-thumb.jpg",
      "uploadedAt": "2026-01-03T00:00:00Z"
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
| 403 | Insufficient permissions or not a seller |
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
                │   └── video.controller.js
                ├── routes/
                │   └── video.routes.js
                ├── services/
                │   └── video.service.js
                ├── validators/
                │   └── video.validation.js
                └── models/
                    └── video.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| video.validation.js | Validate upload parameters and state transitions |
| video.controller.js | Handle video requests and responses |
| video.service.js | Execute video business logic and seller scoping |
| video.model.js | Handle video database operations |
| video.routes.js | Define video endpoints and apply middleware |

---

## 4. Implementation Instructions

### Step 1: Video Validation

Implement validation in `video.validation.js`.

Validate:

- `productId` references an existing product owned by the seller.
- `mimeType` is an approved type.
- `fileSizeBytes` is > 0 and <= 100 MB.
- `durationSeconds` is > 0 and <= 60.
- Only verified/approved sellers may upload.

### Step 2: Video Model Operations

Implement database operations in `video.model.js`.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Responsibilities:

- Insert a video record with `moderation_status = 'pending'`.
- Update video status to `processing` on completion.
- Fetch seller videos with pagination.

### Step 3: Video Service

Implement service in `video.service.js`.

The service must:

1. Verify the authenticated user's role is `seller` (T-13).
2. Verify seller is verified/approved (T-18/T-19/T-20).
3. Verify the product exists and belongs to the seller.
4. Validate upload parameters.
5. Acquire a shared pool client and begin a transaction.
6. Insert the video record.
7. Generate a signed upload URL (T-91).
8. Commit; otherwise roll back.
9. Release the client in all paths.
10. Return safe video information.

### Step 4: Video Controller

Implement controller in `video.controller.js`.

Responsibilities:

1. Extract parameters from request.
2. Call video service.
3. Return HTTP `201 Created` for upload initiation.
4. Return HTTP `200 OK` for completion.
5. Return HTTP `404 Not Found` for missing product/video.
6. Pass unexpected errors to centralized error middleware.

### Step 5: Video Routes

In `video.routes.js`, define:

```text
POST   /api/seller/videos/upload          → initiateUpload
POST   /api/seller/videos/:videoId/complete → completeUpload
GET    /api/seller/videos                  → listSellerVideos
```

Connect each route to authentication and authorization middleware (T-13, `manage_product_videos` permission).

### Step 6: Database Requirements

Use the existing database design defined in T-02.

**Existing `product_videos` table:**

| Column | Purpose |
|---|---|
| video_id | Unique video identifier |
| product_id | References products.product_id |
| seller_id | References `seller_profiles.seller_id` |
| video_url | Protected storage reference |
| thumbnail_url | Thumbnail reference |
| video_title | Optional title |
| video_description | Optional description |
| duration_seconds | Duration in seconds, > 0 |
| file_size_bytes | File size, positive |
| moderation_status | pending/approved/rejected/hidden/removed |
| rejection_reason | Optional rejection explanation |
| display_order | Display order |
| uploaded_at | Upload timestamp |
| moderated_at | Moderation timestamp |
| created_at | Record creation timestamp |

**Database constraints:**

- Video ID must be a primary key.
- Product ID must reference products.product_id.
- Seller ID must reference `seller_profiles.seller_id`.
- Duration must be > 0.
- File size must be > 0.
- Moderation status must be one of the allowed values.
- Video ownership must match the seller who owns the product.

---

## 5. Upload Logic

1. Client sends upload initiation request with product, file metadata.
2. Apply authentication and seller role checks.
3. Verify seller is verified/approved.
4. Verify product exists and belongs to the seller.
5. Validate MIME type, file size, and duration.
6. Acquire a shared pool client and begin a transaction.
7. Insert video record with `moderation_status = 'pending'`.
8. Generate a signed upload URL (T-91).
9. Commit; otherwise roll back.
10. Return HTTP `201 Created` with upload URL.
11. Release the database client.
12. Client uploads the file to the signed URL.
13. Client calls complete endpoint.
14. Backend updates status to `processing` and triggers T-34.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Missing authentication: return `401 Unauthorized`.
- Missing permission or unapproved seller: return `403 Forbidden`.
- Missing product: return `404 Not Found`.
- File too large: return `413 Payload Too Large`.
- Unsupported media type: return `415 Unsupported Media Type`.
- Other errors: roll back and pass to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Enforce upload limits at the backend.
- Generate signed URLs with expiry.
- Never expose raw storage paths.
- Enforce seller/product ownership.
- Never expose database credentials or internal errors.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Upload Initiation Request"]
    B["Authenticate User"]
    C["Check Seller Role and Approval"]
    D{"Authorized?"}
    E["Return 403 Forbidden"]
    F["Validate Upload Parameters"]
    G{"Valid?"}
    H["Return 400/413/415"]
    I["Check Product Ownership"]
    J{"Owned by Seller?"}
    K["Return 404 Not Found"]
    L["Acquire Shared Pool Client"]
    M["Begin Database Transaction"]
    N["Insert Video Record (pending)"]
    O["Generate Signed Upload URL"]
    P{"Success?"}
    Q["Roll Back Transaction"]
    R["Centralized Error Handling"]
    S["Commit Transaction"]
    T["Return 201 Created with Upload URL"]
    U["Release Database Client"]
    V["Client Uploads File"]
    W["Client Calls Complete Endpoint"]
    X["Update Status to processing"]
    Y["Trigger T-34 Processing"]

    A --> B --> C --> D
    D -- No --> E
    D -- Yes --> F --> G
    G -- No --> H
    G -- Yes --> I --> J
    J -- No --> K
    J -- Yes --> L --> M --> N --> O --> P
    P -- No --> Q --> R
    P -- Yes --> S --> T --> U
    U --> V --> W --> X --> Y
    M --> Q
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-33-secure-video-upload

# Make your changes

git add .
git commit -m "[T-33] Implement secure video upload"

git push origin feature/T-33-secure-video-upload
```

Create a Pull Request from:

`feature/T-33-secure-video-upload`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Upload initiation endpoint works with valid input.
- [ ] MIME type validation works.
- [ ] File size limit enforced (100 MB).
- [ ] Duration limit enforced (60 seconds).
- [ ] Product ownership is enforced.
- [ ] Only approved sellers can upload.
- [ ] Signed upload URL is generated with expiry.
- [ ] Upload completion updates status to processing.
- [ ] T-34 processing is triggered.
- [ ] Unauthenticated requests are rejected with 401.
- [ ] Non-seller or missing permission requests are rejected with 403.
- [ ] Missing product returns 404.
- [ ] File too large returns 413.
- [ ] Unsupported media type returns 415.
- [ ] Database constraints enforce duration > 0 and file size > 0.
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
| Initiate upload with valid input | 201 Created; signed URL returned |
| Initiate upload with invalid MIME type | 415 Unsupported Media Type |
| Initiate upload with file > 100 MB | 413 Payload Too Large |
| Initiate upload with duration > 60 s | 400 Bad Request |
| Initiate upload for another seller's product | 403 Forbidden or 404 |
| Initiate upload as unapproved seller | 403 Forbidden |
| Complete upload | 200 OK; status becomes processing |
| Complete upload for missing video | 404 Not Found |
| List seller videos | 200 OK; seller's videos returned |
| Unauthenticated request | 401 Unauthorized |
| Non-seller request | 403 Forbidden |
| Response inspection | No internal storage details exposed |

Use the isolated test database defined by T-01. Tests must cover upload validation, seller/product ownership, limits, completion, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Secure video upload endpoint is implemented.
- [ ] Upload initiation validates MIME type, file size, and duration.
- [ ] Upload limits are enforced (100 MB, 60 seconds).
- [ ] Signed upload URL is generated with expiry.
- [ ] Product ownership is enforced.
- [ ] Only verified/approved sellers can upload.
- [ ] Upload completion updates status to processing.
- [ ] Processing pipeline (T-34) is triggered.
- [ ] Unauthenticated requests return 401.
- [ ] Non-seller or missing permission requests return 403.
- [ ] Missing product returns 404.
- [ ] File too large returns 413.
- [ ] Unsupported media type returns 415.
- [ ] Database constraints enforce duration > 0 and file size > 0.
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
- T-02 defines the `product_videos` table structure.
- T-03 provides and verifies database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-13 provides authentication and authorization middleware and the `manage_product_videos` permission check.
- T-24 provides product management; videos link to products.
- T-91 provides secure file storage configuration.
- The database migration defining `product_videos` has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-34 | Video Processing Pipeline | Transcodes uploaded videos |
| T-35 | Video Moderation | Moderates videos |
| T-36 | Public Video Feed API | Serves approved videos |
| T-38 | Seller Video Management (Frontend) | Frontend upload interface |
| T-91 | Secure File Storage | Storage and signed URLs |

---

## 12. Out of Scope

The following functionality is not implemented in T-33:

- Video transcoding/processing (T-34).
- Video moderation (T-35).
- Public video feed (T-36).
- Frontend upload interface (T-38).
- Product management (T-24).
- Storage configuration (T-91).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-33  
**Task Name:** Secure Video Upload  
**Milestone:** 5 — Product Video Feed  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, T-24, and T-91 are implemented and test-ready.

---

**Important:** T-33 implements secure vertical video upload. Videos are stored in private storage, validated for MIME type, size, and duration, linked to seller-owned products, and enter pending moderation status.
