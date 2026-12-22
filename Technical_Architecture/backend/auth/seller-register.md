# Seller Registration — T-09

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 2 — Authentication and User Management  
**Task ID:** T-09  
**Task Name:** Seller Registration  
**Version:** 1.0  
**Status:** Finalized Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Purpose

Implement public seller account registration for the unified `seller` role.

An eligible seller must submit:

- First name and last name.
- At least one of email or phone.
- A valid password.
- An explicit `individual` or `business` seller classification.
- A shop or business name.

T-09 creates the seller account and seller profile only. It must not accept
verification documents and must not create `seller_verification_records` or any
dossier submission; post-registration document upload, registration, and dossier
submission belong to T-18.

Contact verification belongs to T-11. Seller dossier review belongs to the
later seller onboarding and verification tasks.

## 2. Approved Decisions

### 2.1 Seller role and profile

- Public registration must assign exactly the existing role named `seller`.
- Clients must not be able to select, create, or change roles.
- No public registration endpoint may create `admin`, `super_admin`, or `owner`
  accounts.
- `seller_profiles.seller_type` accepts only `individual` or `business`.
- `seller_profiles.payout_status` begins at `pending_setup`.
- The seller account initially uses `pending_verification`.

Do not invent additional seller-type values or automatically mark a seller
verified.

### 2.2 Password and contacts

Reuse the T-08 customer registration decisions:

- Minimum 12 and maximum 64 Unicode code points.
- Maximum 72 UTF-8 bytes.
- bcrypt cost factor 12.
- No mandatory character-class combinations.
- Spaces and Unicode are allowed.
- Do not normalize or truncate passwords.
- Reject malformed unpaired UTF-16 surrogate code units.
- Email must be trimmed, ASCII-only, valid, at most 255 characters, and
  lowercased before storage and duplicate checking.
- Phone must use the approved Ethiopian `09`, `07`, `+2519`, or `+2517`
  formats and normalize local numbers to `+251`.
- At least one contact method is required.
- Duplicate email and phone values must be rejected safely.

Password validation must occur before hashing and before acquiring a database
transaction client.

### 2.3 Seller fields

| Field | Type | Required |
|---|---|---|
| `firstName` | string | Yes |
| `lastName` | string | Yes |
| `email` | string or null | At least one contact |
| `phone` | string or null | At least one contact |
| `password` | string | Yes |
| `sellerType` | string | Yes |
| `shopName` | string | Yes |
| `shopDescription` | string or null | No |

`verificationDocuments` is intentionally not part of T-09. Document upload,
metadata registration, and dossier submission are T-18 responsibilities after
registration.

Additional requirements:

- Trim first and last names.
- Combined trimmed first and last names must fit the database user
  `full_name` limit of 150 Unicode code points.
- `shopName` must be trimmed and must fit `seller_profiles.shop_name`,
  150 Unicode code points.
- `shopDescription`, if supplied, must be a string and must fit the database
  text field.
- `sellerType` must exactly match `individual` or `business`.
- `shopDescription` must not be used to encode sensitive identity or payment
  information.
- Reject unknown request fields, including role, account status,
  verification status, payout status, permissions, and review fields.

### 2.4 Individual and business metadata

T-09 accepts only classification and common shop metadata explicitly approved
in the requirements:

- `sellerType: individual`
- `sellerType: business`
- `shopName`
- optional `shopDescription`

Do not add unapproved tax identifiers, bank fields, legal addresses, discounts,
licenses, or payment-provider fields to this registration contract. Those
requirements require separate approved specifications.

## 3. Verification Dossier

T-09 does not manage the verification dossier. It creates only the seller
account and seller profile.

- T-09 must not accept `verificationDocuments` and must not create
  `seller_verification_records` or dossier submissions.
- Document upload, metadata registration, dossier submission, and status
  lifecycle are T-18 responsibilities after registration.
- The approved minimal document requirements are: individual → National ID;
  business → Business registration document. Additional requirements may be
  introduced later through approved policy. T-09 must not claim these documents
  are legally sufficient without Owner/legal approval.

## 4. API Contract

**Endpoint:** `POST /api/auth/register/seller`

| Property | Value |
|---|---|
| Method | POST |
| URL | `/api/auth/register/seller` |
| Access | Public |
| Content-Type | `application/json` |
| Authentication | Not required |

### 4.1 Request example

```json
{
  "firstName": "Meron",
  "lastName": "Tekle",
  "email": "meron@example.com",
  "phone": null,
  "password": "SecurePassword123",
  "sellerType": "individual",
  "shopName": "Meron Handmade",
  "shopDescription": "Traditional handmade marketplace items"
}
```

No `verificationDocuments` field is accepted. Document types and dossier
requirements are defined by T-18 (minimal: individual → National ID; business →
Business registration document).

### 4.2 Successful response

**Status:** `201 Created`

```json
{
  "success": true,
  "message": "Seller registered successfully. Verification is pending.",
  "user": {
    "id": 101,
    "firstName": "Meron",
    "lastName": "Tekle",
    "email": "meron@example.com",
    "phone": null,
    "role": "seller",
    "emailVerified": false,
    "phoneVerified": false,
    "sellerType": "individual",
    "shopName": "Meron Handmade"
  }
}
```

The profile has no verification-status field; dossier status is owned by T-18.

Rules:

- Never return passwords or password hashes.
- Never return verification document contents or unrestricted document URLs.
- Never return authentication tokens.
- Never expose which email or phone duplicate matched.
- `user.id` represents `users.user_id`.
- `sellerId` may be returned only if explicitly approved and consistently named;
  the base contract is not required to expose it.

### 4.3 Error responses

| Status | Description |
|---|---|
| `400` | Invalid or incomplete seller registration |
| `409` | Existing email or phone |
| `500` | Unexpected server error |

Use the T-08 generic duplicate message:

```json
{
  "success": false,
  "message": "Registration details already exist."
}
```

For validation:

```json
{
  "success": false,
  "message": "Invalid seller registration information."
}
```

Do not expose database constraints, SQL, stack traces, password values,
document storage internals, or protected references in error responses.

## 5. Database Transaction

Seller registration must use one PostgreSQL transaction:

1. Validate the complete request before hashing or acquiring a transaction.
2. Hash the password with bcrypt cost factor 12.
3. Resolve the existing `seller` role.
4. Insert the user with `pending_verification`.
5. Insert the seller profile.
6. Commit only after the user and profile rows are created successfully.

T-09 does not insert verification records or dossier submissions; those are
T-18 responsibilities.

Rules:

- Use the T-01 shared PostgreSQL pool.
- Use parameterized SQL.
- Roll back the user and seller-profile rows if any insert fails.
- Map only known email and phone unique violations to the generic conflict.
- Do not misreport an unrelated `23505` violation as a duplicate contact.
- Use the same normalized email and phone data used in T-08.
- Use `PENDING` or another exact ERD-approved status consistently; do not
  introduce inconsistent status names at application and database layers.

## 6. Initial Seller State

The initial state must be:

- User role: `seller`.
- Account status: `pending_verification`.
- Email verification: `false`.
- Phone verification: `false`.
- Seller type: submitted `individual` or `business`.
- Seller verification: not approved (no dossier exists yet; T-18 creates it).
- Payout status: `pending_setup`.

The seller must not be treated as approved or eligible to publish products
until the later verification workflow completes.

## 7. Rate Limiting

Apply the T-01 general API limit of 100 requests per minute.

An additional seller-registration limit is not approved. Do not invent or
enable a fixed registration-specific threshold unless the Owner approves it
and it is documented.

Rate-limit client identity must use only the T-01 trusted proxy configuration.
Invalid registration requests must follow a middleware order documented in
tests and must not expose request fields or credentials.

## 8. Testing

Use Vitest, Supertest, and the isolated PostgreSQL test database established
by T-01.

Required tests:

- Individual and business registrations succeed with valid data.
- Email-only, phone-only, and both-contact registrations succeed.
- Missing contact methods, invalid contacts, and malformed fields fail with
  `400`.
- Password rules match T-08 exactly.
- Seller type rejects all values except `individual` and `business`.
- Shop name and combined user name length constraints are enforced.
- Unknown role/status/permission/review fields are rejected.
- Duplicate email and phone return the same generic `409`.
- Concurrent duplicate registrations are handled safely.
- User and seller-profile inserts commit as one transaction.
- Any profile insert failure rolls back the user row.
- T-09 creates no verification records or dossier submissions.
- Missing `seller` role causes a safe centralized error and rollback.
- Initial account, profile, and payout states are correct; no dossier exists yet.
- No password, hash, token, OTP, or document content appears in the response.
- No approval or review decision occurs during registration.
- General and registration-specific rate-limit behavior matches the approved
  T-01 policy.

No test may connect to staging or production.

## 9. Acceptance Criteria

T-09 is complete when:

- [ ] `POST /api/auth/register/seller` is implemented.
- [ ] Public registration assigns only the `seller` role.
- [ ] Individual and business types are accepted only as approved.
- [ ] Email and phone validation matches T-08 normalization.
- [ ] Password validation and bcrypt cost match T-08.
- [ ] At least one contact method is required.
- [ ] Duplicate contacts return the generic conflict response.
- [ ] Seller profile is created atomically with the user; no dossier is created.
- [ ] Initial account, profile, and payout states are correct; no dossier exists yet.
- [ ] No seller is automatically approved or eligible to publish.
- [ ] No verification records, submission rows, document binaries, or secrets are
      created by T-09.
- [ ] No authentication token or verification code is generated.
- [ ] Unknown privileged fields are rejected.
- [ ] Database access uses parameterized SQL and the T-01 shared pool.
- [ ] T-04 centralized errors and status conventions are used.
- [ ] Vitest and Supertest tests pass.
- [ ] The project retains at least 80% statement, branch, function, and line
  coverage required by T-01.

## 10. Dependencies

| Task | Relationship |
|---|---|
| T-01 | Project foundation, shared pool, configuration, logging, and tests |
| T-02 | Users, roles, and seller profiles structures (no verification records) |
| T-03 | Seller role seed and database constraints |
| T-04 | Validation, JSON errors, status conventions, and not-found handling |
| T-08 | Shared contact, password, duplicate, and registration conventions |
| T-11 | Contact and account verification |

Seller document upload/storage and final seller approval workflows remain
separate tasks and must not be silently completed inside T-09.

## 11. Completion Status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-01 through T-04 and T-08 are implemented
and test-ready.
