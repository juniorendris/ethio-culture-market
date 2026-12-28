# Task: Moderated Chat Interface

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Task ID:** T-71  
**Task Name:** Moderated Chat Interface  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/chat/moderated-chat.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-71` |
| Task Name | Moderated Chat Interface |
| Milestone | 10 — Customer-Seller Chat and Notifications |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/chat/` |
| Route | `/messages` (supports `?conversationId=...` or `?productId=...` / `?orderId=...` entry) |
| Backend APIs | `T-67` (`POST /api/chat/conversations`, `GET /api/chat/conversations`, `GET /api/chat/conversations/:id`, `GET /api/chat/conversations/:id/messages`, `POST /api/chat/conversations/:id/messages`, `POST /api/chat/conversations/:id/read`, `DELETE /api/chat/conversations/:id/messages/:messageId`), `T-68` (`POST .../report`, `GET /api/chat/warnings/me`, `POST /api/chat/warnings/:id/acknowledge`), `T-91` (private attachment upload) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, `T-67`, `T-68`, and `T-91` are implemented and test-ready |

---

## 2. Objective

Build the responsive, moderated in-platform messaging interface at **`/messages`** for authenticated **`customer`** and **`seller`** accounts:

1. **Thread list sidebar (`ConversationList`):** Display own conversations with counterparty name, linked product/order badge, last message preview, `unreadCount` badge, and conversation status (`active`, `restricted`, `closed`, `archived`).
2. **Conversation history (`MessageThread`):** Display chronological messages, signed-URL image/document attachments (`T-91`), soft-deleted placeholders (`"[Message deleted]"`), moderation placeholders, and auto-mark-read (`POST .../read`) when opening a thread.
3. **Composer with policy guidance (`MessageComposer`):** Support `text` (`1..2000` chars) and private `image`/`document` attachments (`T-91`), while disabling composition on `restricted` / `closed` / `archived` threads.
4. **Immediate policy-warning feedback (`PolicyWarningBanner`):** When `T-68` blocks a message (`422 CHAT_POLICY_VIOLATION`), immediately display the returned `warningMessage` / `warningLevel`, keep the message out of the sent thread, and allow acknowledging active warnings (`GET /api/chat/warnings/me`, `POST .../acknowledge`).
5. **Bypass reporting (`ReportMessageModal`):** Allow participants to report another user's contact-sharing attempt (`POST .../report`).
6. **Role isolation:** Only `customer` and `seller` use `/messages`; `admin`, `super_admin`, and `owner` see the `T-07` unauthorized state (staff review chat violations at `/admin/chat-violations`, `T-72`).

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/messages` | `ModeratedChatPage.jsx` | Authenticated `customer` or `seller` | Thread list, message history, moderated composer, policy warnings, and reporting |

Unauthenticated visitors redirect to `/login` preserving the return-to path (`T-16`).

---

## 4. Page Behavior

### 4.1 Entry & Thread Selection

1. If URL contains `?productId=...` or `?orderId=...` (for a `customer` clicking *"Message Seller"* on `T-31` or `T-55`), automatically call `POST /api/chat/conversations` and select the returned `conversationId`.
2. Fetch `GET /api/chat/conversations` and `GET /api/chat/warnings/me?unacknowledgedOnly=true` on load.
3. On desktop (`md+`), show split-pane layout (thread list left, active conversation right). On mobile, show thread list or active conversation with a **Back to Messages** button.
4. When selecting a conversation:
   - Fetch `GET /api/chat/conversations/:conversationId` and `GET /api/chat/conversations/:conversationId/messages`.
   - Call `POST /api/chat/conversations/:conversationId/read` when `unreadCount > 0` and invalidate `conversations` query.

### 4.2 Sending, Policy Warnings & Reporting

- **Send text / attachment:**
  - If an attachment is selected, upload via `T-91` private upload first to obtain `attachmentReference`.
  - Submit `POST /api/chat/conversations/:conversationId/messages`.
  - On `201 Created`: clear composer and append/invalidate `conversationMessages` and `conversations`.
  - On **`422 Unprocessable Entity` (`CHAT_POLICY_VIOLATION`)**: display prominent inline **`PolicyWarningBanner`** with `data.warningMessage` and `data.warningLevel` (plus **Acknowledge** button calling `POST /api/chat/warnings/:warningId/acknowledge`), do **not** clear user's draft silently (let them edit), and never render the blocked message as delivered.
- **Soft-delete own message:** Confirm action → `DELETE /api/chat/conversations/:conversationId/messages/:messageId`.
- **Report counterparty message:** Open `ReportMessageModal` (`reason`: `5..500` chars) → `POST /api/chat/conversations/:conversationId/messages/:messageId/report`.

### 4.3 Hard Prohibitions

- **Never** expose participant phone numbers, email addresses, or raw `T-91` storage paths.
- **Never** allow `admin`, `super_admin`, or `owner` to compose or read customer-seller threads from `/messages`.

---

## 5. API Integration Summary

| Task | Method & Path | Payload / Params | Key Response (`data`) |
|---|---|---|---|
| `T-67` | `POST /api/chat/conversations` | `{ productId?, orderId? }` | `conversationId`, `created` |
| `T-67` | `GET /api/chat/conversations` | `status?`, `page`, `limit` | `items[]` (`unreadCount`, `lastMessage`), `pagination` |
| `T-67` | `GET /api/chat/conversations/:id` | `:id` | `conversationStatus`, `productId`, `orderId` |
| `T-67` | `GET /api/chat/conversations/:id/messages` | `beforeMessageId?`, `page`, `limit` | `items[]` (`attachmentUrl`, `moderationStatus`, `deletedAt`) |
| `T-67` | `POST /api/chat/conversations/:id/messages` | `{ messageType, messageText?, attachmentReference? }` | `201` message or `422 CHAT_POLICY_VIOLATION` |
| `T-67` | `POST /api/chat/conversations/:id/read` | `:id` | `200 OK` |
| `T-67` | `DELETE /api/chat/conversations/:id/messages/:messageId` | `:id`, `:messageId` | `200 OK` |
| `T-68` | `POST /api/chat/conversations/:id/messages/:messageId/report` | `{ reason }` | `201`: `violationId` |
| `T-68` | `GET /api/chat/warnings/me` | `unacknowledgedOnly?`, `page`, `limit` | `items[]` (`warningLevel`, `warningMessage`) |
| `T-68` | `POST /api/chat/warnings/:warningId/acknowledge` | `:warningId` | `200`: `acknowledgedAt` |

---

## 6. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── chat.api.js
    ├── hooks/
    │   └── useChat.js
    └── features/
        └── chat/
            ├── components/
            │   ├── ConversationList.jsx
            │   ├── MessageThread.jsx
            │   ├── MessageComposer.jsx
            │   ├── PolicyWarningBanner.jsx
            │   └── ReportMessageModal.jsx
            └── pages/
                └── ModeratedChatPage.jsx
```

---

## 7. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Load `/messages` as `customer` or `seller` | Renders thread list, `unreadCount`, and active message history. |
| 2 | Enter via `/messages?productId=15` | Calls `POST /api/chat/conversations` and opens thread. |
| 3 | Send clean message | Calls `POST .../messages`, updates thread, resets composer. |
| 4 | Backend returns `422 CHAT_POLICY_VIOLATION` | Shows `PolicyWarningBanner` with warning text; message not shown as sent. |
| 5 | Acknowledge warning | Calls `POST /api/chat/warnings/:id/acknowledge` and clears banner. |
| 6 | Report counterparty message & soft-delete own message | Calls respective endpoints and updates UI. |
| 7 | `admin`, `super_admin`, or `owner` visits `/messages` | Renders `403` unauthorized state. |
| 8 | Responsive mobile vs. desktop layout (`T-101`) | Mobile switches cleanly between list and thread; keyboard accessible. |

---

## 8. Acceptance Criteria

- [ ] `/messages` accessible to authenticated `customer` and `seller` only (`T-16`).
- [ ] Displays thread list, unread badges, context links, and paginated messages with signed-URL attachments (`T-91`).
- [ ] Marks conversation read on open and supports soft-delete of own messages.
- [ ] Displays immediate `422` policy warning feedback and warning acknowledgement (`T-68`).
- [ ] Supports reporting contact-sharing attempts (`T-68`).
- [ ] All Vitest and React Testing Library tests in §7 pass.

---

## 9. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-16`, `T-67`, `T-68`, `T-91`.  
**Related tasks:** `T-31` (Product Detail), `T-55` (Customer Orders), `T-72` (Chat Violation Queue), `T-101`.

---

## 10. Out of Scope

- Admin/Super Admin violation moderation queue (`T-72`).
- Video/audio calling (not in v1.0).

---

## 11. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-71-moderated-chat-interface

git add .
git commit -m "[T-71] Implement moderated chat interface"
git push origin feature/T-71-moderated-chat-interface
```

---

## 12. Completion and Approval

**Task ID:** `T-71`  
**Task Name:** Moderated Chat Interface  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-06`, `T-07`, `T-16`, `T-67`, `T-68`, and `T-91` are implemented and test-ready.
