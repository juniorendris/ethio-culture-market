# Seller Application Moderation — T-19

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 3 — Seller Registration and Verification  
**Task ID:** T-19  
**Task Name:** Seller Application Moderation  
**Version:** 1.0  
**Status:** Finalized planning specification — ready for implementation after T-18, T-13, and the applicable T-02/T-03 schema work; no implementation, no migrations  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Purpose and scope

T-19 implements staff review and final decisions for seller verification dossiers.

It must support:

- Moving a submitted dossier to `under_review` when an authorized reviewer starts review.
- Approving a dossier (`under_review → approved`).
- Rejecting a dossier (`under_review → rejected`) with a required reason.
- Recording the reviewer identity, decision notes, and decision time at dossier level.
- Emitting notification and append-only audit events without implementing their adapters.
- Preserving all prior submissions, documents, and decisions without modification.

T-19 does **not** upload or register documents (T-18), create seller accounts or profiles (T-09), gate product publishing (T-20), change seller classification, or implement notification/audit storage (T-70/T-89).

The dossier-level status model is fixed:

```text
unsubmitted → submitted (T-18)
submitted → under_review (T-19, start review)
under_review → approved | rejected (T-19, final decision)
```

Terminal `approved` and `rejected` dossiers are not edited or reopened by T-19. A rejected seller creates a new submission through T-18 when reapplication eligibility is satisfied.

---

## 2. Approved decisions and scope boundaries

- T-18 creates and submits dossiers and owns document upload/registration. T-19 must not accept documents, create submissions, or change `unsubmitted`/`submitted`.
- T-19 owns the `submitted → under_review`, `under_review → approved`, and `under_review → rejected` transitions.
- T-20 is read-only and must not change verification status. T-19 is the only task that sets `approved` or `rejected`.
- Status is dossier-level only. Documents are evidence and carry no status, reviewer, notes, or review-timestamp fields.
- `seller_profiles.verification_status` is removed. `seller_verification_submissions.status` is the single source of truth.
- Reviewer identity, decision notes, and decision time are recorded on the submission: `decided_by_user_id`, `decision_notes`, `decided_at`.
- Historical submissions and decisions are preserved and never updated or deleted. Corrections use a new submission or an explicit compensating/audit process, not mutation of a terminal decision.
- T-04 defines the error contract and status conventions. HTTP 422 is not a T-04 status.

### Out of scope for this task

- Document upload, upload-session creation, document registration, and private document access (T-18).
- Seller registration and profile creation (T-09).
- Product/video publishing enforcement (T-20).
- Seller classification changes.
- Notification adapters, templates, retries, and delivery (T-70).
- Audit-log storage and privileged monitoring (T-89/T-92).
- Email/SMS delivery and any external provider integration.

---

## 3. Actors, roles, and permissions

### 3.1 Authorized actors

Only an authenticated, active `admin` or `super_admin` with the `manage_sellers` permission may review, start review on, approve, or reject a dossier.

- `manage_sellers` is the only seeded permission in the T-03 catalog that covers seller moderation. The catalog must not be extended by T-19.
- If the Owner later approves a granular seller-verification permission, T-03 must add it and T-19 must require that permission instead; until then, default-deny applies and `manage_sellers` is the authorized permission.
- The Owner is read-only for seller marketplace operations under T-13 and must not approve or reject dossiers through ordinary Owner access.
- Customers and sellers cannot access these endpoints.

Authorization uses server-side role and permission checks from T-13. Client-supplied role, permission, seller ID, or reviewer ID fields are ignored or rejected.

### 3.2 Reviewer identity

The reviewer is the authenticated user. T-19 must not accept `decidedByUserId`, `reviewerId`, `sellerId`, or similar identity fields from the request body or query.

The submission records:

- `decided_by_user_id` — the authorized reviewer who started review or made the final decision.
- `decided_at` — the latest reviewer action (review start or final decision).
- `decision_notes` — final decision notes/reason, or null when approval has no notes.

If the Owner requires distinct review-start and final-decision timestamps/reviewers, T-02 must add explicit columns (for example `review_started_at` and `review_started_by_user_id`). Until then, `decided_at` is the latest reviewer action, and T-89 audit events preserve the start and final actions separately.

---

## 4. Prerequisites and dependencies

- T-18 must have created at least one `seller_verification_submissions` row with status `submitted` (or `under_review` for decision actions).
- T-13 must provide authentication, role/permission middleware, default-deny authorization, and ownership rules.
- T-04 must provide validation, centralized JSON errors, and the documented status codes.
- T-02/T-03 must provide the submission table, the five-value `CHECK`, the partial unique index for one active submission, and the queue indexes described in §9.
- T-70 must be available (or approved) for notification events; T-19 only emits events.
- T-89/T-92 must be available (or approved) for append-only audit and monitoring; T-19 only emits audit events or calls the T-89 service.
- T-14 step-up/re-authentication is not mandated by this document unless the Owner later approves it for Super Admin moderation actions.

No migration, seed, or code has been created or executed.

---

## 5. Frontend-to-backend execution flow

T-19 is a backend moderation capability. An administrative frontend (later T-83/T-97 dashboard work) would:

1. Authenticate as an authorized Admin/Super Admin.
2. Request the actionable dossier queue from `GET /api/admin/seller-verifications` (default `under_review`; can filter `submitted` for dossiers awaiting review start).
3. Open a dossier and review its documents through the authorized private-document flow (T-18) or an approved reviewer document-access flow.
4. Choose **Start review**, **Approve**, or **Reject**.
5. For reject, enter a required reason. For approve, optional notes may be provided.
6. Submit the corresponding POST endpoint.
7. Receive the updated dossier and refresh the queue.

The backend must independently enforce authorization, state, concurrency, and audit/notification side effects. Frontend guards are not authorization.

If the reviewer opens a `submitted` dossier and chooses Approve/Reject directly, the backend returns `409` and instructs the client to start review first. A dossier must not skip `under_review`.

---

## 6. API endpoints

Base path: `/api/admin/seller-verifications`.

All endpoints require `Authorization: Bearer <access-token>` and the `manage_sellers` permission. Responses use the T-04 JSON conventions.

### 6.1 List dossiers — `GET /api/admin/seller-verifications`

**Query parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `status` | string | No | One of `unsubmitted`, `submitted`, `under_review`, `approved`, `rejected`. Default: `under_review`. |
| `sellerId` | integer | No | Staff-filtered seller ID; not an ownership assertion. |
| `page` | integer | No | Default `1`, minimum `1`. |
| `limit` | integer | No | Default `20`, maximum `100`. |
| `sort` | string | No | Default `submittedAt:desc`; supported: `submittedAt:desc`, `submittedAt:asc`, `decidedAt:desc`. |

**Service:** return a paginated read-only list of submissions matching the filter. Include `submissionId`, `sellerId`, `sellerType`, `shopName`, `status`, `submittedAt`, `decidedAt`, `decidedByUserId`, and `documentCount`. Do not include document references, binaries, or full decision-note text unless a separate approved detail endpoint provides it.

**Response `200`:**

```json
{
  "success": true,
  "message": "Seller verification dossiers retrieved.",
  "data": {
    "items": [
      {
        "submissionId": 501,
        "sellerId": 42,
        "sellerType": "individual",
        "shopName": "Meron Handmade",
        "status": "under_review",
        "submittedAt": "2026-12-20T10:15:00.000Z",
        "decidedAt": null,
        "decidedByUserId": null,
        "documentCount": 2
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1
  }
}
```

**Errors:** `400` invalid filter/pagination/sort; `401` unauthenticated; `403` missing `manage_sellers`; `500` unexpected.

This endpoint is read-only and must not change any status.

### 6.2 Start review — `POST /api/admin/seller-verifications/:submissionId/review`

**Path parameter:** `submissionId` positive integer.

**Body:** none.

**Preconditions:** submission exists; status is `submitted`; actor is authorized.

**Service (transaction):**

1. Lock the submission row (`SELECT ... FOR UPDATE`).
2. Re-check existence and status.
3. If status is already `under_review` and `decided_by_user_id` is the same actor, return the current dossier as a successful no-op (idempotent retry).
4. If status is not `submitted` (including `under_review` by another actor or any terminal state), return `409`.
5. Set `status = under_review`, `decided_by_user_id = actor`, `decided_at = NOW()`.
6. Do not modify documents, upload sessions, seller profile, or any other submission.
7. Write the audit event and enqueue the notification event after the state change succeeds.

**Response `200`:**

```json
{
  "success": true,
  "message": "Dossier review started.",
  "data": {
    "submissionId": 501,
    "status": "under_review",
    "decidedByUserId": 77,
    "decidedAt": "2026-12-21T09:00:00.000Z"
  }
}
```

**Errors:**

| Status | Condition |
|---|---|
| `400` | Invalid `submissionId` |
| `401` | Missing/invalid token |
| `403` | Missing `manage_sellers` or not authorized |
| `404` | Submission not found |
| `409` | Not `submitted`, already under review by another actor, or terminal |
| `500` | Unexpected server error (transaction rolls back) |

### 6.3 Approve — `POST /api/admin/seller-verifications/:submissionId/approve`

**Path parameter:** `submissionId` positive integer.

**Body (optional):**

```json
{
  "notes": "Approved; documents complete and consistent."
}
```

`notes` is optional, string, maximum 2000 characters. Unknown fields are rejected.

**Preconditions:** submission exists; status is `under_review`; actor is authorized.

**Service (transaction):**

1. Lock the submission row.
2. Re-check existence and status.
3. If status is not `under_review`, return `409` (including already approved/rejected or still `submitted`).
4. Set `status = approved`, `decided_by_user_id = actor`, `decision_notes = notes ?? null`, `decided_at = NOW()`.
5. Do not modify documents, sessions, seller profile, or any other submission.
6. Write the audit event and enqueue the notification event after commit.

**Response `200`:**

```json
{
  "success": true,
  "message": "Seller verification dossier approved.",
  "data": {
    "submissionId": 501,
    "status": "approved",
    "decidedByUserId": 77,
    "decidedAt": "2026-12-21T09:10:00.000Z",
    "decisionNotes": "Approved; documents complete and consistent."
  }
}
```

**Errors:**

| Status | Condition |
|---|---|
| `400` | Invalid `submissionId`, invalid `notes`, or unknown fields |
| `401` | Missing/invalid token |
| `403` | Missing `manage_sellers` or not authorized |
| `404` | Submission not found |
| `409` | Not `under_review`, or already terminal |
| `500` | Unexpected server error (transaction rolls back) |

### 6.4 Reject — `POST /api/admin/seller-verifications/:submissionId/reject`

**Path parameter:** `submissionId` positive integer.

**Body (required):**

```json
{
  "reason": "National ID document was illegible."
}
```

`reason` is required, non-empty after trimming, maximum 2000 characters, and is stored in `decision_notes`. Unknown fields are rejected.

**Preconditions:** submission exists; status is `under_review`; actor is authorized.

**Service (transaction):**

1. Lock the submission row.
2. Re-check existence and status.
3. If status is not `under_review`, return `409`.
4. Set `status = rejected`, `decided_by_user_id = actor`, `decision_notes = trimmed reason`, `decided_at = NOW()`.
5. Do not modify documents, sessions, seller profile, or any other submission.
6. Write the audit event and enqueue the notification event after commit.

**Response `200`:**

```json
{
  "success": true,
  "message": "Seller verification dossier rejected.",
  "data": {
    "submissionId": 501,
    "status": "rejected",
    "decidedByUserId": 77,
    "decidedAt": "2026-12-21T09:15:00.000Z",
    "decisionNotes": "National ID document was illegible."
  }
}
```

**Errors:**

| Status | Condition |
|---|---|
| `400` | Missing/blank `reason`, `reason` over 2000 characters, invalid `submissionId`, or unknown fields |
| `401` | Missing/invalid token |
| `403` | Missing `manage_sellers` or not authorized |
| `404` | Submission not found |
| `409` | Not `under_review`, or already terminal |
| `500` | Unexpected server error (transaction rolls back) |

### 6.5 Common endpoint rules

- Resolve the reviewer from the authenticated token, never the request.
- Do not accept `sellerId`, `status`, `decidedByUserId`, `decidedAt`, or document fields from the client for state changes.
- All state changes are transactional with a row lock; the status is re-checked after locking.
- A terminal dossier cannot be transitioned by T-19. Reapplication is a new submission by T-18.
- Audit and notification side effects occur only after the state change is committed (or are coordinated through an approved outbox pattern). A notification failure must not roll back a valid decision; retry/dead-letter handling belongs to T-70.
- Unknown JSON fields are rejected with `400`.

---

## 7. State transitions and decision rules

| Current status | Actor/action | Next status | Recorded fields |
|---|---|---|---|
| `submitted` | Authorized reviewer starts review | `under_review` | `decided_by_user_id`, `decided_at` (review start) |
| `under_review` | Authorized reviewer approves | `approved` | `decided_by_user_id`, `decision_notes`, `decided_at` |
| `under_review` | Authorized reviewer rejects | `rejected` | `decided_by_user_id`, `decision_notes` (required reason), `decided_at` |
| `unsubmitted` | Any T-19 action | Not allowed (`409`) | — |
| `submitted` | Direct approve/reject without start review | Not allowed (`409`) | — |
| `approved` / `rejected` | Any T-19 action | Not allowed (`409`) | — |

Rules:

- Approval and rejection are final for that submission. T-19 must not reopen, overwrite, or reverse them.
- A rejected seller must create a new submission through T-18 when reapplication eligibility is satisfied. T-19 does not create submissions and does not decide reapplication eligibility.
- `decision_notes` is required for rejection and optional for approval. It is never required for review start.
- T-19 must not set `unsubmitted` or `submitted`.
- If the Owner later approves a reinstatement/reversal process, it must be a separate explicit task/permission; it is not part of T-19.

---

## 8. Validation and authorization rules

- `submissionId` must be a positive integer; malformed values return `400`.
- Reject `reason` must be present, non-empty after trimming, and at most 2000 characters.
- Approve `notes` must be a string at most 2000 characters when present.
- Unknown fields are rejected.
- The reviewer must be active and hold `manage_sellers`; otherwise `403`.
- The submission must exist; otherwise `404`.
- The current status must permit the action; otherwise `409`.
- No client-supplied identity, ownership, status, or document fields may influence the transition.
- Audit and notification payloads must not contain tokens, passwords, signed URLs, or file binaries.

---

## 9. Database changes and constraints

T-19 requires no new business tables if `seller_verification_submissions` already provides:

- `status` with the five-value `CHECK`.
- `decided_by_user_id` FK to `users(user_id)`, nullable.
- `decision_notes` TEXT, nullable.
- `decided_at` TIMESTAMPTZ, nullable.
- `seller_id`, `submitted_at`, `supersedes_submission_id`, and audit-relevant timestamps.

T-19 updates only the submission row for a decision. It must not insert/update `seller_verification_records`, upload sessions, or `seller_profiles`.

Required indexes/support:

- Queue lookup: `(status, submitted_at DESC)` and, for terminal reporting, `(status, decided_at DESC)`.
- Existing `(seller_id, status)` and `decided_by_user_id` indexes from T-18 remain sufficient for seller/reviewer views.
- The partial unique index allowing one active (`submitted`/`under_review`) submission per seller remains in force; T-19 does not create or drop it.
- The five-value status `CHECK` remains the only status constraint. No document-level status/reviewer constraints are added.
- If distinct review-start metadata is required, T-02 must add `review_started_at` (and optionally `review_started_by_user_id`) with a `CHECK`/app rule that it is set only on `submitted → under_review`. This is pending Owner/T-02 confirmation; otherwise audit events preserve the start action.
- Optional `decision_notes` length enforcement: app-level 2000-character limit; a database `CHECK` may be added by T-03 only if the ERD explicitly defines the length.

T-19 must not rely on a profile status column or a document status column.

---

## 10. Transactions and concurrency

- Use the T-01 shared pool and parameterized queries.
- Start a transaction, `SELECT ... FOR UPDATE` the submission, re-read status, perform the update, write the audit event (or enqueue it through the approved audit service), and commit.
- If the row is missing, roll back and return `404`.
- If the status is not actionable after locking, roll back and return `409`.
- Concurrent start/approve/reject requests: the first lock holder wins; the other receives `409` after re-reading the new status.
- Duplicate approve/reject after a terminal decision: `409`, except the documented start-review same-actor idempotent no-op.
- Keep lock ordering consistent (submission only for T-19) to avoid deadlocks. Do not lock seller profiles or documents during a decision.
- Release the pool client in all paths; roll back on any failure.
- Notification/audit publication after commit must be retriable; if the architecture requires an outbox, T-02/T-03 must define it before implementation.

---

## 11. Notifications (T-70 boundary)

After a successful decision commit, T-19 emits domain events:

- `seller_verification_review_started` (optional; only if the Owner/T-70 flow requires it)
- `seller_verification_approved`
- `seller_verification_rejected`

T-19 must not implement in-app, email, or SMS delivery, templates, retries, or provider integration. T-70 owns adapters, templates, delivery status, and retries.

The notification recipient is the seller's account/user. Notification content and timing are pending T-70 and Owner approval. A notification failure must not change or rollback the persisted decision; use the approved outbox/retry mechanism.

---

## 12. Audit and logging (T-89/T-92 boundary)

T-19 must produce append-only audit events for:

- `verification.review_started`
- `verification.approved`
- `verification.rejected`

Record at minimum: actor user ID, action, target submission ID, seller ID, previous status, next status, decision notes/reason (subject to the retention/redaction policy), and timestamp. Use the T-89 append-only service/storage; T-19 must not update or delete audit rows.

Logging rules:

- Log request ID, route, outcome, and safe diagnostics.
- Never log tokens, passwords, reset codes, signed URLs, upload credentials, document binaries, or full document references.
- Do not log secrets or provider payloads.
- T-92 monitors critical privileged actions; T-19 must emit enough context for monitoring without exposing sensitive data.

Audit retention and whether full decision notes are duplicated in audit are pending T-89/Owner approval. The authoritative decision notes remain in `seller_verification_submissions.decision_notes`.

---

## 13. T-04 error contract and examples

Error responses use:

```json
{
  "success": false,
  "message": "Human-readable safe message."
}
```

Validation failures may include:

```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": [
    { "field": "reason", "message": "A rejection reason is required." }
  ]
}
```

Allowed statuses used by T-19: `400`, `401`, `403`, `404`, `409`, `500` (plus T-04's other defined operational codes such as `413`, `429`, `502`, `503` where a specific contract requires them). HTTP `422` is not used.

Examples:

```json
// 400 — missing rejection reason
{
  "success": false,
  "message": "Validation failed.",
  "errors": [{ "field": "reason", "message": "A rejection reason is required." }]
}
```

```json
// 403 — missing manage_sellers
{
  "success": false,
  "message": "You do not have permission to perform this action."
}
```

```json
// 404 — submission not found
{
  "success": false,
  "message": "Seller verification dossier not found."
}
```

```json
// 409 — dossier is not under review
{
  "success": false,
  "message": "Dossier must be under review before a decision."
}
```

---

## 14. Tests and acceptance criteria

Use Vitest, Supertest, and the isolated PostgreSQL test database. No staging/production.

Required tests:

- List returns the default `under_review` queue, honors status/seller/page/limit/sort, and never changes state.
- Start review transitions `submitted → under_review` and records reviewer/time.
- Start review on `submitted` by the same actor twice is a safe no-op on the second call.
- Start review on `under_review` by another actor, `unsubmitted`, or a terminal dossier returns `409`.
- Approve from `under_review` sets `approved`, records reviewer/time/optional notes.
- Reject from `under_review` sets `rejected`, stores the trimmed required reason.
- Approve/reject with missing, blank, or overlong reason/notes returns `400` with field errors.
- Approve/reject from `submitted` or any terminal state returns `409`.
- Unauthorized customer/seller/missing-permission user returns `403`; unauthenticated returns `401`; unknown submission returns `404`.
- Concurrent decisions produce one success and the rest `409`; no double terminal decision.
- Documents, upload sessions, and seller profile are not modified by any T-19 action.
- No profile status column or document status/reviewer field is read or written.
- Audit events are emitted for start/approve/reject and are append-only; notification events are emitted (or queued) without failing the decision.
- `422` is never returned.
- 80% coverage remains met.

Acceptance (T-19 complete when):

- [ ] Start-review, approve, and reject endpoints behave per §6 and §7.
- [ ] `manage_sellers`/role enforcement and default-deny are verified.
- [ ] Rejection requires a non-empty reason; approval notes are optional.
- [ ] Terminal dossiers cannot be changed; reapplication is T-18.
- [ ] Only the submission row is mutated; documents/sessions/profile are untouched.
- [ ] Concurrency and duplicate-action tests pass.
- [ ] Audit/notification events are emitted per the approved integration; no adapters implemented in T-19.
- [ ] T-04 error shape and status conventions are used.
- [ ] Vitest/Supertest pass; 80% coverage.

---

## 15. Explicit out-of-scope responsibilities

T-19 must not implement:

- Seller registration, account/profile creation, or document upload/registration (T-09/T-18).
- Private document URL generation or storage (T-18/T-91).
- Product/video publishing gates (T-20).
- Seller classification changes.
- Notification adapters, templates, retries, or delivery (T-70).
- Audit-log storage, retention, or privileged monitoring (T-89/T-92).
- Email/SMS or external provider integration.
- Payout, escrow, order, or delivery workflows.
- Any reinstatement/reversal of a terminal decision unless a separate approved task defines it.

---

## 16. Cross-task changes and dependencies

- **T-18:** creates/submits dossiers; T-19 must not create submissions, accept documents, or set `unsubmitted`/`submitted`. T-18 must not set `under_review`/`approved`/`rejected` or write reviewer fields.
- **T-20:** read-only publishing gate. T-19 is the only task that sets final status. T-20 must check the latest terminal decision (`approved`) and no active submission; it must not change status.
- **T-02/T-03:** provide the submission table, five-value `CHECK`, partial unique active index, queue indexes, and any approved `review_started_at` column. No new T-19 business table is required unless the Owner approves distinct review-start metadata.
- **T-13:** authentication, role/permission middleware, default-deny, and `manage_sellers` enforcement.
- **T-70:** notification adapters/templates/retries; T-19 emits events only.
- **T-89/T-92:** append-only audit and privileged monitoring; T-19 emits audit events/calls the T-89 service only.
- **T-14:** step-up/re-auth is not mandated unless the Owner approves it for Super Admin moderation.
- **T-83/T-97:** admin dashboards may surface the queue read-only; they must not change verification status.
- **T-91:** not used by T-19.

Update T-03 §6.2 to include the `(status, submitted_at DESC)` moderation queue index and `(status, decided_at DESC)` reporting index. Update T-02 §10 to list T-19 as a downstream consumer of the submission table.

---

## 17. Pending Owner / T-70 / T-89 decisions

- Whether review start is mandatory before every final decision (this specification assumes yes; confirm).
- Whether the submission table needs distinct `review_started_at`/`review_started_by_user_id` columns, or whether `decided_at` remains the latest reviewer action with T-89 preserving start/final history.
- Whether a granular seller-verification permission is required instead of `manage_sellers`; if so, T-03 must add it and the permission matrix must be approved.
- Whether Super Admin moderation requires T-14 step-up/re-authentication.
- Notification events: exact events, recipient(s), templates, timing, outbox/retry behavior, and whether review-start notification is sent.
- Audit retention, redaction, and whether full decision notes are duplicated in audit.
- Rejection reason maximum length and whether supporting evidence/reference fields are required (this specification uses a single required `reason`, max 2000).
- Whether the Owner may override a terminal decision; this specification says no separate override is in scope.
- Reapplication eligibility window/attempt limits (T-18 pending; T-19 does not decide it).
- Queue default/filter/sort/pagination preferences and whether terminal dossiers are included by default.

---

## 18. Completion status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-18, T-13, and the applicable T-02/T-03 schema/index work are available; T-70/T-89 integrations are pending approval.  
**Database changes:** None created or executed.  
**Migration/status:** No migration or seed has been run. T-19 does not create a new business table under the current approved model.