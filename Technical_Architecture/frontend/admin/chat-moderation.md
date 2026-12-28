# Task: Chat Violation Queue

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Task ID:** T-72  
**Task Name:** Chat Violation Queue  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/admin/chat-moderation.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-72` |
| Task Name | Chat Violation Queue |
| Milestone | 10 — Customer-Seller Chat and Notifications |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/admin/chatModeration/` |
| Route | `/admin/chat-violations` |
| Backend APIs | `T-69` (`GET /api/admin/chat-violations`, `GET /api/admin/chat-violations/:violationId`, `POST /api/admin/chat-violations/:violationId/review`, `POST /api/admin/chat-violations/:violationId/resolve`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, and `T-69` are implemented and test-ready |

---

## 2. Objective

Build the permission-gated **Chat Violation Queue** at **`/admin/chat-violations`** so authorized staff can review anti-circumvention alerts and apply audited moderation actions:

1. **Permission-gated queue (`ViolationsQueueTable`):** Filterable, paginated list of `chat_violation_events` (`GET /api/admin/chat-violations`) accessible to `admin` with `view_chat_reports` or `moderate_chat`, `super_admin`, and read-only `owner`.
2. **Investigation drawer (`ViolationDetailDrawer`):** Displays flagged message, surrounding context window (up to 5 before/after messages), reported user summary (`role`, `accountStatus`, `priorViolationsCount`, `priorWarningsCount`), and linked warnings (`GET /api/admin/chat-violations/:violationId`).
3. **Audited moderation controls (`ViolationResolveModal`):**
   - Available **only** to `admin` with `moderate_chat` and `super_admin`.
   - Strictly **hidden/disabled** for `owner` (read-only governance view) and `admin` with `view_chat_reports` only.
   - Supports `Start Review` (`POST .../review`) and `Resolve` / `Dismiss` (`POST .../resolve`) with `messageAction`, `conversationAction`, optional `issueWarning`, and `customer`/`seller` `accountAction` (`restrict_user` / `suspend_user` with confirmation prompt noting immediate session revocation).

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/admin/chat-violations` | `ChatViolationsPage.jsx` | `admin` (`view_chat_reports` or `moderate_chat`), `super_admin`, read-only `owner` | Review chat violation alerts and apply audited moderation actions |

Unauthenticated visitors redirect to `/admin/login` (`T-15`/`T-16`). `customer`, `seller`, and unpermitted `admin` see the `T-07` unauthorized state.

---

## 4. Page Behavior

1. Sync `page` (`1`), `limit` (`20`, max `100`), `violationStatus`, `violationType`, `severity`, `reportedUserId`, `conversationId`, `from`, and `to` with URL query params.
2. Fetch `GET /api/admin/chat-violations` via TanStack Query.
3. On row click, fetch `GET /api/admin/chat-violations/:violationId` and display the context window with the flagged message highlighted.
4. Show **Start Review** (`open` state) and **Resolve / Dismiss** (`open` or `under_review`) **only** when the user has `moderate_chat` or `super_admin` role.
5. In the Resolve form:
   - If `decision === "dismissed"`, automatically disable/clear `issueWarning` and `accountAction` (matching `T-69` validation).
   - If `accountAction` is `restrict_user` or `suspend_user`, display a clear confirmation warning: *"This will immediately revoke the user's active sessions and record an audit log entry."*
   - Disable submit during mutation and invalidate `chatViolationsQueue` and `chatViolationDetail` on `200 OK`.

---

## 5. API Integration Summary

| Task | Method & Path | Payload / Params | Key Response (`data`) |
|---|---|---|---|
| `T-69` | `GET /api/admin/chat-violations` | `violationStatus?`, `violationType?`, `severity?`, `reportedUserId?`, `conversationId?`, `from?`, `to?`, `page`, `limit` | `items[]`, `pagination` |
| `T-69` | `GET /api/admin/chat-violations/:violationId` | `:violationId` | Violation detail, `reportedUser`, `contextMessages[]`, `warnings[]` |
| `T-69` | `POST /api/admin/chat-violations/:violationId/review` | No body | `200 OK` |
| `T-69` | `POST /api/admin/chat-violations/:violationId/resolve` | `{ decision, moderationNotes, messageAction?, conversationAction?, issueWarning?, accountAction? }` | `200 OK` |

---

## 6. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── adminChatModeration.api.js
    ├── hooks/
    │   └── useAdminChatModeration.js
    └── features/
        └── admin/
            └── chatModeration/
                ├── components/
                │   ├── ViolationsFilterBar.jsx
                │   ├── ViolationsQueueTable.jsx
                │   ├── ViolationDetailDrawer.jsx
                │   └── ViolationResolveModal.jsx
                └── pages/
                    └── ChatViolationsPage.jsx
```

---

## 7. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Queue renders with filters for `admin` (`view_chat_reports`), `super_admin`, `owner` | `200 OK`; renders table/cards. |
| 2 | `owner` or `view_chat_reports`-only `admin` opens detail drawer | Read-only view; **zero** write/resolve buttons rendered. |
| 3 | `admin` (`moderate_chat`) or `super_admin` resolves with `hide` + warning + `suspend_user` | Calls `POST .../resolve` and updates queue status. |
| 4 | Selecting `decision = "dismissed"` disables warning & account-action fields | Matches `T-69` validation. |
| 5 | `customer`, `seller`, or unpermitted `admin` | `403` unauthorized state. |
| 6 | Responsive & keyboard accessibility (`T-101`) | Accessible drawer, modal focus trap, mobile cards. |

---

## 8. Acceptance Criteria

- [ ] `/admin/chat-violations` enforces `view_chat_reports`/`moderate_chat`, `super_admin`, and read-only `owner` (`T-16`).
- [ ] Displays filterable queue, flagged message context window, and prior violation/warning counts.
- [ ] Write controls (`review`, `resolve`) are hidden for `owner` and read-only admins.
- [ ] Account sanction actions require explicit confirmation and reflect immediate session revocation.
- [ ] All Vitest and React Testing Library tests in §7 pass.

---

## 9. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-16`, `T-69`.  
**Related tasks:** `T-71` (Moderated Chat Interface), `T-83`/`T-84`/`T-85` (Dashboards), `T-93` (Audit Log Viewer), `T-101`.

---

## 10. Out of Scope

- Customer-seller chat messaging (`/messages`, `T-71`).
- Managing `admin` / `super_admin` / `owner` accounts (`T-86`).

---

## 11. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-72-chat-violation-queue

git add .
git commit -m "[T-72] Implement admin chat violation queue"
git push origin feature/T-72-chat-violation-queue
```

---

## 12. Completion and Approval

**Task ID:** `T-72`  
**Task Name:** Chat Violation Queue  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-06`, `T-07`, `T-16`, and `T-69` are implemented and test-ready.
