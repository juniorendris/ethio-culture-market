# Task: Chat Violation Alerts

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Task ID:** T-69  
**Task Name:** Chat Violation Alerts  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/chat/chat-moderation.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-69` |
| Task Name | Chat Violation Alerts |
| Milestone | 10 — Customer-Seller Chat and Notifications |
| Layer | Backend (Privileged Moderation API & Alert Dispatch) |
| Folder | `backend/src/features/chat/` |
| Primary Tables | `chat_violation_events`, `chat_policy_warnings`, `chat_messages`, `chat_conversations` |
| Referenced / Updated Tables | `users`, `sessions`, `notifications`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-67`, and `T-68` are implemented and test-ready (`T-70` delivers staff/user notifications) |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §4.1, §16.1–16.5, §19.1–19.2, §26); permission-grant mapping flagged in §3 |

---

## 2. Objective

Provide **chat violation alerting and audited moderation resolution** for authorized `Admin` and `Super Admin` personnel (with read-only visibility for the `Owner`):

1. **Staff Alerting (`T-68` → `T-69` → `T-70`):** Dispatch `notifications` outbox alerts when automated policy checks (`T-68`) or participant reports flag a chat violation.
2. **Moderation Queue & Investigation:** Expose paginated `GET /api/admin/chat-violations` and `GET /api/admin/chat-violations/:violationId` endpoints for authorized staff (`view_chat_reports` / `moderate_chat`, `super_admin`, read-only `owner`).
3. **Audited Alert Resolution & Sanctions:** Allow `admin` with `moderate_chat` and `super_admin` to review alerts, hide/remove offending messages, issue administrative `chat_policy_warnings`, restrict/close offending conversations, or restrict/suspend offending `customer`/`seller` accounts — **revoking active tokens immediately via `users.token_version`** and recording every action in `audit_logs`.

**Hard prohibitions:**

- **Never** allow `owner` (read-only operational scope), `customer`, `seller`, or an `admin` lacking `moderate_chat` to resolve alerts or apply account sanctions (`403 Forbidden`).
- **Never** allow `T-69` account actions to target `admin`, `super_admin`, or `owner` accounts (`403 Forbidden`).
- **Never** hard-delete `chat_messages`, `chat_violation_events`, or `chat_policy_warnings` rows.
- **Never** mutate `users.account_status` without incrementing `users.token_version` and revoking active sessions in the same transaction.

---

## 3. Open Decisions and Alignment Notes

| # | Topic | Source Note / Gap | Handling in `T-69` |
|---|---|---|---|
| 3.1 | **Permission mapping (`view_chat_reports` vs. `moderate_chat`)** | ERD §4.3 lists both `view_chat_reports` and `moderate_chat` as example permissions; `T-03` does not seed role grants. | Require `view_chat_reports` OR `moderate_chat` for read endpoints (`GET`); require `moderate_chat` for write/resolution endpoints (`POST`). `super_admin` has full read/write access; `owner` has read-only access. |
| 3.2 | **Message context window** | Staff need enough context to judge a report without browsing unrelated private messages. | Return the flagged message plus up to `5` preceding and `5` following messages in the same `conversation_id` (excluding soft-deleted/unrelated threads). |

---

## 4. API Endpoints

| # | Method | Path | Access | Allowed Roles / Permissions |
|---|---|---|---|---|
| 4.1 | `GET` | `/api/admin/chat-violations` | Privileged (read) | `admin` (`view_chat_reports` or `moderate_chat`), `super_admin`, read-only `owner` |
| 4.2 | `GET` | `/api/admin/chat-violations/:violationId` | Privileged (read) | `admin` (`view_chat_reports` or `moderate_chat`), `super_admin`, read-only `owner` |
| 4.3 | `POST` | `/api/admin/chat-violations/:violationId/review` | Privileged (write) | `admin` (`moderate_chat`), `super_admin` (`owner` → `403`) |
| 4.4 | `POST` | `/api/admin/chat-violations/:violationId/resolve` | Privileged (write) | `admin` (`moderate_chat`), `super_admin` (`owner` → `403`) |

---

## 5. Request and Response Contracts

### 5.1 List Chat Violation Alerts (`GET /api/admin/chat-violations`)

**Query parameters:** `violationStatus` (`open`, `under_review`, `resolved`, `dismissed`), `violationType`, `severity` (`low`, `medium`, `high`), `reportedUserId`, `conversationId`, `from`, `to`, `page` (`1`), `limit` (`20`, max `100`).

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "violationId": 42,
        "conversationId": 88,
        "messageId": 305,
        "reportedUserId": 21,
        "reportedUserRole": "customer",
        "violationType": "phone_number",
        "severity": "high",
        "violationStatus": "open",
        "createdAt": "2026-01-08T10:15:00Z",
        "resolvedAt": null
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}
```

### 5.2 Get Violation Alert Details (`GET /api/admin/chat-violations/:violationId`)

Returns `404` if not found. Includes:
- Violation record (`violationId`, `violationType`, `severity`, `violationStatus`, `moderationNotes`, `createdAt`, `resolvedAt`).
- Reported user summary (`userId`, `fullName`, `role`, `accountStatus`, `priorViolationsCount`, `priorWarningsCount`).
- Flagged message & surrounding context window (up to 5 before/after messages in `conversationId`).
- Linked `chat_policy_warnings` issued for this violation.

### 5.3 Start Review (`POST /api/admin/chat-violations/:violationId/review`)

- Transitions `open → under_review` (`409` if already `resolved` or `dismissed`).
- Records `audit_logs` (`chat.violation_review_started`).

### 5.4 Resolve Violation Alert (`POST /api/admin/chat-violations/:violationId/resolve`)

**Access:** `admin` (`moderate_chat`), `super_admin` (`owner` → `403`).

**Request body (closed schema):**

| Field | Type | Required | Allowed / Format | Description |
|---|---|---|---|---|
| `decision` | String | Yes | `resolved`, `dismissed` | Final alert status. |
| `moderationNotes` | String | Yes | Trimmed `5..2000` chars | Recorded moderator rationale. |
| `messageAction` | String | No | `none`, `hide`, `remove` (default `none`) | Action on `chat_messages.moderation_status` (`hidden` / `removed`). |
| `conversationAction` | String | No | `none`, `restrict`, `close` (default `none`) | Action on `chat_conversations.conversation_status`. |
| `issueWarning` | Object \| Null | No | `{ warningLevel: 'notice'\|'warning'\|'final_warning', warningMessage: string (5..1000) }` | Optional administrative warning (`issued_by_user_id = req.user.userId`). |
| `accountAction` | String | No | `none`, `restrict_user`, `suspend_user` (default `none`) | Account status action on `reported_user_id`. |

**Backend processing (single DB transaction):**
1. Authenticate and assert `moderate_chat` (`admin`) or `super_admin` (`403` for `owner` or unpermitted `admin`).
2. Validate closed schema (`400`; if `decision === 'dismissed'`, `accountAction` and `issueWarning` must be `none`/`null`).
3. Lock `chat_violation_events` (`FOR UPDATE`). Return `404` if missing; `409` if already `resolved` or `dismissed`.
4. Lock `users` row for `reported_user_id`:
   - Verify target user's role is `customer` or `seller`. If target is `admin`, `super_admin`, or `owner` and `accountAction !== 'none'`, `ROLLBACK` and return **`403 Forbidden`**.
5. Apply `messageAction` (`hidden` / `removed`) on `chat_messages` if `message_id IS NOT NULL`.
6. Apply `conversationAction` (`restricted` / `closed`) on `chat_conversations`.
7. If `issueWarning` is present: `INSERT` `chat_policy_warnings` (`issued_by_user_id = req.user.userId`) and enqueue `notifications` (`chat_warning`).
8. If `accountAction` is `restrict_user` or `suspend_user`:
   - Update `users.account_status` (`'restricted'` or `'suspended'`), **increment `users.token_version = token_version + 1`**, and revoke active `sessions` (`revoked_at = NOW()`).
   - Enqueue `notifications` (`account_security`) for the affected user.
9. Update `chat_violation_events`: `violation_status = decision`, `moderation_notes`, `detected_by_user_id = COALESCE(detected_by_user_id, req.user.userId)`, `resolved_at = NOW()`.
10. `INSERT` `audit_logs` (`action = 'chat.violation_resolved'`, `actor_user_id = req.user.userId`, `target_user_id = reported_user_id`, `entity_type = 'chat_violation_event'`, `entity_id = violationId`, `details` including `decision`, `messageAction`, `conversationAction`, `accountAction`).
11. `COMMIT` and return `200 OK`.

**Success response — `200 OK`:**
```json
{
  "success": true,
  "message": "Chat violation resolved.",
  "data": {
    "violationId": 42,
    "violationStatus": "resolved",
    "messageAction": "hide",
    "conversationAction": "none",
    "accountAction": "restrict_user",
    "resolvedAt": "2026-01-08T11:00:00Z"
  }
}
```

---

## 6. Possible API Outcomes and Error Responses

| HTTP Status | Condition |
|---|---|
| `200 OK` | Queue/detail fetched, review started, or violation resolved. |
| `400 Bad Request` | Invalid enum/ID/date range, missing `moderationNotes`, dismissed with sanctions. |
| `401 Unauthorized` | Missing, invalid, or expired token. |
| `403 Forbidden` | `customer`/`seller` on admin routes; `owner` on write routes; `admin` lacking required permission; attempting account action on privileged role. |
| `404 Not Found` | Violation not found. |
| `409 Conflict` | Violation already `resolved` or `dismissed`. |
| `500 Internal Server Error` | Unexpected server/DB error (sanitized). |

---

## 7. Security and Database Requirements

- **Tables:** `chat_violation_events` (§16.4), `chat_policy_warnings` (§16.5), `chat_messages` (§16.3), `chat_conversations` (§16.1), `users` (§4.1), `sessions` (§20.2), `notifications` (§19.2), `audit_logs` (§19.1).
- **Immediate session revocation:** `users.token_version` increment + `sessions.revoked_at = NOW()` ensures restricted/suspended users cannot continue chatting with existing JWTs.
- **Staff alert helper (`enqueueStaffViolationAlerts`):** Called by `T-68` inside its transaction to notify active staff with `view_chat_reports` / `moderate_chat` or `super_admin` via `notifications` outbox (`T-70`).

---

## 8. Backend File Structure

```text
backend/src/features/chat/
├── controllers/
│   └── chatModeration.controller.js
├── routes/
│   └── chatModeration.routes.js
├── services/
│   └── chatModeration.service.js
├── models/
│   └── chatViolation.model.js
└── validators/
    └── chatModeration.validation.js
```

---

## 9. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | `GET /api/admin/chat-violations` by `admin` (`view_chat_reports`), `super_admin`, `owner` | `200 OK` with paginated alerts. |
| 2 | `GET /api/admin/chat-violations/:id` | `200 OK` with flagged message, context window, and prior counts. |
| 3 | `POST .../resolve` with `hide` + `issueWarning` + `suspend_user` on a `customer`/`seller` | `200 OK`; message `hidden`, warning inserted, `users.account_status = 'suspended'`, `token_version` incremented, sessions revoked, `audit_logs` + `notifications` created. |
| 4 | `owner` or unpermitted `admin` calls `POST .../review` or `.../resolve` | `403 Forbidden`. |
| 5 | `POST .../resolve` on already-resolved violation | `409 Conflict`. |
| 6 | Account action targeting a non-customer/seller user | `403 Forbidden`. |

---

## 10. Acceptance Criteria

- [ ] Violation alerts notify authorized staff via `T-70` outbox.
- [ ] Queue and detail endpoints enforce `view_chat_reports`/`moderate_chat`, `super_admin`, and read-only `owner`.
- [ ] Resolution supports `resolved`/`dismissed`, message `hide`/`remove`, conversation `restrict`/`close`, administrative warnings, and `customer`/`seller` account actions.
- [ ] Account restriction/suspension increments `users.token_version` and revokes active sessions in the same transaction.
- [ ] All moderation actions are recorded in `audit_logs`.
- [ ] All Vitest and Supertest tests in §9 pass.

---

## 11. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-67`, `T-68`.  
**Related / consuming tasks:** `T-70` (Notification Service), `T-72` (Chat Violation Queue UI), `T-83`/`T-84`/`T-85` (Dashboards), `T-89` (Audit Logging).

---

## 12. Out of Scope

- Automated message scanning & normalization (`T-68`).
- Admin chat-violations frontend UI (`T-72`).
- Managing `admin` / `super_admin` / `owner` accounts (`T-77`, `T-78`, `T-79`).

---

## 13. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-69-chat-violation-alerts

git add .
git commit -m "[T-69] Implement chat violation alerts and moderation"
git push origin feature/T-69-chat-violation-alerts
```

---

## 14. Completion and Approval

**Task ID:** `T-69`  
**Task Name:** Chat Violation Alerts  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-67`, and `T-68` are implemented and test-ready.
