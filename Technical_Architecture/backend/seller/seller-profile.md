# Seller Profile Management — T-17

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 3 — Seller Registration and Verification  
**Task ID:** T-17  
**Task Name:** Seller Profile Management  
**Version:** 1.2  
**Status:** Finalized Planning Specification — Ready for Implementation After T-09/T-13  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Objective

Implement authenticated seller-owned management of the seller profile and
seller pickup/business addresses.

The implementation must:

- Resolve the seller from the authenticated user, never from a client-supplied
  seller or user identifier.
- Allow a seller to read and update only their own shop profile.
- Allow address creation, listing, update, and deletion for that seller only.
- Support read-only `individual` and `business` seller classifications.
- Keep classification immutable after registration until T-18/T-19 or a
  separately approved change process changes it.
- Preserve `seller_profiles.user_id`, verification status, payout status,
  role, and account status as immutable in T-17.
- Keep email and phone read-only in T-17.
- Keep at most one default seller address.
- Use parameterized SQL, the T-01 shared PostgreSQL pool, T-04 validation and
  error handling, and T-13 authentication and ownership enforcement.

T-17 does not verify a seller, approve a dossier, change payout status, mutate
contact credentials, or authorize product publishing.

## 2. API Documentation

T-17 provides six endpoints:

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/sellers/me/profile` | Authenticated `seller` | Get own profile |
| `PATCH` | `/api/sellers/me/profile` | Authenticated `seller` | Update allowed profile fields |
| `GET` | `/api/sellers/me/addresses` | Authenticated `seller` | List own addresses |
| `POST` | `/api/sellers/me/addresses` | Authenticated `seller` | Create own address |
| `PATCH` | `/api/sellers/me/addresses/:addressId` | Authenticated `seller` | Update own address |
| `DELETE` | `/api/sellers/me/addresses/:addressId` | Authenticated `seller` | Delete own address |

All endpoints require a valid T-10 access session and T-13 seller-role
authorization. Frontend route guards do not replace these checks.

## 3. Request and Response Examples

### 3.1 Get Own Profile

**Frontend action:** Seller opens the profile page.

**Request:**

```http
GET /api/sellers/me/profile
Authorization: Bearer <access-token>
```

**Success response — `200 OK`:**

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
    "verificationStatus": "pending_review",
    "payoutStatus": "pending_setup"
  }
}
```

The exact verification-status values must come from T-02/T-03/T-18; the example
does not add a new status to the ERD.

Email and phone may be omitted or may be read-only account metadata when an
approved T-10/T-13 response projection supports it. T-17 must not return
password, password hash, OTP, reset-token, or dossier content.

### 3.2 Update Own Profile

**Frontend action:** Seller changes shop details and submits the profile form.

**Request body:**

```json
{
  "shopName": "Meron Cultural Crafts",
  "shopDescription": "Handcrafted Ethiopian gifts",
  "shopLogo": "sellers/42/logo-v2.png"
}
```

**Rules:**

- `shopName` is required in the ERD but may be omitted from a partial update.
  If supplied, it must be trimmed and no more than 150 Unicode code points.
- `shopDescription` may be `null` or a string.
- `shopLogo` may be `null` or a protected object-storage reference.
- `sellerType` is read-only and must not be supplied.
- Unknown fields are rejected.
- `sellerId`, `userId`, `verificationStatus`, `payoutStatus`, `role`,
  `accountStatus`, `email`, and `phone` are not allowed fields.

**Success response — `200 OK`:**

```json
{
  "success": true,
  "message": "Seller profile updated successfully.",
  "data": {
    "sellerId": 42,
    "sellerType": "business",
    "shopName": "Meron Cultural Crafts",
    "shopDescription": "Handcrafted Ethiopian gifts",
    "shopLogo": "sellers/42/logo-v2.png",
    "verificationStatus": "pending_review",
    "payoutStatus": "pending_setup"
  }
}
```

No profile response may expose the `user_id` binding as mutable data.

### 3.3 List Addresses

**Frontend action:** Seller opens the address-management screen.

**Request:**

```http
GET /api/sellers/me/addresses
Authorization: Bearer <access-token>
```

**Success response — `200 OK`:**

```json
{
  "success": true,
  "message": "Seller addresses retrieved successfully.",
  "data": [
    {
      "addressId": 31,
      "addressLabel": "Shop",
      "region": "Addis Ababa",
      "city": "Addis Ababa",
      "subCityOrZone": "Bole",
      "woreda": "Woreda 03",
      "kebele": "Kebele 12",
      "streetOrArea": "Bole Road",
      "additionalDetails": "Near the east entrance",
      "isDefault": true
    }
  ]
}
```

The list is ordered by `is_default DESC, seller_address_id ASC` unless a later
approved convention changes it.

### 3.4 Create Address

**Frontend action:** Seller submits a new address form.

**Request body:**

```json
{
  "addressLabel": "Pickup point",
  "region": "Oromia",
  "city": "Bishoftu",
  "subCityOrZone": null,
  "woreda": "Woreda 02",
  "kebele": "Kebele 04",
  "streetOrArea": "Lake Road",
  "additionalDetails": "Blue gate",
  "isDefault": true
}
```

**Success response — `201 Created`:**

```json
{
  "success": true,
  "message": "Seller address created successfully.",
  "data": {
    "addressId": 32,
    "addressLabel": "Pickup point",
    "region": "Oromia",
    "city": "Bishoftu",
    "subCityOrZone": null,
    "woreda": "Woreda 02",
    "kebele": "Kebele 04",
    "streetOrArea": "Lake Road",
    "additionalDetails": "Blue gate",
    "isDefault": true
  }
}
```

`sellerId` is derived from the authenticated seller and is never accepted in the
request body.

### 3.5 Update Address

**Frontend action:** Seller edits an existing address.

**Request:**

```http
PATCH /api/sellers/me/addresses/32
Authorization: Bearer <access-token>
Content-Type: application/json
```

**Request body:**

```json
{
  "addressLabel": "Main pickup point",
  "streetOrArea": "New Lake Road",
  "isDefault": true
}
```

**Success response — `200 OK`:**

```json
{
  "success": true,
  "message": "Seller address updated successfully.",
  "data": {
    "addressId": 32,
    "addressLabel": "Main pickup point",
    "region": "Oromia",
    "city": "Bishoftu",
    "subCityOrZone": null,
    "woreda": "Woreda 02",
    "kebele": "Kebele 04",
    "streetOrArea": "New Lake Road",
    "additionalDetails": "Blue gate",
    "isDefault": true
  }
}
```

The update is partial. Each field may be supplied independently. Unknown fields
and `sellerId` are rejected.

### 3.6 Delete Address

**Frontend action:** Seller deletes an address.

**Request:**

```http
DELETE /api/sellers/me/addresses/32
Authorization: Bearer <access-token>
```

**Success response — `204 No Content`:**

No JSON body is returned.

Deleting a default address may leave no default address. The ERD does not state
that a seller must always retain a default address, so T-17 must not invent
that restriction.

## 4. Error Responses and HTTP Status Codes

All responses use T-04 JSON conventions:

| Status | Meaning in T-17 |
|---|---|
| `400` | Validation failed or request fields are unknown |
| `401` | Access token missing, invalid, expired, or session revoked |
| `403` | Authenticated account is not `seller`, or address/profile ownership fails |
| `404` | Address is not associated with the authenticated seller |
| `409` | Approved update conflict or default-address update conflict |
| `500` | Unexpected application or database error |

Example validation response:

```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": [
    {
      "field": "shopName",
      "message": "Shop name must not exceed 150 characters."
    }
  ]
}
```

Example forbidden response:

```json
{
  "success": false,
  "message": "You do not have permission to perform this action."
}
```

Example not-found response:

```json
{
  "success": false,
  "message": "Seller address not found."
}
```

Cross-seller profile and address access must return `403 Forbidden`.
T-17 resolves the address row by both `addressId` and authenticated `sellerId`
and must not return the existence or private details of another seller's
address. For address IDs that do not belong to the authenticated seller, keep
the same safe `403` response rather than using `404`.

## 5. Backend File Structure

Use the T-01 feature-based structure. Do not create another auth, pool, or
validation module:

```text
backend/src/
├── database/
│   └── connection.js
├── middleware/
│   ├── authenticate.middleware.js
│   └── authorize.middleware.js
└── features/
    └── seller/
        ├── seller.routes.js
        ├── seller.controller.js
        ├── seller.service.js
        ├── seller.repository.js
        ├── seller.validation.js
        └── seller-profile.routes.js
```

The exact folder can be split by profile and address modules if it remains
feature-based and does not duplicate infrastructure.

## 6. Responsibilities of Each Backend File

| File | Responsibility |
|---|---|
| `seller.routes.js` | Mount seller endpoints under `/api/sellers/me` |
| `seller-profile.routes.js` | Keep profile/address route definitions readable |
| `seller.validation.js` | Validate bodies and `addressId`; reject unknown fields |
| `seller.controller.js` | Receive validated input, call service, return T-04 responses |
| `seller.service.js` | Resolve seller identity, enforce service-level invariants, coordinate transactions |
| `seller.repository.js` | Execute parameterized profile/address SQL using the shared pool |

The T-13 authentication and role middleware must run before validation and
controller logic.

## 7. Implementation Instructions

### 7.1 Route Registration

Mount protected routes in this execution order:

```text
Route
  → authenticate middleware
  → authorize seller role middleware
  → request validation middleware
  → controller
  → service
  → repository/model
  → PostgreSQL
  → T-04 response or error handler
```

Do not perform seller lookup or database mutations in middleware except the
authenticated user lookup already required by T-13.

### 7.2 Authentication and Seller Identity

The authentication middleware must attach at least:

```json
{
  "id": 101,
  "role": "seller",
  "accountStatus": "active"
}
```

The seller role middleware checks `req.user.role === "seller"`.

The service must resolve:

```sql
SELECT seller_id
FROM seller_profiles
WHERE user_id = $1;
```

The returned `sellerId` becomes the trusted ownership scope for all subsequent
queries. `req.user.id` is the authenticated `users.user_id`.

Never accept `userId` or `sellerId` from route parameters or JSON bodies.

### 7.3 Get Profile Controller and Service

Controller:

1. Receive `req.user.id`.
2. Call `sellerService.getOwnProfile(userId)`.
3. Return `200` with the safe profile projection.
4. Pass unexpected errors to centralized error middleware.

Service:

1. Resolve `seller_profiles.seller_id` through `user_id`.
2. Reject if the seller profile is missing.
3. Call repository profile lookup.
4. Return only the approved profile fields.

Repository:

```sql
SELECT
  sp.seller_id,
  sp.seller_type,
  sp.shop_name,
  sp.shop_description,
  sp.shop_logo,
  sp.verification_status,
  sp.payout_status
FROM seller_profiles sp
JOIN users u ON u.user_id = sp.user_id
WHERE sp.user_id = $1
  AND u.user_id = $2;
```

The repeated `user_id` comparison is not necessary; `$1` and `$2` should
represent the same authenticated ID once in the implementation.

### 7.4 Update Profile

Validation must run before acquiring a transaction.

Allowed updates:

- `shopName`
- `shopDescription`
- `shopLogo`

The repository must generate a parameterized update with only those fields,
for example by maintaining an explicit allowlist rather than interpolating JSON
keys into SQL.

The SQL owner filter must be:

```sql
UPDATE seller_profiles
SET shop_name = $1,
    shop_description = $2,
    shop_logo = $3,
    updated_at = NOW()
WHERE seller_id = $4
  AND user_id = $5
RETURNING
  seller_id,
  seller_type,
  shop_name,
  shop_description,
  shop_logo,
  verification_status,
  payout_status;
```

Only a partial update should be written. The implementation must not write
`verification_status`, `payout_status`, `user_id`, or `seller_id`.

## 8. Complete Seller Profile Workflow

### 8.1 Read Profile

```text
GET /api/sellers/me/profile
  → authenticate
  → verify seller role
  → controller
  → resolve seller_id from req.user.id
  → parameterized profile lookup
  → safe response projection
  → 200 JSON response
```

### 8.2 Update Profile

```text
PATCH /api/sellers/me/profile
  → authenticate
  → verify seller role
  → reject unknown fields
  → validate allowed fields
  → controller
  → resolve seller_id from req.user.id
  → begin transaction
  → lock or update owned seller profile
  → verify exactly one owned row was updated
  → commit
  → return updated profile
```

The profile update does not create or change a role or verification record.
Seller classification is immutable through T-17. Only T-18/T-19 or a later
separately approved classification-change workflow may change
`seller_profiles.seller_type`.

## 9. Complete Seller Address Workflow

### 9.1 List Addresses

```text
GET /api/sellers/me/addresses
  → authenticate
  → verify seller role
  → resolve seller_id
  → query addresses WHERE seller_id = $1
  → map safe response fields
  → 200 JSON response
```

SQL:

```sql
SELECT
  seller_address_id,
  address_label,
  region,
  city,
  sub_city_or_zone,
  woreda,
  kebele,
  street_or_area,
  additional_details,
  is_default
FROM seller_addresses
WHERE seller_id = $1
ORDER BY is_default DESC, seller_address_id ASC;
```

### 9.2 Create Address

```text
POST /api/sellers/me/addresses
  → authenticate
  → verify seller role
  → validate address fields
  → controller
  → resolve seller_id
  → begin transaction
  → lock seller address set
  → if isDefault = true: set existing defaults false
  → insert owned address
  → commit
  → 201 JSON response
```

SQL for the lock and demotion:

```sql
SELECT seller_address_id
FROM seller_addresses
WHERE seller_id = $1
FOR UPDATE;
```

Then:

```sql
UPDATE seller_addresses
SET is_default = FALSE
WHERE seller_id = $1
  AND is_default = TRUE;
```

Then insert:

```sql
INSERT INTO seller_addresses (
  seller_id,
  address_label,
  region,
  city,
  sub_city_or_zone,
  woreda,
  kebele,
  street_or_area,
  additional_details,
  is_default
) VALUES (
  $1, $2, $3, $4, $5, $6, $7, $8, $9, $10
)
RETURNING
  seller_address_id,
  address_label,
  region,
  city,
  sub_city_or_zone,
  woreda,
  kebele,
  street_or_area,
  additional_details,
  is_default;
```

### 9.3 Update Address

```text
PATCH /api/sellers/me/addresses/:addressId
  → authenticate
  → verify seller role
  → validate addressId and body
  → controller
  → resolve seller_id
  → begin transaction
  → lock address WHERE addressId AND sellerId
  → return 404 if not owned
  → if isDefault = true: demote other defaults
  → apply allowed partial fields
  → commit
  → 200 JSON response
```

Ownership lookup:

```sql
SELECT *
FROM seller_addresses
WHERE seller_address_id = $1
  AND seller_id = $2
FOR UPDATE;
```

The update must include the ownership pair again:

```sql
UPDATE seller_addresses
SET is_default = TRUE
WHERE seller_address_id = $1
  AND seller_id = $2;
```

Partial field updates must use an explicit allowlist and parameterized values.
`sellerId` cannot be changed.

### 9.4 Delete Address

```text
DELETE /api/sellers/me/addresses/:addressId
  → authenticate
  → verify seller role
  → validate addressId
  → controller
  → resolve seller_id
  → begin transaction
  → lock address WHERE addressId AND sellerId
  → return 404 if not owned
  → delete row
  → commit
  → 204
```

Delete SQL:

```sql
DELETE FROM seller_addresses
WHERE seller_address_id = $1
  AND seller_id = $2;
```

The implementation must verify the affected row count and must not delete
another seller's address.

## 10. Database Requirements and SQL Responsibilities

### 10.1 Actual ERD Tables

T-17 uses:

- `users`
- `roles` only when validating or returning seller role identity
- `seller_profiles`
- `seller_addresses`

It must not access `seller_verification_records` to mutate verification state.
It may read a public verification-status projection only if an approved
response contract permits that field.

### 10.2 `users`

Relevant approved columns:

- `user_id`
- `full_name`
- `email`
- `phone`
- `role_id`
- `account_status`
- `email_verified`
- `phone_verified`

T-17 reads only the authenticated user's identity and seller role through T-10/
T-13. It must not update contact or verification fields.

### 10.3 `seller_profiles`

Approved columns:

- `seller_id`
- `user_id`
- `seller_type`
- `shop_name`
- `shop_description`
- `shop_logo`
- `verification_status`
- `payout_status`
- `created_at`
- `updated_at`

Mutable by T-17:

- `shop_name`
- `shop_description`
- `shop_logo`
- `updated_at`

Immutable in T-17:

- `seller_id`
- `user_id`
- `verification_status`
- `payout_status`
- `created_at`

### 10.4 `seller_addresses`

Approved columns are:

- `seller_address_id`
- `seller_id`
- `address_label`
- `region`
- `city`
- `sub_city_or_zone`
- `woreda`
- `kebele`
- `street_or_area`
- `additional_details`
- `is_default`
- `created_at`
- `updated_at`

All address updates must use `seller_address_id` and `seller_id` together.

### 10.5 Default Address Enforcement

The ERD states that there may be no more than one default but does not show a
clear database object enforcing this rule. T-03 currently requires one default
seller address per seller but this may require a partial unique index:

```sql
CREATE UNIQUE INDEX one_default_seller_address
  ON seller_addresses (seller_id)
  WHERE is_default = TRUE;
```

T-03 must implement this partial unique index before T-17 default-address
operations are considered complete. T-17 must also lock the seller address set
and demote existing defaults before setting or inserting a new default. The
partial unique index and transaction locking are both required.

## 11. Authentication and Ownership Enforcement

The request flow must include:

1. T-10/T-13 authentication verifies the access token.
2. T-13 retrieves the current user and role from PostgreSQL.
3. T-13 rejects roles other than `seller`.
4. T-13 attaches `req.user.id` to the request.
5. T-17 resolves `seller_profiles.seller_id` by `user_id`.
6. T-17 combines profile/address IDs with the resolved `seller_id`.

Cross-seller access must fail server-side. No client-supplied ownership ID may
bypass this lookup.

The approved public cross-seller response policy is `403 Forbidden` for profile
and address resources. T-17 must not use `404` for an address ID that belongs
to another seller. The implementation must not leak another seller's address
data.

## 12. Validation and Security Requirements

Profile validation:

- Reject `sellerId`, `userId`, `role`, `accountStatus`, `verificationStatus`,
  `payoutStatus`, `email`, and `phone`.
- Trim `shopName`.
- Require `shopName` to be no more than 150 Unicode code points if supplied.
- Limit `shopDescription` to the approved ERD text type.
- Validate `shopLogo` as a trusted object-storage reference.
- Reject `sellerType` and treat it as immutable/read-only.
- Reject unknown JSON fields.

Address validation:

- Validate `addressId` as a positive integer.
- `region` and `city` are required on create.
- `addressLabel`, `subCityOrZone`, `woreda`, `kebele`, `streetOrArea`,
  `additionalDetails`, and `isDefault` follow ERD lengths and types.
- Reject unknown JSON fields and ownership fields.
- `isDefault` must be a boolean.
- Parameterized SQL must be used for all values.

Security rules:

- Never return password hashes or verification dossier data.
- Never accept or return raw verification documents.
- Never trust object URLs supplied by an unapproved origin if the logo or
  document rules require protected storage.
- Never log request bodies containing contact or identity data.
- Never expose SQL constraints or database stack traces.
- Never allow T-17 to mutate role or account status.

## 13. Transaction and Concurrency Requirements

### 13.1 Profile Updates

Profile updates do not require a multi-table transaction unless the
classification policy explicitly requires one. The update must target only the
resolved owned seller and verify exactly one row was updated.

### 13.2 Default Address Changes

Create and update operations setting `isDefault = true` must:

1. Acquire a client from the T-01 shared pool.
2. Begin a transaction.
3. Lock existing addresses for the resolved seller.
4. Set existing defaults to false.
5. Insert or update the selected address.
6. Commit.

Use consistent seller-ID lock ordering to avoid deadlocks.

Concurrent default-address requests must leave exactly one default when the
database partial unique index exists, or must be serialized and verified
application-side until the index is added.

### 13.3 Address Deletion

Delete must:

- Resolve ownership in SQL.
- Lock or target the exact owned row.
- Verify the affected row count.
- Commit or roll back atomically.

### 13.4 Failure Handling

Rollback on validation, lock, constraint, or repository failure.
Release transaction clients in every success and failure path.
Map only approved known conflicts to `409`; unexpected constraints remain
centralized `500` errors and must not expose constraint names.

## 14. Testing Requirements

Use Vitest, Supertest, and the isolated PostgreSQL test database.

Test all T-17 operations:

- Own profile reads and updates.
- Partial profile updates.
- Unknown and immutable-field rejection.
- Classification is read-only and `sellerType` is rejected in update bodies.
- Own address list/create/update/delete.
- One default address under serial address changes.
- Concurrent create/update default-address operations.
- Cross-seller profile and address access.
- Address access using another seller's ID.
- Missing owned address returns a consistent safe response.
- Profile or address update rollback on constraint failure.
- Parameterized SQL no-injection tests.
- No password hash, OTP, reset token, dossier, or provider secret appears.
- T-13 returns `401` for missing authentication and `403` for wrong role.
- T-04 centralized response and error behavior.

No test may connect to staging or production.

## 15. Acceptance Criteria

T-17 is complete when:

- [ ] All six endpoints are implemented.
- [ ] Only authenticated `seller` users can access them.
- [ ] Seller identity comes from the authenticated user and PostgreSQL mapping.
- [ ] Client-supplied `sellerId` and `userId` are rejected.
- [ ] Own profile reads and allowed profile updates work.
- [ ] Shop name, description, and logo are validated.
- [ ] Seller classification remains immutable through T-17.
- [ ] Email and phone remain read-only.
- [ ] Verification and payout status remain unchanged.
- [ ] Address list/create/update/delete work only for the owner.
- [ ] No more than one default address remains after create/update operations.
- [ ] Default-address changes are transactional and concurrency-safe.
- [ ] Cross-seller access cannot return private profile/address data.
- [ ] T-04 validation and error conventions are used.
- [ ] T-13 authentication and role enforcement are used.
- [ ] T-01 shared pool and parameterized SQL are used.
- [ ] Vitest and Supertest tests pass.
- [ ] Minimum 80% statement, branch, function, and line coverage remains met.

## 16. Dependencies

| Task | Relationship |
|---|---|
| T-01 | API/worker foundation, shared pool, and test infrastructure |
| T-02 | `users`, `seller_profiles`, and `seller_addresses` structures |
| T-03 | Approved constraints and seller type/default-address enforcement |
| T-04 | Validation and centralized JSON response/error infrastructure |
| T-09 | Seller account/profile creation |
| T-10 | Authenticated session and access-token identity |
| T-13 | Seller role and ownership authorization |
| T-18 | Seller dossier and verification status |
| T-19 | Seller classification/moderation policy if classification changes need review |
| T-20 | Product publishing restrictions |

T-17 does not depend on T-18 or T-19 for basic read/write profile operations,
except where the approved classification-change policy requires them.

## 17. Out of Scope

T-17 must not implement:

- Seller or admin registration.
- Email or phone contact mutation.
- OTP or verification-code delivery.
- Seller identity-document submission or private storage.
- Seller approval or rejection.
- Verification-status changes.
- Payout setup or payout-status changes.
- Product or video publishing.
- Inventory or order management.
- Frontend seller profile pages.
- Full seller dashboard behavior.

## 18. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-17-seller-profile

# Implement only T-17 backend specification changes

git add .
git commit -m "[T-17] Implement seller profile and address management"

git push origin feature/T-17-seller-profile
```

Create a pull request from `feature/T-17-seller-profile` into `main`.

## 19. Completion and Approval

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Resolved decisions:**

1. Email and phone remain read-only in T-17. Direct contact mutation requires a
   separately approved contact-change workflow.
2. Seller classification remains immutable after registration. T-17 rejects
   `sellerType` in profile update bodies.
3. Cross-seller profile and address access returns `403 Forbidden`.
4. T-03 must provide the partial unique index for one default seller address,
   and T-17 must use transaction locking/demotion.

**Completion status:** Ready for implementation after T-09, T-10, T-13, T-01
through T-04, and T-03 default-address enforcement.
