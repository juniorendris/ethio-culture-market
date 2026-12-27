# Task: Public Short-Video Feed

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 5 — Product Video Feed  
**Task ID:** T-37  
**Task Name:** Public Short-Video Feed  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-06/T-07/T-36  
**Reference:** `/Technical_Architecture/frontend/products/video-feed.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the public short-video feed page (`/videos`) for the Ethiopian Cultural Marketplace.

A responsive, swipeable vertical feed (TikTok-style) with playback, product links, loading states, and moderated-content exclusion.

---

## 1.1 Approved T-37 Decisions

### Data Source

Short videos from T-36 (`GET /api/videos`) — approved + ready only.

### Feed Behavior

- Vertical swipeable feed on mobile; vertical scroll on desktop.
- Autoplay current video; pause others.
- Each video links to its product detail page (T-31).
- "Watch All Videos" on landing page links here.

### Discovery Modes

Expose mode selection (chronological/category/popularity) via T-36 query params.

### Responsive Design

Responsive across desktop, tablet, mobile. Touch swipe on mobile; wheel/arrow navigation on desktop.

### Loading States

Loading, empty (no videos), and error states handled.

### No Backend Functionality

This task is frontend-only; backend feed is T-36.

---

## 2. Frontend Structure

Use the T-06/T-07 frontend architecture.

```text
frontend/
└── src/
    ├── libs/
    │   └── axios.js
    ├── api/
    │   └── videos.api.js
    ├── hooks/
    │   └── useVideos.js
    └── features/
        └── videos/
            ├── components/
            │   ├── VideoPlayer.jsx
            │   ├── VideoFeed.jsx
            │   └── ModeSelector.jsx
            └── pages/
                └── VideosPage.jsx
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| videos.api.js | Public video API calls (T-36) |
| useVideos.js | TanStack Query hooks for feed |
| VideoPlayer.jsx | Video playback with controls |
| VideoFeed.jsx | Vertical swipeable feed container |
| ModeSelector.jsx | Discovery mode selector |
| VideosPage.jsx | Compose videos page |

---

## 3. Implementation Instructions

### Step 1: Public API

Implement in `videos.api.js`:

- `fetchVideos(mode, categoryId, page, limit)` — calls `GET /api/videos` (T-36).

Use the shared Axios instance from T-06.

### Step 2: Hooks

Implement `useVideos.js` with TanStack Query, keyed on mode/category/page/limit.

### Step 3: Components

Build:

- **VideoPlayer**: autoplay, mute/unmute, progress; uses `videoUrl` (HLS/streaming).
- **VideoFeed**: vertical scroll container; IntersectionObserver to track active video; swipe on touch.
- **ModeSelector**: chronological/category/popularity toggle.

### Step 4: Videos Page

Compose feed, mode selector, and loading/empty/error states in `VideosPage.jsx`. Each video links to `/products/:productId`.

---

## 4. UI and UX Requirements

- Responsive desktop, tablet, mobile.
- Smooth vertical scrolling/swiping.
- Autoplay active video; pause others.
- Product link overlay on each video.
- Loading, empty, and error states.
- Accessible controls (mute, play/pause, keyboard).

---

## 5. Acceptance Criteria

- [ ] Videos page is implemented at `/videos`.
- [ ] Vertical swipeable feed works on mobile.
- [ ] Video playback works (autoplay active, pause others).
- [ ] Product link navigates to product detail (T-31).
- [ ] Mode selector works (chronological/category/popularity).
- [ ] Loading, empty, and error states are handled.
- [ ] Data is fetched via shared Axios and T-36.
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
| T-31 | Product detail page (product links) |
| T-36 | Public video feed API |

---

## 7. Out of Scope

- Backend video feed (T-36).
- Video upload (T-33).
- Video processing (T-34).
- Video moderation (T-35).
- Seller video management (T-38).

---

## 8. Completion and Approval

**Task ID:** T-37  
**Task Name:** Public Short-Video Feed  
**Milestone:** 5 — Product Video Feed  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-06, T-07, and T-36 are implemented and test-ready.

---

**Important:** T-37 implements the public short-video feed. It relies on T-36 for data and provides a responsive swipeable vertical feed with product links and loading states.
