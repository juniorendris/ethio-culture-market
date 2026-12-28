# Task: Review Submission

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 11 — Reviews and Ratings  
**Task ID:** T-75  
**Task Name:** Review Submission  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/reviews/review-submission.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-75` |
| Task Name | Review Submission |
| Milestone | 11 — Reviews and Ratings |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/reviews/` |
| Route | `/account/orders/:orderId/review` |
| Backend APIs | `T-49` (`GET /api/orders/:orderId`), `T-73` (`GET /api/orders/:orderId/review-eligibility`, `POST /api/orders/:orderId/reviews`, `GET /api/reviews/me`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, `T-49`, and `T-73` are implemented and test-ready |

---

## 2. Objective

Build the authenticated **Customer** purchase-verified review submission page at **`/account/orders/:orderId/review`**:

- Fetch per-item review eligibility from `T-73` (`GET /api/orders/:orderId/review-eligibility`) and order context from `T-49` (`GET /api/orders/:orderId`).
- For each eligible `orderItemId`, render an accessible star-rating selector (`1..5`) and optional text feedback (`1..2000` chars), submitting to `POST /api/orders/:orderId/reviews`.
- For items that are already reviewed (`ALREADY_REVIEWED`), display the submitted review status (`pending`, `approved`, `rejected`, `hidden`) from `GET /api/reviews/me` without showing an edit or duplicate-submit form.
- For ineligible items (`NOT_DELIVERED`, `ORDER_CANCELLED`, `PAYMENT_NOT_SUCCESSFUL`), display a clear explanation and link to `/account/orders/:orderId/tracking` (`T-57`) where delivery confirmation is needed.
- **Never** send `customerId`, `productId`, or `reviewStatus` from the frontend.

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/account/orders/:orderId/review` | `ReviewSubmissionPage.jsx` | Authenticated `customer` (order owner) | Purchase-verified item ratings & text feedback |

Unauthenticated visitors redirect to `/login` preserving return-to path (`T-16`). Non-`customer` roles see the `T-07` unauthorized state.

---

## 4. Page Behavior

1. Validate `orderId` is a positive integer before calling Axios.
2. Fetch `GET /api/orders/:orderId`, `GET /api/orders/:orderId/review-eligibility`, and `GET /api/reviews/me` in parallel via TanStack Query.
3. Render an item card per `orderItemId` showing `productName`, `variantDetails` / `quantity`, and one of three states:
   - **Eligible (`eligible === true`):** Interactive 1–5 star rating control (keyboard-accessible radio group), optional `reviewText` textarea (`<= 2000` chars with counter), and **Submit Review** button (`POST /api/orders/:orderId/reviews`).
   - **Already Reviewed (`ALREADY_REVIEWED`):** Shows submitted rating, text, and moderation status badge (`pending` / `approved` / `rejected` / `hidden`).
   - **Ineligible (`NOT_DELIVERED` / other):** Explains reason; if `NOT_DELIVERED`, links to `/account/orders/:orderId/tracking`.
4. Disable submit while pending; on `201 Created`, invalidate `reviewEligibility` and `myReviews` queries and show confirmation (*"Thank you! Your review has been submitted for moderation."*).

---

## 5. API Integration Summary

| Task | Method & Path | Payload / Params | Key Response (`data`) |
|---|---|---|---|
| `T-49` | `GET /api/orders/:orderId` | `:orderId` | `orderNumber`, `orderItems[]` |
| `T-73` | `GET /api/orders/:orderId/review-eligibility` | `:orderId` | `orderId`, `orderNumber`, `items[]` (`eligible`, `alreadyReviewed`, `ineligibleReason`) |
| `T-73` | `POST /api/orders/:orderId/reviews` | `{ orderItemId, rating, reviewText? }` | `201`: `reviewId`, `reviewStatus: "pending"` |
| `T-73` | `GET /api/reviews/me` | `page`, `limit` | `items[]` (`orderItemId`, `rating`, `reviewText`, `reviewStatus`) |

---

## 6. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── reviews.api.js
    ├── hooks/
    │   └── useReviews.js
    └── features/
        └── reviews/
            ├── components/
            │   ├── StarRatingInput.jsx
            │   ├── ReviewItemForm.jsx
            │   └── SubmittedReviewCard.jsx
            └── pages/
                └── ReviewSubmissionPage.jsx
```

---

## 7. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Order with eligible item | Renders star rating (`1..5`), textarea, and submits `{ orderItemId, rating, reviewText }` to `POST .../reviews`. |
| 2 | Item already reviewed (`ALREADY_REVIEWED`) | Renders `SubmittedReviewCard` with status badge; hides form. |
| 3 | Item not delivered (`NOT_DELIVERED`) | Shows explanation + link to `/account/orders/:orderId/tracking`; hides form. |
| 4 | Missing rating or `reviewText > 2000` chars | Inline validation error; submit blocked. |
| 5 | `401`, `403`, `404`, `409` responses | Handled cleanly via `T-07` / `T-16` states. |
| 6 | Keyboard accessibility (`T-101`) | Star rating usable with arrow keys/Enter; visible focus states. |

---

## 8. Acceptance Criteria

- [ ] `/account/orders/:orderId/review` requires authenticated `customer` role (`T-16`).
- [ ] Displays per-item eligibility (`eligible`, `alreadyReviewed`, `ineligibleReason`).
- [ ] Submits `1..5` rating and optional text (`<= 2000` chars) to `T-73` without sending `customerId`/`productId`.
- [ ] Prevents duplicate submission UI after review is created.
- [ ] All Vitest and React Testing Library tests in §7 pass.

---

## 9. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-16`, `T-49`, `T-55`, `T-57`, `T-73`.  
**Related tasks:** `T-31` (Product Detail Page), `T-76` (Review Moderation Interface), `T-101`.

---

## 10. Out of Scope

- Admin review moderation UI (`T-76`).
- Public product reviews display (`T-31`).

---

## 11. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-75-review-submission

git add .
git commit -m "[T-75] Implement customer review submission page"
git push origin feature/T-75-review-submission
```

---

## 12. Completion and Approval

**Task ID:** `T-75`  
**Task Name:** Review Submission  
**Milestone:** 11 — Reviews and Ratings  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-06`, `T-07`, `T-16`, `T-49`, and `T-73` are implemented and test-ready.
