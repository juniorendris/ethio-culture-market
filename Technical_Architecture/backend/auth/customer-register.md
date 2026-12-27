# Task: Customer Registration

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 2 — Authentication and User Management  
**Task ID:** T-08  
**Task Name:** Customer Registration  
**Version:** 1.4  
**Status:** Finalized Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04

---

## 1. Objective

Implement secure customer account registration for the Ethiopian Cultural Marketplace.

Customers must be able to register using their first name, last name, at least one contact method (email address or phone number), and password.

The registration process must securely store customer information, hash passwords, prevent duplicate accounts, assign the customer role automatically, and prepare newly registered accounts for email or phone verification.

Actual account verification will be implemented separately in T-11.

The registration process must follow the backend architecture established in T-01 and the approved database design.

## 1.1 Approved T-08 Decisions

### Password Policy

- Minimum password length: 12 characters.
- Maximum password length: 64 characters.
- No mandatory uppercase, lowercase, number or symbol combinations.
- Spaces and Unicode characters are allowed.
- bcrypt cost factor: 12.
- Password policy must be fixed in application code and must not be environment-configurable.

bcrypt accepts a maximum of 72 bytes. Password validation must:

1. Count characters by Unicode code point, not UTF-16 code units.
2. Reject passwords longer than 64 characters.
3. Reject passwords whose UTF-8 byte length exceeds 72 bytes.

Do not silently truncate passwords. Always hash and verify the complete password that passed validation.
Validate password length and byte length before hashing and before acquiring a PostgreSQL transaction connection.
Do not normalize password Unicode text; the exact accepted Unicode sequence is the password. Reject malformed
unpaired UTF-16 surrogate code units so UTF-8 byte measurement and subsequent verification remain consistent.

### Account Status

Every successful customer registration must set:

```text
account_status = 'pending_verification'
```

Account activation and verification belong to T-11, not T-08.

### Phone Number Rules

Only Ethiopian phone numbers are accepted:

- Local `09...`
- Local `07...`
- International `+2519...`
- International `+2517...`

Use the following explicit numbering shape:

```text
0 + [79] + 8 digits
+251 + [79] + 8 digits
```

Examples:

- `0912345678` normalizes to `+251912345678`
- `0712345678` normalizes to `+251712345678`
- `+251912345678` remains `+251912345678`

Reject unsupported international prefixes and unsupported Ethiopian shapes.
The `+251` country code and nine-digit national significant number length are documented in the
[ITU Ethiopia numbering-plan notice](https://www.itu.int/dms_pub/itu-t/oth/02/02/T02020000440001MSWS.doc).
This notice dates from 2005 and is used here only to support the country-code and number-length
shape; the accepted `7` and `9` mobile prefixes come from the approved T-08 requirements above.
It does not establish current operator allocation or guarantee that a number is active.

### Email Normalization

- Trim leading and trailing whitespace.
- Convert ASCII email addresses to lowercase.
- Validate the email format.
- Internationalized domain names and Unicode email addresses are unsupported and must be rejected.
- Use one documented ASCII email-format validator consistently for registration and duplicate checks.

## 2. API Documentation

### 2.1 Register Customer

**Endpoint:** `POST /api/auth/register/customer`

| Property | Value |
|---|---|
| Method | POST |
| URL | /api/auth/register/customer |
| Access | Public |
| Content-Type | application/json |
| Authentication | Not required |

### 2.2 Request Body

Example:

```json
{
  "firstName": "Abebe",
  "lastName": "Kebede",
  "email": "abebe@test.com",
  "phone": "+251912345678",
  "password": "SecurePassword123"
}
```

Customers may provide both email and phone or only one of them.

**Field requirements:**

| Field | Type | Required |
|---|---|---|
| firstName | String | Yes |
| lastName | String | Yes |
| email | String | At least one contact method |
| phone | String | At least one contact method |
| password | String | Yes |

**Validation rules:**

1. First name and last name must not be empty after trimming whitespace.
2. Optional email and phone may be omitted, `null` or empty after trimming; any other non-string value is invalid. At least one contact must remain non-empty.
3. If provided, email must have a valid format.
4. If provided, phone must match an approved Ethiopian format exactly after trimming surrounding whitespace; separators or other international prefixes are invalid.
5. Email must be trimmed, ASCII-only, no longer than the database column limit of 255 characters, and lowercased before storage and duplicate checking.
6. Password must contain 12-64 Unicode code points and must not exceed 72 UTF-8 bytes.
7. Duplicate email addresses and phone numbers must not be allowed.
8. Reject unexpected request fields, including role, account status, verification fields and permissions, with `400 Bad Request`.
9. Public registration must always assign the customer role.
10. The combined trimmed first and last names must fit the database `full_name` column (maximum 150 Unicode code points).

### 2.3 Successful Response

**Status:** `201 Created`

Example:

```json
{
  "success": true,
  "message": "Customer registered successfully. Please verify your account.",
  "user": {
    "id": 1,
    "firstName": "Abebe",
    "lastName": "Kebede",
    "email": "abebe@test.com",
    "phone": "+251912345678",
    "role": "customer",
    "emailVerified": false,
    "phoneVerified": false
  }
}
```

The response `user.id` is the public representation of the database `users.user_id`.

**Important:**

- Never return the password or password hash.
- New accounts must initially be unverified.
- Email and phone verification statuses must initially be false.
- Do not issue JWTs or authentication tokens.
- Do not allow clients to select their own role.
- Set `account_status` to `pending_verification`.
- Do not generate or store verification codes in T-08; that behavior belongs to T-11.
- Email and phone verification belong to T-11.

### 2.4 Error Responses

| Status | Description |
|---|---|
| 400 | Invalid registration information |
| 409 | Duplicate registration details |
| 500 | Unexpected server error |

Example validation error:

```json
{
  "success": false,
  "message": "Invalid registration information."
}
```

Example duplicate error:

```json
{
  "success": false,
  "message": "Registration details already exist."
}
```

Use that exact generic message for duplicate email and duplicate phone cases; never reveal which field matched.
Error responses must not expose database credentials, SQL statements, password information, stack traces, or internal implementation details.

### 2.5 Registration Rate Limiting

- Apply the general API limiter from T-01 (100 requests per client IP per minute).
- Apply an additional registration-specific limiter to `POST /api/auth/register/customer`.
- **Proposed, pending approval:** limit registration attempts to 5 requests per client IP per 15 minutes.
- Rationale: account creation is infrequent for legitimate users; a lower endpoint-specific cap reduces automated account creation while permitting a small number of correction/retry attempts.
- Do not treat the proposed registration limit as approved until the project owner confirms it.
- Derive the client IP only from the T-01 explicitly trusted proxy configuration; do not trust arbitrary forwarded headers.
- Return HTTP `429 Too Many Requests` with the standard safe error shape. Do not include registration fields or credentials in rate-limit logs.
- Count invalid registration requests as attempts; apply validation and rate-limit middleware in a documented, consistent order.

## 3. Backend File Structure

Use the existing backend architecture established in T-01.

```text
backend/
└── src/
    └── features/
        ├── auth/
        │   ├── controllers/
        │   │   └── auth.controller.js
        │   ├── routes/
        │   │   └── auth.routes.js
        │   ├── services/
        │   │   └── auth.service.js
        │   └── validators/
        │       └── auth.validation.js
        │
        └── user/
            └── models/
                └── user.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| auth.validation.js | Validate registration information |
| auth.controller.js | Handle registration requests and responses |
| auth.service.js | Execute registration business logic |
| user.model.js | Handle user and customer profile database operations |
| auth.routes.js | Define the registration endpoint |

The auth module coordinates registration, while the user module manages shared account information.

## 4. Implementation Instructions

### Step 1: Registration Validation

Implement `registerValidation` in `auth.validation.js`.

Validate:

- First name.
- Last name.
- Email, when provided.
- Phone, when provided.
- At least one contact method.
- Password length and UTF-8 byte length.

Additional requirements:

1. Trim first name and last name.
2. Reject empty names and ensure the combined name fits `users.full_name` (`VARCHAR(150)` Unicode code points).
3. Normalize email by trimming and lowercasing ASCII addresses; reject Unicode email addresses, values longer than 255 characters and malformed formats.
4. Accept only local `09`/`07` followed by eight digits or international `+2519`/`+2517` followed by eight digits; normalize valid numbers to `+251...`.
5. Require at least one of email or phone.
6. Count password Unicode code points and require a length from 12 to 64 inclusive.
7. Reject passwords whose UTF-8 representation exceeds 72 bytes before bcrypt hashing.
8. Allow spaces and Unicode password characters; require no character-class combination and never truncate.
9. Reject unknown request fields, including role, `account_status`, verification fields and permissions.

Validation must execute before the registration controller.

### Step 2: Registration Controller

Implement `registerCustomerController` in `auth.controller.js`.

Responsibilities:

1. Extract registration information from `req.body`.
2. Call `registerCustomerService`.
3. Return HTTP `201 Created` after successful registration.
4. Return HTTP `409 Conflict` with the exact generic duplicate message for duplicate contact information.
5. Pass unexpected errors to centralized error middleware.
6. Return only safe customer information.

The controller must not contain database queries or password-hashing business logic. It must not
log request bodies, passwords, contact values or other sensitive registration data.

### Step 3: User Model Operations

Implement the required database operations in `user.model.js`.

Responsibilities:

- Find users by normalized email and phone using the provided transaction client.
- Create a new user.
- Create the corresponding customer profile.
- Return safe user information.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

**Transaction requirement:**

The user model operations must accept a PostgreSQL transaction client so that the user record and customer profile are created through the same transaction.

Do not execute either insert using a separate pool connection while the transaction is active.

### Step 4: Registration Service

Implement `registerCustomerService` in `auth.service.js`.

The service must:

1. Receive validated customer information.
2. Normalize email and phone values according to Section 1.1.
3. Validate password length and UTF-8 byte length before hashing.
4. Hash the complete password with bcrypt cost factor 12; never truncate or normalize the password.
5. Acquire a client from the shared pool only after request validation and hashing have completed.
6. Begin a PostgreSQL transaction.
7. Retrieve and verify the customer role from `roles`; reject a missing or non-customer role as a configuration error.
8. Check for existing normalized email or phone values inside the transaction and return the generic duplicate response when found.
9. Insert the user with `account_status = 'pending_verification'`, `email_verified = false`, and `phone_verified = false`.
10. Insert the corresponding customer profile using the same transaction client.
11. Commit only after both records are created successfully.
12. Return safe customer information; never return a password, hash, token or verification code.
13. Release the transaction client in all success and failure paths.

**Important transaction and concurrency requirements:**

- Duplicate pre-checks are for predictable responses and are not sufficient to guarantee uniqueness under concurrency.
- Database unique constraints must enforce email and phone uniqueness.
- Handle PostgreSQL error code `23505` only after checking the violated constraint name against the named email and phone unique constraints.
- Map only those known email or phone constraints to HTTP 409 with `Registration details already exist.`.
- Pass every unrelated unique-constraint violation to centralized error handling; do not disguise it as a duplicate contact.
- If either insert fails, roll back the transaction.
- If the duplicate pre-check finds a match after `BEGIN`, roll back before returning the generic 409 response.
- If an insert raises `23505`, roll back before mapping a known email/phone constraint to the generic 409 response.
- If the customer role does not exist, roll back and report a configuration error through centralized error handling.
- Always release the transaction connection after completion.

User and customer profile creation must use one PostgreSQL transaction.

### Step 5: Registration Route

In `auth.routes.js`, define:

`POST /register/customer`

Connect the route to:

1. Registration validation middleware.
2. Customer registration controller.

Final endpoint:

`POST /api/auth/register/customer`

The route must be publicly accessible and must not require authentication.
Apply middleware in this order: general API limiter, registration-specific limiter, strict request
schema validation, then controller. Invalid submissions count toward both applicable limits.

### Step 6: Database Requirements

Use the existing database design rather than creating a different users table.

**Existing users table:**

| Column | Purpose |
|---|---|
| user_id | Unique user identifier |
| full_name | Customer's complete name |
| email | Customer email, nullable |
| phone | Customer phone, nullable |
| password_hash | Securely hashed password |
| role_id | References the roles table |
| account_status | Customer account status |
| email_verified | Email verification status |
| phone_verified | Phone verification status |
| created_at | Account creation timestamp |
| updated_at | Last account update timestamp |

The API's `firstName` and `lastName` must be combined into `full_name` before storage.

**Existing customer_profiles table:**

| Column | Purpose |
|---|---|
| customer_id | Unique customer profile identifier |
| user_id | References users.user_id |
| profile_image | Customer profile image, initially NULL |
| created_at | Profile creation timestamp |
| updated_at | Last profile update timestamp |

**Database constraints:**

- User ID must be a primary key.
- Normalized email must be unique when provided.
- Normalized phone must be unique when provided.
- At least one contact method must be provided.
- Password hash must not be null.
- Role ID must reference the customer role.
- `email_verified` must initially be false whether email is provided or not.
- `phone_verified` must initially be false whether phone is provided or not.
- `account_status` must initially be `pending_verification`.
- User and customer profile creation must be transactional.
- A customer profile must not be created more than once for the same user.
- The customer role must be retrieved from the existing roles table and its name must equal `customer`.

**Recommended PostgreSQL constraints:**

```sql
CHECK (email IS NOT NULL OR phone IS NOT NULL)
```

Use unique constraints or unique indexes on normalized email and phone values. PostgreSQL permits multiple NULL values in ordinary unique constraints, which supports customers registering with only one contact method.

The migration must give the email and phone uniqueness constraints stable, distinct names so the
service can safely identify which `23505` violations represent duplicate registration details.
The implementation must use the actual constraint names from the migrations and must not map
unrelated constraint violations to a duplicate-contact response.

Use the existing database naming conventions and actual schema definitions when implementing these constraints.

## 5. Registration Logic

The customer registration process follows these steps:

1. Client sends a registration request.
2. Apply the general API and registration-specific rate limits.
3. Validate allowed fields, names, email, Ethiopian phone and password rules; reject invalid input before hashing or database connection acquisition.
4. Normalize email and phone and construct the combined customer full name.
5. Hash the complete validated password using bcrypt cost factor 12.
6. Acquire a client from the shared PostgreSQL pool and begin a transaction.
7. Retrieve and verify the `customer` role.
8. Check whether normalized email or phone already exists.
9. Insert the user with `pending_verification` status and both verification flags false.
10. Insert the customer profile using the same transaction client.
11. Commit only after both inserts succeed; otherwise roll back.
12. Return HTTP `201 Created` with safe customer information.
13. Release the database client in all completion paths.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Existing email or phone: return HTTP `409 Conflict` with exactly `Registration details already exist.`.
- PostgreSQL `23505`: inspect the violated constraint; return the generic HTTP 409 only for the email or phone unique constraint.
- Other database or unexpected errors: roll back and pass the error to centralized error middleware.
- Never expose internal database errors to the client.
- Validation errors, including passwords exceeding bcrypt's byte limit, must occur before password hashing and database connection acquisition.
- Rate-limit errors return HTTP `429 Too Many Requests`.

**Security requirements:**

- Never store plain-text passwords.
- Never return password hashes.
- Use bcrypt cost factor 12. The cost factor is a fixed application-code decision, not an environment variable.
- Reject passwords over bcrypt's 72-byte UTF-8 input limit; never truncate or normalize passwords.
- Use parameterized SQL queries.
- Use the shared database connection pool.
- Enforce uniqueness through database constraints.
- Handle concurrent registration requests safely.
- Roll back transactions when database operations fail.
- Normalize email and Ethiopian phone values exactly as specified in Section 1.1.
- Never expose database credentials or internal errors.
- Do not issue authentication tokens.
- Do not allow public registration to create privileged accounts.

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Customer Registration Request"]
    B["Apply General and Registration Rate Limits"]
    V["Validate Fields, Contacts, and Password"]
    C{"Input Valid?"}
    D["Return 400 Bad Request"]
    E["Normalize Contacts and Full Name"]
    H["Hash Complete Password with bcrypt Cost 12"]
    J["Acquire Shared Pool Client"]
    K["Begin Database Transaction"]
    L["Retrieve Exact Customer Role"]
    F["Check Existing Contact Information"]
    G{"Duplicate Found?"}
    D2["Roll Back Transaction"]
    X["Return Generic 409 Conflict"]
    M["Create User Record"]
    N["Create Customer Profile"]
    O["Set Pending Verification and Both Flags False"]
    P["Commit Transaction"]
    Q["Return 201 Created"]
    R["Rollback Transaction"]
    T["Centralized Error Handling"]

    A --> B --> V
    V --> C
    C -- No --> D
    C -- Yes --> E
    E --> H --> J --> K --> L --> F
    F --> G
    G -- Yes --> D2 --> X
    G -- No --> M
    M --> N
    N --> O
    O --> P
    P --> Q
    K --> R
    R --> T
```

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-08-customer-registration

# Make your changes

git add .
git commit -m "[T-08] Implement customer registration"

git push origin feature/T-08-customer-registration
```

Create a Pull Request from:

`feature/T-08-customer-registration`

into `main`.

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Registration endpoint works correctly.
- [ ] Required fields are validated.
- [ ] Email and phone formats are validated.
- [ ] At least one contact method is required.
- [ ] Email is trimmed, ASCII-only, validated and lowercased.
- [ ] Ethiopian local phone formats normalize to `+251`; unsupported international numbers are rejected.
- [ ] Passwords meet 12-64 Unicode code points and at most 72 UTF-8 bytes.
- [ ] Passwords are not truncated or Unicode-normalized and bcrypt cost factor is 12.
- [ ] Password validation occurs before hashing and before acquiring a database connection.
- [ ] Account status is `pending_verification`; both verification fields are false.
- [ ] Duplicate email and phone are rejected.
- [ ] Duplicate response is exactly `Registration details already exist.` and does not identify the field.
- [ ] Only known email/phone unique constraints map PostgreSQL `23505` to the generic duplicate response.
- [ ] Concurrent duplicate registrations are handled safely.
- [ ] Customer role is assigned correctly.
- [ ] Unknown fields and client-supplied role/status/verification/permission values are rejected.
- [ ] Customer profile is created successfully.
- [ ] User and profile creation use one database transaction.
- [ ] Failed profile creation rolls back user creation.
- [ ] Password hashes are never returned.
- [ ] Authentication tokens are not issued.
- [ ] Shared database connection pool is used.
- [ ] SQL queries are parameterized.
- [ ] PostgreSQL duplicate errors are handled safely.
- [ ] General and registration-specific rate limits work with trusted-proxy client IP resolution.
- [ ] Centralized error handling works.
- [ ] Vitest and Supertest automated tests pass; Postman is optional for manual testing.
- [ ] All acceptance criteria are met.
```

## 9. Testing Requirements

Use Vitest for unit and integration testing and Supertest for HTTP endpoint tests, as required by T-01.
Postman may be used for optional manual checks but is not the primary automated test framework.

| Test | Expected Result |
|---|---|
| Register with both valid contacts, email only, or phone only | 201 Created; normalized data persisted |
| Password at 12 and 64 Unicode code points and <=72 UTF-8 bytes | Accepted |
| Password below 12 or above 64 code points | 400 Bad Request |
| Password over 72 UTF-8 bytes, including multibyte Unicode | 400 Bad Request; no truncation/hash/DB connection |
| Password with spaces and valid Unicode | Accepted without normalization |
| Password containing an unpaired surrogate | 400 Bad Request |
| Password hash verification with bcrypt cost 12 | Hash verifies the exact submitted password |
| Missing first name, last name, or both contacts | 400 Bad Request |
| Invalid ASCII email or Unicode email | 400 Bad Request |
| Email with leading/trailing whitespace and mixed case | Stored and duplicate-checked trimmed and lowercase |
| Valid local Ethiopian numbers `09...` and `07...` | Stored as `+251...` |
| Valid international Ethiopian numbers `+2519...` and `+2517...` | Stored in normalized `+251...` form |
| Unsupported international number or malformed Ethiopian number | 400 Bad Request |
| Existing email or existing phone | 409 Conflict with exactly `Registration details already exist.` |
| Duplicate response for email and phone cases | Same generic body; no field-specific disclosure |
| Account status and verification fields | `pending_verification`, `email_verified=false`, `phone_verified=false` |
| Customer role lookup | Existing role named exactly `customer` is assigned |
| Customer role missing | Transaction rolled back; safe configuration error handled centrally |
| Unknown fields or attempted role/status/verification/permission assignment | 400 Bad Request; no privileged data is written |
| User insert succeeds but profile insert fails | Full transaction rolled back |
| Known email/phone unique constraint raises `23505` | Generic 409 response |
| Unrelated unique constraint raises `23505` | Centralized error handling; not misreported as duplicate contact |
| Concurrent duplicate email or phone requests | One succeeds; other receives generic 409 |
| Response inspection | No password, hash, token or verification code |
| Registration-rate threshold exceeded | HTTP 429; client IP uses only explicitly trusted proxy data |
| Invalid request submitted repeatedly | Counted by the registration limiter according to its middleware order |

Use the isolated test database defined by T-01. Tests must cover successful registration, validation,
normalization, duplicate races, transaction rollback, rate limiting and sanitized error behavior.

## 10. Acceptance Criteria

- [ ] Customer registration endpoint is implemented.
- [ ] Registration validation is implemented.
- [ ] Customer name is stored correctly.
- [ ] At least one contact method is required.
- [ ] Email is trimmed, ASCII-only, format-validated and lowercased.
- [ ] Only approved Ethiopian phone formats are accepted and stored normalized as `+251...`.
- [ ] Passwords contain 12-64 Unicode code points and at most 72 UTF-8 bytes.
- [ ] Passwords allow spaces and Unicode, are never truncated or normalized, and use bcrypt cost 12.
- [ ] Password validation occurs before hashing and before database connection acquisition.
- [ ] Duplicate email and phone numbers are prevented.
- [ ] Duplicate responses use exactly `Registration details already exist.` without identifying the field.
- [ ] Only known email/phone PostgreSQL `23505` constraints map to the generic duplicate response.
- [ ] Customer role is assigned automatically.
- [ ] Public registration cannot assign privileged roles.
- [ ] New accounts use `pending_verification`; both verification fields are false.
- [ ] Client attempts to set role, account status, verification fields or permissions are rejected.
- [ ] T-08 does not generate or store verification codes.
- [ ] Customer profile is created.
- [ ] User information is stored in PostgreSQL.
- [ ] Database transactions are implemented.
- [ ] Failed profile creation rolls back user creation.
- [ ] Registration response does not expose sensitive information.
- [ ] Authentication tokens are not issued.
- [ ] Appropriate HTTP status codes are returned.
- [ ] General and registration-specific rate limits are applied using trusted client IP resolution.
- [ ] Centralized error handling is used.
- [ ] Concurrent duplicate registrations are handled safely.
- [ ] Vitest and Supertest automated tests pass; Postman remains optional for manual testing.
- [ ] Code follows the agreed T-01 architecture and database design.

## 11. Dependencies

**Previous task:**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |
| T-02 | Database Schema and Migrations |
| T-03 | Database Constraints and Seed Data |
| T-04 | Shared API Infrastructure |

**Implementation prerequisites:**

- T-01 configuration, shared PostgreSQL pool, centralized error handling, Vitest and Supertest are available.
- T-02 defines the account, role, profile, and unique-constraint structures.
- T-03 provides and verifies the `customer` role seed and database integrity rules.
- T-04 provides validation, JSON error, status, logging, and not-found infrastructure.
- The database migration defining `users`, `customer_profiles`, `roles`, the customer role seed, and stable email/phone unique-constraint names has been applied.
- The registration-specific rate limit remains a recommendation until approved; implementation must record the chosen limit and reasoning.

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-09 | Seller Registration | Creates Seller accounts |
| T-10 | User Login | Authenticates registered users |
| T-11 | Account Verification | Verifies newly registered accounts |
| T-12 | Password Recovery | Allows users to recover passwords |
| T-13 | Role and Permission Enforcement | Enforces user permissions |

## 12. Out of Scope

The following functionality is not implemented in T-08:

- User login.
- JWT generation.
- Email verification implementation.
- Phone OTP verification implementation.
- Password recovery.
- Role-based authorization middleware.
- Seller registration.
- Administrator registration.
- Customer profile management beyond initial profile creation.
- Product catalog functionality.

These features will be implemented in their respective tasks.

## 13. Completion and Approval

**Task ID:** T-08  
**Task Name:** Customer Registration  
**Milestone:** 2 — Authentication and User Management  
**Version:** 1.4  

**Planning Status:** Finalized planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, and T-04 are implemented and test-ready.  
**Completion Status:** Ready for implementation after dependencies and the registration-rate-limit approval status are resolved. The recommended 5 requests per 15 minutes remains unapproved and must not be treated as an Owner-approved limit.

---

**Important:** T-08 creates customer accounts securely and prepares them for verification. Email and phone verification are separate responsibilities of T-11. A newly registered customer must not be treated as verified until the corresponding verification process is successfully completed.