# Seller Profile and Verification Page — T-22

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 3 — Seller Registration and Verification  
**Task ID:** T-22  
**Task Name:** Seller Profile and Verification Page  
**Version:** 1.0  
**Status:** Finalized planning specification — ready for implementation after T-06/T-07/T-16 and the T-17/T-18 backend contracts; no implementation, no migrations  
**Reference:** `/Technical_Architecture/frontend/seller/seller-profile-verification.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Purpose

T-22 implements the authenticated seller pages:

- `/seller/profile` — view and edit allowed shop profile details.
- `/seller/verification` — view the seller's dossier status and documents, and perform the T-18 post-registration upload/register/submit flow.

It must:

- Use the T-17 profile contract for shop details.
- Use the T-18 dossier contract for verification status, documents, upload sessions, registration, submission, and private document access.
- Display dossier-level status only: `unsubmitted`, `submitted`, `under_review`, `approved`, `rejected`.
- Not expose or use a profile-level verification status, document-level status, reviewer fields, or rejection notes in a way that leaks confidential review data.
- Not decide verification, approve/reject dossiers, or enforce publishing. T-19 and T-20 remain backend-owned.

T-22 does not implement backend endpoints, document storage, moderation, publishing, or notifications.

---

## 2. Approved decisions and scope boundaries

- Profile editing is limited to the T-17 allowed fields: `shopName`, `shopDescription`, and `shopLogo` (as a protected object-storage reference). `sellerType` and `payoutStatus` are read-only/display-only.
- The profile response has no verification-status field. Verification status comes only from `seller_verification_submissions.status` via T-18.
- T-18 owns document upload, session creation, metadata registration, submission, and private access. T-22 only provides the UI and calls those endpoints.
- Documents are evidence and carry no status/review fields. T-22 must not render or send document status/reviewer fields.
- T-19 is the only task that sets `under_review`, `approved`, or `rejected`. T-22 must not call any decision endpoint or alter status.
- T-20 is the only publishing gate; T-22 must not grant publishing eligibility or activate products/videos.
- The minimal document requirements are: individual → National ID (`national_id`); business → Business registration document (`business_registration`). Additional types may exist only via approved policy. T-22 must not claim legal sufficiency.
- Frontend validation/guards are UX only; backend authentication/authorization remain authoritative.

### Out of scope for this task

- Backend profile/dossier endpoints (T-17/T-18).
- Document upload/storage implementation, upload sessions, or private URL generation (T-18/T-91).
- Dossier review/final decisions (T-19).
- Publishing enforcement (T-20) and product/video CRUD (T-24/T-25/T-33–T-35).
- Customer/admin/owner pages, notifications, audit storage, or monitoring (T-70/T-89/T-92).
- Login/logout/session implementation (T-15/T-16).

---

## 3. Routes, actors, and access

- `/seller/profile`: authenticated seller only.
- `/seller/verification`: authenticated seller only.
- Access is controlled by backend role/ownership checks. Frontend route guards are UX only and must not be treated as authorization.
- If the user is not authenticated or not a seller, follow T-15/T-16 redirects to login or an appropriate error; do not render seller data.
- If the seller has no dossier yet, T-22 should show an empty/unsubmitted state and allow creating the first submission through T-18.
- After T-19 approves/rejects, T-22 refetches and reflects the new dossier status. T-22 does not poll aggressively; use explicit refetch after actions and on focus/visibility if the project convention requires it.

---

## 4. Dependencies

| Task | Dependency |
|---|---|
| T-06 | Frontend foundation, routing, environment, and library setup |
| T-07 | Shared layouts, form controls, feedback components, and styling |
| T-16 | Auth state, session/401 handling, and protected-route behavior |
| T-17 | Seller profile backend contract (`GET`/`PATCH /api/sellers/me/profile`) |
| T-18 | Seller verification dossier backend contract (status, documents, upload sessions, submit, private URL) |
| T-09 | Seller registration context (initial pending state; no dossier at registration) |
| T-19 | Dossier review/final decisions (read-only for T-22) |
| T-20 | Publishing gate (read-only for T-22) |
| T-04 | Centralized error/status conventions |

T-22 can use approved contracts/mocks for UI development, but final integration requires T-17/T-18 and T-16.

---

## 5. Profile page (`/seller/profile`)

### 5.1 Requirements

- Fetch the seller profile on load and display:
  - `sellerId` (internal; may be hidden),
  - `sellerType` (read-only: Individual/Business),
  - `shopName`,
  - `shopDescription`,
  - `shopLogo` (protected reference; display if available),
  - `payoutStatus` (read-only display; not a verification status).
- Allow editing only `shopName`, `shopDescription`, and `shopLogo`.
- Do not allow editing `sellerType`, `payoutStatus`, `userId`, `sellerId`, `role`, account status, or any verification/status field.
- On submit, send a partial update with only the changed allowed fields.
- After successful update, show a success message and refetch/update local state.
- Validate:
  - `shopName` required, trimmed, at most 150 Unicode code points.
  - `shopDescription` optional string; keep within the approved backend text limit.
  - `shopLogo` optional; must be a protected object-storage reference, not a public `http://`/`https://` URL. If the project has no approved logo upload flow, T-22 must either hide logo editing or clearly state that obtaining/uploading the logo requires a separate approved storage task. T-22 must not implement direct file upload.
- Handle `400` field errors, `403` (not a seller/not authorized), `404` (profile missing), `409` if the owning task defines a conflict, `429`, and `500`; never `422`.
- Preserve valid input on validation failure; clear nothing unnecessarily; do not expose raw backend details.
- Loading/empty/error/success states; responsive; accessible labels/errors; disable submit while pending.

### 5.2 Profile API contract

`GET /api/sellers/me/profile` — authenticated seller.

Response `200` (illustrative):

```json
{
  "success": true,
  "message": "Seller profile retrieved successfully.",
  "data": {
    "sellerId": 42,
    "sellerType": "individual",
    "shopName": "Meron Handmade",
    "shopDescription": "Traditional handmade marketplace items",
    "shopLogo": "sellers/42/logo.png",
    "payoutStatus": "pending_setup"
  }
}
```

`PATCH /api/sellers/me/profile` — authenticated seller; partial update.

Request example:

```json
{
  "shopName": "Meron Cultural Crafts",
  "shopDescription": "Handcrafted Ethiopian gifts"
}
```

Response `200` (illustrative):

```json
{
  "success": true,
  "message": "Seller profile updated successfully.",
  "data": {
    "sellerId": 42,
    "sellerType": "individual",
    "shopName": "Meron Cultural Crafts",
    "shopDescription": "Handcrafted Ethiopian gifts",
    "shopLogo": "sellers/42/logo.png",
    "payoutStatus": "pending_setup"
  }
}
```

Rules:

- Do not send `sellerType`, `payoutStatus`, `userId`, `sellerId`, `role`, account status, or any verification/status field.
- Do not send file binaries for `shopLogo`; send only a protected reference if a valid one is available.
- The backend remains authoritative for ownership, validation, and normalization.

---

## 6. Verification page (`/seller/verification`)

### 6.1 Requirements

Fetch the dossier on load and display:

- Dossier status (`unsubmitted`, `submitted`, `under_review`, `approved`, `rejected`).
- Latest submission information: submission ID, submitted/decided timestamps when present, and document count.
- Document list: document type, uploaded timestamp, and protected/private preview action where allowed.
- A clear next action based on status:
  - `unsubmitted`: create a submission if needed; upload/register required documents; submit.
  - `submitted`/`under_review`: read-only; show “submitted / under review”; no uploads or resubmit.
  - `approved`: approved; no further T-18 action; do not imply publishing is automatically enabled (T-20 still gates).
  - `rejected`: show rejected state; offer reapplication only when the backend permits it (T-18 eligibility). Do not decide eligibility client-side.
- Do not display document-level status/reviewer fields, reviewer identity, or rejection notes from the dossier unless an approved, safe reviewer-facing policy explicitly allows it. For the seller view, show only a generic rejected state and any seller-safe reason the backend explicitly provides.
- Documents must not be rendered as public URLs. Private previews use the T-18 short-lived private URL endpoint and are not persisted/logged.

### 6.2 Verification API flows

All endpoints require an authenticated seller session.

**Get dossier — `GET /api/sellers/me/verification`**

Response `200` (illustrative):

```json
{
  "success": true,
  "message": "Seller verification dossier retrieved.",
  "data": {
    "sellerId": 42,
    "dossierStatus": "unsubmitted",
    "submission": {
      "submissionId": 501,
      "status": "unsubmitted",
      "submittedAt": null,
      "decidedAt": null,
      "decidedByUserId": null,
      "decisionNotes": null,
      "documents": []
    }
  }
}
```

If no submission exists, the backend may return an empty/unsubmitted state; T-22 must handle both an explicit unsubmitted submission and no submission by offering “Start verification.”

**Create submission — `POST /api/sellers/me/verification/submissions`**

Request: empty body or optional `previousSubmissionId` for reapplication. T-22 should let the backend enforce eligibility; do not send an arbitrary previous ID unless the UI is on a rejected state and the approved flow requires it.

Response `201` (illustrative):

```json
{
  "success": true,
  "message": "Dossier submission created.",
  "data": {
    "submissionId": 502,
    "status": "unsubmitted",
    "supersedesSubmissionId": null
  }
}
```

On `409` (active submission exists or reapplication not eligible), show a safe message and refetch the dossier.

**Create upload session — `POST /api/sellers/me/verification/upload-sessions`**

Request:

```json
{
  "submissionId": 502,
  "documentType": "national_id"
}
```

Response `201` (illustrative):

```json
{
  "success": true,
  "message": "Upload session created.",
  "data": {
    "uploadSessionId": 9001,
    "documentType": "national_id",
    "uploadUrl": "https://short-lived-signed-upload-url",
    "expiresAt": "2026-12-21T10:15:00.000Z",
    "method": "PUT"
  }
}
```

- Use the returned `uploadUrl` and method to upload the file directly to T-91 storage.
- The upload URL is short-lived, single-use-capable, never permanent, and must not be logged or persisted.
- For business sellers, use `business_registration` instead of `national_id`; use only the approved catalog for the seller's classification.

**Register document — `POST /api/sellers/me/verification/documents`**

After the direct upload succeeds:

```json
{
  "submissionId": 502,
  "documentType": "national_id",
  "documentReference": "sellers/42/verification/national_id.png",
  "uploadSessionId": 9001
}
```

Response `201` (illustrative):

```json
{
  "success": true,
  "message": "Document registered.",
  "data": {
    "documentId": 7001,
    "submissionId": 502,
    "documentType": "national_id",
    "documentReference": "sellers/42/verification/national_id.png",
    "uploadedAt": "2026-12-21T10:10:00.000Z"
  }
}
```

- `documentReference` must be the protected reference returned/derived from the upload, not a public URL.
- Each upload session is single-use; a failed/consumed/expired session must not be reused. T-22 should create a new session when needed.
- Register only after the direct upload succeeds; handle `409` (expired/consumed session or submission not draft) by creating a new session/refetching.

**Submit dossier — `POST /api/sellers/me/verification/submissions/:submissionId/submit`**

No body. Response `200` (illustrative):

```json
{
  "success": true,
  "message": "Dossier submitted.",
  "data": {
    "submissionId": 502,
    "status": "submitted",
    "submittedAt": "2026-12-21T10:20:00.000Z",
    "documentCount": 1
  }
}
```

Only submit when all required document types for the seller classification are registered. If the backend returns `409` for missing documents, show a safe message and refetch.

**Private document access — `GET /api/sellers/me/verification/documents/:documentId/private-url`**

Response `200` (illustrative):

```json
{
  "success": true,
  "message": "Private document access issued.",
  "data": {
    "documentId": 7001,
    "documentType": "national_id",
    "expiresAt": "2026-12-21T10:25:00.000Z",
    "url": "https://short-lived-signed-read-url"
  }
}
```

- Use the URL briefly to preview/fetch; do not persist, log, or cache it beyond the current view.
- Non-owners/reviewers without permission receive `403`; missing documents `404`.

### 6.3 Status and action matrix

| Dossier status | Upload/register | Submit | Reapply | Notes |
|---|---|---|---|---|
| No submission / `unsubmitted` | Yes | Yes, when required docs present | N/A (initial) | Create submission if needed |
| `submitted` | No | No | No | Read-only; awaiting review |
| `under_review` | No | No | No | Read-only; T-19 decision pending |
| `approved` | No | No | No | Terminal for this submission; T-20 still gates publishing |
| `rejected` | No | No | Yes, if backend eligibility allows | New submission via T-18; preserve history |

T-22 must not allow uploading, registering, or submitting in any state other than the allowed `unsubmitted` row, and must not allow reapplication unless the backend accepts it.

---

## 7. Error handling and states

Use T-04 conventions. T-22 must never return or expect `422`.

| Status | Typical cause | T-22 behavior |
|---|---|---|
| `400` | Invalid input/reference/document type | Show field/action error; preserve safe input |
| `401` | Missing/expired session | Follow T-16 refresh/logout/redirect behavior |
| `403` | Not a seller, not owner, or not allowed | Show generic access denied; do not retry blindly |
| `404` | Profile/submission/document not found | Show not-found/empty state; refetch if appropriate |
| `409` | Wrong dossier state, duplicate active submission, expired/consumed upload session, already submitted | Show safe state message; refetch; do not retry the same mutation blindly |
| `429` | Rate limit | Show generic retry-after guidance; do not tight-loop |
| `500` / network | Unexpected/connectivity | Show generic error; allow safe retry; log without secrets |

- Never include document binaries, signed URLs, upload credentials, tokens, passwords, or raw backend/SQL details in UI text or logs.
- On `409`/state changes, refetch the dossier/profile rather than assuming success.
- Distinguish “no submission yet,” “unsubmitted draft,” “submitted/under review,” “approved,” and “rejected” in the UI.
- Provide accessible loading, empty, error, and success states.

---

## 8. Security and privacy requirements

- Backend authentication/authorization remain authoritative; frontend route guards are not authorization.
- Do not store tokens, refresh tokens, passwords, OTPs, or reset tokens in `localStorage`/`sessionStorage` or logs. Follow T-16 (memory access token; httpOnly refresh cookie).
- Do not persist signed upload/read URLs, upload credentials, or document references that could act as capabilities beyond the current view.
- Upload files directly to the T-91-provided short-lived URL; do not send file binaries through the T-18 JSON registration endpoint.
- Do not render public document URLs; use private access only.
- Do not collect or display more verification data than the seller needs; avoid reviewer identity/notes unless explicitly approved.
- No secrets/API keys in frontend environment variables; use HTTPS.
- Prevent duplicate submissions/upload sessions while pending; disable actions during requests.
- Do not auto-approve, auto-submit, or auto-publish; all transitions require explicit user action and backend validation.

---

## 9. Tests and acceptance criteria

Use frontend component/integration tests with mocked T-17/T-18 responses (approved mock/MSW approach). No staging/production calls.

Required tests:

- Profile page loads and displays allowed fields; `sellerType`/`payoutStatus` are read-only; no verification-status field is rendered.
- Profile PATCH sends only allowed changed fields and never sends `sellerType`, `payoutStatus`, identity, role, status, or verification fields.
- Profile validation enforces shop name length/description limits and rejects public logo URLs; invalid submit is blocked.
- Verification page handles no submission, unsubmitted, submitted, under_review, approved, and rejected states with correct actions.
- Upload flow creates a submission if needed, creates an upload session, uploads directly, registers the document, and submits only when required docs are present.
- Upload session URL is used once/not logged/not persisted; expired/consumed session triggers a safe recovery/new session.
- Private document access uses a short-lived URL and does not persist/log it.
- `409` state conflicts show safe messages and refetch; `401` follows T-16; `403`/`404` show appropriate states.
- No `422`; T-04 error shape used.
- No document-level status/reviewer fields or profile verification status are rendered or sent.
- No auto-approve/auto-submit/auto-publish; actions require user confirmation where appropriate.
- Responsive/accessibility checks pass; forms/actions are keyboard/screen-reader usable.
- Acceptance:
  - [ ] `/seller/profile` and `/seller/verification` are implemented and seller-protected.
  - [ ] Profile edits only T-17 allowed fields.
  - [ ] Verification displays dossier-level status and documents only.
  - [ ] T-18 upload/register/submit/private-access flows work per contract.
  - [ ] State/action matrix is enforced; invalid actions are blocked.
  - [ ] Errors are handled safely and accessibly.
  - [ ] No tokens/secrets/URLs/binary data are persisted or logged inappropriately.
  - [ ] Frontend tests pass.

---

## 10. Explicit out-of-scope responsibilities

T-22 must not implement:

- T-17/T-18 backend endpoints, database, or storage.
- Document upload/session/private URL generation (T-18/T-91).
- Dossier review/final decisions (T-19).
- Publishing enforcement or product/video operations (T-20/T-24/T-25/T-33–T-36).
- Login/logout/session/refresh (T-15/T-16).
- Account verification codes, password recovery/reset (T-11/T-12).
- Customer/admin/owner pages, notifications, audit storage, or monitoring (T-70/T-89/T-92).
- Logo file upload if no approved media/storage task provides it; T-22 can only accept a protected reference when one is available.

---

## 11. Completion status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-06/T-07/T-16 are test-ready and the T-17/T-18 backend contracts are available.  
**Database changes:** None created or executed.  
**Migration/status:** No migration or seed has been run. T-22 is frontend-only and must not create verification records, submissions, or profile status changes.