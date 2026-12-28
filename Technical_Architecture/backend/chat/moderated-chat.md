# Task: Moderated Chat Storage

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Task ID:** T-67  
**Task Name:** Moderated Chat Storage  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/chat/moderated-chat.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-67` |
| Task Name | Moderated Chat Storage |
| Milestone | 10 — Customer-Seller Chat and Notifications |
| Layer | Backend (API, Service, Transactional Chat Persistence) |
| Folder | `backend/src/features/chat/` |
| Primary Tables | `chat_conversations`, `chat_participants`, `chat_messages` |
| Referenced Tables | `customer_profiles`, `seller_profiles`, `products`, `orders`, `users`, `notifications`, `chat_violation_events` (via `T-68`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-17`, `T-24`/`T-27`, and `T-42`/`T-49` are implemented and test-ready (`T-68` enforces message policy; `T-70` delivers notifications; `T-91` stores private attachments) |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §16.1–16.3, §19.2, §26); enum & uniqueness notes flagged in §3 |

---

## 2. Objective

Implement persistent, **tenant-isolated customer-to-seller conversation storage** linked to product or order context:

1. **Conversation threads (`chat_conversations`):** Create or retrieve conversations between a `customer` and an approved `seller`, anchored to an approved `product_id` or an owned `order_id`.
2. **Participant tracking (`chat_participants`):** Register and validate both conversation participants (`customer` and `seller`), track `last_read_at` for unread counts, and enforce `participant_status`.
3. **Message persistence (`chat_messages`):** Retrieve paginated message history, persist new messages (`text`, `image`, `document`) **through the `T-68` policy-enforcement gate**, support controlled soft deletion (`deleted_at`) that preserves moderation evidence, and emit `chat_message` outbox notifications (`T-70`).
4. **Strict tenant & role isolation:** Only conversation participants (`customer` or `seller` matching the thread's `customer_id` / `seller_id`) may read or send messages on `/api/chat/*`. `admin`, `super_admin`, and `owner` cannot participate in customer-seller chat (`403 Forbidden`); moderation review is handled separately in `T-69`.

**Hard prohibitions:**

- **Never** allow a non-participant `customer` or `seller` to read or post in another user's conversation (`403 Forbidden`).
- **Never** allow `admin`, `super_admin`, or `owner` to send customer-seller chat messages (`403 Forbidden`, SRS v1.4 §2.3).
- **Never** persist or deliver a user message that bypasses `T-68` anti-circumvention policy evaluation.
- **Never** hard-delete (`DELETE`) `chat_messages` rows or erase moderation/violation history.
- **Never** link a conversation to an unapproved/removed product or to an order belonging to a different customer or seller.
- **Never** expose raw private attachment storage paths publicly (`T-91` signed URLs only).

---

## 3. Open Decisions and Schema Gaps

| # | Topic | Source Note / Gap | Handling in `T-67` |
|---|---|---|---|
| 3.1 | **`chat_participants.participant_status` enum** | `db_ design.md` §16.2 does not enumerate allowed string values for `participant_status`. | Propose lowercase CHECK values `'active'`, `'muted'`, `'restricted'`, `'left'` for `T-03` confirmation. Only `'active'` participants may send messages. |
| 3.2 | **Thread deduplication key** | ERD §16.1 does not define a unique constraint on `(customer_id, seller_id, product_id, order_id)`. Without one, repeated "Message Seller" clicks could create duplicate threads. | Implement idempotent find-or-create inside a transaction matching `(customer_id, seller_id, product_id IS NOT DISTINCT FROM $3, order_id IS NOT DISTINCT FROM $4)` where `conversation_status IN ('active', 'restricted')`. Recommend a partial unique index in `T-03`. |
| 3.3 | **Order vs. Product context requirement** | ERD §16.1 marks both `product_id` and `order_id` nullable while §23.13 / `SRS v1.4` (`FR-25`) state conversations are tied to a product or order. | Require **at least one** of `productId` or `orderId` when creating a new conversation (`400 Bad Request` if both are `null`), and verify `orders.seller_id === sellerId` / `products.seller_id === sellerId`. |
| 3.4 | **Attachment types & limits** | `chat_messages.message_type` includes `image` and `document`; `SRS v1.4` (`FR-25`) requires blocking disallowed media intended to move transactions off-platform. | Allow `image` (`JPEG`/`PNG`/`WebP`) and `document` (`PDF`) uploaded via `T-91` private storage, subject to `T-68` media/OCR/policy checks. |

---

## 4. API Endpoints

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 4.1 | `POST` | `/api/chat/conversations` | Authenticated | `customer` (initiates with a seller about a product or own order) |
| 4.2 | `GET` | `/api/chat/conversations` | Authenticated | `customer`, `seller` (own conversations only) |
| 4.3 | `GET` | `/api/chat/conversations/:conversationId` | Authenticated | Participant `customer` or `seller` only |
| 4.4 | `GET` | `/api/chat/conversations/:conversationId/messages` | Authenticated | Participant `customer` or `seller` only |
| 4.5 | `POST` | `/api/chat/conversations/:conversationId/messages` | Authenticated | Participant `customer` or `seller` only (via `T-68` policy gate) |
| 4.6 | `POST` | `/api/chat/conversations/:conversationId/read` | Authenticated | Participant `customer` or `seller` only |
| 4.7 | `DELETE` | `/api/chat/conversations/:conversationId/messages/:messageId` | Authenticated | Message sender (`customer` or `seller`) — soft delete (`deleted_at`) only |

All endpoints use `T-13` auth/RBAC middleware, `T-04` response/error conventions, parameterized SQL, and `src/database/connection.js`. `admin`, `super_admin`, and `owner` receive `403 Forbidden` on `/api/chat/*`.

---

## 5. Request and Response Contracts

### 5.1 Create or Get Conversation (`POST /api/chat/conversations`)

**Access:** Authenticated `customer` only (`seller`, `admin`, `super_admin`, `owner` → `403`).  
**Content-Type:** `application/json`

**Request body (closed schema):**

| Field | Type | Required | Description |
|---|---|---|---|
| `productId` | Integer \| Null | Conditional | Approved product ID (`products.product_id`). Required if `orderId` is omitted. |
| `orderId` | Integer \| Null | Conditional | Owned order ID (`orders.order_id`). Required if `productId` is omitted. |

**Backend processing (single DB transaction):**
1. Authenticate `customer`, resolve `customer_id` from `customer_profiles`.
2. Validate at least one of `productId` or `orderId` is provided (`400` if neither or invalid positive integers).
3. Resolve `seller_id` and validate context:
   - If `orderId` is provided: load `orders` (`404` if missing), verify `orders.customer_id === customerId` (`403` otherwise), set `sellerId = orders.seller_id`. If `productId` is also provided, verify `order_items` or `products` links that `productId` to `sellerId` (`400`/`409`).
   - If only `productId` is provided: load `products` (`404` if missing), verify `products.product_status === 'approved'` (`409`/`404` if not public/approved), set `sellerId = products.seller_id`.
4. Verify `seller_profiles` and seller's `users.account_status === 'active'` (`409` if seller suspended/deactivated).
5. Find existing active/restricted conversation for `(customerId, sellerId, productId, orderId)`.
   - If found: return `200 OK` with `created: false`.
   - If not found:
     - `INSERT` `chat_conversations` (`customer_id`, `seller_id`, `product_id`, `order_id`, `conversation_status = 'active'`).
     - `INSERT` 2 rows into `chat_participants`: `(conversation_id, customerUserId, 'customer', 'active')` and `(conversation_id, sellerUserId, 'seller', 'active')`.
     - `COMMIT` and return `201 Created` with `created: true`.

**Success response — `201 Created` (or `200 OK` if existing)**

```json
{
  "success": true,
  "data": {
    "created": true,
    "conversationId": 88,
    "conversationStatus": "active",
    "productId": 15,
    "orderId": null,
    "customerId": 7,
    "sellerId": 12,
    "sellerShopName": "Addis Traditional Wear",
    "createdAt": "2026-01-08T10:00:00Z",
    "updatedAt": "2026-01-08T10:00:00Z"
  }
}
```

---

### 5.2 List Own Conversations (`GET /api/chat/conversations`)

**Access:** Authenticated `customer` or `seller`.

**Query parameters:** `status` (`active`, `restricted`, `closed`, `archived`), `page` (`1`), `limit` (`20`, max `100`).

**Backend processing:**
- Resolve caller's `user_id` and role (`customer_id` or `seller_id`).
- Query `chat_conversations` joined with `chat_participants` (`user_id = req.user.userId`) and latest non-hidden `chat_messages` preview + unread count (`created_at > COALESCE(cp.last_read_at, '1970-01-01') AND sender_user_id <> req.user.userId AND deleted_at IS NULL AND moderation_status IN ('approved', 'pending')`).
- Order by `updated_at DESC, conversation_id DESC`.

**Success response — `200 OK`**

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "conversationId": 88,
        "conversationStatus": "active",
        "productId": 15,
        "productName": "Habesha Kemis",
        "orderId": null,
        "counterparty": {
          "displayName": "Addis Traditional Wear",
          "role": "seller"
        },
        "lastMessage": {
          "messageId": 302,
          "messageType": "text",
          "previewText": "Is size M available in white?",
          "createdAt": "2026-01-08T10:02:00Z"
        },
        "unreadCount": 0,
        "updatedAt": "2026-01-08T10:02:00Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}
```

---

### 5.3 Get Conversation & Paginated Messages

- **`GET /api/chat/conversations/:conversationId`:** Verifies participant membership (`404` if missing, `403` if not a participant); returns conversation metadata, product/order context summary, and participant status.
- **`GET /api/chat/conversations/:conversationId/messages`:**
  - Query params: `beforeMessageId` (cursor, optional positive integer) or `page`/`limit` (`1..100`, default `30`).
  - Verifies participant membership (`403` otherwise).
  - Returns messages ordered chronologically (`created_at ASC, message_id ASC` within page), excluding `hidden`/`removed` content (replaced with safe placeholder `"[Message removed by moderation]"` or omitted per policy, while `deleted_at IS NOT NULL` shows `"[Message deleted]"`).
  - Generates short-lived `signedUrl` via `T-91` for `image`/`document` attachments (never raw bucket paths).

---

### 5.4 Send Message (`POST /api/chat/conversations/:conversationId/messages`)

**Access:** Active participant `customer` or `seller` only (`403` for non-participants or staff).  
**Content-Type:** `application/json`

**Request body (closed schema):**

| Field | Type | Required | Allowed / Format | Description |
|---|---|---|---|---|
| `messageType` | String | Yes | `text`, `image`, `document` (`system` rejected `400`) | Message type. |
| `messageText` | String \| Null | Conditional | Trimmed `1..2000` chars (required for `text`, optional caption for `image`/`document`) | Message body. |
| `attachmentReference` | String \| Null | Conditional | Verified `T-91` private storage key (required for `image`/`document`; `null` for `text`) | Protected attachment reference. |

**Backend processing (single DB transaction):**
1. Authenticate and verify `chat_participants` row exists for `(conversationId, req.user.userId)` (`403` if not, `404` if conversation missing).
2. Assert `conversation_status === 'active'` and `participant_status === 'active'` (`403`/`409` if `restricted`, `closed`, or `archived`).
3. Validate closed body schema and `T-91` attachment ownership (`400`/`403`).
4. **Invoke `T-68` Policy Enforcement (`chatPolicyService.evaluateMessage(...)`):**
   - `T-68` normalizes text (Ethiopic numerals, zero-width chars, spaced digits, links, handles, emails, phones) and checks attachments.
   - **If blocked by `T-68`:** `T-68` records the flagged/hidden `chat_messages` row (if configured for evidence), `chat_violation_events`, `chat_policy_warnings`, and `T-69` staff alerts, commits the violation record, and returns **`422 Unprocessable Entity`** (or **`400`**, aligned with `T-68`) with the immediate policy warning (`warningMessage`, `violationType`). **No `chat_message` notification is sent to the recipient.**
   - **If allowed:**
     - `INSERT` `chat_messages` (`moderation_status = 'approved'`, `sender_user_id = req.user.userId`).
     - Update `chat_conversations.updated_at = NOW()` and sender's `chat_participants.last_read_at = NOW()`.
     - `INSERT` `notifications` outbox row (`notification_type = 'chat_message'`, `user_id = recipientUserId`, `related_entity_type = 'chat_conversation'`, `related_entity_id = conversationId`).
     - `COMMIT` and return `201 Created`.

**Success response — `201 Created`**

```json
{
  "success": true,
  "data": {
    "messageId": 303,
    "conversationId": 88,
    "senderUserId": 21,
    "senderRole": "customer",
    "messageType": "text",
    "messageText": "Do you have size M available in white?",
    "attachmentUrl": null,
    "moderationStatus": "approved",
    "createdAt": "2026-01-08T10:05:00Z"
  }
}
```

---

### 5.5 Mark Conversation Read & Soft-Delete Message

- **`POST /api/chat/conversations/:conversationId/read`:** Updates `chat_participants.last_read_at = NOW()` for `req.user.userId` (`200 OK`).
- **`DELETE /api/chat/conversations/:conversationId/messages/:messageId`:** Verifies sender ownership (`sender_user_id === req.user.userId`, `403` otherwise) and sets `deleted_at = NOW()` without removing the row or any linked `chat_violation_events` (`200 OK`).

---

## 6. Possible API Outcomes and Error Responses

| HTTP Status | Condition | Example Response |
|---|---|---|
| `200 OK` | Conversation/messages fetched, existing conversation returned, marked read, or soft-deleted. | See §5. |
| `201 Created` | New conversation or approved message created. | See §5.1, §5.4. |
| `400 Bad Request` | Missing both `productId` and `orderId`, invalid IDs, `messageType = 'system'`, empty/too-long text, external attachment URL. | `{ "success": false, "message": "Validation failed." }` |
| `401 Unauthorized` | Missing, invalid, or expired token. | `{ "success": false, "message": "Authentication required." }` |
| `403 Forbidden` | Non-participant reading/sending, `admin`/`super_admin`/`owner` calling `/api/chat/*`, `seller` calling `POST /conversations`, `restricted` participant/conversation. | `{ "success": false, "message": "You do not have permission to access this conversation." }` |
| `404 Not Found` | Conversation, message, product, or order not found. | `{ "success": false, "message": "Conversation not found." }` |
| `409 Conflict` | Product not approved, seller suspended, or conversation `closed`/`archived`. | `{ "success": false, "message": "This conversation is closed." }` |
| `422 Unprocessable Entity` | Message blocked by `T-68` anti-circumvention policy (includes `warning` details). | `{ "success": false, "code": "CHAT_POLICY_VIOLATION", "message": "Sharing phone numbers, emails, or external links is not permitted." }` |
| `429 Too Many Requests` | Rate limit exceeded. | `{ "success": false, "message": "Too many requests." }` |
| `500 Internal Server Error` | Unexpected error (sanitized). | `{ "success": false, "message": "An unexpected error occurred." }` |

---

## 7. Security and Database Requirements

- **Backend tenant & participant checks (`T-13`):** Every read/write verifies `chat_participants` membership against `req.user.userId` and checks `chat_conversations.customer_id` / `seller_id`.
- **No phone/email leakage:** Never return participant phone numbers or email addresses in conversation/message responses.
- **Private attachments (`T-91`):** Serve attachments exclusively via short-lived signed URLs after verifying participant authorization.
- **Tables:** `chat_conversations` (§16.1), `chat_participants` (§16.2, `UNIQUE (conversation_id, user_id)`), `chat_messages` (§16.3), `notifications` (§19.2).
- **Indexes (ERD §26):** `chat_conversations (customer_id)`, `chat_conversations (seller_id)`, `chat_messages (conversation_id)`.

---

## 8. Backend File Structure

```text
backend/src/features/chat/
├── controllers/
│   └── chat.controller.js
├── routes/
│   └── chat.routes.js
├── services/
│   ├── chatConversation.service.js
│   └── chatMessage.service.js          # Calls T-68 policy gate + T-70 outbox + T-91 URLs
├── models/
│   ├── chatConversation.model.js
│   ├── chatParticipant.model.js
│   └── chatMessage.model.js
└── validators/
    └── chat.validation.js
```

---

## 9. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Customer creates conversation on approved product (`POST /api/chat/conversations`) | `201 Created`; 1 `chat_conversations` + 2 `chat_participants` rows created. |
| 2 | Repeat `POST /api/chat/conversations` for same product/customer | `200 OK` (`created: false`); no duplicate thread. |
| 3 | Customer creates conversation on another customer's `orderId` | `403 Forbidden`. |
| 4 | Customer creates conversation on unapproved `productId` | `409` / `404` rejected. |
| 5 | Participant sends clean `text` message | `201 Created`; `chat_messages` (`approved`) + `notifications` (`chat_message`) created. |
| 6 | Participant sends message violating `T-68` policy | Blocked (`422`); no `chat_message` notification sent to recipient. |
| 7 | Non-participant customer/seller or `admin`/`super_admin`/`owner` calls `/api/chat/*` | `403 Forbidden`. |
| 8 | Soft-delete own message (`DELETE .../messages/:messageId`) | `200 OK`; `deleted_at` set, row preserved in DB. |
| 9 | Mark conversation read (`POST .../read`) | `200 OK`; `unreadCount` resets to `0`. |

---

## 10. Acceptance Criteria

- [ ] Customers can start/reuse conversations anchored to an approved product or own order.
- [ ] Both `customer` and `seller` are registered in `chat_participants` with strict backend tenant checks.
- [ ] Non-participants and staff (`admin`, `super_admin`, `owner`) are rejected with `403` on `/api/chat/*`.
- [ ] Every message passes through `T-68` policy enforcement before approval/delivery.
- [ ] Soft deletion sets `deleted_at` without erasing moderation evidence.
- [ ] Approved messages enqueue `chat_message` notifications via `T-70`.
- [ ] All Vitest and Supertest tests in §9 pass.

---

## 11. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-17`, `T-24`–`T-27`, `T-42`, `T-49`.  
**Related / consuming tasks:** `T-68` (Chat Policy Enforcement), `T-69` (Chat Violation Alerts), `T-70` (Notification Service), `T-71` (Moderated Chat Interface), `T-91` (Secure File Storage).

---

## 12. Out of Scope

- Anti-circumvention regex/normalization rules and violation/warning creation (`T-68`).
- Admin/Super Admin violation alert queue and account actions (`T-69`).
- Frontend chat UI (`T-71`).

---

## 13. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-67-moderated-chat-storage

git add .
git commit -m "[T-67] Implement moderated chat storage"
git push origin feature/T-67-moderated-chat-storage
```

---

## 14. Completion and Approval

**Task ID:** `T-67`  
**Task Name:** Moderated Chat Storage  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-17`, `T-24`–`T-27`, `T-42`, and `T-49` are implemented and test-ready (`T-68`, `T-70`, `T-91` integrations).
