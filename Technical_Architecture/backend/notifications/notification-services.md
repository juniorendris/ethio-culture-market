# Task: Notification Service

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Task ID:** T-70  
**Task Name:** Notification Service  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/notifications/notification-services.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-70` |
| Task Name | Notification Service |
| Milestone | 10 — Customer-Seller Chat and Notifications |
| Layer | Backend (In-Platform API, Outbox Worker via `pg-boss`, Email/SMS Adapters) |
| Folder | `backend/src/features/notifications/` |
| Primary Tables | `notifications` |
| Referenced Tables | `users`, `owner_profiles` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-05`, and `T-13` are implemented and test-ready |
| Schema Dependency | `notifications` exists in `db_ design.md` v1.4 §19.2; **Schema Gap** for external-channel delivery status and retry tracking flagged in §3.1 |

---

## 2. Objective

Implement the **multi-channel notification service** (in-platform, email, and SMS) with transactional outbox reliability, retry-safe worker delivery, and Super Admin lifecycle notifications:

1. **Transactional outbox helper (`enqueueNotification`):** Allow any domain service (`T-47`, `T-50`, `T-53`, `T-59`–`T-62`, `T-67`–`T-69`, `T-77`–`T-79`, etc.) to insert `notifications` rows inside the **same** PostgreSQL transaction as the business event, so rolled-back transactions never send notifications.
2. **In-platform notification API:** Provide authenticated endpoints for all five roles (`customer`, `seller`, `admin`, `super_admin`, `owner`) to list their own notifications, check unread counts, and mark notifications as read.
3. **Email and SMS provider adapters + `pg-boss` retry worker:** Deliver external email and SMS notifications asynchronously in the `T-01` worker process with exponential backoff retries, delivery status tracking, and sanitized error recording.
4. **Super Admin lifecycle notifications:** Provide a dedicated helper (`notifyOwnerOfSuperAdminLifecycle`) that notifies the single active `Owner` (`owner_profiles.ownership_status = 'active'`) whenever a Super Admin account is appointed, suspended, restricted, restored, or removed (`T-78`, ERD §19.2 / SRS FR-22).

**Hard prohibitions:**

- **Never** enqueue plaintext authentication/recovery OTPs or reset tokens into `pg-boss` or `notifications` (`T-11` and `T-12` send auth OTPs synchronously; only delivery-confirmation OTPs in `T-53` or non-secret operational alerts may use `T-70`, and plaintext secrets/passwords must never be logged or persisted in `notifications.message` after dispatch if sensitive).
- **Never** allow one user to read or mark another user's notifications (`403` / `404` scoped strictly by `user_id = req.user.userId`).
- **Never** store email/SMS provider API keys in `system_settings` or the database; inject them strictly via `T-05` environment/secret configuration.
- **Never** send external email/SMS directly inside an uncommitted HTTP transaction (always commit outbox first, then dispatch via `pg-boss`).

---

## 3. Schema Gaps and Open Decisions

| # | Topic | Source Gap | Handling in `T-70` |
|---|---|---|---|
| 3.1 | **Delivery status & retry tracking columns (`notifications`)** | `db_ design.md` §19.2 defines `notifications` with `notification_id`, `user_id`, `notification_type`, `title`, `message`, `related_entity_type`, `related_entity_id`, `is_read`, `created_at` — it has **no** `channel` (`in_app`, `email`, `sms`), `delivery_status` (`pending`, `sent`, `failed`), `attempt_count`, `next_retry_at`, `provider_message_id`, `last_error`, or `sent_at` columns, even though §25.2 and `T-70` require *"delivery status, retries"*. | **Schema Gap (do not invent silently):** Before `T-70` implementation, add an approved ERD/T-02 migration for either a `notification_deliveries` child table (recommended: keeps `notifications` clean for in-app reads while tracking per-channel `channel`, `status`, `attempt_count`, `max_attempts`, `next_retry_at`, `last_error`, `sent_at`) or approved delivery columns on `notifications`. |
| 3.2 | **Email & SMS provider selection** | `02_PROJECT_SCOPE.md` §8 leaves specific Ethiopian SMS / transactional email vendors to deployment configuration. | Implement clean provider-agnostic adapter interfaces (`emailAdapter.js`, `smsAdapter.js`) configured via `T-05` env vars, with a safe sandbox/mock adapter for dev/test. |

---

## 4. API Endpoints

All endpoints are scoped strictly to the authenticated caller (`req.user.userId`). No user can query or mutate another user's notifications.

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 4.1 | `GET` | `/api/notifications` | Authenticated | `customer`, `seller`, `admin`, `super_admin`, `owner` (own only) |
| 4.2 | `GET` | `/api/notifications/unread-count` | Authenticated | `customer`, `seller`, `admin`, `super_admin`, `owner` (own only) |
| 4.3 | `POST` | `/api/notifications/:notificationId/read` | Authenticated | Owning user only |
| 4.4 | `POST` | `/api/notifications/read-all` | Authenticated | Owning user only |

All endpoints use `T-13` authentication middleware, `T-04` JSON response/error conventions, parameterized SQL, and `src/database/connection.js`.

---

## 5. Request and Response Contracts

### 5.1 List Own Notifications (`GET /api/notifications`)

**Query parameters:** `isRead` (`true` | `false`), `notificationType` (optional valid enum in §7), `page` (`1`), `limit` (`20`, max `100`).

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "notificationId": 901,
        "notificationType": "appeal_submitted",
        "title": "New Appeal Submitted",
        "message": "Customer submitted appeal APL-2026-000014 for order ORD-2026-000041.",
        "relatedEntityType": "order_appeal",
        "relatedEntityId": 14,
        "isRead": false,
        "createdAt": "2026-01-04T15:20:00Z"
      }
    ],
    "unreadCount": 3,
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}
```

### 5.2 Get Unread Count (`GET /api/notifications/unread-count`)

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "unreadCount": 3
  }
}
```

### 5.3 Mark Single Notification Read (`POST /api/notifications/:notificationId/read`)

- Verifies `notificationId` is a positive integer (`400`).
- Queries `notifications` by `notification_id`: returns `404` if missing, `403` if `user_id !== req.user.userId` (or scoped `404` per `T-04` convention — verify ownership).
- Idempotently sets `is_read = TRUE`.

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "notificationId": 901,
    "isRead": true
  }
}
```

### 5.4 Mark All Notifications Read (`POST /api/notifications/read-all`)

- Updates `notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`.
- Returns `{ "success": true, "data": { "updatedCount": 3 } }` (`200 OK`).

---

## 6. Internal Outbox, Worker Delivery & Governance Notifications

### 6.1 `enqueueNotification(client, payload)`

Called inside an active DB transaction by domain services:
- Validates `userId`, `notificationType` (ERD §19.2 enum), `title` (`1..200`), `message` (`1..2000`), optional `relatedEntityType` / `relatedEntityId`, and `channels` (`['in_app']`, `['in_app', 'email']`, `['in_app', 'sms']`, etc.).
- Inserts the `notifications` row (in-app) and creates outbox delivery task(s) for external channels (`email` / `sms`) so the `pg-boss` worker dispatches them **after** `COMMIT`.

### 6.2 `pg-boss` Delivery Worker (`notifications.deliver`)

1. Picks up pending `email` / `sms` delivery records (bounded batch / job payload containing only `deliveryId` / `notificationId` — no raw credentials).
2. Loads user's verified contact (`users.email` when `email_verified = TRUE` or `users.phone` when `phone_verified = TRUE`, except `T-53` order recipient phone).
3. Calls `emailAdapter.send(...)` or `smsAdapter.send(...)`.
4. **On success:** marks delivery `sent`, records `sent_at` and sanitized `provider_message_id`.
5. **On transient failure:** increments `attempt_count`, stores sanitized `last_error` (never secrets), schedules exponential backoff retry (`next_retry_at`) up to `max_attempts` (e.g., `5`).
6. **On terminal failure:** marks delivery `failed` and logs structured error (`T-04`) + monitoring alert (`T-92`).

### 6.3 Super Admin Lifecycle Notifications (`notifyOwnerOfSuperAdminLifecycle`)

- Called by `T-78` inside the Super Admin appointment, suspension, restriction, restoration, or removal transaction.
- Queries the single active Owner (`owner_profiles.ownership_status = 'active'`).
- Enqueues `notifications` (`notification_type = 'governance_update'`) across `in_app` + `email` (when verified) so the Owner is always alerted to Super Admin lifecycle events.

---

## 7. Database Requirements

- **`notifications` (ERD §19.2):** `notification_id`, `user_id`, `notification_type` (`order_created`, `order_confirmed`, `order_cancelled`, `payment_successful`, `payment_failed`, `delivery_update`, `delivery_confirmed`, `appeal_submitted`, `appeal_updated`, `appeal_resolved`, `chat_message`, `chat_warning`, `video_approved`, `video_rejected`, `escrow_updated`, `payout_requested`, `payout_completed`, `payout_failed`, `account_security`, `governance_update`), `title`, `message`, `related_entity_type`, `related_entity_id`, `is_read`, `created_at`.
- **Index (ERD §26):** `notifications (user_id)`. Recommended composite: `(user_id, is_read, created_at DESC)`.
- **Pending schema addition (§3.1):** `notification_deliveries` outbox/status table (or approved delivery columns) for external `email` / `sms` status and retry tracking.

---

## 8. Backend File Structure

```text
backend/src/features/notifications/
├── controllers/
│   └── notification.controller.js
├── routes/
│   └── notification.routes.js
├── services/
│   ├── notification.service.js          # Outbox enqueue, read/unread queries, Owner lifecycle alert
│   └── notificationDispatcher.service.js
├── adapters/
│   ├── email.adapter.js
│   └── sms.adapter.js
├── workers/
│   └── notificationDelivery.worker.js   # pg-boss retry-safe delivery worker
├── models/
│   └── notification.model.js
└── validators/
    └── notification.validation.js
```

---

## 9. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `GET /api/notifications` & `GET /api/notifications/unread-count` | `200 OK` with own notifications and accurate unread count. |
| 2 | `POST /api/notifications/:id/read` on own vs. another user's notification | Own: `200 OK` (`isRead: true`). Other user's: `403 Forbidden`. |
| 3 | `POST /api/notifications/read-all` | `200 OK`; unread count becomes `0`. |
| 4 | Business transaction rolls back after `enqueueNotification` | Zero rows persisted; external adapter never called. |
| 5 | Worker delivers `email` and `sms` successfully | Delivery marked `sent` with `sent_at`. |
| 6 | Transient adapter failure followed by retry success | `attempt_count` increments; retry succeeds; no duplicate send on already-`sent` record. |
| 7 | `notifyOwnerOfSuperAdminLifecycle` | Active `Owner` receives `governance_update` in-app + email outbox. |
| 8 | Unauthenticated request | `401 Unauthorized`. |

---

## 10. Acceptance Criteria

- [ ] All five roles can list own notifications, view unread counts, and mark single/all notifications read.
- [ ] Cross-user notification access is rejected with `403`.
- [ ] `enqueueNotification` writes outbox rows inside the caller's DB transaction so rolled-back events never send.
- [ ] `pg-boss` worker dispatches email/SMS via env-configured adapters with retry/backoff and delivery status tracking.
- [ ] Super Admin lifecycle events notify the active `Owner` (`governance_update`).
- [ ] Schema gap (§3.1) is approved and migrated before implementation.
- [ ] All Vitest and Supertest tests in §9 pass.

---

## 11. Dependencies

**Previous tasks:** `T-01`–`T-05`, `T-13`.  
**Consuming tasks:** `T-45`, `T-47`, `T-50`, `T-53`, `T-59`–`T-62`, `T-67`–`T-69`, `T-77`–`T-79`, `T-92`.

---

## 12. Out of Scope

- Direct synchronous auth OTP delivery (`T-11`, `T-12`).
- Notification bell/inbox frontend UI.
- Push notifications for native mobile apps (deferred post-v1.0).

---

## 13. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-70-notification-service

git add .
git commit -m "[T-70] Implement notification service and delivery adapters"
git push origin feature/T-70-notification-service
```

---

## 14. Completion and Approval

**Task ID:** `T-70`  
**Task Name:** Notification Service  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-05` and `T-13` are implemented and test-ready.
- **Schema Dependency:** `notifications` exists in `db_ design.md` v1.4 §19.2; channel delivery-status/retry storage (§3.1) requires ERD/T-02 approval prior to implementation.
