# Task: Review Moderation

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 11 — Reviews and Ratings  
**Task ID:** T-74  
**Task Name:** Review Moderation  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/reviews/review-moderation.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-74` |
| Task Name | Review Moderation |
| Milestone | 11 — Reviews and Ratings |
| Layer | Backend (Privileged Moderation API & Audit Trail) |
| Folder | `backend/src/features/reviews/` |
| Primary Tables | `product_reviews`, `audit_logs` |
| Referenced Tables | `products`, `customer_profiles`, `users`, `notifications` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, and `T-73` are implemented and test-ready (`T-70` delivers notifications) |
| Schema Dependency | `product_reviews` and `audit_logs` approved in `db_ design.md` v1.4 §17.1, §19.1; **Schema Gap** for dedicated moderation-history table flagged in §3.1 |

---

## 2. Objective

Implement **review moderation** for authorized `Admin` (`moderate_reviews`) and `Super Admin` users, with **read-only** visibility for the `Owner`:

1. **Moderation queue & detail (`GET /api/admin/reviews`, `GET /api/admin/reviews/:reviewId`):** List and inspect customer reviews filtered by `reviewStatus` (`pending`, `approved`, `rejected`, `hidden`), `productId`, `rating`, and date range.
2. **Controlled status transitions:** Allow `admin` (`moderate_reviews`) and `super_admin` to transition reviews to **`approved`**, **`rejected`**, or **`hidden`** (e.g., `pending → approved`, `pending → rejected`, `approved → hidden`, `hidden → approved`).
3. **Moderation history & audit trail:** Record `moderated_by_user_id` and `moderated_at` on `product_reviews` and append every transition (previous status, new status, actor, reason/notes, timestamp) to `audit_logs` inside the same database transaction (see §3.1 for dedicated history table gap).

**Hard prohibitions:**

- **Never** allow `owner` (read-only operational scope), `customer`, `seller`, or an `admin` lacking `moderate_reviews` to approve, reject, hide, or delete reviews (`403 Forbidden`).
- **Never** hard-delete `product_reviews` rows.
- **Never** alter `rating` or `review_text` during moderation.

---

## 3. Schema Gaps and Open Decisions

| # | Topic | Source Note / Gap | Handling in `T-74` |
|---|---|---|---|
| 3.1 | **Dedicated `review_moderation_history` table** | `MASTER_TASK_LIST.md` (`T-74`) mentions *"review status and moderation history"*. While `db_ design.md` has `product_approval_history` and `video_moderation_history`, it does **not** define a `review_moderation_history` table in §17. | Do **not** invent an unapproved table. Record full immutable moderation history in `audit_logs` (`entity_type = 'product_review'`, `entity_id = review_id`, `details: { previousStatus, newStatus, notes }`) and expose it in `GET /api/admin/reviews/:reviewId`. If a separate `review_moderation_history` table is desired, add it via an approved ERD/`T-02` migration. |
| 3.2 | **Permission grant (`moderate_reviews`)** | ERD §4.3 lists `moderate_reviews` as an example permission; `T-03` seeds definitions only, not role grants. | Enforce `moderate_reviews` for `admin`, full read/write for `super_admin`, and strictly read-only for `owner`. |

---

## 4. Review Status Machine

| From | To | Allowed Actor |
|---|---|---|
| `pending` | `approved` | `admin` (`moderate_reviews`), `super_admin` |
| `pending` | `rejected` | `admin` (`moderate_reviews`), `super_admin` |
| `pending` | `hidden` | `admin` (`moderate_reviews`), `super_admin` |
| `approved` | `hidden` | `admin` (`moderate_reviews`), `super_admin` |
| `hidden` | `approved` | `admin` (`moderate_reviews`), `super_admin` |
| `rejected` | `approved` | `admin` (`moderate_reviews`), `super_admin` |

---

## 5. API Endpoints

| # | Method | Path | Access | Allowed Roles / Permissions |
|---|---|---|---|---|
| 5.1 | `GET` | `/api/admin/reviews` | Privileged (read) | `admin` (`moderate_reviews`), `super_admin`, read-only `owner` |
| 5.2 | `GET` | `/api/admin/reviews/:reviewId` | Privileged (read) | `admin` (`moderate_reviews`), `super_admin`, read-only `owner` |
| 5.3 | `POST` | `/api/admin/reviews/:reviewId/moderate` | Privileged (write) | `admin` (`moderate_reviews`), `super_admin` (`owner` → `403`) |

All endpoints use `T-13` auth/RBAC middleware, `T-04` response/error conventions, parameterized SQL, and `src/database/connection.js`.

---

## 6. Request and Response Contracts

### 6.1 List Reviews Queue (`GET /api/admin/reviews`)

**Query parameters:** `reviewStatus` (`pending`, `approved`, `rejected`, `hidden`), `productId`, `rating` (`1..5`), `from`, `to`, `page` (`1`), `limit` (`20`, max `100`).

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "reviewId": 105,
        "productId": 15,
        "productName": "Habesha Kemis",
        "customerId": 7,
        "rating": 5,
        "reviewText": "Beautiful handwoven cotton and exact fit.",
        "reviewStatus": "pending",
        "moderatedByUserId": null,
        "moderatedAt": null,
        "createdAt": "2026-01-09T09:30:00Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}
```

### 6.2 Get Review Details & Moderation History (`GET /api/admin/reviews/:reviewId`)

Returns the review record plus `moderationHistory[]` queried from `audit_logs` (`entity_type = 'product_review' AND entity_id = reviewId` ordered by `created_at ASC`). Returns `404` if not found.

### 6.3 Moderate Review (`POST /api/admin/reviews/:reviewId/moderate`)

**Access:** `admin` (`moderate_reviews`), `super_admin` (`owner` → `403`).

**Request body (closed schema):**

| Field | Type | Required | Allowed / Format | Description |
|---|---|---|---|---|
| `decision` | String | Yes | `approved`, `rejected`, `hidden` | Target `review_status`. |
| `notes` | String \| Null | Conditional | Trimmed `5..1000` chars (required for `rejected` / `hidden`; optional for `approved`) | Moderation rationale. |

**Backend processing (single DB transaction):**
1. Authenticate and assert `moderate_reviews` (`admin`) or `super_admin` (`403` for `owner`, `customer`, `seller`, or unpermitted `admin`).
2. Validate closed body schema (`400`).
3. Lock `product_reviews` (`FOR UPDATE`). Return `404` if missing.
4. If `review_status === decision`, return idempotent `200 OK` without duplicating audit logs.
5. Verify transition is allowed per §4 (`409 Conflict` otherwise).
6. Update `product_reviews`: `review_status = decision`, `moderated_by_user_id = req.user.userId`, `moderated_at = NOW()`, `updated_at = NOW()`.
7. `INSERT` `audit_logs` (`action = 'review.moderated'`, `actor_user_id = req.user.userId`, `target_user_id = customerUserId`, `entity_type = 'product_review'`, `entity_id = reviewId`, `details: { previousStatus, newStatus: decision, notes }`).
8. Optionally enqueue `notifications` row to customer on `approved` / `rejected`.
9. `COMMIT` and return `200 OK`.

**Success response — `200 OK`:**
```json
{
  "success": true,
  "message": "Review moderation updated.",
  "data": {
    "reviewId": 105,
    "reviewStatus": "approved",
    "moderatedByUserId": 3,
    "moderatedAt": "2026-01-09T10:15:00Z"
  }
}
```

---

## 7. Possible API Outcomes and Error Responses

| HTTP Status | Condition |
|---|---|
| `200 OK` | Queue/detail fetched or moderation applied (including idempotent replay). |
| `400 Bad Request` | Invalid enum/ID/date range or missing `notes` on `rejected`/`hidden`. |
| `401 Unauthorized` | Missing, invalid, or expired token. |
| `403 Forbidden` | `customer`, `seller`, `owner` on write route, or `admin` lacking `moderate_reviews`. |
| `404 Not Found` | Review not found. |
| `409 Conflict` | Disallowed state transition (e.g., `rejected → hidden`). |
| `500 Internal Server Error` | Unexpected server/DB failure (sanitized). |

---

## 8. Security and Database Requirements

- **Tables:** `product_reviews` (§17.1), `audit_logs` (§19.1), `notifications` (§19.2).
- **Read-only Owner enforcement:** `POST /api/admin/reviews/:reviewId/moderate` always returns `403` for `owner`.
- **Immutable history:** Moderation history is append-only via `audit_logs` (or approved history table per §3.1).

---

## 9. Backend File Structure

```text
backend/src/features/reviews/
├── controllers/
│   └── reviewModeration.controller.js
├── routes/
│   └── reviewModeration.routes.js
├── services/
│   └── reviewModeration.service.js
├── models/
│   └── productReview.model.js
└── validators/
    └── reviewModeration.validation.js
```

---

## 10. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `GET /api/admin/reviews` as `admin` (`moderate_reviews`), `super_admin`, `owner` | `200 OK` with filtered, paginated reviews. |
| 2 | `POST .../moderate` (`pending → approved`, `pending → rejected`, `approved → hidden`) | `200 OK`; `review_status`, `moderated_by_user_id`, `moderated_at`, and `audit_logs` updated. |
| 3 | `rejected` or `hidden` without `notes` | `400 Bad Request`. |
| 4 | `owner` attempts `POST .../moderate` | `403 Forbidden`. |
| 5 | `customer`, `seller`, or `admin` without `moderate_reviews` | `403 Forbidden`. |
| 6 | Invalid transition (`rejected → hidden`) | `409 Conflict`. |

---

## 11. Acceptance Criteria

- [ ] Moderation queue & detail endpoints enforce `moderate_reviews` / `super_admin` / read-only `owner`.
- [ ] `POST .../moderate` enforces §4 transitions, requires `notes` for `rejected`/`hidden`, and records `audit_logs` atomically.
- [ ] `owner` receives `403` on write operations.
- [ ] `rating` and `review_text` are never mutated during moderation.
- [ ] All Vitest and Supertest tests in §10 pass.

---

## 12. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-73`.  
**Related / consuming tasks:** `T-76` (Review Moderation Interface), `T-70` (Notifications), `T-83`/`T-84`/`T-85` (Dashboards), `T-89` (Audit Logging).

---

## 13. Out of Scope

- Customer review submission (`T-73`, `T-75`).
- Admin review moderation frontend UI (`T-76`).

---

## 14. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-74-review-moderation

git add .
git commit -m "[T-74] Implement review moderation"
git push origin feature/T-74-review-moderation
```

---

## 15. Completion and Approval

**Task ID:** `T-74`  
**Task Name:** Review Moderation  
**Milestone:** 11 — Reviews and Ratings  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, and `T-73` are implemented and test-ready.
