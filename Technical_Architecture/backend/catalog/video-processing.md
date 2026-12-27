# Task: Video Processing Pipeline

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 5 — Product Video Feed  
**Task ID:** T-34  
**Task Name:** Video Processing Pipeline  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-33  
**Reference:** `/Technical_Architecture/backend/catalog/video-processing.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the video processing pipeline for the Ethiopian Cultural Marketplace.

After upload (T-33), videos are transcoded/processed into playback-safe formats, with processing status tracking, failure handling, and approved delivery.

---

## 1.1 Approved T-34 Decisions

### Processing Stages

1. `pending` — uploaded, awaiting processing.
2. `processing` — being transcoded.
3. `ready` — processed; playback available (pending moderation).
4. `failed` — processing failed; retryable.

### Provider Adapter

Processing is performed by a managed video service (transcoding provider) or an in-house adapter. The backend interacts via an adapter interface, not directly with provider APIs.

### Failure Handling

Failed processing is retried up to a configured limit. If retries are exhausted, the video status becomes `failed` and the seller is notified.

### Playback Safety

Only processed (`ready`) videos that are also `approved` (T-35) are publicly displayed. Raw uploaded files are never served.

### Status Tracking

Processing status is stored on the `product_videos` record (`moderation_status` and/or a dedicated processing status field). Status transitions are recorded.

---

## 2. API Documentation

### 2.1 Get Video Processing Status

**Endpoint:** `GET /api/seller/videos/:videoId/status`

**Request**

| Property | Value |
|---|---|
| Method | GET |
| URL | /api/seller/videos/:videoId/status |
| Access | Restricted |
| Content-Type | application/json |
| Authentication | Required |
| Role | `seller` |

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
    "processingStatus": "ready",
    "moderationStatus": "pending",
    "playbackUrl": "https://stream.example.com/processed/1.m3u8",
    "thumbnailUrl": "https://storage.example.com/videos/1-thumb.jpg",
    "errorMessage": null
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 401 | Authentication required |
| 403 | Insufficient permissions or video belongs to another seller |
| 404 | Video not found |
| 500 | Unexpected server error |

---

### 2.2 Retry Failed Processing

**Endpoint:** `POST /api/seller/videos/:videoId/retry`

**Request**

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/seller/videos/:videoId/retry |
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
  "message": "Processing retry initiated.",
  "data": {
    "videoId": 1,
    "processingStatus": "processing"
  }
}
```

**Error responses:**

| Status | Description |
|---|---|
| 400 | Video not in failed state |
| 401 | Authentication required |
| 403 | Insufficient permissions or video belongs to another seller |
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
                ├── services/
                │   └── videoProcessing.service.js
                ├── adapters/
                │   └── videoProvider.adapter.js
                └── workers/
                    └── videoProcessing.worker.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| videoProcessing.service.js | Orchestrate processing, status updates, retry logic |
| videoProvider.adapter.js | Adapter interface to the transcoding provider |
| videoProcessing.worker.js | Background worker that processes queued videos |

---

## 4. Implementation Instructions

### Step 1: Provider Adapter

Implement `videoProvider.adapter.js` exposing:

- `submitForProcessing(videoId, sourceUrl)` — submits the raw video for transcoding.
- `getStatus(providerJobId)` — checks processing status.
- `getPlaybackUrl(providerJobId)` — returns the processed playback URL.

The adapter abstracts the provider; do not call provider APIs directly outside the adapter.

### Step 2: Processing Service

Implement `videoProcessing.service.js`:

1. Receive a video in `processing` status (from T-33 complete).
2. Submit to the provider adapter.
3. Poll or receive webhook for completion.
4. On success: update video to `ready` with playback URL and thumbnail.
5. On failure: increment retry counter; if retries exhausted, set status to `failed` and notify seller (T-70).
6. Record processing outcome.

### Step 3: Worker

Implement `videoProcessing.worker.js`:

- Polls for videos in `processing` status.
- Drives the processing service.
- Runs as part of the worker entrypoint (T-01).

### Step 4: Status Endpoint

Implement `GET /api/seller/videos/:videoId/status` returning processing status, moderation status, playback URL, thumbnail URL, and error message.

### Step 5: Retry Endpoint

Implement `POST /api/seller/videos/:videoId/retry` for failed videos, re-submitting to the provider.

### Step 6: Database Requirements

Use the existing database design defined in T-02.

The `product_videos` table stores processing status and playback references. **Schema gap / pending ERD change:** `processing_status`, retry count, playback URL (separate from `video_url`), and processing error fields are **not** present on `product_videos` in the current ERD (`db_ design.md` §6.4). Do not assume these columns exist in migrations until approved and added to `db_ design.md` and `T-02`/`T-03`. Ensure (once approved):

- Processing status values: `pending`, `processing`, `ready`, `failed`.
- Playback URL and thumbnail URL are stored after successful processing.
- Retry count is tracked.
- Processing errors are stored (sanitized).

---

## 5. Processing Logic

1. T-33 calls complete; video status becomes `processing`.
2. Worker picks up the video.
3. Adapter submits raw video to the provider.
4. Worker polls provider status.
5. On completion: update video to `ready`, store playback URL and thumbnail.
6. On failure: increment retry; if retries exhausted, set `failed` and notify seller.
7. Seller may retry failed processing via the retry endpoint.

**Error handling:**

- Provider errors: retry with backoff; notify seller on exhaustion.
- Database errors: roll back and pass to centralized error handling.
- Never expose internal provider errors to the client.

**Security requirements:**

- Use parameterized SQL queries.
- Use the shared database connection pool.
- Never expose raw storage paths or provider credentials.
- Never expose internal errors to the client.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["T-33 Upload Complete"]
    B["Status set to processing"]
    C["Worker picks up video"]
    D["Adapter submits to provider"]
    E["Poll provider status"]
    F{"Processing result?"}
    G["Update to ready + playback URL"]
    H["Increment retry counter"]
    I{"Retries exhausted?"}
    J["Set status to failed"]
    K["Notify seller (T-70)"]
    L["Seller retries via endpoint"]
    M["Centralized Error Handling"]

    A --> B --> C --> D --> E --> F
    F -- Success --> G
    F -- Failure --> H --> I
    I -- No --> C
    I -- Yes --> J --> K
    L --> C
    D --> M
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-34-video-processing-pipeline

# Make your changes

git add .
git commit -m "[T-34] Implement video processing pipeline"

git push origin feature/T-34-video-processing-pipeline
```

Create a Pull Request from:

`feature/T-34-video-processing-pipeline`

into `main`.

---

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Processing status endpoint returns correct status.
- [ ] Retry endpoint works for failed videos.
- [ ] Provider adapter submits videos for processing.
- [ ] Worker processes queued videos.
- [ ] Successful processing sets status to ready with playback URL.
- [ ] Failed processing retries and notifies seller on exhaustion.
- [ ] Raw files are never served.
- [ ] Unauthenticated requests are rejected with 401.
- [ ] Cross-seller access is rejected with 403.
- [ ] Missing video returns 404.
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
| Get status for processing video | 200 OK; status returned |
| Get status for ready video | 200 OK; playback URL returned |
| Get status for failed video | 200 OK; error message returned |
| Retry failed video | 200 OK; status becomes processing |
| Retry non-failed video | 400 Bad Request |
| Cross-seller status access | 403 Forbidden |
| Missing video | 404 Not Found |
| Unauthenticated request | 401 Unauthorized |
| Response inspection | No provider credentials exposed |

Use the isolated test database defined by T-01. Tests must cover status tracking, retry logic, and sanitized error behavior.

---

## 10. Acceptance Criteria

- [ ] Video processing pipeline is implemented.
- [ ] Processing status endpoint returns status, playback URL, and error.
- [ ] Retry endpoint works for failed videos.
- [ ] Provider adapter abstracts the transcoding provider.
- [ ] Worker processes queued videos.
- [ ] Successful processing sets status to ready with playback URL.
- [ ] Failed processing retries and notifies seller on exhaustion.
- [ ] Raw files are never served.
- [ ] Unauthenticated requests return 401.
- [ ] Cross-seller access returns 403.
- [ ] Missing video returns 404.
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

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the `product_videos` table structure.
- T-03 provides and verifies database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- T-33 provides secure video upload; processing is triggered on upload completion.
- T-91 provides secure file storage.
- The database migration defining `product_videos` has been applied.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-35 | Video Moderation | Moderates processed videos |
| T-36 | Public Video Feed API | Serves approved ready videos |
| T-38 | Seller Video Management (Frontend) | Frontend status display |
| T-70 | Notification Service | Notifies seller on failure |
| T-91 | Secure File Storage | Storage and signed URLs |

---

## 12. Out of Scope

The following functionality is not implemented in T-34:

- Video upload (T-33).
- Video moderation (T-35).
- Public video feed (T-36).
- Frontend video management (T-38).
- Storage configuration (T-91).

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-34  
**Task Name:** Video Processing Pipeline  
**Milestone:** 5 — Product Video Feed  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, and T-33 are implemented and test-ready.

---

**Important:** T-34 implements the video processing pipeline. Uploaded videos are transcoded into playback-safe formats with status tracking, retry logic, and failure notification.
