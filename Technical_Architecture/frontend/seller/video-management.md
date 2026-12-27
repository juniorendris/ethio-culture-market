# Task: Seller Video Management

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 5 — Product Video Feed  
**Task ID:** T-38  
**Task Name:** Seller Video Management  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-06/T-07/T-33/T-34/T-35  
**Reference:** `/Technical_Architecture/frontend/seller/video-management.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the seller video management page (`/seller/videos`) for the Ethiopian Cultural Marketplace.

The page lets a seller upload, preview, link, and monitor their own product videos and moderation status.

---

## 1.1 Approved T-38 Decisions

### Data Source

Seller videos from T-33 (`GET /api/seller/videos`), upload via T-33, status via T-34, moderation via T-35.

### Actions

Upload (file selection → signed URL → complete), preview processed video, link to product, monitor processing and moderation status, retry failed processing, delete/remove video.

### Upload Flow

Seller selects a file and product; frontend calls T-33 initiate → uploads file to signed URL → calls T-33 complete. No manual URL entry.

### Status Monitoring

Processing status (T-34) and moderation status (T-35) are displayed per video. Failed processing can be retried.

### No Backend Functionality

This task is frontend-only; backend endpoints are T-33/T-34/T-35.

---

## 2. Frontend Structure

Use the T-06/T-07 frontend architecture.

```text
frontend/
└── src/
    ├── libs/
    │   └── axios.js
    ├── api/
    │   └── sellerVideos.api.js
    ├── hooks/
    │   └── useSellerVideos.js
    └── features/
        └── seller/
            └── videos/
                ├── components/
                │   ├── VideoUploadForm.jsx
                │   ├── SellerVideoList.jsx
                │   ├── VideoPreview.jsx
                │   └── StatusBadge.jsx
                └── pages/
                    └── SellerVideoManagementPage.jsx
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| sellerVideos.api.js | Seller video API calls (T-33/T-34/T-35) |
| useSellerVideos.js | TanStack Query hooks for list/upload/status/retry |
| VideoUploadForm.jsx | File selection, product selection, upload flow |
| SellerVideoList.jsx | Seller's videos list with status |
| VideoPreview.jsx | Preview processed video |
| StatusBadge.jsx | Processing/moderation status badge |
| SellerVideoManagementPage.jsx | Compose page |

---

## 3. Implementation Instructions

### Step 1: Public API

Implement in `sellerVideos.api.js`:

- `fetchSellerVideos(params)` — `GET /api/seller/videos` (T-33).
- `initiateUpload(payload)` — `POST /api/seller/videos/upload` (T-33).
- `completeUpload(videoId)` — `POST /api/seller/videos/:videoId/complete` (T-33).
- `fetchVideoStatus(videoId)` — `GET /api/seller/videos/:videoId/status` (T-34).
- `retryProcessing(videoId)` — `POST /api/seller/videos/:videoId/retry` (T-34).

Use the shared Axios instance from T-06.

### Step 2: Hooks

Implement `useSellerVideos.js` with TanStack Query for list and mutations (upload, complete, retry), invalidating list on success.

### Step 3: Components

Build:

- **VideoUploadForm**: product selector, file picker with MIME/size/duration checks, upload progress, calls initiate → upload to signed URL → complete.
- **SellerVideoList**: list of seller's videos with thumbnails, status, actions.
- **VideoPreview**: plays processed video (`videoUrl`).
- **StatusBadge**: displays processing (`pending/processing/ready/failed`) and moderation (`pending/approved/rejected/hidden`) status.

### Step 4: Seller Video Management Page

Compose page in `SellerVideoManagementPage.jsx`. Handle loading, empty (no videos), error, and per-video status monitoring (polling T-34 status until ready).

---

## 4. UI and UX Requirements

- Responsive desktop, tablet, and mobile.
- Upload progress and validation feedback.
- Status badges for processing and moderation.
- Retry button for failed processing.
- Preview of ready videos.
- Loading, empty, and error states.
- Accessible controls and semantic structure.

---

## 5. Acceptance Criteria

- [ ] Seller video management page is implemented at `/seller/videos`.
- [ ] Seller can upload a video (file selection, no manual URL).
- [ ] Upload flow (initiate → signed URL → complete) works.
- [ ] Seller can preview processed videos.
- [ ] Processing status is displayed (T-34).
- [ ] Moderation status is displayed (T-35).
- [ ] Failed processing can be retried.
- [ ] Loading, empty, and error states are handled.
- [ ] Data is fetched via shared Axios and T-33/T-34.
- [ ] TanStack Query is used.
- [ ] Responsive layouts are met.
- [ ] Accessible controls are met.
- [ ] No backend functionality is implemented as part of this task.

---

## 6. Dependencies

| Task | Dependency |
|---|---|
| T-06 | Frontend foundation, Axios, TanStack Query |
| T-07 | Shared layouts and components |
| T-13 | Role and permission enforcement (seller) |
| T-24 | Seller product management (product selection) |
| T-33 | Secure video upload |
| T-34 | Video processing pipeline |
| T-35 | Video moderation |

---

## 7. Out of Scope

- Backend video endpoints (T-33/T-34/T-35).
- Public video feed (T-36/T-37).
- Image file upload/storage (T-91).
- Product management (T-32).

---

## 8. Completion and Approval

**Task ID:** T-38  
**Task Name:** Seller Video Management  
**Milestone:** 5 — Product Video Feed  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-06, T-07, T-13, T-24, T-33, T-34, and T-35 are implemented and test-ready.

---

**Important:** T-38 implements the seller video management frontend. It relies on T-33/T-34/T-35 for backend operations and provides upload, preview, status monitoring, and retry with no manual URL entry.
