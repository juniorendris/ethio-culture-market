# Task: Password Recovery

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation & Authentication  
**Task ID:** T-05  
**Task Name:** Password Recovery  
**Version:** 1.0  
**Status:** Planned — Pending Implementation

---

## 1. Objective

Implement a secure password recovery and reset system for the Ethiopian Cultural Marketplace.

Users who forget their passwords must be able to request a password reset using their registered and verified email address or phone number.

The system must:

- Support password recovery through email.
- Support password recovery through phone using OTP.
- Generate secure, temporary reset codes or tokens.
- Verify the user's identity before allowing a password change.
- Allow users to create a new password.
- Hash new passwords using bcrypt.
- Prevent expired and previously used reset codes from being accepted.
- Limit repeated recovery requests and verification attempts.
- Protect accounts against unauthorized password changes.

Supported users:

- Customers
- Sellers
- Administrators
- Super Administrators, if provisioned

## 2. API Documentation

### 2.1 Request Password Recovery

**Endpoint:** `POST /api/auth/password/forgot`

| Property | Value |
|---|---|
| Method | `POST` |
| URL | `/api/auth/password/forgot` |
| Access | Public |
| Content-Type | `application/json` |
| Authentication | Not required |

This endpoint allows a user to request a password recovery code or link.

### 2.2 Request Body

**Example 1 — Email recovery**

```json
{
  "email": "abebe@test.com"
}
```

**Example 2 — Phone recovery**

```json
{
  "phone": "+251912345678"
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| `email` | String | Conditional | Registered and verified email address |
| `phone` | String | Conditional | Registered and verified phone number |

**Validation rules:**

1. At least one contact method must be provided.
2. If email is provided, it must have a valid email format.
3. If phone is provided, it must have a valid phone number format.
4. If both are provided, they must belong to the same account.
5. The contact method must be registered and verified before recovery is allowed.

### 2.3 Successful Recovery Request Response

**Status:** `200 OK`

```json
{
  "success": true,
  "message": "If an eligible account exists, password recovery instructions will be sent."
}
```

Use the same general response whether or not the account exists. This helps prevent attackers from discovering registered accounts.

### 2.4 Verify Password Recovery Code

**Endpoint:** `POST /api/auth/password/verify-reset-code`

| Property | Value |
|---|---|
| Method | `POST` |
| URL | `/api/auth/password/verify-reset-code` |
| Access | Public |
| Content-Type | `application/json` |
| Authentication | Not required |

This endpoint verifies the recovery code before allowing the user to reset their password.

**Request Body:**

```json
{
  "emailOrPhone": "+251912345678",
  "code": "123456"
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| `emailOrPhone` | String | Yes | Registered and verified email or phone |
| `code` | String | Yes | Password recovery code |

**Successful Response:**

**Status:** `200 OK`

```json
{
  "success": true,
  "message": "Recovery code verified successfully.",
  "resetToken": "TEMPORARY_PASSWORD_RESET_TOKEN"
}
```

The reset token must be temporary, securely generated, and restricted to the password reset operation.

It must not be accepted as a normal authentication token.

### 2.5 Reset Password

**Endpoint:** `POST /api/auth/password/reset`

| Property | Value |
|---|---|
| Method | `POST` |
| URL | `/api/auth/password/reset` |
| Access | Public |
| Content-Type | `application/json` |
| Authentication | Temporary reset token required |

**Request Body:**

```json
{
  "resetToken": "TEMPORARY_PASSWORD_RESET_TOKEN",
  "newPassword": "NewSecurePassword123",
  "confirmPassword": "NewSecurePassword123"
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| `resetToken` | String | Yes | Valid temporary reset token |
| `newPassword` | String | Yes | New account password |
| `confirmPassword` | String | Yes | Must match the new password |

**Validation rules:**

1. Reset token must be provided.
2. Reset token must be valid and unexpired.
3. New password must satisfy the project's password-strength policy.
4. Confirmation password must match the new password.
5. New password must be securely hashed using bcrypt.
6. The reset token must be invalidated after successful password reset.

**Successful Response:**

**Status:** `200 OK`

```json
{
  "success": true,
  "message": "Password reset successfully. Please log in using your new password."
}
```

Do not return the new password or password hash.

## 3. Error Responses

### 3.1 400 Bad Request — Invalid Input

```json
{
  "success": false,
  "message": "Validation failed."
}
```

### 3.2 401 Unauthorized — Invalid or Expired Recovery Code

```json
{
  "success": false,
  "message": "Invalid or expired recovery code."
}
```

### 3.3 401 Unauthorized — Invalid or Expired Reset Token

```json
{
  "success": false,
  "message": "Invalid or expired password reset token."
}
```

### 3.4 429 Too Many Requests — Rate Limit Exceeded

```json
{
  "success": false,
  "message": "Too many requests. Please try again later."
}
```

### 3.5 500 Internal Server Error

```json
{
  "success": false,
  "message": "An unexpected error occurred."
}
```

---

## 4. Backend File Structure

The password recovery functionality will use the existing `auth` and `user` modules established in T-01.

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
| `auth.validation.js` | Validate recovery requests, codes, and new passwords |
| `auth.controller.js` | Receive recovery requests and return responses |
| `auth.service.js` | Generate, send, verify, and consume recovery credentials |
| `user.model.js` | Retrieve user accounts and update password hashes |
| `auth.routes.js` | Define password recovery endpoints |

The `auth` module coordinates password recovery, while the `user` module manages shared account information and database operations.

## 5. Implementation Instructions

### Step 1: Create Password Recovery Validation

In `auth.validation.js`, implement:

- `forgotPasswordValidation`
- `verifyResetCodeValidation`
- `resetPasswordValidation`

Validation must check:

- Email or phone is provided.
- Email format when email is supplied.
- Phone format when phone is supplied.
- Recovery code is provided and has the expected format.
- Reset token is provided.
- New password meets the password-strength policy.
- Confirmation password matches the new password.

Reject invalid input before the recovery service executes.

### Step 2: Implement Password Recovery Controller

In `auth.controller.js`, implement:

- `forgotPasswordController`
- `verifyResetCodeController`
- `resetPasswordController`

Responsibilities:

1. Extract request information.
2. Pass validated information to the password recovery service.
3. Receive the service result.
4. Return appropriate HTTP responses.
5. Pass unexpected errors to centralized error middleware.

### Step 3: Implement User Model Operations

In `user.model.js`, implement database operations needed for password recovery.

Responsibilities:

- Find a user by email.
- Find a user by phone.
- Retrieve account verification status.
- Retrieve account status.
- Update the user's password hash.
- Invalidate existing user sessions or refresh tokens if session management is implemented.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

### Step 4: Implement Recovery Code Generation

In `auth.service.js`, implement the recovery request process.

The service must:

1. Receive the registered email or phone.
2. Find the corresponding account.
3. Check whether the contact method is verified.
4. Check whether the account is eligible for recovery.
5. Generate a cryptographically secure six-digit OTP.
6. Hash the OTP before storing it.
7. Set its expiration time.
8. Send the recovery code through email or SMS.
9. Return a general response without revealing whether the account exists.

Never return the original recovery code in the API response.

### Step 5: Implement Recovery Code Verification

The service must:

1. Receive the email or phone and submitted code.
2. Find the active recovery record.
3. Check whether the code has expired.
4. Check whether the maximum attempt limit has been reached.
5. Compare the submitted code against the stored hash.
6. Reject incorrect, expired, or used codes.
7. Invalidate the recovery code after successful verification.
8. Generate a temporary password reset token.
9. Store the reset token securely.
10. Return the temporary reset token.

### Step 6: Implement Password Reset Token

The reset token must:

- Be generated using cryptographically secure randomness.
- Be separate from the normal login JWT.
- Be valid only for password resetting.
- Have a short expiration time.
- Be stored securely as a hash.
- Be usable only once.
- Be invalidated after successful password reset.

A proposed reset-token expiration is 10 minutes.

### Step 7: Implement Password Reset

The service must:

1. Receive the reset token and new password.
2. Validate the reset token.
3. Check token expiration and usage status.
4. Validate the new password.
5. Hash the new password using bcrypt.
6. Update the user's `password_hash` in PostgreSQL.
7. Mark the reset token as used.
8. Invalidate other active recovery credentials.
9. Invalidate existing sessions or refresh tokens if supported.
10. Return a successful password reset response.

The reset token consumption and password update must be handled safely, using a database transaction where appropriate.

### Step 8: Password Security Rules

| Requirement | Rule |
|---|---|
| Recovery code | Six numeric digits |
| Code generation | Cryptographically secure |
| Code storage | Store hashed code |
| Code expiration | 10 minutes |
| Maximum attempts | 5 attempts per code |
| Request cooldown | 60 seconds |
| Reset token | Cryptographically secure random token |
| Reset token storage | Store token hash |
| Reset token expiration | 10 minutes |
| Token reuse | Not allowed |
| Password hashing | bcrypt |
| OTP logging | Never log original code |
| Rate limiting | Limit repeated requests and attempts |

These are proposed defaults for T-05 and should be configurable where practical.

## 6. Database Requirements

The existing `users` table must support secure password updates.

The recovery process requires a separate storage table.

Suggested table: `password_reset_requests`

| Column | Purpose |
|---|---|
| `id` | Unique recovery record identifier |
| `user_id` | References the user account |
| `contact_type` | Email or phone |
| `contact_value` | Verified contact method |
| `code_hash` | Hashed recovery OTP |
| `reset_token_hash` | Hashed temporary reset token |
| `expires_at` | Recovery credential expiration |
| `attempt_count` | Number of failed attempts |
| `verified_at` | Time the recovery code was verified |
| `used_at` | Time the reset process was completed |
| `created_at` | Record creation timestamp |

**Database constraints:**

- `id` must be a primary key.
- `user_id` must reference an existing user.
- Sensitive recovery values must be stored as hashes.
- Expired and used credentials must not be accepted.
- Recovery records must belong to the correct user.
- Attempt counts must be non-negative.

The password update and reset-token consumption should be performed atomically.

## 7. Email and SMS Delivery

**Email recovery:**

- Send the recovery code to the registered, verified email.
- Use the configured email delivery provider.
- Do not expose recovery codes in API responses.

**Phone recovery:**

- Send the recovery code to the registered, verified phone number.
- Use the configured SMS delivery provider.
- Do not expose recovery codes in API responses.

Provider credentials must be stored in environment variables or secure configuration.

If a delivery provider fails, the system must handle the failure safely and must not falsely report successful delivery.

## 8. Password Recovery Rules

1. Users can recover passwords using registered, verified contact methods.
2. Unverified contact methods cannot be used for password recovery.
3. Unknown accounts must not be disclosed through recovery responses.
4. Recovery codes must expire.
5. Incorrect codes must count toward the attempt limit.
6. Used recovery codes cannot be reused.
7. Reset tokens must only be used for password resetting.
8. Reset tokens must expire.
9. New passwords must be hashed using bcrypt.
10. Password recovery must not change the user's role.
11. Password recovery must not automatically verify an account.
12. A successful password reset must invalidate the recovery credentials.
13. Existing sessions should be invalidated where session or refresh-token management is available.

## 9. Password Recovery Logic

The recovery process follows these steps:

1. User requests password recovery.
2. Validate email or phone.
3. Find the account and check contact verification.
4. Generate a secure OTP.
5. Hash and store the OTP.
6. Send the OTP through email or SMS.
7. User submits the OTP.
8. Find the active recovery record.
9. Validate the OTP and expiration.
10. Generate a temporary reset token.
11. User submits the reset token and new password.
12. Validate the reset token.
13. Hash the new password using bcrypt.
14. Update the password in PostgreSQL.
15. Invalidate the reset token and related recovery credentials.
16. Return a successful response.

## 10. Logic Diagram

```mermaid
flowchart TD
    A["User Requests Password Recovery"]
    B["Validate Email or Phone"]
    C{"Input Valid?"}
    D["Return 400 Bad Request"]
    E["Find Account and Check Verified Contact"]
    F["Generate Secure OTP"]
    G["Hash and Store OTP"]
    H["Send OTP by Email or SMS"]
    I["User Submits Recovery Code"]
    J["Validate Code and Expiration"]
    K{"Code Valid?"}
    L["Reject Recovery Request"]
    M["Generate Temporary Reset Token"]
    N["Store Reset Token Hash"]
    O["User Submits New Password"]
    P["Validate Reset Token and Password"]
    Q{"Reset Request Valid?"}
    R["Reject Password Reset"]
    S["Hash New Password Using bcrypt"]
    T["Update Password in PostgreSQL"]
    U["Invalidate Recovery Credentials"]
    V["Return Successful Password Reset"]

    A --> B
    B --> C
    C -- No --> D
    C -- Yes --> E
    E --> F
    F --> G
    G --> H
    H --> I
    I --> J
    J --> K
    K -- No --> L
    K -- Yes --> M
    M --> N
    N --> O
    O --> P
    P --> Q
    Q -- No --> R
    Q -- Yes --> S
    S --> T
    T --> U
    U --> V
```

## 11. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-05-password-recovery

# Make your changes

git add .
git commit -m "[T-05] Implement password recovery"

git push origin feature/T-05-password-recovery
```

Create a Pull Request from:

`feature/T-05-password-recovery`

into:

`main`

## 12. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully using npm run dev.
- [ ] Forgot password endpoint works.
- [ ] Recovery code verification endpoint works.
- [ ] Password reset endpoint works.
- [ ] Email recovery is supported.
- [ ] Phone recovery is supported.
- [ ] Only verified contact methods are accepted.
- [ ] Unknown accounts are not disclosed.
- [ ] Recovery OTP is securely generated.
- [ ] Recovery OTP is hashed before storage.
- [ ] Recovery code expiration is enforced.
- [ ] Maximum verification attempts are enforced.
- [ ] Request cooldown is enforced.
- [ ] Reset tokens are securely generated and stored as hashes.
- [ ] Reset tokens expire.
- [ ] Reset tokens cannot be reused.
- [ ] New passwords are hashed using bcrypt.
- [ ] Recovery credentials are invalidated after reset.
- [ ] Existing sessions are invalidated where supported.
- [ ] Database operations use the shared connection pool.
- [ ] SQL queries are parameterized.
- [ ] Database transactions are used where required.
- [ ] Centralized error handling works correctly.
- [ ] Postman tests pass.
- [ ] All acceptance criteria are met.
```

## 13. Testing Requirements

Test the following scenarios using Postman.

| Test | Expected Result |
|---|---|
| Request recovery using verified email | General success response |
| Request recovery using verified phone | General success response |
| Request without email or phone | 400 Bad Request |
| Request with invalid email | 400 Bad Request |
| Request with invalid phone | 400 Bad Request |
| Request for unknown account | General response without account disclosure |
| Request using unverified contact | Recovery not allowed |
| Submit correct recovery OTP | 200 OK |
| Submit incorrect recovery OTP | Recovery rejected |
| Submit expired recovery OTP | Recovery rejected |
| Submit previously used OTP | Recovery rejected |
| Exceed maximum attempts | Recovery rejected |
| Submit valid reset token and new password | 200 OK |
| Submit mismatched confirmation password | 400 Bad Request |
| Submit weak new password | 400 Bad Request |
| Submit expired reset token | 401 Unauthorized |
| Reuse reset token | 401 Unauthorized |
| Verify password storage | New password is hashed |
| Login using new password | Successful login |
| Login using old password | 401 Unauthorized |
| Check account role after reset | Role remains unchanged |
| Check account verification after reset | Verification status remains unchanged |

## 14. Acceptance Criteria

- [ ] Password recovery request endpoint is implemented.
- [ ] Recovery code verification endpoint is implemented.
- [ ] Password reset endpoint is implemented.
- [ ] Email recovery is supported.
- [ ] Phone recovery is supported.
- [ ] Only verified contact methods are accepted.
- [ ] Unknown accounts are not disclosed.
- [ ] Recovery codes are securely generated and stored.
- [ ] Recovery code expiration is enforced.
- [ ] Attempt limits and request cooldowns are enforced.
- [ ] Temporary reset tokens are securely generated and stored.
- [ ] Reset tokens expire and cannot be reused.
- [ ] New passwords are securely hashed using bcrypt.
- [ ] Password changes are stored in PostgreSQL.
- [ ] Recovery credentials are invalidated after use.
- [ ] Account role and verification status remain unchanged.
- [ ] Appropriate HTTP status codes are returned.
- [ ] Centralized error handling is used.
- [ ] Postman tests pass.
- [ ] Code follows the agreed T-01 backend architecture.
- [ ] T-02, T-03, and T-04 work consistently with password recovery.

## 15. Dependencies

**Previous tasks:**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |
| T-02 | Customer Registration |
| T-03 | User Login |
| T-04 | Account Verification |

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-06 | Role-Based Access Control | Enforces user permissions |
| T-91 | Security Review | Reviews authentication and recovery security |

**External dependencies:**

- Email delivery provider.
- SMS delivery provider.
- PostgreSQL database.
- Secure environment configuration.

## 16. Out of Scope

The following functionality is not implemented in T-05:

- Customer registration.
- User login.
- Account verification.
- Seller identity verification.
- Administrator account creation.
- Role-based authorization.
- Customer profile management.
- Advanced multi-factor authentication.
- Frontend password recovery interface.
- Full device and session management beyond existing supported session mechanisms.

These features belong to their respective tasks.

## 17. Completion and Approval

**Task ID:** T-05  
**Task Name:** Password Recovery  
**Milestone:** 1 — Project Foundation & Authentication  
**Version:** 1.0

**Planning Status:** Task specification prepared.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Review Status:** Pending.  
**Completion Status:** Pending implementation, testing, review, and approval.

---

**Important:** T-05 allows existing users to recover forgotten passwords through verified contact methods. It must never create a new account, change a user's role, or automatically verify an account.