# Task: Account Verification

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation & Authentication  
**Task ID:** T-04  
**Task Name:** Account Verification  
**Version:** 1.0  
**Status:** Planned — Pending Implementation

---

## 1. Objective

Implement account verification for newly registered customers in the Ethiopian Cultural Marketplace.

The system must allow customers to verify their registered email address or phone number.

Verification will confirm that the customer controls at least one contact method associated with their account.

The verification system must:

- Support email verification.
- Support phone verification using OTP (One-Time Password).
- Generate secure verification codes.
- Set an expiration time for verification codes.
- Prevent reuse of verification codes.
- Limit repeated verification attempts.
- Allow customers to request a new verification code.
- Update the customer's verification status after successful verification.

Actual customer registration is implemented in T-02. Login and verification-status checks are handled in T-03.

**Important:** Seller identity and business verification are handled separately in T-22 — Seller Verification.

## 2. API Documentation

### 2.1 Request Verification Code

**Endpoint:** `POST /api/auth/verification/request`

| Property | Value |
|---|---|
| Method | `POST` |
| URL | `/api/auth/verification/request` |
| Access | Public |
| Content-Type | `application/json` |
| Authentication | Not required |

This endpoint requests a verification code for a registered email address or phone number.

### 2.2 Request Body

**Example 1 — Email verification**

```json
{
  "email": "abebe@test.com"
}
```

**Example 2 — Phone verification**

```json
{
  "phone": "+251912345678"
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| `email` | String | Conditional | Registered email address |
| `phone` | String | Conditional | Registered phone number |

**Validation rules:**

1. At least one contact method must be provided.
2. If email is provided, it must have a valid email format.
3. If phone is provided, it must have a valid phone number format.
4. Email and phone must belong to the same registered account if both are supplied.
5. The account must exist.
6. The account must not already be verified.

### 2.3 Successful Request Response

**Status:** `200 OK`

```json
{
  "success": true,
  "message": "If the account is eligible, a verification code will be sent."
}
```

Use a general response message to reduce account enumeration.

### 2.4 Verify Account

**Endpoint:** `POST /api/auth/verification/confirm`

| Property | Value |
|---|---|
| Method | `POST` |
| URL | `/api/auth/verification/confirm` |
| Access | Public |
| Content-Type | `application/json` |
| Authentication | Not required |

This endpoint checks the submitted verification code.

### 2.5 Verification Request Body

**Example — Email or phone verification**

```json
{
  "emailOrPhone": "+251912345678",
  "code": "123456"
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| `emailOrPhone` | String | Yes | Registered email address or phone number |
| `code` | String | Yes | Verification code received by the customer |

### 2.6 Successful Verification Response

**Status:** `200 OK`

```json
{
  "success": true,
  "message": "Account verified successfully.",
  "user": {
    "id": 1,
    "firstName": "Abebe",
    "lastName": "Kebede",
    "email": "abebe@test.com",
    "phone": "+251912345678",
    "role": "customer",
    "isVerified": true
  }
}
```

Never return the verification code or other sensitive verification data.

### 2.7 Resend Verification Code

**Endpoint:** `POST /api/auth/verification/resend`

| Property | Value |
|---|---|
| Method | `POST` |
| URL | `/api/auth/verification/resend` |
| Access | Public |
| Content-Type | `application/json` |
| Authentication | Not required |

**Request Body:**

```json
{
  "emailOrPhone": "+251912345678"
}
```

The endpoint must:

1. Identify the registered account.
2. Check whether the account is already verified.
3. Check the resend cooldown.
4. Invalidate the previous active code.
5. Generate a new verification code.
6. Store the new code securely.
7. Send the new code using the appropriate delivery service.

**Successful Response:**

```json
{
  "success": true,
  "message": "If the account is eligible, a new verification code will be sent."
}
```

## 3. Backend File Structure

The verification functionality will use the existing `auth` and `user` modules established in T-01.

```text
backend/
└── src/
    └── modules/
        ├── auth/
        │   ├── controllers/
        │   │   └── auth.controller.js
        │   ├── routes/
        │   │   └── auth.routes.js
        │   ├── services/
        │   │   └── auth.service.js
        │   ├── validators/
        │   │   └── auth.validation.js
        │   └── models/
        │
        └── user/
            └── models/
                └── user.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| `auth.validation.js` | Validate verification requests and codes |
| `auth.controller.js` | Receive verification requests and return responses |
| `auth.service.js` | Generate, send, validate, and confirm verification codes |
| `user.model.js` | Retrieve users and update account verification status |
| `auth.routes.js` | Define verification endpoints |

The `auth` module coordinates verification, while the `user` module manages account information.

## 4. Implementation Instructions

### Step 1: Create Verification Validation

In `auth.validation.js`, implement:

- `requestVerificationValidation`
- `confirmVerificationValidation`
- `resendVerificationValidation`

Validation must check:

- Email format when email is provided.
- Phone format when phone is provided.
- At least one contact method for verification requests.
- `emailOrPhone` for confirmation and resend.
- Verification code is provided.
- Verification code has the expected format.

For this task, use a six-digit numeric OTP.

### Step 2: Implement Verification Controller

In `auth.controller.js`, implement:

- `requestVerificationController`
- `confirmVerificationController`
- `resendVerificationController`

Responsibilities:

1. Extract request information.
2. Pass validated information to the verification service.
3. Receive the service result.
4. Return appropriate HTTP responses.
5. Pass unexpected errors to centralized error middleware.

### Step 3: Implement User Model Operations

In `user.model.js`, implement database operations needed for verification.

Responsibilities:

- Find a user by email.
- Find a user by phone.
- Retrieve the user's verification status.
- Update the user's verification status.
- Return safe user information.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

### Step 4: Implement Verification Code Management

In `auth.service.js`, implement the verification logic.

The service must:

1. Identify the registered account.
2. Check whether the account is eligible for verification.
3. Generate a cryptographically secure six-digit OTP.
4. Hash the OTP before storing it.
5. Save its expiration time.
6. Send the original OTP through the appropriate delivery service.
7. Verify submitted codes against the stored hash.
8. Reject expired or incorrect codes.
9. Mark a code as used after successful verification.
10. Update the account's verification status.

### Step 5: Verification Code Security

Apply these security rules:

| Requirement | Rule |
|---|---|
| Code length | Six numeric digits |
| Code generation | Cryptographically secure random generation |
| Code storage | Store a hash, not the original OTP |
| Expiration | 10 minutes |
| Maximum attempts | 5 attempts per code |
| Resend cooldown | 60 seconds |
| Code reuse | Not allowed |
| Previous codes | Invalidate when a new code is issued |
| Logging | Never log the original OTP |
| Rate limiting | Limit repeated requests and verification attempts |

The expiration, attempt limit, and cooldown are proposed project defaults for this task and should be configurable where practical.

### Step 6: Database Requirements

The existing `users` table must support the account verification status.

The verification process also needs a separate verification-code storage table.

Suggested table: `account_verification_codes`

| Column | Purpose |
|---|---|
| `id` | Unique verification record identifier |
| `user_id` | References the user account |
| `contact_type` | Email or phone |
| `contact_value` | Contact method being verified |
| `code_hash` | Hashed verification code |
| `expires_at` | Code expiration timestamp |
| `attempt_count` | Number of failed attempts |
| `used_at` | Time the code was successfully used |
| `created_at` | Record creation timestamp |

**Database constraints:**

- `id` must be a primary key.
- `user_id` must reference an existing user.
- `code_hash` must not be null.
- `expires_at` must not be null.
- `attempt_count` must have a non-negative value.
- Used or expired codes must not be accepted.
- Verification records must be associated with the correct user and contact method.

Use database transactions when confirming verification so that code consumption and account status updates succeed together.

### Step 7: Email and SMS Delivery

The system must support two delivery methods:

**Email verification**
- Send the OTP to the registered email address.
- Use an email delivery provider.
- Do not expose the OTP in API responses.

**Phone verification**
- Send the OTP to the registered phone number.
- Use an SMS delivery provider.
- Do not expose the OTP in API responses.

External email and SMS provider configuration must be handled through environment variables or secure configuration.

Do not hardcode provider credentials.

If a delivery provider is unavailable, handle the failure safely and do not falsely report that a code was delivered.

### Step 8: Implement Verification Routes

In `auth.routes.js`, define:

| Method | Route |
|---|---|
| POST | `/verification/request` |
| POST | `/verification/confirm` |
| POST | `/verification/resend` |

The final endpoints must be:

- `POST /api/auth/verification/request`
- `POST /api/auth/verification/confirm`
- `POST /api/auth/verification/resend`

## 5. Account Verification Rules

1. Newly registered customer accounts start with `is_verified = false`.
2. Customers must verify a registered email or phone number.
3. Successful verification updates the account verification status.
4. A verification code must belong to the account and contact method being verified.
5. Expired codes must be rejected.
6. Incorrect codes must count toward the attempt limit.
7. Used codes must not be accepted again.
8. Resending a code invalidates the previous active code.
9. Already verified accounts must not receive unnecessary verification codes.
10. Verification must not change the user's role.
11. Verification must not automatically grant seller or administrator permissions.
12. Seller identity and business-document verification are handled separately in T-22.

**Important distinction:** This task verifies a contact method. It does not verify a seller's identity, business registration, or legal documents.

## 6. Verification Logic

The account verification process follows these steps:

1. Customer requests verification.
2. Validate the contact information.
3. Find the customer account.
4. Check whether the account is already verified.
5. Generate a secure OTP.
6. Hash and store the OTP.
7. Set the expiration time.
8. Send the OTP through email or SMS.
9. Customer submits the OTP.
10. Find the active verification record.
11. Check expiration and attempt limits.
12. Compare the submitted code with the stored hash.
13. Mark the code as used.
14. Update the account's verification status to `true`.
15. Return successful verification response.

## 7. Logic Diagram

```mermaid
flowchart TD
    A["Customer Requests Verification"]
    B["Validate Email or Phone"]
    C{"Input Valid?"}
    D["Return 400 Bad Request"]
    E["Find Customer Account"]
    F{"Account Eligible?"}
    G["Return General Response"]
    H["Generate Secure Six-Digit OTP"]
    I["Hash and Store OTP"]
    J["Set Expiration Time"]
    K["Send OTP by Email or SMS"]
    L["Customer Submits OTP"]
    M["Find Active Verification Record"]
    N{"Code Exists and Is Active?"}
    O["Reject Verification"]
    P["Compare OTP with Stored Hash"]
    Q{"Code Correct?"}
    R["Increase Attempt Count"]
    S["Mark Code as Used"]
    T["Update is_verified = true"]
    U["Return 200 OK"]

    A --> B
    B --> C
    C -- No --> D
    C -- Yes --> E
    E --> F
    F -- No --> G
    F -- Yes --> H
    H --> I
    I --> J
    J --> K
    K --> L
    L --> M
    M --> N
    N -- No --> O
    N -- Yes --> P
    P --> Q
    Q -- No --> R
    R --> O
    Q -- Yes --> S
    S --> T
    T --> U
```

## 8. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-04-account-verification

# Make your changes

git add .
git commit -m "[T-04] Implement account verification"

git push origin feature/T-04-account-verification
```

Create a Pull Request from:

`feature/T-04-account-verification`

into:

`main`

## 9. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully using npm run dev.
- [ ] Verification request endpoint works.
- [ ] Verification confirmation endpoint works.
- [ ] Verification resend endpoint works.
- [ ] Email verification is supported.
- [ ] Phone OTP verification is supported.
- [ ] OTP generation is cryptographically secure.
- [ ] OTP is hashed before database storage.
- [ ] OTP expiration is enforced.
- [ ] Maximum verification attempts are enforced.
- [ ] Resend cooldown is enforced.
- [ ] Previous active codes are invalidated.
- [ ] Used codes cannot be reused.
- [ ] Account verification status is updated correctly.
- [ ] Original OTP is never returned or logged.
- [ ] Email and SMS provider failures are handled.
- [ ] Database transactions protect verification updates.
- [ ] Database operations use the shared connection pool.
- [ ] SQL queries are parameterized.
- [ ] Centralized error handling works correctly.
- [ ] Postman tests pass.
- [ ] All acceptance criteria are met.
```

## 10. Testing Requirements

Test the following scenarios using Postman.

| Test | Expected Result |
|---|---|
| Request email verification | Verification request accepted |
| Request phone verification | Verification request accepted |
| Request without email or phone | 400 Bad Request |
| Request with invalid email | 400 Bad Request |
| Request with invalid phone | 400 Bad Request |
| Request for an unknown account | General response without account disclosure |
| Request for already verified account | No unnecessary code sent |
| Submit correct OTP | 200 OK |
| Submit incorrect OTP | Verification rejected |
| Submit expired OTP | Verification rejected |
| Submit previously used OTP | Verification rejected |
| Exceed maximum attempts | Verification rejected |
| Resend before cooldown expires | Resend rejected or limited |
| Resend after cooldown | New code issued |
| Use old code after resend | Verification rejected |
| Verify email account | `is_verified = true` |
| Verify phone account | `is_verified = true` |
| Check database storage | Only OTP hash is stored |
| Simulate email/SMS provider failure | Failure handled safely |

## 11. Acceptance Criteria

- [ ] Email verification is implemented.
- [ ] Phone OTP verification is implemented.
- [ ] Verification request endpoint is implemented.
- [ ] Verification confirmation endpoint is implemented.
- [ ] Verification resend endpoint is implemented.
- [ ] OTP generation is secure.
- [ ] OTP is hashed before storage.
- [ ] OTP expiration is enforced.
- [ ] Verification attempt limits are enforced.
- [ ] Resend cooldown is enforced.
- [ ] Used verification codes cannot be reused.
- [ ] Account verification status is updated correctly.
- [ ] Email and SMS delivery are integrated.
- [ ] Sensitive verification information is protected.
- [ ] Database transactions are used where required.
- [ ] Centralized error handling is used.
- [ ] Postman tests pass.
- [ ] Code follows the agreed T-01 backend architecture.
- [ ] T-02 registration and T-03 login work consistently with verification.

## 12. Dependencies

**Previous tasks:**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |
| T-02 | Customer Registration |
| T-03 | User Login |

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-05 | Password Recovery | Can use verified contact methods |
| T-06 | Role-Based Access Control | Controls permissions |
| T-22 | Seller Verification | Handles seller identity and business verification |

**External dependencies:**

- Email delivery provider.
- SMS delivery provider.
- PostgreSQL database.
- Secure environment configuration.

## 13. Out of Scope

The following functionality is not implemented in T-04:

- Customer registration.
- User login.
- Password recovery and reset.
- Seller identity verification.
- Seller business-document verification.
- Administrator account creation.
- Role-based authorization.
- Customer profile management.
- Advanced multi-factor authentication.
- Frontend verification interface.

These features belong to their respective tasks.

## 14. Completion and Approval

**Task ID:** T-04  
**Task Name:** Account Verification  
**Milestone:** 1 — Project Foundation & Authentication  
**Version:** 1.0

**Planning Status:** Task specification prepared.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Review Status:** Pending.  
**Completion Status:** Pending implementation, testing, review, and approval.

---

**Important:** T-04 verifies the customer's registered email address or phone number. T-02 creates the account, T-03 checks verification status during login, and T-22 handles seller identity and business verification.