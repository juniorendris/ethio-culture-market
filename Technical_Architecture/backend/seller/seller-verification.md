# Seller Verification Dossier — T-18

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 3 — Seller Registration and Verification  
**Task ID:** T-18  
**Task Name:** Seller Verification Dossier  
**Version:** 1.0  
**Status:** Finalized Planning Specification — Ready for Implementation After T-09/T-13 and Storage Approval
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Objective

T-18 implements seller identity-document and verification-dossier management.

It must support:

- Secure document upload metadata.
- Protected object-storage references.
- Seller dossier submission.
- Seller-visible verification status.
- Reapplication after rejection.
- Secure private-file access for the seller and authorized reviewers.
- Preservation of verification-history records.

T-18 creates and tracks dossier evidence only. T-19 performs final staff
approval or rejection. T-18 must not let the seller approve its own
application or publish active products.

## 2. Ownership and Scope

T-18 owns:

- Seller verification-record creation and submission.
- Protected private document references.
- Signed upload/session creation with an approved storage integration.
- Seller dossier status tracking.
- Reapplication workflow after an approved rejection state.
- Private file access for the owning seller and authorized staff.
- Append-only verification history at the record level.
- Consistency between dossier records and `seller_profiles.verification_status`.

T-18 does not own:

- Seller account or profile registration.
- Email or phone contact verification.
- Final seller approval or rejection.
- Payout setup.
- Product or video publishing.
- Public document URLs.
- Storage provider selection.
- Seller profile classification changes.

## 3. Dependencies

- T-09 creates the seller account and seller profile.
- T-10 provides authentication and session identity.
- T-13 provides seller and staff role enforcement.
- T-17 provides the seller profile and immutable ownership identity.
- T-19 performs final moderation decisions.
- T-20 prevents unapproved sellers from publishing.
- T-02/T-03 provide `seller_verification_records` and its approved constraints.
- T-93 private/public storage configuration provides approved private storage
  and signed access.

The storage provider, allowed document types, MIME types, size limits, retention
period, and virus-scanning behavior remain outside T-18 until approved.

## 4. ERD Data

T-18 uses `seller_verification_records`:

| Column | PostgreSQL type | Use |
|---|---|---|
| `verification_record_id` | `BIGINT` identity | Verification history record ID |
| `seller_id` | `BIGINT` foreign key | Owning seller |
| `document_type` | `VARCHAR(80)` | Document category |
| `document_reference` | `TEXT` | Protected file reference |
| `verification_status` | `VARCHAR(30)` | Record status |
| `reviewed_by_user_id` | `BIGINT` nullable foreign key | Reviewer |
| `review_notes` | `TEXT` nullable | Review comments |
| `submitted_at` | `TIMESTAMPTZ` | Submission time |
| `reviewed_at` | `TIMESTAMPTZ` | Review time |

T-18 must keep the seller profile status consistent with the dossier state.
It must not store document binaries or plaintext secrets in PostgreSQL.

## 5. Status and Scope

The ERD does not publish an approved value list for
`seller_verification_records.verification_status` or
`seller_profiles.verification_status`. T-18 must reuse only T-02/T-03-approved
values. It must not add names such as `uploaded`, `approved`, `rejected`, or
`pending_review` to database constraints without an approved ERD alignment.

The document-type catalog is also not explicitly approved. T-18 must not
invent a final legal-document list. It may accept document metadata only after
a stable approved catalog exists or clearly return `400` for unsupported types.

## 6. API Contract

The exact endpoint names must be confirmed against T-21/T-22 frontend work
before implementation. The recommended contracts are:

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/sellers/me/verification` | Read own dossier status and references |
| `POST` | `/api/sellers/me/verification/upload-session` | Obtain an approved private upload session |
| `POST` | `/api/sellers/me/verification/documents` | Register uploaded document metadata |
| `POST` | `/api/sellers/me/verification/submit` | Submit the dossier for moderation |
| `GET` | `/api/sellers/me/verification/documents/:documentId/private-url` | Obtain short-lived private access |
| `POST` | `/api/sellers/me/verification/reapply` | Start an approved reapplication |

No endpoint may be claimed as final until T-18 implementation review confirms
the route names and access contract.

T-18 must not invent public download URLs or public object URLs.

## 7. Upload and Dossier Flow

Recommended execution order:

```text
Seller requests private upload session
  → authenticate
  → authorize seller role
  → resolve seller profile
  → validate document type and approved storage metadata
  → create provider upload session
  → return short-lived upload capability
```

After provider upload succeeds:

```text
Seller registers document metadata
  → authenticate and authorize
  → validate protected reference
  → verify reference belongs to the same upload session
  → insert verification record
  → keep dossier in submitted/unreviewed state
  → return safe document metadata
```

The API must not receive, store, or log document binary content. Binary uploads
must use approved direct or signed upload mechanics.

## 8. Submission Flow

Before dossier submission:

- The seller account must exist and be role `seller`.
- The seller profile must exist and belong to `req.user.id`.
- At least one verification record must exist.
- Required document types must match the approved catalog.
- Records must be in an allowed unsubmitted/reapplication state.
- Existing dossier records must not be silently replaced or altered.

Submission must be transactional:

1. Lock the seller profile and dossier records.
2. Verify seller ownership.
3. Verify required document evidence.
4. Create or update the dossier submission state using ERD-approved statuses.
5. Synchronize `seller_profiles.verification_status`.
6. Commit.
7. Notify T-19 moderation workflow through T-19/T-70 infrastructure only if
   approved.

T-18 must not set final verification approved/rejected status itself.

## 9. Reapplication Flow

A rejected seller may reapply only if T-19 and T-02/T-03 approved a reapplication
state and T-18 eligibility rule.

Reapplication must:

- Preserve prior verification-history records.
- Create superseding records or a new submission rather than rewriting reviewed
  records.
- Clear or supersede only T-18-owned unapproved review metadata.
- Preserve `reviewed_by_user_id`, review notes, and review timestamps for
  historical records.
- Set a new dossier state using approved ERD values.
- Never reuse the previous private document without explicit seller
  confirmation.

T-18 must not silently enable reapplication when no rejection policy exists.

## 10. Private File Access

Private file access requires:

- Authenticated seller or authorized Admin/Super Admin/other approved reviewer.
- Ownership verification for seller access.
- Review permission verification for staff access.
- Short-lived signed or provider-controlled access.
- No permanent public URL.
- No document reference disclosure to unrelated users.
- Audit logging for reviewer access where T-92/T-60 audit requirements apply.

The seller may access own dossier documents.

Authorized review access is handled through T-13/T-19; T-18 must not infer
staff authority from a role name alone if permission grants are not approved.

## 11. File and Storage Rules

Until the Owner approves storage specifics:

- Provider selection is unresolved.
- MIME allowlist is unresolved.
- Maximum file size is unresolved.
- Per-dossier limits are unresolved.
- Virus/malware scanning is unresolved.
- Retention and deletion policy is unresolved.
- Signed URL lifetime is unresolved.

T-18 must not silently set legal-document types or limits. It may validate
provider-neutral placeholders only when T-93 storage configuration and T-02/
T-03 constraints approve them.

## 12. Backend File Structure

Use the T-01 feature-based structure:

```text
backend/src/features/seller/
├── seller.routes.js
├── seller-verification.routes.js
├── seller-verification.controller.js
├── seller-verification.service.js
├── seller-verification.repository.js
└── seller-verification.validation.js
```

Shared storage integration belongs in a feature-adapter or shared storage
module, not in the controller or feature repository.

## 13. Responsibilities

| File | Responsibility |
|---|---|
| `seller-verification.routes.js` | Mount verification endpoints |
| `.validation.js` | Validate document metadata and route IDs |
| `.controller.js` | Receive request, call service, return T-04 response |
| `.service.js` | Ownership, dossier state, submission/reapplication rules |
| `.repository.js` | Parameterized dossier and profile SQL |

The T-13 authenticate and role middleware runs before validation.

## 14. Database Requirements

T-18 uses:

- `users`
- `seller_profiles`
- `seller_verification_records`

Ownership SQL must bind dossier rows to the authenticated seller:

```sql
SELECT *
FROM seller_verification_records
WHERE verification_record_id = $1
  AND seller_id = $2;
```

Seller resolution:

```sql
SELECT seller_id
FROM seller_profiles
WHERE user_id = $1;
```

Insert a dossier record:

```sql
INSERT INTO seller_verification_records (
  seller_id,
  document_type,
  document_reference,
  verification_status,
  submitted_at
) VALUES (
  $1, $2, $3, $4, NOW()
)
RETURNING verification_record_id, document_type, verification_status;
```

Review fields must not be assigned by T-18:

- `reviewed_by_user_id`
- `review_notes`
- `reviewed_at`

T-18 may create or update unreviewed dossier status only. T-19 owns final
review decisions.

## 15. Transaction and Concurrency

Submission and reapplication must use transactions:

- Lock the owned seller profile.
- Lock applicable dossier records.
- Verify ownership and submitted document set.
- Preserve prior history.
- Commit profile-status and dossier-status changes together.
- Roll back on failure.
- Release the T-01 shared pool client.

Concurrent submission and reapplication must not create duplicate active
submissions if T-03 adds or requires a partial unique constraint.
T-18 must coordinate with T-03 rather than invent such a constraint here.

## 16. Testing Requirements

Use Vitest, Supertest, and the isolated PostgreSQL test database.

Required tests:

- Seller can create or register an own dossier upload.
- Cross-seller dossier access returns `403`.
- Public or unrelated document references cannot be accessed.
- Upload metadata cannot insert document binaries.
- Unsupported document types are rejected if catalog approval exists.
- Missing required dossier documents rejects submission.
- Submission updates dossier/profile statuses atomically.
- T-19-only review fields cannot be supplied or changed by the seller.
- Reapplication preserves prior verification history.
- Concurrent submissions do not create duplicate approved or active dossiers.
- Private URL lifetime is short and provider access is authorized.
- Signed upload/session credentials never appear in logs or public responses.
- T-13 staff permission checks are enforced.
- T-04 centralized response/error handling is used.

No test may connect to staging or production.

## 17. Acceptance Criteria

T-18 is complete when:

- [ ] Seller dossier document metadata can be created securely.
- [ ] Documents are stored privately with protected references.
- [ ] Dossier submission is transactional.
- [ ] Seller-visible status is consistent with the profile.
- [ ] Reapplication preserves verification history.
- [ ] Sellers cannot review or approve their own dossiers.
- [ ] Cross-seller private-file access is denied.
- [ ] Authorized staff access is permission-checked.
- [ ] T-19 performs final approval/rejection.
- [ ] No document binaries or public URLs are stored in PostgreSQL.
- [ ] No unapproved document catalog or status list is invented.
- [ ] T-01 pool, T-04 responses, and T-13 authorization are used.
- [ ] Vitest and Supertest tests pass.
- [ ] Minimum 80% statement, branch, function, and line coverage remains met.

## 18. Dependencies

| Task | Relationship |
|---|---|
| T-01 | API, worker, pool, and test foundation |
| T-02 | `seller_verification_records` migration |
| T-03 | Approved dossier status/constraint/index support |
| T-04 | Validation and centralized API errors |
| T-09 | Seller account/profile creation |
| T-10 | Authentication |
| T-13 | Role and permission authorization |
| T-17 | Seller profile ownership |
| T-19 | Final approval/rejection |
| T-20 | Publishing restriction |
| T-93 | Private/public storage configuration |

## 19. Out of Scope

T-18 must not implement:

- Seller registration.
- Email/phone verification.
- Final seller approval or rejection.
- Rejection reasons or appeal workflows owned by T-19.
- Payout operations.
- Product publishing.
- Public document storage.
- Automatic document verification.
- AI document authenticity decisions.
- Legal-document catalog approval.

## 20. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-18-seller-verification

# Implement only T-18 dossier and private-file operations

git add .
git commit -m "[T-18] Implement seller verification dossier"

git push origin feature/T-18-seller-verification
```

## 21. Completion and Approval

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Owner-review items:**

1. Exact dossier endpoints must be confirmed for T-21/T-22 frontend integration.
2. Document types and verification-status values require approval.
3. Storage provider, MIME/size limits, retention, scanning, and signed URL
   lifetime require T-93 approval.
4. Reapplication eligibility and duplicate-submission constraints require
   T-19/T-03 approval.

**Completion status:** Ready for implementation after the above storage and
document-policy decisions are approved or clearly marked as deferred.
