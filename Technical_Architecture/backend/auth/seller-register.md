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
- Verification dossier metadata.

T-09 creates the seller account, seller profile, and initial verification
record(s). It does not approve a seller, generate verification codes, issue
authentication tokens, upload document files, or implement seller identity
review.

Contact verification belongs to T-11. Seller dossier review belongs to the
later seller onboarding and verification tasks.

## 2. Approved Decisions

### 2.1 Seller role and profile

- Public registration must assign exactly the existing role named `seller`.
- Clients must not be able to select, create, or change roles.
- No public registration endpoint may create `admin`, `super_admin`, or `owner`
  accounts.
- `seller_profiles.seller_type` accepts only `individual` or `business`.
- `seller_profiles.verification_status` begins in a status permitted by the
  ERD and database constraints.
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
| `verificationDocuments` | array | Yes |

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

The seller profile and verification record structure must preserve protected
document references rather than document binaries.

Use an array named `verificationDocuments`, where each item contains:

```json
{
  "documentType": "document_type_identifier",
  "documentReference": "protected-object-reference"
}
```

Rules:

- `verificationDocuments` must be an array and must contain at least one item.
- `documentType` and `documentReference` must be non-empty strings.
- `documentReference` must be a protected object-storage reference or
  approved provider reference. It must not be a public access URL.
- Do not store document binaries, credentials, OTPs, or plaintext secrets in
  PostgreSQL.
- Create the initial `seller_verification_records` for each supplied document.
- The initial record status must follow the ERD-approved registration status
  and must not represent a review decision.
- `reviewed_by_user_id`, `review_notes`, and `reviewed_at` remain null until
  authorized personnel review the dossier.
- Verification dossier document types and exact status lists require explicit
  ERD approval before T-09 adds database `CHECK` constraints or enum values.
- T-09 must not invent a complete document-type catalog or imply that arbitrary
  identifiers are legally sufficient.

T-09 may accept protected metadata from the approved upload flow, but does not
implement file upload or signed-storage authorization.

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
  "shopDescription": "Traditional handmade marketplace items",
  "verificationDocuments": [
    {
      "documentType": "approved_document_type",
      "documentReference": "protected/object/reference"
    }
  ]
}
```

The example `approved_document_type` is illustrative only and must be replaced
or rejected according to the approved document catalog.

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
    "shopName": "Meron Handmade",
    "verificationStatus": "pending_review"
  }
}
```

`pending_review` is a compatibility example only where it matches an approved
ERD status. T-09 must read and use the exact value approved by T-02/T-03.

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
6. Insert initial verification dossier records.
7. Commit only after every required row is created successfully.

Rules:

- Use the T-01 shared PostgreSQL pool.
- Use parameterized SQL.
- Roll back user, profile, and dossier rows if any insert fails.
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
- Seller verification: not approved.
- Payout status: `pending_setup`.
- Dossier: submitted with protected references and no reviewer decision.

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
- User, profile, and verification-record inserts commit as one transaction.
- Any profile or dossier insert failure rolls back every seller row.
- Missing `seller` role causes a safe centralized error and rollback.
- Initial account, verification, seller, payout, and dossier states are correct.
- Protected dossier references contain no public URLs or document binaries.
- No password, hash, token, OTP, or dossier contents appear in the response.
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
- [ ] Seller profile and verification dossier metadata are created atomically.
- [ ] Initial account, profile, payout, and verification states are correct.
- [ ] No seller is automatically approved or eligible to publish.
- [ ] Verification document binaries and secrets are not stored in PostgreSQL.
- [ ] Protected references and review fields are handled safely.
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
| T-02 | Users, roles, seller profiles, and verification records |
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
