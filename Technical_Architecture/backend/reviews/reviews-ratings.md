# Task: Verified Review Submission

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 11 — Reviews and Ratings  
**Task ID:** T-73  
**Task Name:** Verified Review Submission  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/reviews/reviews-ratings.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-73` |
| Task Name | Verified Review Submission |
| Milestone | 11 — Reviews and Ratings |
| Layer | Backend (API, Eligibility Service, Persistence) |
| Folder | `backend/src/features/reviews/` |
| Primary Tables | `product_reviews` |
| Referenced Tables | `orders`, `order_items`, `product_variants`, `products`, `deliveries`, `delivery_items`, `customer_profiles`, `refunds`, `refund_items`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-24`, `T-27`, `T-42`, `T-47`, `T-52`, and `T-53` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §17.1, §26); open questions flagged in §3 |

---

## 2. Objective

Restrict product review creation strictly to **verified purchasers of eligible, customer-confirmed delivered items**, prevent duplicate or unauthorized reviews, and provide paginated approved public review data for products:

1. **Eligibility check (`GET /api/orders/:orderId/review-eligibility`):** Show an owning `customer` which `order_item_id`s in their order are eligible for review, which are already reviewed, and why any item is ineligible.
2. **Verified review submission (`POST /api/orders/:orderId/reviews`):** Allow the owning `customer` to submit a rating (`1..5`) and optional text feedback for an eligible `order_item_id`, deriving `product_id` and `customer_id` strictly server-side and enforcing `UNIQUE (order_item_id)`.
3. **Customer own reviews (`GET /api/reviews/me`):** Allow a `customer` to view their submitted reviews (including moderation status `pending`, `approved`, `rejected`, `hidden`).
4. **Public approved reviews (`GET /api/products/:productId/reviews`):** Return paginated `approved` reviews and aggregate rating summary for an `approved` product (supporting `T-27` / `T-31`).

**Hard prohibitions:**

- **Never** allow `seller`, `admin`, `super_admin`, `owner`, or a non-owning `customer` to submit a review (`403 Forbidden`).
- **Never** accept `customerId`, `productId`, or `reviewStatus` from the client on review creation (resolve `product_id` from `order_items → product_variants` and force `review_status = 'pending'`).
- **Never** allow a review for an unpaid, cancelled, unconfirmed, or undelivered item.
- **Never** allow more than one review per `order_item_id` (`product_reviews.order_item_id UNIQUE`).
- **Never** expose `pending`, `rejected`, or `hidden` reviews on public endpoints.

---

## 3. Open Decisions and Alignment Notes

| # | Topic | Source Note / Gap | Handling in `T-73` |
|---|---|---|---|
| 3.1 | **Initial `review_status` (`pending` vs. `approved`)** | `db_ design.md` §17.1 lists `pending`, `approved`, `rejected`, `hidden`, and `SRS v1.4` (`FR-15`) states reviews support staff moderation (`T-74`). | Default newly created reviews to `review_status = 'pending'` so unmoderated text is never publicly exposed before `T-74` approval. |
| 3.2 | **Full-refunded / cancelled item eligibility** | `db_ design.md` §17.1 requires *"delivery eligibility"* without explicitly addressing items later fully refunded (`T-60`/`T-62`). | Require the shipment(s) carrying `order_item_id` in `delivery_items` to be customer-confirmed (`delivery_status = 'delivered'`), `orders.payment_status IN ('successful', 'partially_refunded')`, and `orders.order_status NOT IN ('pending_payment', 'cancelled')`. |
| 3.3 | **Review editing / deletion** | `MASTER_TASK_LIST.md` (`T-73`) covers verified creation and duplicate/unauthorized prevention; customer post-submit edit is not requested. | Reviews are immutable by the customer after submission (only `T-74` staff moderation changes `review_status`). |

---

## 4. API Endpoints

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 4.1 | `GET` | `/api/orders/:orderId/review-eligibility` | Authenticated | Owning `customer` only |
| 4.2 | `POST` | `/api/orders/:orderId/reviews` | Authenticated | Owning `customer` only |
| 4.3 | `GET` | `/api/reviews/me` | Authenticated | `customer` (own reviews only) |
| 4.4 | `GET` | `/api/products/:productId/reviews` | Public | Anyone (`approved` reviews for `approved` products only) |

All endpoints use `T-13` auth/RBAC middleware (for §4.1–4.3), `T-04` JSON response/error conventions, parameterized SQL, and `src/database/connection.js`.

---

## 5. Request and Response Contracts

### 5.1 Check Order Review Eligibility (`GET /api/orders/:orderId/review-eligibility`)

**Access:** Owning `customer` only (`403` for other customers or other roles, `404` if order missing).

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "orderId": 41,
    "orderNumber": "ORD-2026-000041",
    "items": [
      {
        "orderItemId": 71,
        "productId": 15,
        "productName": "Habesha Kemis",
        "eligible": true,
        "alreadyReviewed": false,
        "reviewId": null,
        "ineligibleReason": null
      }
    ]
  }
}
```
Possible `ineligibleReason` values: `ALREADY_REVIEWED`, `NOT_DELIVERED`, `ORDER_CANCELLED`, `PAYMENT_NOT_SUCCESSFUL`, `PRODUCT_UNAVAILABLE`.

---

### 5.2 Submit Verified Review (`POST /api/orders/:orderId/reviews`)

**Access:** Owning `customer` only.  
**Content-Type:** `application/json`

**Request body (closed schema — reject unknown fields with `400`):**

| Field | Type | Required | Allowed / Format | Description |
|---|---|---|---|---|
| `orderItemId` | Integer | Yes | Positive integer belonging to `orderId` | Purchased order item being reviewed. |
| `rating` | Integer | Yes | Integer `1..5` | Star rating (`SMALLINT`, `CHECK (rating BETWEEN 1 AND 5)`). |
| `reviewText` | String \| Null | No | Trimmed `1..2000` chars (or `null`/omitted) | Optional customer review text. |

**Example request JSON:**
```json
{
  "orderItemId": 71,
  "rating": 5,
  "reviewText": "Beautiful handwoven cotton and exact fit."
}
```

**Backend processing (single DB transaction):**
1. Authenticate `customer`, resolve `customer_id` from `customer_profiles`.
2. Validate closed body schema (`rating` integer `1..5`, valid `orderItemId`, trimmed `reviewText`).
3. Lock `orders` row (`FOR UPDATE`). Return `404` if missing, `403` if `orders.customer_id !== customerId`.
4. Assert `orders.payment_status IN ('successful', 'partially_refunded')` and `orders.order_status NOT IN ('pending_payment', 'cancelled')` (`409 Conflict` otherwise).
5. Load `order_items` joined to `product_variants` where `order_item_id = $1 AND order_id = $2` (`404`/`400` if not in this order). Resolve `product_id = product_variants.product_id`.
6. Check delivery eligibility:
   - Verify `EXISTS` at least one shipment in `delivery_items` for `order_item_id` AND **every** shipment carrying `order_item_id` has `deliveries.delivery_status = 'delivered'` and `deliveries.delivered_at IS NOT NULL` (`409 Conflict` `NOT_DELIVERED` otherwise).
7. Check duplicate review: query `product_reviews` for `order_item_id` (`409 Conflict` `ALREADY_REVIEWED` if present; also enforced by `UNIQUE (order_item_id)`).
8. `INSERT` `product_reviews` (`product_id`, `order_item_id`, `customer_id`, `rating`, `review_text`, `review_status = 'pending'`).
9. `INSERT` `audit_logs` (`action = 'review.submitted'`, `actor_user_id = req.user.userId`, `entity_type = 'product_review'`, `entity_id = review_id`).
10. `COMMIT` and return `201 Created`.

**Success response — `201 Created`:**
```json
{
  "success": true,
  "message": "Review submitted and pending moderation.",
  "data": {
    "reviewId": 105,
    "productId": 15,
    "orderItemId": 71,
    "rating": 5,
    "reviewText": "Beautiful handwoven cotton and exact fit.",
    "reviewStatus": "pending",
    "createdAt": "2026-01-09T09:30:00Z"
  }
}
```

---

### 5.3 List Own Reviews (`GET /api/reviews/me`)

- Query params: `status` (`pending`, `approved`, `rejected`, `hidden`), `page` (`1`), `limit` (`20`, max `100`).
- Returns `{ items: [{ reviewId, productId, productName, orderItemId, rating, reviewText, reviewStatus, createdAt }], pagination }`.

---

### 5.4 List Public Approved Product Reviews (`GET /api/products/:productId/reviews`)

- Access: Public.
- Verify product exists and `product_status = 'approved'` (`404` otherwise).
- Query params: `rating` (`1..5`), `sort` (`newest` | `highest` | `lowest`, default `newest`), `page` (`1`), `limit` (`20`, max `100`).
- Returns **only** `review_status = 'approved'` rows joined to `customer_profiles` / `users` (first name / safe display name only — never email, phone, or `order_item_id`), plus `ratingSummary: { averageRating, totalReviews }`.

---

## 6. Possible API Outcomes and Error Responses

| HTTP Status | Condition |
|---|---|
| `200 OK` | Eligibility, own reviews, or public approved reviews returned. |
| `201 Created` | Review created (`review_status = 'pending'`). |
| `400 Bad Request` | Invalid `rating` (not `1..5`), invalid IDs, unknown fields, `reviewText > 2000` chars. |
| `401 Unauthorized` | Missing/invalid token on authenticated endpoints (§4.1–4.3). |
| `403 Forbidden` | Non-owning customer or non-`customer` role calling §4.1–4.3. |
| `404 Not Found` | Order, order item, or approved product not found. |
| `409 Conflict` | `ALREADY_REVIEWED`, `NOT_DELIVERED`, or unpaid/cancelled order. |
| `500 Internal Server Error` | Unexpected server/DB failure (sanitized). |

---

## 7. Security and Database Requirements

- **Table:** `product_reviews` (`db_ design.md` §17.1) with `CHECK (rating BETWEEN 1 AND 5)`, `CHECK (review_status IN ('pending','approved','rejected','hidden'))`, `UNIQUE (order_item_id)`.
- **Index (ERD §26):** `product_reviews (product_id)`. Recommended composite: `(product_id, review_status, created_at DESC)`.
- **No PII on public reviews:** Never return customer email, phone, or address in `GET /api/products/:productId/reviews`.

---

## 8. Backend File Structure

```text
backend/src/features/reviews/
├── controllers/
│   └── review.controller.js
├── routes/
│   └── review.routes.js
├── services/
│   └── review.service.js
├── models/
│   └── productReview.model.js
└── validators/
    └── review.validation.js
```

---

## 9. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Owning customer submits valid review for delivered item | `201 Created`; `review_status = 'pending'`; `product_id` derived server-side. |
| 2 | Duplicate review for same `order_item_id` | `409 Conflict` (`ALREADY_REVIEWED`). |
| 3 | Review for undelivered/unconfirmed item | `409 Conflict` (`NOT_DELIVERED`). |
| 4 | Non-owning customer, seller, admin, or owner attempts `POST .../reviews` | `403 Forbidden`. |
| 5 | Invalid `rating` (`0`, `6`, `4.5`) or unknown body field | `400 Bad Request`. |
| 6 | Public `GET /api/products/:productId/reviews` | Returns only `approved` reviews; excludes `pending`/`rejected`/`hidden` and PII. |

---

## 10. Acceptance Criteria

- [ ] Only owning `customer` can check eligibility or submit a review for a delivered `order_item_id`.
- [ ] `UNIQUE (order_item_id)` prevents duplicate reviews even under concurrent requests.
- [ ] `rating` is strictly integer `1..5`; `review_status` starts at `'pending'`.
- [ ] Public reviews endpoint returns only `'approved'` reviews for `'approved'` products without PII.
- [ ] All Vitest and Supertest tests in §9 pass.

---

## 11. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-24`, `T-27`, `T-42`, `T-47`, `T-52`, `T-53`.  
**Related / consuming tasks:** `T-74` (Review Moderation), `T-75` (Review Submission UI), `T-31` (Product Detail Page).

---

## 12. Out of Scope

- Staff review moderation (`T-74`).
- Frontend review submission & moderation UIs (`T-75`, `T-76`).

---

## 13. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-73-verified-review-submission

git add .
git commit -m "[T-73] Implement verified review submission"
git push origin feature/T-73-verified-review-submission
```

---

## 14. Completion and Approval

**Task ID:** `T-73`  
**Task Name:** Verified Review Submission  
**Milestone:** 11 — Reviews and Ratings  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-24`, `T-27`, `T-42`, `T-47`, `T-52`, and `T-53` are implemented and test-ready.
