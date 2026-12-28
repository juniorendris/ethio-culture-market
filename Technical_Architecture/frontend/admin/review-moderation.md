# Task: Review Moderation Interface

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 11 — Reviews and Ratings  
**Task ID:** T-76  
**Task Name:** Review Moderation Interface  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/admin/review-moderation.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-76` |
| Task Name | Review Moderation Interface |
| Milestone | 11 — Reviews and Ratings |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/admin/reviews/` |
| Route | `/admin/reviews` |
| Backend APIs | `T-74` (`GET /api/admin/reviews`, `GET /api/admin/reviews/:reviewId`, `POST /api/admin/reviews/:reviewId/moderate`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, and `T-74` are implemented and test-ready |

---

## 2. Objective

Build the permission-gated **Review Moderation Interface** at **`/admin/reviews`** so authorized staff (`admin` with `moderate_reviews` and `super_admin`) can approve, reject, or hide/remove customer reviews, while `owner` sees a strictly **read-only** view:

- Display a filterable, paginated queue (`GET /api/admin/reviews`) with filters for `reviewStatus` (`pending`, `approved`, `rejected`, `hidden`), `rating` (`1..5`), `productId`, and date range (`from`, `to`).
- Display a detail drawer (`GET /api/admin/reviews/:reviewId`) showing full `reviewText`, star rating, product/customer info, and `moderationHistory[]`.
- Provide valid transition actions (`Approve`, `Reject`, `Hide`) based on current `reviewStatus` (matching `T-74` §4), requiring `notes` (`5..1000` chars) for `rejected` and `hidden`.
- Strictly hide/disable all moderation action buttons when the authenticated user is `owner` (read-only governance view).

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/admin/reviews` | `AdminReviewsPage.jsx` | `admin` (`moderate_reviews`), `super_admin`, read-only `owner` | Filterable review queue, detail/history drawer, and moderation actions |

Unauthenticated visitors redirect to `/admin/login` (`T-15`/`T-16`). `customer`, `seller`, and `admin` without `moderate_reviews` see the `T-07` unauthorized state.

---

## 4. Page Behavior

1. Sync `page` (`1`), `limit` (`20`, max `100`), `reviewStatus`, `productId`, `rating`, `from`, and `to` with URL query params.
2. Fetch `GET /api/admin/reviews` via TanStack Query (`useAdminReviewsQueue`).
3. On row selection, fetch `GET /api/admin/reviews/:reviewId` to display full text and `moderationHistory[]`.
4. Render allowed actions for `admin` (`moderate_reviews`) and `super_admin` only:
   - `pending` → **Approve**, **Reject**, **Hide**
   - `approved` → **Hide**
   - `hidden` / `rejected` → **Approve**
5. When `Reject` or `Hide` is chosen, require `notes` (`5..1000` chars) before submitting `POST /api/admin/reviews/:reviewId/moderate`.
6. Disable buttons while mutating; invalidate `adminReviewsQueue` and `adminReviewDetail` on `200 OK`.

---

## 5. API Integration Summary

| Task | Method & Path | Payload / Params | Key Response (`data`) |
|---|---|---|---|
| `T-74` | `GET /api/admin/reviews` | `reviewStatus?`, `productId?`, `rating?`, `from?`, `to?`, `page`, `limit` | `items[]`, `pagination` |
| `T-74` | `GET /api/admin/reviews/:reviewId` | `:reviewId` | Review fields + `moderationHistory[]` |
| `T-74` | `POST /api/admin/reviews/:reviewId/moderate` | `{ decision: "approved"\|"rejected"\|"hidden", notes? }` | `reviewId`, `reviewStatus`, `moderatedAt` |

---

## 6. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── adminReviews.api.js
    ├── hooks/
    │   └── useAdminReviews.js
    └── features/
        └── admin/
            └── reviews/
                ├── components/
                │   ├── ReviewsFilterBar.jsx
                │   ├── ReviewsQueueTable.jsx
                │   ├── ReviewDetailDrawer.jsx
                │   └── ModerateReviewModal.jsx
                └── pages/
                    └── AdminReviewsPage.jsx
```

---

## 7. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Queue renders & filters by `reviewStatus`, `rating`, `from`/`to` | Calls `GET /api/admin/reviews` and resets `page` to `1`. |
| 2 | `owner` visits `/admin/reviews` | Read-only view; **zero** moderation buttons rendered. |
| 3 | `admin` (`moderate_reviews`) approves or rejects/hides review | Reject/Hide requires `notes` (`5..1000` chars); calls `POST .../moderate` and updates list. |
| 4 | `customer`, `seller`, or `admin` without `moderate_reviews` | `403` unauthorized state. |
| 5 | Responsive & keyboard accessibility (`T-101`) | Accessible drawer/modal focus, mobile cards. |

---

## 8. Acceptance Criteria

- [ ] `/admin/reviews` enforces `moderate_reviews`, `super_admin`, and read-only `owner` (`T-16`).
- [ ] Displays filterable queue, detail view, and `moderationHistory[]`.
- [ ] Action buttons strictly reflect `T-74` allowed transitions and are hidden for `owner`.
- [ ] `notes` (`5..1000` chars) enforced for `rejected` / `hidden`.
- [ ] All Vitest and React Testing Library tests in §7 pass.

---

## 9. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-16`, `T-74`.  
**Related tasks:** `T-75` (Review Submission), `T-83`/`T-84`/`T-85` (Dashboards), `T-101`.

---

## 10. Out of Scope

- Customer review submission (`/account/orders/:orderId/review`, `T-75`).

---

## 11. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-76-review-moderation-interface

git add .
git commit -m "[T-76] Implement admin review moderation interface"
git push origin feature/T-76-review-moderation-interface
```

---

## 12. Completion and Approval

**Task ID:** `T-76`  
**Task Name:** Review Moderation Interface  
**Milestone:** 11 — Reviews and Ratings  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-06`, `T-07`, `T-16`, and `T-74` are implemented and test-ready.
