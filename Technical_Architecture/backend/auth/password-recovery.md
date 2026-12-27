# Task: Password Recovery

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 2 — Authentication and User Management  
**Task ID:** T-12  
**Version:** 1.3  
**Status:** Finalized Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-08/T-10/T-11
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Objective

Implement secure password recovery for existing marketplace users through their registered and verified email address or phone number.

The system must:
- Support email and SMS recovery.
- Generate secure, temporary, one-time recovery codes.
- Verify user identity before allowing password changes.
- Generate short-lived password reset tokens.
- Hash new passwords using bcrypt.
- Prevent expired, incorrect, and previously used credentials.
- Enforce request cooldowns and verification attempt limits.
- Invalidate existing sessions or refresh tokens where supported.

**Supported roles:** Customer, Seller, Admin, Super Admin, and Owner.

**Important:** Owner recovery must follow the separate identity verification and ownership recovery procedure. Ordinary email or phone OTP recovery must not independently authorize an Owner password reset.

## 2. API Endpoints

### 2.1 Request Password Recovery

**POST** `/api/auth/password/forgot`

- Access: Public
- Authentication: Not required
- Content-Type: `application/json`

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
- The contact must belong to an existing account and be verified.
- If both contacts are provided, they must belong to the same account.
- Unknown or unverified accounts must not be disclosed.

**Successful response — 200 OK**

```json
{
  "success": true,
  "message": "If an eligible account exists, password recovery instructions will be sent."
}
```

### 2.2 Verify Recovery Code

**POST** `/api/auth/password/verify-reset-code`

- Access: Public
- Authentication: Not required
- Content-Type: `application/json`

Request:

```json
{
  "emailOrPhone": "+251912345678",
  "code": "123456"
}
```

Rules:
- Validate the contact, OTP, expiration, attempt count, and usage status.
- Reject incorrect, expired, or previously used codes.
- After successful verification, generate a short-lived reset token.
- Store the reset token securely as a hash.
- The reset token must only authorize password resetting, not normal login.

**Successful response — 200 OK**

```json
{
  "success": true,
  "message": "Recovery code verified successfully.",
  "resetToken": "TEMPORARY_PASSWORD_RESET_TOKEN"
}
```

### 2.3 Reset Password

**POST** `/api/auth/password/reset`

- Access: Public
- Authentication: Valid temporary reset token required
- Content-Type: `application/json`

Request:

```json
{
  "resetToken": "TEMPORARY_PASSWORD_RESET_TOKEN",
  "newPassword": "NewSecurePassword123",
  "confirmPassword": "NewSecurePassword123"
}
```

Rules:
- Validate the reset token and expiration.
- Enforce the project's password-strength policy.
- Require matching password confirmation.
- Hash the new password using bcrypt.
- Update the user's `password_hash`.
- Consume the reset token and invalidate related recovery credentials.
- Invalidate existing sessions or refresh tokens where supported.

**Successful response — 200 OK**

```json
{
  "success": true,
  "message": "Password reset successfully. Please log in using your new password."
}
```

## 3. Possible API Outcomes and Error Responses

All three endpoints must return appropriate HTTP status codes.

| HTTP Status | Outcome | Description |
|---|---|---|
| 200 OK | Success | Recovery request accepted, OTP verified, or password successfully reset. |
| 400 Bad Request | Invalid input | Missing contact, invalid email/phone, invalid OTP format, weak password, or mismatched passwords. |
| 401 Unauthorized | Invalid recovery credentials | Incorrect, expired, or already-used OTP or reset token. |
| 403 Forbidden | Recovery not permitted | Account is ineligible for the requested recovery procedure, including Owner recovery through ordinary OTP. |
| 404 Not Found | Resource unavailable | Use only where appropriate for authenticated/internal operations; public recovery must not disclose unknown accounts. |
| 409 Conflict | Conflicting request | A recovery operation conflicts with an existing state or credential. |
| 429 Too Many Requests | Rate limit exceeded | Too many recovery requests, resend attempts, or OTP verification attempts. |
| 500 Internal Server Error | Server failure | Unexpected application or database error. |
| 503 Service Unavailable | Delivery service unavailable | Email or SMS provider is temporarily unavailable and recovery cannot be completed safely. |

**Important response rules:**
- The forgot-password endpoint must return the same general `200 OK` response for existing, unknown, and ineligible accounts.
- Do not reveal whether an email or phone is registered.
- Return `401` for invalid or expired OTPs and reset tokens.
- Return `429` when request limits or attempt limits are exceeded.
- Return `503` when a required delivery service is unavailable.
- Do not expose database errors, passwords, OTPs, reset-token hashes, or internal implementation details.

### Example: 400 Bad Request

```json
{
  "success": false,
  "message": "Validation failed."
}
```

### Example: 401 Unauthorized

```json
{
  "success": false,
  "message": "Invalid or expired recovery credentials."
}
```

### Example: 403 Forbidden

```json
{
  "success": false,
  "message": "This recovery method is not permitted."
}
```

### Example: 429 Too Many Requests

```json
{
  "success": false,
  "message": "Too many requests. Please try again later."
}
```

### Example: 500 Internal Server Error

```json
{
  "success": false,
  "message": "An unexpected error occurred."
}
```

### Example: 503 Service Unavailable

```json
{
  "success": false,
  "message": "Password recovery service is temporarily unavailable. Please try again later."
}
```

## 4. Security Requirements

| Requirement | Rule |
|---|---|
| Recovery OTP | Six numeric digits |
| OTP generation | Cryptographically secure |
| OTP storage | Hashed |
| OTP expiration | 10 minutes |
| Maximum attempts | 5 per code |
| Request cooldown | 60 seconds |
| Reset token | Cryptographically secure |
| Reset token storage | Hashed |
| Reset token expiration | 10 minutes |
| Token reuse | Not allowed |
| Password policy | 12-64 Unicode code points, maximum 72 UTF-8 bytes |
| Password hashing | bcrypt cost 12 |
| OTP logging | Never log original codes |
| Rate limiting | Required |

These are implementation defaults recorded in this specification. They must not
be confused with approved system settings or environment-configurable password
policy values.

## 5. Database Requirements

Use the existing PostgreSQL `verification_codes` table defined in the approved database design.

It already supports:
- `verification_id`
- `user_id`
- `purpose`
- `delivery_method`
- `destination`
- `code_hash`
- `expires_at`
- `attempt_count`
- `verified_at`
- `used_at`
- `created_at`

Use `purpose = 'password_reset'` for password recovery.

**Required schema dependency:** The existing table does not define reset-token
storage. T-02 or a reviewed T-12 migration must add an approved secure
reset-token design before implementation. It must contain only hashed reset
tokens and an expiry/consumption representation; no raw OTP or reset token
may be stored. Do not invent fields or change this design without ERD alignment.

Update only `users.password_hash`. Do not change:
- `role_id`
- `account_status`
- `email_verified`
- `phone_verified`

Use the shared PostgreSQL connection pool from `src/database/connection.js`.

## 6. Backend File Structure

```text
backend/src/features/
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
└── user/
    └── models/
        └── user.model.js
```

Responsibilities:

- `auth.validation.js`: Validate recovery requests, OTPs, reset tokens, and passwords.
- `auth.controller.js`: Handle requests and HTTP responses.
- `auth.service.js`: Manage OTP generation, delivery, verification, and password reset.
- `user.model.js`: Retrieve users and update password hashes.
- `auth.routes.js`: Register recovery endpoints.

Follow the T-01 backend architecture and centralized error handling.

## 7. Implementation Steps

1. Implement recovery request, OTP verification, and password reset validation.
2. Implement the three controller methods and routes.
3. Find accounts using registered email or phone.
4. Check the corresponding `email_verified` or `phone_verified` flag.
5. Generate, hash, store, and deliver recovery OTPs.
6. Enforce expiration, attempt limits, cooldowns, and rate limits.
7. Verify OTPs and issue short-lived reset tokens.
8. Store reset-token hashes and enforce one-time use.
9. Hash new passwords using bcrypt and update `users.password_hash`.
10. Consume recovery credentials and invalidate supported sessions.
11. Handle database operations safely using transactions.
12. Integrate the separate Owner recovery procedure.
13. Return the correct HTTP status and response for each outcome.

Email and SMS provider credentials must be stored securely in environment
variables. Delivery failures must be handled without falsely reporting
successful delivery.

T-11 and T-12 should use the API process for direct delivery through approved
email and SMS provider adapters. T-12 must not enqueue plaintext OTPs or
reset tokens into pg-boss. The T-01 worker remains available for notification
delivery and other background jobs, but no T-12 delivery payload may contain
plaintext recovery credentials.

## 8. Owner Recovery Requirements

- Ordinary password recovery must not independently authorize Owner account recovery.
- Require independent identity and ownership verification.
- Support the designated trusted successor procedure.
- Support formal recovery when the designated successor is unavailable.
- Follow T-77 Owner Governance and Recovery requirements.
- Maintain exactly one active Owner account.
- Record privileged recovery activities in protected audit logs.

## 9. Testing Requirements

Use Vitest for unit and integration tests and Supertest for HTTP endpoint
tests. Postman may be used only for optional manual testing.

| Test Scenario | Expected Result |
|---|---|
| Recovery using verified email | 200 OK |
| Recovery using verified phone | 200 OK |
| Unknown account | General 200 OK response |
| Unverified contact | General 200 OK response |
| Missing contact | 400 Bad Request |
| Invalid email or phone format | 400 Bad Request |
| Correct OTP | 200 OK |
| Incorrect OTP | 401 Unauthorized |
| Expired OTP | 401 Unauthorized |
| Previously used OTP | 401 Unauthorized |
| Maximum attempts exceeded | 429 Too Many Requests |
| Recovery request cooldown exceeded | 429 Too Many Requests |
| Valid reset token | Password reset succeeds with 200 OK |
| Missing reset token | 400 Bad Request |
| Invalid reset token | 401 Unauthorized |
| Expired reset token | 401 Unauthorized |
| Reused reset token | 401 Unauthorized |
| Weak password | 400 Bad Request |
| Mismatched passwords | 400 Bad Request |
| Unauthorized Owner recovery attempt | 403 Forbidden |
| Email/SMS provider unavailable | 503 Service Unavailable |
| Unexpected database/application error | 500 Internal Server Error |
| New password stored | bcrypt hash verified |
| Login using new password | Successful login |
| Login using old password | 401 Unauthorized |
| Account role after reset | Unchanged |
| Account status after reset | Unchanged |
| Verification flags after reset | Unchanged |

## 10. Acceptance Criteria

- [ ] Password recovery request endpoint works.
- [ ] OTP verification endpoint works.
- [ ] Password reset endpoint works.
- [ ] Verified email and phone recovery are supported.
- [ ] Unknown accounts are not disclosed.
- [ ] OTPs and reset tokens are securely generated and stored as hashes.
- [ ] Expiration, attempt limits, cooldowns, and rate limits are enforced.
- [ ] Reset tokens are one-time-use and password-reset-only.
- [ ] New passwords are hashed using bcrypt.
- [ ] Database updates and credential consumption are handled safely.
- [ ] Supported sessions are invalidated after password reset.
- [ ] Account roles, status, and verification flags remain unchanged.
- [ ] Owner recovery follows the separate approved procedure.
- [ ] All appropriate HTTP status codes are implemented.
- [ ] Centralized error handling is used.
- [ ] Shared database connection is used.
- [ ] Vitest and Supertest tests pass.
- [ ] T-01, T-02, T-08, T-10, and T-11 remain compatible.

## 11. Dependencies

**Previous tasks:**
- T-01 — Project Backend Foundation
- T-02 — Database Schema and Migrations
- T-03 — Database Constraints and Seed Data
- T-04 — Shared API Infrastructure
- T-08 — Customer Registration
- T-10 — User Login
- T-11 — Account Verification

**Related tasks:**
- T-13 — Role and Permission Enforcement
- T-77 — Owner Governance and Recovery
- T-88 — Application Security Hardening
- T-70 — Notification Service
- T-102 — Automated Backend Testing

**External dependencies:**
- PostgreSQL
- Email delivery provider
- SMS delivery provider
- Secure environment configuration

## 12. Out of Scope

- Customer registration.
- User login implementation.
- Account verification implementation.
- Seller identity and business verification (T-18).
- Role and permission management.
- Frontend password recovery interface.
- Full device and session management beyond existing supported mechanisms.
- Owner succession implementation beyond integration with T-77.

## 13. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-12-password-recovery

# Implement and test changes

git add .
git commit -m "[T-12] Implement password recovery"
git push origin feature/T-12-password-recovery
```

Create a Pull Request into `main`.

## 14. Completion and Approval

**Task ID:** T-12  
**Task Name:** Password Recovery  
**Milestone:** 2 — Authentication and User Management  
**Version:** 1.3

- Planning Status: Finalized planning specification.
- Implementation Status: Not started.
- Testing Status: Not started.
- Dependency Status: Blocked until T-01 through T-04 and T-08, T-10, and T-11 are implemented and test-ready.
- Schema Dependency: Reset-token hash and expiry storage must be approved and implemented before T-12 code.
- Completion Status: Ready for implementation after dependencies and reset-token schema alignment.

**Important:** T-12 allows existing users to recover forgotten passwords through verified contact methods. It must never create accounts, change roles, automatically verify contacts, or bypass the special Owner recovery procedure.