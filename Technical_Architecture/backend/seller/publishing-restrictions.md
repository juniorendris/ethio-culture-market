# Seller Publishing Restrictions — T-20

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 3 — Seller Registration and Verification  
**Task ID:** T-20  
**Task Name:** Seller Publishing Restrictions  
**Version:** 1.0  
**Status:** Finalized planning specification — ready for implementation after T-18/T-19 and the applicable T-02/T-03 query support; no implementation, no migrations  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Purpose and scope

T-20 defines the backend enforcement rules that:

- Allow only sellers whose seller verification dossier is currently approved to publish/activate products or videos.
- Ensure sellers can mutate only their own shop, products, videos, inventory, and related resources.
- Keep publishing decisions read-only with respect to verification status.

T-20 does **not** upload or register documents (T-18), review or decide dossiers (T-19), approve products or videos (T-25/T-35), implement CRUD, or send notifications (T-70).

The governing verification rule is:

- `seller_profiles.verification_status` is removed.
- `seller_verification_submissions.status` is the single source of truth.
- A seller is publish-eligible only when:
  1. The latest terminal decision (`approved` or `rejected`) is `approved`, and
  2. There is no active (`submitted` or `under_review`) submission.
- An unsubmitted draft alone does not make a seller ineligible, but it also does not create eligibility.

T-19 is the only task that sets `under_review`, `approved`, or `rejected`. T-20 must never change verification status.

---

## 2. Approved decisions and scope boundaries

- T-18 creates/submits dossiers; T-19 reviews/decides; T-20 gates public publishing and ownership.
- Publishing/activation requires an approved seller dossier and, where applicable, the product/video's own approval/moderation status.
- Ownership is enforced for every mutation: a seller can mutate only resources owned by their seller account.
- Cross-seller access to an existing resource returns `403`; a nonexistent resource returns `404`. This matches T-17's public cross-seller policy.
- T-04 defines the error contract. HTTP `422` is not a T-04 status.
- T-20 does not retroactively deactivate existing active products/videos unless a separate approved revocation/takedown workflow exists. This is an explicit interpretation pending Owner confirmation (see §16).
- Inventory and shop mutations are ownership-gated; they are not approval-gated unless the Owner later approves that stricter rule.

### Out of scope for this task

- Document upload/session/private access (T-18).
- Dossier review/final decisions (T-19).
- Product creation/update/moderation CRUD (T-24/T-25).
- Video upload/processing/moderation CRUD (T-33/T-34/T-35).
- Shop/profile CRUD (T-17) and inventory CRUD (T-28).
- Public feed/query implementation (T-26/T-27/T-36) beyond the eligibility filter rule defined here.
- Notifications, audit storage, monitoring, and retention (T-70/T-89/T-92).

---

## 3. Actors and enforcement context

- Sellers: own and request mutations; must be publish-eligible for public activation.
- Admin/Super Admin: may perform moderation/approval actions in their own tasks (T-25/T-35); those tasks must also apply the seller gate when setting public approval where required.
- Owner: read-only for marketplace operations under T-13; does not bypass T-20.
- Customers: read public catalog/feed; T-20 does not govern customer reads beyond the public filter rule.

Authorization uses T-13 role/permission middleware and default-deny. T-20 adds resource ownership and verification eligibility checks. Client-supplied `sellerId`, `userId`, status, or approval fields are ignored or rejected.

---

## 4. Prerequisites and dependencies

- T-18 must have created `seller_verification_submissions` with the five-value status and the partial unique index for one active submission per seller.
- T-19 must be able to set `under_review`, `approved`, and `rejected` and record reviewer/decision fields.
- T-13 must provide authentication, role/permission, and default-deny authorization.
- T-04 must provide validation and centralized JSON errors.
- T-02/T-03 must provide the submission table/indexes needed for eligibility queries and a per-seller serialization mechanism if the Owner approves strict concurrency control.
- T-24/T-25 (products), T-33/T-34/T-35 (videos), T-17 (shop), and T-28 (inventory) must invoke the T-20 guard at the defined points.
- No migration, seed, or code has been created or executed.

---

## 5. Enforcement points

T-20 is a policy/guard specification. The owning tasks implement the calls.

| Operation/task | Ownership check | Verification/publish gate | Additional state check |
|---|---|---|---|
| Create product (T-24) | Seller from auth; reject client `sellerId` | Required when the resulting product status would be publicly listed (`approved`) | Product validation per T-24 |
| Update product status to `approved`/public (T-24/T-25) | Owner = seller | Required | Only valid source states per T-25 |
| Edit non-status product fields (T-24) | Owner = seller | Not required unless the edit causes a public re-approval/activation; T-25 owns re-review | T-24 validation |
| Deactivate/hide own product (T-24/T-25) | Owner = seller | Not required (not publishing) | Valid transition per T-25 |
| Product public read/feed (T-26/T-27/T-36) | Public | Filter to products whose seller is currently publish-eligible where the product is `approved` | Public visibility rules |
| Create/upload video (T-33) | Owner = seller via product | Required when the video is enabled for public display | Upload validation per T-33 |
| Process/publish video (T-34) | Owner = seller | Required when setting public/active display | Processing state per T-34 |
| Approve/hide/remove video (T-35) | Owner or authorized reviewer | Seller gate required for the owner-facing approval path; reviewer moderation follows T-35 | Video moderation status per T-35 |
| Public video feed (T-36) | Public | Filter to videos with approved moderation and a publish-eligible seller | Public visibility rules |
| Update shop/profile (T-17) | Owner = seller | Not required for profile/shop edits | T-17 validation |
| Inventory adjustment (T-28) | Owner = seller | Not required unless the Owner approves an approval-gated inventory rule | Stock validation per T-28 |

Definitions:

- **Publish/activate:** any transition that makes a product or video publicly discoverable/listable, including creation directly as public, draft→public, pending_review→approved, and inactive→approved reactivation.
- **Publish-eligible seller:** a seller with a latest terminal `approved` decision and no active submission (§6).
- **Ownership:** the resource's seller matches the authenticated seller's seller account, resolved server-side.

---

## 6. Seller eligibility decision

Use a deterministic, read-through check (no long-lived cache by default):

```text
isSellerPublisheligible(sellerId):
  latestTerminal = latest submission for seller where status IN ('approved','rejected')
                   ordered by decided_at DESC, submission_id DESC
  if no latestTerminal: return false
  if latestTerminal.status == 'rejected': return false
  if any submission for seller has status IN ('submitted','under_review'): return false
  if latestTerminal.status == 'approved': return true
  return false
```

Rules:

- An unsubmitted draft does not block eligibility and does not confer it.
- A rejected latest terminal decision blocks publishing, even if an older approved submission exists.
- A new active (`submitted`/`under_review`) submission blocks publishing even if an earlier submission is approved.
- Eligibility is based on the submission row, never on a profile status column or document status.
- T-20 must not expose the rejection reason, reviewer identity, notes, or document details in the client error.
- If the Owner later approves a rule that an active reapplication should not block publishing, this function must be updated and T-18/T-19 aligned.

### 6.1 Seller-facing eligibility endpoint

`GET /api/sellers/me/publish-eligibility`

- Auth: authenticated seller bearer token via T-10/T-13; no body or query parameters.
- Service: resolve the seller from the token, compute eligibility per the function above, and return a read-only result. No state change.
- The endpoint is intended for seller UI guidance (for example, disabling publish buttons and showing a generic reason).

**Response `200` (ineligible because an active submission exists):**

```json
{
  "success": true,
  "message": "Seller publishing eligibility retrieved.",
  "data": {
    "sellerId": 42,
    "publishEligible": false,
    "latestSubmissionStatus": "under_review",
    "latestTerminalStatus": "approved",
    "activeSubmission": true,
    "reasonCode": "ACTIVE_SUBMISSION",
    "checkedAt": "2026-12-21T10:00:00.000Z"
  }
}
```

**Response `200` (eligible):**

```json
{
  "success": true,
  "message": "Seller publishing eligibility retrieved.",
  "data": {
    "sellerId": 42,
    "publishEligible": true,
    "latestSubmissionStatus": "approved",
    "latestTerminalStatus": "approved",
    "activeSubmission": false,
    "reasonCode": "ELIGIBLE",
    "checkedAt": "2026-12-21T10:00:00.000Z"
  }
}
```

| Field | Type | Description |
|---|---|---|
| `sellerId` | integer | Authenticated seller's seller ID |
| `publishEligible` | boolean | Whether publishing/activation is currently allowed |
| `latestSubmissionStatus` | string \| null | Latest submission status (any status), or null |
| `latestTerminalStatus` | string \| null | Latest `approved`/`rejected` status, or null |
| `activeSubmission` | boolean | Whether a `submitted`/`under_review` submission exists |
| `reasonCode` | string | `ELIGIBLE`, `NO_TERMINAL_DECISION`, `REJECTED_TERMINAL`, or `ACTIVE_SUBMISSION` |
| `checkedAt` | string (ISO-8601) | Server evaluation time |

Rules:

- Do not include rejection reasons, reviewer identity/notes, document details, or submission IDs beyond what is necessary; the fields above are sufficient for UI guidance.
- `NO_TERMINAL_DECISION` covers no submission or only an `unsubmitted` draft.
- Read-only; no cache by default. If a short cache is approved, define TTL and invalidation on T-19 decisions.

**Errors:** `401` unauthenticated; `403` not a seller/not authorized; `404` seller profile not found; `500` unexpected. No `400` (no input parameters).

### 6.2 Publish-attempt guard responses from owning endpoints

T-20 does not own the product/video CRUD paths; T-24/T-25/T-33/T-34/T-35 own their full contracts. When a publish/activation is attempted, the owning endpoint must run the eligibility and ownership guards and return:

| Action | Illustrative request (path/body are examples only) | Success | Denied |
|---|---|---|---|
| Activate/update product to `approved` | `PATCH /api/products/{id}` with `{"status":"approved"}` | `200` with the updated product per T-24/T-25 | `403` generic denial |
| Create a product directly as public/approved | `POST /api/products` with public status in the body | `201` with the created product per T-24 | `403` generic denial |
| Approve a video for public display | `PATCH /api/videos/{id}/moderation` with `{"moderationStatus":"approved"}` | `200` with the updated video per T-35 | `403` generic denial |

Denied publish response (T-04 shape):

```json
{
  "success": false,
  "message": "Seller verification is not current for publishing."
}
```

Cross-seller access to an existing resource:

```json
{
  "success": false,
  "message": "You do not have permission to access this resource."
}
```

Nonexistent resource:

```json
{
  "success": false,
  "message": "Resource not found."
}
```

Rules:

- The owning endpoint must not leak rejection reasons, reviewer notes, document details, or submission IDs; clients can call `GET /api/sellers/me/publish-eligibility` for guidance.
- T-20 mandates the guard and the `403`/`404` behavior; exact paths, schemas, and additional errors remain the owning tasks' responsibility.
- A successful publish still requires any applicable product/video approval/moderation state from T-25/T-35.

### Concurrency/serialization

A publish and a T-18/T-19 status change must not race in a way that publishes based on stale eligibility.

- T-20 should acquire a per-seller serialization lock (for example, lock the seller row or use a PostgreSQL advisory lock keyed by seller ID) before reading eligibility and before committing the publish.
- T-18 when creating a submission and T-19 when changing a submission must use the same per-seller lock (or an equivalent unique/constraint-based guard) so a new active submission cannot slip in between the eligibility check and the publish.
- If strict per-seller serialization is not approved, T-20 must at least re-read eligibility inside the publish transaction and accept a narrow race; the residual risk must be documented.
- This serialization requirement is a cross-task T-18/T-19/T-20 implementation decision and is pending confirmation.

---

## 7. Ownership and resource rules

- Resolve the seller from the authenticated user via `seller_profiles.user_id`; never accept `sellerId` as proof.
- For updates/deletes/moderation actions, load the resource and compare its seller to the authenticated seller.
- Existing resource owned by another seller → `403 Forbidden`.
- Nonexistent or malformed resource identifier → `404 Not Found`.
- For creates, derive the seller from the authenticated user and reject any client-supplied seller/user ID.
- For nested resources (product variants, video-to-product, inventory items), resolve through the parent and verify the parent seller.
- Shop/profile mutations follow T-17; inventory mutations follow T-28. T-20 defines the ownership rule and requires those tasks to enforce it.
- Public reads are filtered, not ownership-checked; the feed/query must not return non-publish-eligible sellers' approved listings unless the Owner approves otherwise.

---

## 8. Product and video status rules

### Products

ERD product statuses: `draft`, `pending_review`, `approved`, `rejected`, `inactive`.

- `approved` is the publicly listed state.
- Setting a product to `approved` from `draft`, `pending_review`, or `inactive` requires a publish-eligible seller.
- Creating a product directly as `approved` requires a publish-eligible seller.
- Editing non-status fields on an already `approved` product requires ownership; if the edit requires re-review (T-25), T-25 moves it out of `approved` and T-20 gates re-approval.
- Changing to `rejected` or `inactive` is not publishing; ownership and T-25 transition rules apply. T-20 does not force deactivation.
- T-20 must not approve products or decide product moderation; T-25 owns that.

### Videos

ERD video moderation statuses: `pending`, `approved`, `rejected`, `hidden`, `removed`.

- Only `approved` videos are publicly displayed (ERD rule).
- Setting a video to `approved`/public display requires both:
  1. The video's moderation approval (T-35), and
  2. A publish-eligible seller.
- Video ownership is resolved through its product; the product seller must match the authenticated seller for owner actions.
- `hidden`/`removed` are not publishing; follow T-35 and ownership.
- T-20 must not perform video moderation or transcoding; T-34/T-35 own those.

### Existing active content

T-20 blocks new publication/activation but does not automatically deactivate already-active products/videos when a seller's eligibility changes. Retroactive takedown/revocation is a separate approved workflow. If the Owner requires immediate deactivation, T-20 must define the trigger and transaction.

---

## 9. Database, queries, and constraints

T-20 requires no schema changes or new tables under the current model.

Required query support:

- Latest terminal submission per seller: `ORDER BY decided_at DESC, submission_id DESC` where `status IN ('approved','rejected')`.
- Active submission check: `status IN ('submitted','under_review')` for the seller.
- Existing T-03 indexes on `(seller_id, status)` and the partial unique active index support these queries; T-03 should also ensure a `(seller_id, decided_at DESC)` index for deterministic latest-terminal lookup.
- T-19/T-18 writes must use the per-seller serialization described in §6.

Constraints/invariants:

- No profile status column and no document-level status/reviewer fields may be used by T-20.
- The five-value submission `CHECK` and partial unique active index remain in force.
- T-20 must not create, update, or delete verification rows.
- If an explicit eligibility snapshot/version is added later, T-02 must define it; this specification does not add one.

---

## 10. Transactions and concurrency

- Perform ownership and eligibility checks inside the same transaction as the state-changing write where the database supports it.
- Lock the resource being mutated (or use the owning task's established row locks) and the seller eligibility serialization lock in a consistent order to avoid deadlocks.
- Re-read eligibility after acquiring locks and immediately before the publish transition; do not rely on a value read before the transaction.
- If eligibility fails after locking, roll back and return `403` (or `404` for a nonexistent resource, per ownership rules).
- Concurrent T-19 decisions: the per-seller serialization/lock ensures the publish sees the final committed decision; if a decision commits first, re-evaluate. Do not publish based on a pre-decision snapshot.
- Keep lock ordering consistent (resource/seller/verification) across T-20 and the owning tasks.
- Release pool clients in all paths; roll back on failure.

---

## 11. T-04 error contract and examples

Allowed statuses used by T-20: `400`, `401`, `403`, `404`, `409`, `500` (plus T-04's other defined operational codes such as `413`, `429`, `502`, `503` where a specific contract requires them). HTTP `422` is not used.

| Status | Condition |
|---|---|
| `400` | Malformed input/identifier or invalid transition parameters |
| `401` | Missing/invalid authentication |
| `403` | Seller is not publish-eligible; cross-seller access to an existing resource; missing permission |
| `404` | Resource or identifier does not exist |
| `409` | Invalid state/transition for the operation (where the owning task defines one) |
| `500` | Unexpected server error (transaction rolls back) |

Examples:

```json
// 403 — seller dossier is not currently approved / has an active submission
{
  "success": false,
  "message": "Seller verification is not current for publishing."
}
```

```json
// 403 — cross-seller access to an existing resource
{
  "success": false,
  "message": "You do not have permission to access this resource."
}
```

```json
// 404 — resource not found
{
  "success": false,
  "message": "Resource not found."
}
```

Do not include rejection reasons, reviewer notes, document details, or internal submission identifiers in client errors.

---

## 12. Logging, audit, and monitoring

- Log denied publish/ownership attempts with: seller ID, resource type/ID (if available), reason code (`not_approved`, `rejected_terminal`, `active_submission`, `cross_seller`, `not_found`), endpoint, and request ID.
- Never log rejection reasons, reviewer notes, document references/binaries, tokens, or signed URLs.
- Denied seller actions are application/monitoring events; T-89 append-only audit is required only where the Owner/T-89 policy defines privileged or security-relevant actions. T-92 monitors repeated denials and abuse.
- Public read filters should not generate per-request denial logs; use metrics/counters instead.
- Ensure logs do not reveal whether a resource exists versus whether the seller is ineligible when that would leak information; follow T-17's `403` vs `404` policy.

---

## 13. Tests and acceptance criteria

Use Vitest, Supertest, and the isolated PostgreSQL test database.

Required tests:

- Approved seller with no active submission can create/activate a product and approve/publish a video.
- Rejected latest terminal cannot publish, even with an older approved submission.
- `submitted` or `under_review` submission blocks publishing even with an earlier approved submission.
- Unsubmitted draft alone does not grant or block eligibility (per §6).
- `GET /api/sellers/me/publish-eligibility` returns correct `publishEligible`/`reasonCode` for eligible, no-terminal, rejected-terminal, and active-submission cases, and never leaks rejection reasons/notes/reviewer data; `401`/`403`/`404` behavior is correct.
- Seller with no submission cannot publish.
- Cross-seller update/delete/moderation returns `403` for an existing resource and `404` for a nonexistent one.
- Unauthenticated requests return `401`; missing permissions return `403`.
- Non-status product edit by the owner succeeds without an approval gate unless re-approval is required.
- Reactivating an `inactive` product requires eligibility.
- Video public approval requires both video moderation approval and seller eligibility.
- Existing active product/video is not auto-deactivated by T-20 (current interpretation).
- Concurrent publish vs T-19 decision uses the agreed serialization and never publishes on stale eligibility.
- T-20 never writes verification status, documents, sessions, or profile fields.
- `422` is never returned; T-04 error shape is used.
- 80% coverage remains met.

Acceptance (T-20 complete when):

- [ ] The eligibility function and enforcement matrix are implemented/invoked by the owning tasks.
- [ ] `GET /api/sellers/me/publish-eligibility` is implemented, read-only, and returns accurate eligibility/reason codes without sensitive data.
- [ ] Publish/activation requires an approved seller and any required product/video moderation approval.
- [ ] Ownership is enforced for all mutations with the documented `403`/`404` behavior.
- [ ] Existing active content is not auto-deactivated unless a separate approved workflow exists.
- [ ] Concurrency/race tests pass under the agreed serialization.
- [ ] No verification/document/profile writes or profile status reads occur.
- [ ] T-04 errors and logging/monitoring rules are followed.
- [ ] Vitest/Supertest pass; 80% coverage.

---

## 14. Explicit out-of-scope responsibilities

T-20 must not implement:

- Dossier upload, registration, submission, or private access (T-18).
- Dossier review/final decisions (T-19).
- Product/video CRUD, image/variant handling, transcoding, or moderation decisions (T-24/T-25/T-33/T-34/T-35).
- Shop/profile or inventory CRUD (T-17/T-28).
- Public catalog/feed query implementation beyond the eligibility filter rule (T-26/T-27/T-36).
- Retroactive deactivation/revocation workflows unless a separate approved task defines them.
- Notifications, audit storage, monitoring, or retention (T-70/T-89/T-92).
- Any bypass for Owner/Super Admin; T-13 governance rules still apply.

---

## 15. Cross-task changes and dependencies

- **T-18/T-19:** T-20 is a read-only consumer of submission status. T-18 must not set terminal statuses; T-19 must not change publishing. If per-seller serialization is adopted, T-18 submission creation and T-19 status updates must use the same seller-level lock/guard.
- **T-20:** exposes read-only `GET /api/sellers/me/publish-eligibility` and mandates the eligibility/ownership guard in owning publish endpoints; T-20 does not implement product/video CRUD.
- **T-24/T-25:** product CRUD/approval must invoke the ownership and publish gates; T-25 owns product status transitions and re-review.
- **T-33/T-34/T-35/T-36:** video upload/processing/moderation/feed must invoke the ownership and seller-eligibility gates; T-35 owns video moderation status.
- **T-17/T-28:** shop/profile and inventory mutations must enforce ownership; T-20 defines the rule, those tasks implement their resources.
- **T-13:** authentication, role/permission, default-deny, and ownership middleware.
- **T-04:** validation and centralized JSON errors.
- **T-02/T-03:** submission table/indexes, partial unique active index, and any per-seller serialization support. No new T-20 business table.
- **T-89/T-92:** audit/monitoring per §12; T-20 does not store audit records itself unless the approved integration says otherwise.
- **T-70:** not used by T-20; T-19 handles seller decision notifications.

Update T-03 §6.2 to ensure a `(seller_id, decided_at DESC)` index for latest-terminal lookups. Update T-02 §10 to list T-20 as a read-only consumer of submission status.

---

## 16. Pending Owner / implementation decisions

- Whether T-20 must retroactively deactivate/hide existing active products/videos when a seller's eligibility is lost or a new reapplication is submitted; current spec does not.
- Whether inventory/shop mutations should be approval-gated in addition to ownership-gated; current spec treats them as ownership-gated only.
- Whether an active reapplication should block publishing; current spec blocks it per T-18's "no active submission" rule.
- Exact product/public-status mapping (`approved` as the public state) and any T-25-specific exceptions.
- Per-seller serialization mechanism (seller row lock vs advisory lock) and whether T-18/T-19 must cooperate.
- Cache policy: default no cache; if a short TTL is approved, define TTL, invalidation on T-19 decisions, and race behavior.
- Whether public feeds/queries must exclude non-publish-eligible sellers' approved listings in all cases or only at write/activation time.
- Whether Owner/Super Admin moderation actions require additional T-14 step-up authentication.
- Rejection/eligibility messaging: keep generic messages; confirm no additional client-facing reason is allowed.

---

## 17. Completion status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-18/T-19 and the applicable T-02/T-03 query/serialization support are available.  
**Database changes:** None created or executed.  
**Migration/status:** No migration or seed has been run. T-20 requires no new business table under the current model.