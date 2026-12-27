# Task: Account Verification

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 2 — Authentication and User Management  
**Task ID:** T-11  
**Task Name:** Account Verification  
**Version:** 1.2  
**Status:** Finalized Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-08/T-10

---

## 1. Objective

Implement secure email and phone verification for newly registered customers.

The system must:

- Support email verification.
- Support phone verification using OTP.
- Generate secure six-digit verification codes.
- Hash codes before database storage.
- Enforce expiration and attempt limits.
- Support verification code resending.
- Prevent code reuse.
- Update the correct verification field after successful verification.

T-08 creates customer accounts, T-10 checks verification requirements during login, and T-18 handles seller identity and business verification.

## 2. API Documentation

### 2.1 Request Verification

**Endpoint:** `POST /api/auth/verification/request`

**Access:** Public

Email request:

```json
{
  "email": "abebe@test.com"
}
```

Phone request:

```json
{
  "phone": "+251912345678"
}
```

Rules:

- At least one contact method is required.
- Email and phone must have valid formats.
- If both are provided, they must belong to the same account.
- The account must exist and require verification.

**Successful response:** `200 OK`

```json
{
  "success": true,
  "message": "If the account is eligible, a verification code will be sent."
}
```

Use a general response to reduce account enumeration.

### 2.2 Confirm Verification

**Endpoint:** `POST /api/auth/verification/confirm`

**Access:** Public

Request:

```json
{
  "emailOrPhone": "+251912345678",
  "code": "123456"
}
```

Both fields are required. The code must contain six numeric digits.

**Successful response:** `200 OK`

```json
{
  "success": true,
  "message": "Account contact verified successfully.",
  "user": {
    "id": 1,
    "fullName": "Abebe Kebede",
    "email": "abebe@test.com",
    "phone": "+251912345678",
    "role": "customer",
    "emailVerified": false,
    "phoneVerified": true
  }
}
```

Only the contact method successfully verified should be updated. Never return the OTP or its hash.

### 2.3 Resend Verification

**Endpoint:** `POST /api/auth/verification/resend`

Request:

```json
{
  "emailOrPhone": "+251912345678"
}
```

The system must:

1. Find the account.
2. Check whether the contact is already verified.
3. Check the resend cooldown.
4. Invalidate the previous active code.
5. Generate and hash a new code.
6. Store the new verification record.
7. Send the code using the appropriate provider.

**Successful response:** `200 OK`

```json
{
  "success": true,
  "message": "If the account is eligible, a new verification code will be sent."
}
```

### 2.4 Error Responses

| Status | Meaning |
|---|---|
| 400 | Invalid or missing input |
| 401 | Invalid, expired or incorrect verification code |
| 429 | Too many requests or verification attempts |
| 500 | Unexpected server error |

Use general responses for public verification requests where appropriate.

## 3. Backend File Structure

Use the existing T-01 architecture.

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

| File | Responsibility |
|---|---|
| `auth.validation.js` | Validate verification requests and codes |
| `auth.controller.js` | Handle verification API requests |
| `auth.service.js` | Generate, send and confirm OTPs |
| `user.model.js` | Retrieve users and update verification status |
| `auth.routes.js` | Define verification endpoints |

## 4. Implementation Instructions

### Step 1: Validation

Implement:

- `requestVerificationValidation`
- `confirmVerificationValidation`
- `resendVerificationValidation`

Validate email, phone, required fields and six-digit numeric OTP format.

### Step 2: Controllers

Implement:

- `requestVerificationController`
- `confirmVerificationController`
- `resendVerificationController`

Controllers must validate requests, call the service, return appropriate responses and pass unexpected errors to centralized error middleware.

### Step 3: User Model

Implement database operations to:

- Find users by email or phone.
- Retrieve `email_verified` and `phone_verified`.
- Retrieve account information.
- Update the correct verification field.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another connection pool.

### Step 4: Verification Service

Implement the verification logic in `auth.service.js`.

The service must:

1. Find the registered account.
2. Check whether the contact method needs verification.
3. Generate a cryptographically secure six-digit OTP.
4. Hash the OTP before storing it.
5. Set its expiration time.
6. Send it through email or SMS.
7. Validate submitted codes.
8. Reject incorrect, expired or used codes.
9. Enforce attempt limits.
10. Mark successful codes as used.
11. Update the corresponding verification field.

### Step 5: OTP Security Rules

| Requirement | Rule |
|---|---|
| OTP length | 6 numeric digits |
| Generation | Cryptographically secure |
| Storage | Hashed OTP only |
| Expiration | 10 minutes |
| Maximum attempts | 5 per code |
| Resend cooldown | 60 seconds |
| Code reuse | Not allowed |
| Previous codes | Invalidated on resend |
| Logging | Never log original OTP |
| Rate limiting | Required |

These are implementation defaults recorded in this specification. They must not
be confused with an Owner-approved system setting; verification-code limits
remain an application security policy unless a later approved setting is
introduced.

### Step 6: Database Requirements

Use the existing `users` table verification fields:

- `email_verified`
- `phone_verified`

Both default to `FALSE` for newly registered accounts.

Use the T-02 `verification_codes` table from the ERD; do not create a duplicate
`account_verification_codes` table.

| Column | Purpose |
|---|---|
| `verification_id` | Primary key |
| `user_id` | References `users.user_id` |
| `purpose` | One of `email_verification` or `phone_verification` for T-11 |
| `delivery_method` | `email` or `SMS` |
| `destination` | Contact being verified |
| `code_hash` | Hashed OTP |
| `expires_at` | Expiration timestamp |
| `attempt_count` | Failed attempts |
| `verified_at` | Successful verification timestamp |
| `used_at` | Successful usage timestamp |
| `created_at` | Record creation timestamp |

Database rules:

- Use a foreign key for `user_id`.
- Required fields must not be null.
- `attempt_count` must be non-negative.
- Used and expired codes must not be accepted.
- Only the correct account and contact method can be verified.
- Use database transactions when consuming a code and updating the user's verification status.

### Step 7: Email and SMS Delivery

**Email:** Send verification codes to the registered email address.

**SMS:** Send verification codes to the registered phone number.

Requirements:

- Use an email and SMS delivery provider.
- Store provider credentials securely in environment configuration.
- Never expose OTPs in API responses.
- Handle provider failures safely.
- Do not report successful delivery when the provider fails.

### Step 8: Routes

Define these routes in `auth.routes.js`:

| Method | Route |
|---|---|
| POST | `/verification/request` |
| POST | `/verification/confirm` |
| POST | `/verification/resend` |

Final endpoints:

- `POST /api/auth/verification/request`
- `POST /api/auth/verification/confirm`
- `POST /api/auth/verification/resend`

## 5. Account Verification Rules

1. New customer accounts start with `email_verified = false` and `phone_verified = false`.
2. Customers must verify at least one registered contact method.
3. Email verification updates only `email_verified`.
4. Phone verification updates only `phone_verified`.
5. Verifying one contact must not automatically verify the other.
6. Expired codes cannot be accepted.
7. Incorrect attempts must be counted.
8. Used codes cannot be reused.
9. Resending invalidates previous active codes.
10. Already verified contact methods must not receive unnecessary codes.
11. Verification must not change the user's role.
12. Seller identity and business verification belong to T-18.

## 6. Verification Flow

```mermaid
flowchart TD
    A["Customer Requests Verification"] --> B["Validate Contact"]
    B --> C{"Valid?"}
    C -- No --> D["400 Bad Request"]
    C -- Yes --> E["Find Account"]
    E --> F["Generate Secure OTP"]
    F --> G["Hash and Store OTP"]
    G --> H["Send Email or SMS"]
    H --> I["Customer Submits OTP"]
    I --> J["Check OTP, Expiry and Attempts"]
    J --> K{"Valid OTP?"}
    K -- No --> L["Reject and Count Attempt"]
    K -- Yes --> M["Consume OTP"]
    M --> N["Update Correct Verification Field"]
    N --> O["Return Success"]
```

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-11-account-verification

# Implement verification functionality

git add .
git commit -m "[T-11] Implement account verification"

git push origin feature/T-11-account-verification
```

Create a Pull Request into `main`.

## 8. Testing Requirements

Use Vitest for unit and integration tests and Supertest for HTTP endpoint
tests. Postman may be used only for optional manual testing.

| Test | Expected Result |
|---|---|
| Request email verification | Request accepted |
| Request phone verification | Request accepted |
| Missing contact | 400 |
| Invalid email or phone | 400 |
| Unknown account | General response |
| Correct OTP | 200 |
| Incorrect OTP | Rejected |
| Expired OTP | Rejected |
| Reused OTP | Rejected |
| More than five attempts | Rejected |
| Resend before cooldown | 429 |
| Resend after cooldown | New code issued |
| Use old code after resend | Rejected |
| Verify email | `email_verified = true` |
| Verify phone | `phone_verified = true` |
| Inspect database | Only OTP hash stored |
| Email/SMS provider failure | Safely handled |

## 9. Acceptance Criteria

- [ ] Email verification works.
- [ ] Phone OTP verification works.
- [ ] Request, confirm and resend endpoints work.
- [ ] OTP generation is secure.
- [ ] OTP is hashed before storage.
- [ ] Expiration is enforced.
- [ ] Attempt limits are enforced.
- [ ] Resend cooldown is enforced.
- [ ] Previous and used codes cannot be reused.
- [ ] Correct verification field is updated.
- [ ] Email and SMS delivery are integrated.
- [ ] Database transactions protect verification updates.
- [ ] Sensitive information is never exposed.
- [ ] Shared PostgreSQL connection pool is used.
- [ ] SQL queries are parameterized.
- [ ] Centralized error handling works.
- [ ] Vitest and Supertest tests pass.
- [ ] Implementation follows T-01 architecture and T-02/T-08/T-10 requirements.

## 10. Dependencies

**Previous tasks:**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |
| T-02 | Database Schema and Migrations |
| T-03 | Database Constraints and Seed Data |
| T-04 | Shared API Infrastructure |
| T-08 | Customer Registration |
| T-09 | Seller Registration |
| T-10 | User Login |

**Related tasks:**

| Task ID | Task Name |
|---|---|
| T-12 | Password Recovery |
| T-13 | Role and Permission Enforcement |
| T-18 | Seller Verification Dossier |

**External dependencies:**

- PostgreSQL database.
- Email delivery provider.
- SMS delivery provider.
- Secure environment configuration.

## 11. Out of Scope

- Customer registration.
- User login.
- Password recovery and reset.
- Seller identity and business verification.
- Administrator account creation.
- Role-based authorization.
- Frontend verification interface.
- Advanced multi-factor authentication.

These features belong to their respective tasks.

## 12. Completion and Approval

**Task ID:** T-11  
**Task Name:** Account Verification  
**Version:** 1.2

- Planning Status: Finalized planning specification.
- Implementation Status: Not started.
- Testing Status: Not started.
- Dependency Status: Blocked until T-01 through T-04, T-08, T-09, and T-10 are implemented and test-ready.
- Completion Status: Ready for implementation after dependencies.

---

**Important:** T-08 creates accounts, T-11 verifies registered contact methods, T-10 checks verification requirements during login, and T-18 handles seller identity and business verification.