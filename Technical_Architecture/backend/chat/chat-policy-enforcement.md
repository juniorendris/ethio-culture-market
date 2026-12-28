# Task: Chat Policy Enforcement

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Task ID:** T-68  
**Task Name:** Chat Policy Enforcement  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/chat/chat-policy-enforcement.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-68` |
| Task Name | Chat Policy Enforcement |
| Milestone | 10 — Customer-Seller Chat and Notifications |
| Layer | Backend (Policy Engine Service + Reporting/Warning APIs) |
| Folder | `backend/src/features/chat/` |
| Primary Tables | `chat_violation_events`, `chat_policy_warnings`, `chat_messages` |
| Referenced Tables | `chat_conversations`, `chat_participants`, `notifications`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-67`, and `T-91` are implemented and test-ready (`T-69` reviews violation alerts; `T-70` delivers notifications) |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §16.3–16.5, §19.1–19.2); enum lists flagged in §3 |

---

## 2. Objective

Implement **anti-circumvention policy enforcement** for customer-seller chat so users cannot move marketplace transactions off-platform:

1. **Text normalization before matching:** Normalize NFKC Unicode, strip zero-width characters, convert Ethiopic numerals to ASCII digits, collapse spaced/dashed/dotted digits, and normalize obfuscated email/link tokens before evaluating rules.
2. **Automated detection & blocking:** Detect and block **phone numbers**, **email addresses**, **external messaging handles/links** (Telegram, WhatsApp, Viber, IMO, social handles, external URLs), and **disallowed media/attachments** before any message is delivered to the recipient (`T-67` calls `evaluateMessage(...)` synchronously).
3. **Evidence, violation, and warning persistence:** Record the blocked message as evidence (`moderation_status = 'flagged'` or `'hidden'`), create a `chat_violation_events` row, issue an immediate `chat_policy_warnings` record to the offending sender, and notify authorized Admins/Super Admins (`T-69`/`T-70`).
4. **User reporting & warning acknowledgement:** Allow conversation participants to report contact-sharing bypass attempts (`POST .../report`) and allow warned users to view and acknowledge their `chat_policy_warnings`.

**Hard prohibitions:**

- **Never** deliver a policy-violating message to the recipient or emit a `chat_message` notification for it.
- **Never** treat automated detection as a final administrative account-suspension decision (ERD §16.5 — account sanctions belong to Admin/Super Admin review in `T-69`).
- **Never** allow a non-participant to report a message in another user's conversation (`403 Forbidden`).
- **Never** delete or overwrite `chat_violation_events` or `chat_policy_warnings` history.

---

## 3. Open Decisions and Schema Gaps

| # | Topic | Source Note / Gap | Handling in `T-68` |
|---|---|---|---|
| 3.1 | **Enum lists for violations & warnings** | `db_ design.md` §16.4–16.5 do not enumerate fixed CHECK lists for `violation_type`, `severity`, `violation_status`, or `warning_level`. | Propose lowercase enums in §6 (`violation_type`: `phone_number`, `email_address`, `external_link`, `external_handle`, `disallowed_media`, `user_reported_circumvention`; `severity`: `low`, `medium`, `high`; `violation_status`: `open`, `under_review`, `resolved`, `dismissed`; `warning_level`: `notice`, `warning`, `final_warning`) for `T-03` confirmation. |
| 3.2 | **Image/OCR scanning depth** | `SRS v1.4` (`FR-25`) requires blocking disallowed media intended to move transactions off-platform; no external OCR provider is specified yet. | Enforce strict MIME/magic-byte allowlisting (`JPEG`/`PNG`/`WebP` images, `PDF` documents) via `T-91`, and provide a clean optional OCR/QR-scan adapter hook for future activation without blocking v1.0 delivery. |

---

## 4. API Endpoints & Internal Policy Gate

### 4.1 Internal Policy Gate (Consumed by `T-67`)

`chatPolicyService.evaluateAndHandleMessage(client, { conversationId, senderUserId, messageType, messageText, attachmentReference })`
- Runs **synchronously** inside `T-67`'s `POST /api/chat/conversations/:conversationId/messages` flow.
- If **clean**: returns `{ allowed: true }`. `T-67` persists the message as `approved` and notifies the recipient.
- If **violating**:
  1. Persists the blocked `chat_messages` row (`moderation_status = 'flagged'`) as immutable evidence (not visible in recipient's active feed).
  2. Inserts `chat_violation_events` (`detected_by_user_id = NULL`, `reported_user_id = senderUserId`, `violation_status = 'open'`).
  3. Calculates repeat-offense count for `senderUserId` and inserts `chat_policy_warnings` (`issued_by_user_id = NULL`).
  4. Inserts `notifications` outbox rows (`chat_warning` for offender + alert for `T-69` staff queue) and `audit_logs` (`chat.policy_violation_detected`).
  5. Commits the violation/warning transaction and returns `{ allowed: false, violation, warning }` so `T-67` responds with **`422 Unprocessable Entity`**.

### 4.2 HTTP Endpoints

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 4.1 | `POST` | `/api/chat/conversations/:conversationId/messages/:messageId/report` | Authenticated | Participant `customer` or `seller` (cannot report own message) |
| 4.2 | `GET` | `/api/chat/warnings/me` | Authenticated | `customer`, `seller` (own warnings only) |
| 4.3 | `POST` | `/api/chat/warnings/:warningId/acknowledge` | Authenticated | Warned user (`user_id === req.user.userId`) |

---

## 5. Normalization & Detection Rules

### 5.1 Text Normalization Pipeline (`textNormalizer.js`)

Before running pattern matchers, transform `messageText` into `normalizedText` (preserving original `messageText` only in the flagged evidence row):
1. Apply Unicode `NFKC` normalization and lowercase.
2. Strip zero-width & invisible formatting characters (`\u200B`, `\u200C`, `\u200D`, `\uFEFF`, `\u00AD`).
3. Map Ethiopic numerals (`፩`–`፱`, `፲`–`፺`, etc.) to ASCII digits (`1`–`9`, `10`–`90`).
4. Map common spelled-out digit words (e.g., `zero`–`nine`, `oh` in digit sequences) and obfuscated email/URL tokens (`[at]`/`(at)` → `@`, `[dot]`/`(dot)` → `.`).
5. Create a `compactDigitsText` variant by stripping spaces, dashes, dots, parentheses, and slashes between digits so `0 9 1 1 - 2 2 - 3 3 - 4 4` becomes `0911223344`.

### 5.2 Violation Detectors

| `violation_type` | Detection Rule | Default `severity` |
|---|---|---|
| `phone_number` | Matches Ethiopian mobile/landline (`+251...`, `251...`, `09...`, `07...`, `011...`) or generic international `8..15`-digit phone sequences in `compactDigitsText` | `high` |
| `email_address` | Matches standard and obfuscated `local@domain.tld` patterns in `normalizedText` | `high` |
| `external_link` | Matches `http://`, `https://`, `www.`, `t.me/`, `wa.me/`, `bit.ly/`, or domain-like external URLs | `high` |
| `external_handle` | Matches `@username` handles or explicit off-platform contact phrases (`telegram`, `whatsapp`, `viber`, `imo`, `call me`, `dm me on`) | `medium` |
| `disallowed_media` | Unsupported MIME/magic bytes, oversized file, or disallowed attachment type rejected by `T-91` metadata check | `medium` |

---

## 6. Request and Response Contracts

### 6.1 Report Contact-Sharing Attempt

**Endpoint:** `POST /api/chat/conversations/:conversationId/messages/:messageId/report`  
**Request body:** `{ "reason": "Seller asked me to call a number written in shorthand." }` (trimmed `5..500` chars).

**Backend processing:**
1. Verify caller is an active `chat_participants` member (`403` otherwise) and message belongs to `conversationId` (`404` otherwise).
2. Reject reporting own message (`400 Bad Request`).
3. Prevent duplicate open report by the same user on the same `messageId` (`409 Conflict`).
4. `INSERT` `chat_violation_events` (`violation_type = 'user_reported_circumvention'`, `severity = 'medium'`, `violation_status = 'open'`, `reported_user_id = message.sender_user_id`, `detected_by_user_id = req.user.userId`, `moderation_notes = reason`).
5. Enqueue staff alert notification (`T-69` / `T-70`) and `audit_logs` (`chat.message_reported`).

**Success response — `201 Created`:**
```json
{
  "success": true,
  "message": "Message reported for moderation review.",
  "data": {
    "violationId": 42,
    "conversationId": 88,
    "messageId": 305,
    "violationStatus": "open",
    "createdAt": "2026-01-08T10:15:00Z"
  }
}
```

### 6.2 List & Acknowledge Own Warnings

- **`GET /api/chat/warnings/me`** (`page`, `limit`, `unacknowledgedOnly`): returns `{ items: [{ warningId, conversationId, warningLevel, warningMessage, acknowledgedAt, createdAt }], pagination }`.
- **`POST /api/chat/warnings/:warningId/acknowledge`**: verifies `warning.user_id === req.user.userId` (`403` otherwise), sets `acknowledged_at = COALESCE(acknowledged_at, NOW())` (`200 OK`).

### 6.3 Blocked Message Response (Returned via `T-67` `POST .../messages`)

**Status:** `422 Unprocessable Entity`
```json
{
  "success": false,
  "code": "CHAT_POLICY_VIOLATION",
  "message": "Sharing phone numbers, email addresses, or external contact links is not permitted.",
  "data": {
    "violationType": "phone_number",
    "warningId": 19,
    "warningLevel": "warning",
    "warningMessage": "Your message was blocked. All communication and payments must stay on the platform."
  }
}
```

---

## 7. Security and Database Requirements

- **Tables:** `chat_messages` (§16.3), `chat_violation_events` (§16.4), `chat_policy_warnings` (§16.5), `notifications` (§19.2), `audit_logs` (§19.1).
- **Index (ERD §26):** `chat_violation_events (violation_status)`.
- **No automated final ban:** `T-68` never suspends `users.account_status` automatically; only `T-69` authorized staff may apply account actions.

---

## 8. Backend File Structure

```text
backend/src/features/chat/
├── controllers/
│   └── chatPolicy.controller.js
├── routes/
│   └── chatPolicy.routes.js
├── services/
│   └── chatPolicy.service.js          # Normalization, detection, violation & warning creation
├── models/
│   ├── chatViolation.model.js
│   └── chatWarning.model.js
├── validators/
│   └── chatPolicy.validation.js
└── utils/
    └── textNormalizer.js              # NFKC, zero-width strip, Ethiopic numerals, digit compaction
```

---

## 9. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Phone number (`0911223344`, `+251911223344`, spaced `0 9 1 1 2 2 3 3 4 4`, Ethiopic numerals `09፩፩223344`) | Blocked (`422`); `chat_violation_events` (`phone_number`) + `chat_policy_warnings` created; recipient not notified. |
| 2 | Email (`test@gmail.com` and obfuscated `test [at] gmail [dot] com`) | Blocked (`422`, `email_address`). |
| 3 | External link/handle (`https://t.me/shop`, `@myshop`, `whatsapp me`) | Blocked (`422`, `external_link` / `external_handle`). |
| 4 | Zero-width character obfuscation inside phone/link | Stripped and blocked (`422`). |
| 5 | Clean product inquiry (`"Is size M available for ETB 1200?"`) | Allowed (`201`); zero violation rows. |
| 6 | Participant reports suspicious message (`POST .../report`) | `201 Created`; `user_reported_circumvention` logged. |
| 7 | Non-participant reports or acknowledges another user's warning | `403 Forbidden`. |
| 8 | Acknowledge own warning (`POST .../acknowledge`) | `200 OK`; `acknowledged_at` set idempotently. |

---

## 10. Acceptance Criteria

- [ ] Text normalization handles NFKC, zero-width characters, Ethiopic numerals, spaced digits, and obfuscated email/link tokens.
- [ ] Phone numbers, emails, external links/handles, and disallowed media are blocked synchronously in `T-67` with `422 CHAT_POLICY_VIOLATION`.
- [ ] Blocked attempts persist `chat_messages` (`flagged`), `chat_violation_events`, `chat_policy_warnings`, and `notifications` without notifying the recipient.
- [ ] Participants can report bypass attempts and acknowledge their own warnings.
- [ ] Automated detection never suspends user accounts directly (`T-69` owns moderation decisions).
- [ ] All Vitest and Supertest tests in §9 pass.

---

## 11. Dependencies

**Previous tasks:** `T-01`–`T-04`, `T-13`, `T-67`, `T-91`.  
**Related / consuming tasks:** `T-69` (Chat Violation Alerts), `T-70` (Notification Service), `T-71` (Moderated Chat Interface), `T-72` (Chat Violation Queue).

---

## 12. Out of Scope

- Conversation CRUD & message listing (`T-67`).
- Admin/Super Admin violation queue & account restriction actions (`T-69`).
- Frontend chat UI (`T-71`) and Admin queue UI (`T-72`).

---

## 13. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-68-chat-policy-enforcement

git add .
git commit -m "[T-68] Implement chat policy enforcement"
git push origin feature/T-68-chat-policy-enforcement
```

---

## 14. Completion and Approval

**Task ID:** `T-68`  
**Task Name:** Chat Policy Enforcement  
**Milestone:** 10 — Customer-Seller Chat and Notifications  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-13`, `T-67`, and `T-91` are implemented and test-ready.
