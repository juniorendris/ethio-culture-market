# Seller Verification Dossier — T-18

**Project:** Ethiopian Cultural Marketplace
**Milestone:** 3 — Seller Registration and Verification
**Task ID:** T-18
**Task Name:** Seller Verification Dossier
**Version:** 2.0
**Status:** Updated per six approved Owner decisions (documentation/architecture alignment only — no implementation, no migrations)
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Purpose and scope

T-18 implements post-registration seller identity-document and verification-dossier management.

It must support:

- PostgreSQL-managed, single-use upload sessions (Decision 3).
- Secure file upload through the approved T-91 storage mechanism.
- Document metadata registration bound to an upload session and a dossier submission.
- Dossier submission and a single dossier-level status (Decision 5).
- Reapplication as a new submission that preserves all prior history (Decision 4).
- Private, short-lived document access for the owning seller and authorized reviewers.

T-18 creates and tracks dossier evidence only. T-19 performs review and final
status decisions. T-18 must not let the seller approve its own dossier or
publish active products (T-20).

### Approved decisions applied in this version

1. **Upload timing:** Documents are uploaded **after** seller registration.
   T-09 creates the seller account and seller profile only; T-09 must not accept
   `verificationDocuments` and must not create `seller_verification_records`.
   T-18 owns post-registration upload, registration, and submission.
2. **Initial document requirements (minimal):**
   - Individual seller: National ID.
   - Business seller: Business registration document.
   Additional document requirements may be introduced later through approved
   policy. T-18 must not claim these documents are legally sufficient without
   the required Owner/legal approval.
3. **Upload-session storage:** Option A — PostgreSQL-managed upload sessions.
4. **Reapplication history:** Option B — a separate dossier submission model
   (each application attempt has its own submission record).
5. **Dossier-level status only:** one verification status for the entire dossier
   submission. Documents are evidence attached to a dossier and do not receive
   independent approval decisions.
6. **Status ownership:** T-18 creates/manages/submits; T-19 reviews and sets
   `under_review`, `approved`, or `rejected` and records reviewer identity,
   decision notes, and timestamps; T-20 only checks approved status before
   publishing and never changes verification status.

### Out of scope for this documentation task

No application code, migrations, seeds, or storage integration are produced by
this document. Database changes described here are proposals requiring T-02
migrations and T-03 constraint work; they are not applied.

---

## 2. Actors and permissions

| Actor | Permission on T-18 |
|---|---|
| Seller (owner) | Create upload sessions, upload via T-91, register documents, create submissions, submit dossier, access own documents privately. |
| Admin / Super Admin (authorized reviewer) | View own/assigned dossiers and documents for review; report access audited. May be granted by T-13 permission. |
| Owner | Read-only operational view of dossiers (per ERD/SRS); no T-18 writes. |
| Customer | No access to seller dossiers. |

Authorization is backend-enforced via T-13. Frontend route guards never replace
it. Seller identity is derived from the authenticated user (`req.user.id` →
`seller_profiles.user_id`), never from a client-supplied seller ID.

Dossier status ownership (Decision 6):

| Transition | Owner |
|---|---|
| Create submission (`unsubmitted`) | T-18 |
| Submit (`submitted`) | T-18 |
| Review start (`under_review`) | T-19 |
| Final (`approved` / `rejected`) | T-19 |
| Publish gate check | T-20 (read-only) |

T-18 must not set `under_review`, `approved`, or `rejected`, and must not write
reviewer-owned fields.

---

## 3. Prerequisites and dependencies

- T-01: shared PostgreSQL pool, configuration, logging, test infrastructure.
- T-02: migrations for new/changed tables (see §18).
- T-03: constraints, indexes, and seed alignment (see §18).
- T-04: validation, JSON response/error conventions, status codes (no 422).
- T-09: creates seller account + seller profile only; **no** documents, no
  verification records.
- T-10: authentication and session identity.
- T-13: role/permission authorization.
- T-17: seller profile ownership and immutable identity.
- T-19: review and final status decisions (downstream consumer of T-18 output).
- T-20: publish gating using approved verification status (read-only).
- T-91: secure/private storage mechanism and signed upload/read capabilities.

Pending Owner/T-91 approvals (not assumed): storage provider, MIME allowlist,
max file size, scanning, retention, deletion, and signed-URL/read-URL lifetime.

---

## 4. Frontend-to-backend execution flow

Established chain for every endpoint:

`Frontend page → React component → Hook → API function → shared Axios instance
→ Express route → authenticate (T-10/T-13) → authorize (T-13) → validation
middleware → controller → service → repository → PostgreSQL (transaction/locks
where required) → response → frontend handling`

General rules:

- `authenticate` verifies the JWT and loads the current user/role/account status
  from the database; `authorize` enforces seller role and any required permission.
- Validation runs before database/provider side effects and before acquiring a
  transaction client where possible.
- All SQL is parameterized; the T-01 shared pool is used; no additional pools.
- T-18 must not receive file binaries; uploads use T-91 direct/signed mechanics.

### 4.1 Get current dossier — `GET /api/sellers/me/verification`

- Frontend sends: nothing but `Authorization: Bearer <access-token>`.
- Middleware order: authenticate → authorize(seller) → (no validation) →
  controller.
- Controller: `getMyVerification`.
- Service: resolve seller from `req.user.id`; load the seller's latest
  submission (any status) with its documents; return dossier summary. If no
  submission exists, return empty `documents` and a derived
  `dossierStatus: "unsubmitted"` (no fabricated data). Never read or write a
  profile status column.
- Repository: `SELECT` submission(s) and `LEFT JOIN` documents; bind
  `seller_id` from the resolved seller.
- Transaction: none (read-only).
- Response `200`: `{success:true, message, data:{sellerId, dossierStatus,
  submission:{submissionId, status, submittedAt, decidedAt, decidedByUserId,
  decisionNotes, documents:[...]}}}` or `data.documents: []` when none.
  `dossierStatus` is derived from `submission.status`, never from a profile
  column.
- Frontend: renders status badge and document list; empty state when no
  submission; never invents document data.

### 4.2 Create a dossier submission — `POST /api/sellers/me/verification/submissions`

- Frontend sends: `{ Authorization: Bearer ... }` and optional
  `{ previousSubmissionId }` (only for reapplication; otherwise omitted).
- Middleware: authenticate → authorize(seller) → validate (body optional/
  `previousSubmissionId` string if present) → controller.
- Controller: `createSubmission`.
- Service: resolve seller; if `previousSubmissionId` provided, verify it belongs
  to the seller, is the latest submission, is `rejected`, and reapplication is
  eligible. If omitted, allow creation only when there is no prior submission
  (initial) or the latest submission is `rejected` and eligibility passes;
  otherwise return `409`. In every case create a new submission with status
  `unsubmitted`, linking `supersedes_submission_id` when reapplication. Do not
  modify prior submissions or allow a second unsubmitted draft alongside a
  terminal or active submission.
- Repository: `INSERT INTO seller_verification_submissions (...)`; optionally
  lock the seller's active submission to prevent concurrent creation.
- Transaction: single insert; serialize concurrent creation (see §11).
- Response `201`: `{success:true, message, data:{submissionId, status:"unsubmitted",
  supersedesSubmissionId}}`.
- Frontend: starts a new draft; enables upload/registration for that
  `submissionId`.
- Errors: 401/403/409 (active submission exists, latest is not rejected, or
  reapplication is not eligible)/404 (previousSubmissionId not found/not owned)/500.

### 4.3 Create upload session — `POST /api/sellers/me/verification/upload-sessions`

- Frontend sends: `{ submissionId, documentType }` + token.
- Middleware: authenticate → authorize(seller) → validate (`submissionId`
  exists, belongs to seller's unsubmitted submission; `documentType` in approved
  catalog) → controller.
- Controller: `createUploadSession`.
- Service: verify submission belongs to seller and is `unsubmitted`; verify
  document type allowed for the seller classification (individual → `national_id`;
  business → `business_registration`); call the T-91 storage adapter to obtain a
  short-lived signed upload capability; persist a
  `seller_verification_upload_sessions` row (seller, document type, expiry,
  un-consumed); return the session ID and the short-lived upload URL.
- Repository: `INSERT INTO seller_verification_upload_sessions (...)`; select the
  submission for ownership.
- Transaction: insert session (single statement). The signed upload URL is
  generated by T-91 and is **not** stored in PostgreSQL.
- Response `201` (or `200`): `{success:true, message, data:{uploadSessionId,
  documentType, uploadUrl, expiresAt, method:"PUT" or per T-91}}`.
- The `uploadUrl` is a short-lived, provider-signed capability, not a permanent
  credential; it is returned once and never logged. If T-91 returns a different
  upload contract, map it here without changing the DB schema.
- Frontend: uses `uploadUrl` to upload the file directly to storage, then calls
  document registration with `uploadSessionId`.
- Errors: 400 (invalid documentType)/401/403 (not owner or submission not
  unsubmitted)/404 (submission not found)/409 (submission not draft)/500 (storage
  unavailable).

### 4.4 Register document metadata — `POST /api/sellers/me/verification/documents`

- Frontend sends: `{ submissionId, documentType, documentReference,
  uploadSessionId }` + token (no file binary).
- Middleware: authenticate → authorize(seller) → validate (all fields present;
  `documentReference` is a protected reference, not a public URL) → controller.
- Controller: `registerDocument`.
- Service (transaction): lock the submission; re-verify it belongs to the seller,
  is `unsubmitted`, and the document type matches the seller classification;
  load the upload session; verify `seller_id` matches, `expires_at > now()`, and
  `consumed_at IS NULL`; insert the document row bound to the submission;
  mark the session consumed (`consumed_at = now()`); return safe document
  metadata. Do not set document-level status/review fields (they are removed).
- Repository: `SELECT ... FOR UPDATE` on submission and session; `INSERT` document;
  `UPDATE upload_session SET consumed_at = NOW()`.
- Transaction: yes — insert document + consume session atomically; roll back on
  failure. If the session is expired/consumed, roll back and return 409.
- Response `201`: `{success:true, message, data:{documentId, submissionId,
  documentType, documentReference, uploadedAt}}`.
- Frontend: appends the document to the draft list; may register multiple
  documents; each consumes its own session.
- Errors: 400 (missing/invalid fields, public URL reference)/401/403 (not owner/
  session not owned)/404 (session/submission not found)/409 (session expired or
  already consumed, or submission not draft)/500.

### 4.5 Submit dossier — `POST /api/sellers/me/verification/submissions/:submissionId/submit`

- Frontend sends: `:submissionId` + token (no body).
- Middleware: authenticate → authorize(seller) → validate route param →
  controller.
- Controller: `submitDossier`.
- Service (transaction): lock submission; verify ownership and status
  `unsubmitted`; verify required document types for the seller classification are
  present; update submission status `unsubmitted → submitted`, set `submitted_at` (single source of truth);
  commit. T-19 notification is optional and only if T-19/T-70 infrastructure
  is approved.
- Repository: `SELECT ... FOR UPDATE` submission; count/verify documents; `UPDATE`
  submission only. Never update `seller_profiles` or any profile status column.
- Transaction: yes with row locks; roll back on any failure.
- Response `200`: `{success:true, message, data:{submissionId, status:"submitted",
  submittedAt, documentCount}}`.
- Frontend: shows "submitted / under review" state; disables further edits.
- Errors: 400/401/403/404/409 (not draft, already submitted, or missing required
  documents)/500. (No 422.)

### 4.6 Obtain private document access — `GET /api/sellers/me/verification/documents/:documentId/private-url`

- Frontend sends: `:documentId` + token.
- Middleware: authenticate → authorize (seller owns document OR reviewer permission
  via T-13) → validate param → controller.
- Controller: `getDocumentAccess`.
- Service: resolve document → submission → seller; verify seller ownership or
  reviewer permission; request a short-lived signed read URL (or streaming proxy)
  from the T-91 adapter; return it with a short expiry.
- Repository: `SELECT` document joined to submission/seller; no mutation.
- Transaction: none (read-only).
- Response `200`: `{success:true, message, data:{documentId, documentType,
  expiresAt, url}}` where `url` is a short-lived, provider-signed read capability
  (never permanent; not stored). Exact mechanism (signed URL vs streaming proxy)
  is Pending Owner/T-91 approval.
- Frontend: uses the URL briefly to fetch/preview the document; does not persist
  it.
- Errors: 401/403 (not owner/no review permission)/404 (document not found)/500
  (storage failure).

### 4.7 Reapplication — create new submission via `POST .../submissions`

Reapplication is not a separate endpoint; it is `POST /api/sellers/me/verification/submissions`
with `previousSubmissionId` (or implicit if the latest is rejected and eligible).
See §10 for the eligibility and history rules.

---

## 5. Upload-session creation and secure file-upload workflow

1. Seller opens a draft submission (`POST /submissions`) → `submissionId`,
   status `unsubmitted`.
2. Seller requests an upload session (`POST /upload-sessions`) with
   `{submissionId, documentType}`.
3. Backend validates ownership and draft state, chooses the allowed document type
   for the seller classification, and asks the T-91 storage adapter for a
   short-lived signed upload capability.
4. Backend inserts a `seller_verification_upload_sessions` row (seller, document
   type, `expires_at`, `consumed_at = NULL`, `created_at`).
5. Backend returns `{uploadSessionId, documentType, uploadUrl, expiresAt, method}`.
   - `uploadUrl` is a short-lived, provider-signed capability. It is not a
     permanent credential, is returned once, is not logged, and is not stored in
     PostgreSQL.
   - The upload-session ID alone is insufficient: the frontend must use the
     returned `uploadUrl` (per T-91) to send the file directly to storage, then
     register metadata using `uploadSessionId`.
6. Seller uploads the file directly to T-91 storage (browser → storage, not
   through the API).
7. Seller registers metadata (`POST /documents`) with the session ID; the backend
   validates the session (owner, unexpired, unconsumed), inserts the document
   bound to the submission, and marks the session consumed.
8. Repeat 2–7 for each required document.
9. Seller submits (`POST /submissions/:id/submit`); backend verifies required
   documents and moves status to `submitted`.

Security notes:

- The API never receives, stores, or logs file binaries or the signed upload URL.
- Session IDs are unguessable/opaque (BIGINT identity or UUID per T-02; UUID
  recommended for exposure in URLs/JSON if T-02 adopts it).
- Expired or consumed sessions are rejected; single-use is enforced by
  `consumed_at`.

---

## 6. Document registration workflow

Covered in §4.4. Summary: transaction locks the submission and upload session,
verifies ownership/draft/type/expiry/un-consumed, inserts the document bound to
the submission, consumes the session, commits. Document-level status/review
fields do not exist (Decision 5).

---

## 7. Dossier submission workflow

Covered in §4.5. Summary: transaction locks the submission, verifies ownership,
draft state, and required document coverage, sets `submitted`/`submitted_at`,
sets the submission status (single source of truth), commits. T-18 does not
approve/reject.

---

## 8. Dossier-level status lifecycle and transition ownership

Single dossier status on `seller_verification_submissions.status`
(Decision 5): `unsubmitted`, `submitted`, `under_review`, `approved`, `rejected`.

| Current | Event | Next | Actor | Recorded fields |
|---|---|---|---|---|
| (none) | Create submission | `unsubmitted` | T-18 | `created_at` |
| `unsubmitted` | Submit | `submitted` | T-18 | `submitted_at` |
| `submitted` | Start review | `under_review` | T-19 | `decided_by_user_id`, `decided_at` (review start) |
| `under_review` | Decision | `approved` | T-19 | `decided_by_user_id`, `decision_notes`, `decided_at` |
| `under_review` | Decision | `rejected` | T-19 | `decided_by_user_id`, `decision_notes`, `decided_at` |

- Documents are evidence and carry no status/review fields.
- **Single source of truth:** the seller's dossier status is
  `seller_verification_submissions.status`. `seller_profiles.verification_status`
  is removed (Owner-approved); there is no second authoritative copy and no
  profile status column. For T-20, the governing submission is the latest
  terminal decision (`approved`/`rejected`), ignoring unsubmitted drafts;
  publishing requires that decision to be `approved` and no active
  `submitted`/`under_review` submission. For seller GET/read, return the latest
  submission (any status). Historical submissions and their decisions are
  preserved.
- Invalid transitions (e.g., T-18 setting `approved`/`rejected`, or skipping
  states) are rejected.

---

## 9. Reapplication workflow and historical submission preservation

- A seller may reapply only when the latest submission is `rejected` and an
  approved reapplication eligibility rule is satisfied (timing/window is
  Pending Owner Approval).
- `POST /submissions` with `previousSubmissionId` (or implicit latest-rejected)
  creates a **new** submission with status `unsubmitted` and
  `supersedes_submission_id` pointing to the rejected submission.
- All prior submissions, their documents, and T-19 review decisions remain
  preserved and are never updated or deleted.
- New documents must be newly uploaded/registered (the previous private document
  is not reused without explicit seller confirmation; reuse is not required and
  is discouraged).
- T-18 must not silently enable reapplication when no rejection/eligibility
  policy exists; return 409 otherwise.
- Uniqueness (T-03): at most one active (`submitted`/`under_review`) submission
  per seller; historical terminal submissions may coexist.

---

## 10. Database entities, relationships, constraints, and transactions

### 10.1 Proposed entities (documented ERD changes — not applied)

**New: `seller_verification_submissions`** (dossier submission / application attempt)

| Field | Type | Notes |
|---|---|---|
| `submission_id` | BIGINT PK, identity | Submission ID |
| `seller_id` | BIGINT FK → `seller_profiles(seller_id)`, NOT NULL | Owner |
| `status` | VARCHAR(30) NOT NULL | `unsubmitted`/`submitted`/`under_review`/`approved`/`rejected` |
| `supersedes_submission_id` | BIGINT FK → same table, NULL | Reapplication lineage |
| `submitted_at` | TIMESTAMPTZ NULL | Set on submit |
| `decided_by_user_id` | BIGINT FK → `users(user_id)`, NULL | T-19 reviewer |
| `decision_notes` | TEXT NULL | T-19 notes |
| `decided_at` | TIMESTAMPTZ NULL | T-19 decision time |
| `created_at` | TIMESTAMPTZ NOT NULL DEFAULT NOW() | |
| `updated_at` | TIMESTAMPTZ NOT NULL DEFAULT NOW() | |

Constraints: `status` CHECK to the five approved values; `supersedes_submission_id
<> submission_id`; `decided_by_user_id`/`decision_notes`/`decided_at` only set on
terminal/under-review transitions (enforced in app/trigger, not row CHECK alone).

**New: `seller_verification_upload_sessions`**

| Field | Type | Notes |
|---|---|---|
| `upload_session_id` | BIGINT PK, identity (or UUID per T-02) | Unique session ID |
| `seller_id` | BIGINT FK → `seller_profiles(seller_id)`, NOT NULL | Ownership |
| `submission_id` | BIGINT FK → `seller_verification_submissions(submission_id)`, NOT NULL | Binds to draft |
| `document_type` | VARCHAR(80) NOT NULL | Approved catalog |
| `expires_at` | TIMESTAMPTZ NOT NULL | Expiry |
| `consumed_at` | TIMESTAMPTZ NULL | Single-use consumption |
| `created_at` | TIMESTAMPTZ NOT NULL DEFAULT NOW() | |

Constraints: `expires_at > created_at`; `consumed_at` NULL or after `created_at`;
index on `(seller_id, expires_at)`; index on `submission_id`. The signed upload
URL is not stored.

**Changed: `seller_verification_records`** (documents attached to a submission)

Proposed changes (Decision 4/5):

- Add `submission_id` BIGINT FK → `seller_verification_submissions(submission_id)`, NOT NULL.
- Remove `seller_id` (ownership via submission) — or retain with a strict
  consistency invariant; recommended removal to avoid denormalization.
- Remove document-level `verification_status`.
- Remove `reviewed_by_user_id`, `review_notes`, `reviewed_at` (review is dossier-level).
- Replace `submitted_at` with `uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- Keep `document_type`, `document_reference`.

Resulting required columns: `verification_record_id` (PK), `submission_id` (FK),
`document_type`, `document_reference`, `uploaded_at`.

### 10.2 Relationships

- `seller_profiles` 1—* `seller_verification_submissions`
- `seller_verification_submissions` 1—* `seller_verification_records` (documents)
- `seller_verification_submissions` 1—* `seller_verification_upload_sessions`
- `seller_verification_submissions.self` 1—* 0..* (`supersedes_submission_id`)
- `users` 1—* `seller_verification_submissions.decided_by_user_id` (reviewer)

### 10.3 Required constraints/indexes (T-03 scope)

- FKs as above; `ON DELETE` behavior per T-02/T-03 (restrict for historical
  submissions/documents; do not cascade-review history).
- Partial unique index: at most one submission per seller with status
  `submitted` or `under_review` (one active dossier). Historical terminal rows
  may coexist.
- Index on `seller_verification_submissions(seller_id, status)`,
  `(supersedes_submission_id)`, `decided_by_user_id`.
- Index on `seller_verification_records(submission_id)`, `document_type`.
- Upload sessions: index `(seller_id, expires_at)`, `submission_id`; ensure
  single-use via `consumed_at` (app-level conditional update; a DB trigger may
  reinforce "consume once").
- CHECK: `seller_verification_submissions.status` in the five approved values;
  upload `expires_at > created_at`.
- No CHECK on document-level status (removed).

### 10.4 Transactions and concurrency

- Create submission: insert; serialize concurrent creation (lock seller's active
  submission or use the T-03 partial unique index and map 23505 to 409).
- Register document: transaction with `SELECT ... FOR UPDATE` on submission and
  session; verify; insert document; conditional `UPDATE upload_session SET
  consumed_at = NOW() WHERE upload_session_id = $1 AND consumed_at IS NULL AND
  expires_at > NOW()`; if rowcount 0, roll back and return 409.
- Submit: transaction with `SELECT ... FOR UPDATE` on submission; verify draft and
  required documents; update submission status; commit.
- Reapplication: create new submission; never modify prior submissions/documents.
- Release the T-01 pool client in all paths; roll back on failure.

---

## 11. Seller ownership and authorization rules

- Resolve seller from `req.user.id` via `seller_profiles.user_id`; never accept
  `sellerId` from the client.
- All dossier/submission/document/session queries bind `seller_id` (through the
  submission for documents) to the authenticated seller.
- Cross-seller access returns 403 (or 404 to avoid existence disclosure, per
  project convention; T-18 uses 403 for authenticated wrong-role and 404 for
  not-found, consistent with T-13).
- Staff review access requires an approved T-13 permission (not role name alone);
  T-19 owns that flow. T-18 read endpoints for sellers only expose own data.
- T-18 must not write `decided_by_user_id`, `decision_notes`, `decided_at`, or
  terminal statuses. Those are T-19-only.
- T-20 reads the seller's latest eligible submission status only; it never
  writes verification status and does not use a profile status column.

---

## 12. Private document access and security requirements

- Seller: access own dossier documents only.
- Reviewer: authorized via T-13 permission; access audited.
- Short-lived, provider-controlled access; no permanent public URL; no document
  reference disclosure to unrelated users; no binaries/credentials in
  PostgreSQL/logs/responses (except the short-lived signed capability returned
  once to the authorized caller).
- T-91 governs storage, scanning, retention, and signed/read URL lifetimes.
- Exact private-read mechanism (signed URL vs streaming proxy) is Pending Owner/T-91
  approval.

---

## 13. Error handling (T-04 consistent)

All errors use the T-04 shape:

```json
{
  "success": false,
  "message": "Human-readable safe message.",
  "errors": [{ "field": "documentType", "message": "..." }]
}
```

`errors` is optional and field-scoped. No 422 (T-04 does not define it; use 400/
409). Do not expose SQL, constraint names, stack traces, signed URLs, storage
internals, or document binaries.

| Status | Conditions |
|---|---|
| 400 | Missing/invalid fields, unsupported document type, public-URL reference |
| 401 | Missing/invalid T-10 token |
| 403 | Not a seller, cross-seller access, missing reviewer permission |
| 404 | Submission/session/document not found |
| 409 | Active submission exists, reapplication not eligible, session expired/consumed, already submitted, incomplete required documents |
| 500 | Unexpected server error (transaction rolls back) |

Per-endpoint examples:

- Create submission, active exists → 409 `{"success":false,"message":"An active dossier submission already exists."}`
- Register document, session consumed → 409 `{"success":false,"message":"This upload session is no longer available."}`
- Submit incomplete → 409 `{"success":false,"message":"Required dossier documents are missing."}`

---

## 14. Logging and audit requirements

- Log request lifecycle with a request ID; never log file binaries, signed URLs,
  upload credentials, document references where sensitive, or review decisions
  beyond safe diagnostics.
- Audit (append-only, T-89/T-92) at minimum: submission creation, submission,
  document registration, private-access (especially reviewer access), and any
  status change by T-19. Record actor, target seller/submission/document, action,
  timestamp, and non-sensitive details. T-19 records reviewer identity in
  `decided_by_user_id`/`decided_at`/`decision_notes` and in audit.
- Do not log the signed upload/read URL or session secrets.

---

## 15. Test scenarios and acceptance criteria

Use Vitest, Supertest, isolated PostgreSQL test database; no staging/production.

Required tests:

- Seller creates a submission (initial) → `unsubmitted`; no documents yet.
- Upload session created; expired/consumed session rejected (409).
- Document registration binds to submission and consumes session exactly once;
  replay returns 409.
- Cross-seller submission/session/document access returns `403` when the
  resource exists but belongs to another seller and `404` when it does not exist.
- Submit with missing required document type (per classification) returns 409 and
  does not change status.
- Successful submit sets submission `submitted` atomically (single source of truth).
- T-18 cannot set `under_review`/`approved`/`rejected`; reviewer fields rejected
  on T-18 endpoints.
- Reapplication creates a new submission with `supersedes_submission_id`; prior
  submissions/documents/decisions unchanged; concurrent second active submission
  returns 409.
- Private access: owner allowed; non-owner `403` when the document exists, `404`
  when it does not; reviewer permission enforced; URL short-lived and not logged.
- Upload metadata cannot insert binaries; no permanent URLs/credentials in DB.
- T-04 error shape used; no 422.
- Concurrent submit/create serialized; no duplicate active submission.
- Submission status is the single source of truth; no duplicate profile status
  column is stored.
- 80% coverage maintained.

Acceptance (T-18 complete when):

- [ ] Post-registration upload/register/submit flows implemented per this spec.
- [ ] Dossier-level status only; documents have no status/review fields.
- [ ] T-19 owns review/final status and reviewer fields; T-20 read-only gate.
- [ ] Reapplication preserves all history with a new submission.
- [ ] PostgreSQL-managed single-use upload sessions; T-91 storage for binaries.
- [ ] Ownership/authorization enforced; no client-supplied seller ID.
- [ ] T-04 error shape used (no 422); no permanent URLs, credentials, or
  binaries in the database.
- [ ] Vitest/Supertest pass; 80% coverage.

---

## 16. Explicit out-of-scope responsibilities

T-18 must not implement:

- Seller registration, account creation, or profile creation (T-09).
- Email/phone contact verification (T-11).
- Final approval/rejection or reviewer fields (T-19).
- Publish gating decisions (T-20, read-only check).
- Payout, escrow, orders, payments.
- Public document storage or permanent URLs.
- Automatic document verification / AI authenticity decisions.
- Legal sufficiency claims or expansion of the document catalog beyond approved
  policy.
- Storage provider selection, MIME/size/scanning/retention/lifetime decisions
  (T-91 / Owner).
- Tax, discount, or any unresolved business rule.

---

## 17. ERD changes (explicit proposals — require T-02 migration + T-03 constraints)

1. **New table `seller_verification_submissions`** with fields in §10.1 and
   constraints/indexes in §10.3.
2. **New table `seller_verification_upload_sessions`** with fields in §10.1 and
   constraints/indexes in §10.3.
3. **Alter `seller_verification_records`:**
   - add `submission_id` BIGINT NOT NULL FK → submissions;
   - remove `seller_id` (recommended) or retain with consistency invariant;
   - remove `verification_status`, `reviewed_by_user_id`, `review_notes`,
     `reviewed_at`;
   - replace `submitted_at` with `uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
4. **`seller_profiles.verification_status` — REMOVED (Owner-approved).** The
   authoritative dossier status is `seller_verification_submissions.status`
   (single source of truth). The column is dropped from the proposed
   ERD/schema; this is a schema change requiring a T-02 migration and T-03
   verification. T-20 and seller-facing reads derive status from the seller's
   latest eligible submission. Historical submissions retain their own statuses
   and decisions; no profile-level status column is stored.
5. T-03: partial unique index for one active submission per seller; indexes above;
   single-use enforcement for sessions (app conditional update, optional trigger);
   ensure no document-level status CHECK remains.

These are proposals only. No migration has been written or run.

---

## 18. Cross-task changes required (outside T-18 scope)

- **T-09 Seller Registration:** remove `verificationDocuments` from the request
  contract and required fields; do not create `seller_verification_records` or
  any submission; create only user + seller profile **without** a
  `verification_status` column (it is removed from the schema); update
  transaction, initial state, tests, and acceptance criteria accordingly.
- **T-19 Seller Verification Review:** own review; set submission
  `under_review`/`approved`/`rejected`; record `decided_by_user_id`,
  `decision_notes`, `decided_at`; do not modify documents; enforce transition
  ownership and one active-review rules.
- **T-20 Product Publishing Restrictions:** before allowing publishing, check
  the seller's **latest eligible dossier submission** — the most recent
  submission that is not an active (`submitted`/`under_review`) submission —
  and require its status to be `approved`; never change verification status.
  Do not read a profile status column. Historical submissions and their
  decisions are preserved and not rewritten.
- **T-91 Secure File Storage:** provide signed upload (and read/proxy) capabilities,
  define MIME/size/scanning/retention/lifetimes; T-18 consumes the upload
  capability and stores only session metadata.
- **T-03 Constraints and Seeds:** add the new-table constraints/indexes and the
  active-submission partial unique index; remove/adjust any document-level status
  constraint; align seeds (no dossier seed data).
- **ERD:** apply the §17 changes (new tables, record alterations, and removal
  of `seller_profiles.verification_status` as the duplicate status column).

The corresponding T-19/T-20/T-91 documents do not yet exist in this workspace;
they must be authored/updated with the above when their tasks are drafted.

---

## 19. Pending Owner Approval / T-91 decisions

- Storage provider, MIME allowlist, max file size, virus scanning, retention/
  deletion, and signed/read URL lifetime (T-91/Owner).
- Exact private-read mechanism: short-lived signed URL vs streaming proxy.
- Reapplication eligibility rule (how long after rejection, any attempt limit).
- (Resolved/Owner-approved) `seller_profiles.verification_status` is removed;
  submission status is the single source of truth. T-02/T-03 must apply the
  column drop and verify it. No open design choice remains here.
- Document catalog beyond the minimal two types (individual/business).
- UUID vs BIGINT identity for `upload_session_id` (security/convenience).
- Whether T-18 sends a T-19/T-70 notification on submission (only if approved).

Until resolved, T-18 must not invent these values; behavior depends on them and
is marked Pending Owner Approval.

---

## 20. Completion and approval

**Planning status:** Updated per six approved Owner decisions (documentation only).
**Implementation status:** Not started.
**Testing status:** Not run.
**Migrations/seeds:** None created or run.

**Owner-review items:**

1. Approve the §17 ERD changes and the T-03 constraint/index plan.
2. Resolve remaining §19 Pending items (storage, reapplication eligibility,
   identity type, notification on submit). The profile-status removal is
   approved and routed to T-02/T-03.
3. Confirm T-09 removal of `verificationDocuments`/initial records (Decision 1).
4. Confirm T-19/T-20 read/write boundaries (Decision 6).
5. Confirm endpoints with T-21/T-22 frontend work.

**Completion status:** Ready for implementation only after §17/§19 approvals and
T-01/T-02/T-03/T-04/T-09/T-10/T-13/T-17/T-91 foundations exist.