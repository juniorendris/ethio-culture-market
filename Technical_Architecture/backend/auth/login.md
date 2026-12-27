# Task: User Login

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 2 — Authentication and User Management  
**Task ID:** T-10  
**Task Name:** User Login  
**Version:** 1.2  
**Status:** Finalized Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-08/T-09

---

## 1. Objective

Implement secure user login for the Ethiopian Cultural Marketplace.

The system must allow the following users to log in:

- Customers
- Sellers
- Administrators
- Super Administrators
- Marketplace Owner

Users must log in using their registered email address or phone number and password.

After successful authentication, the backend must generate a short-lived (15 minutes) JWT access token and an opaque, rotating refresh token delivered in an httpOnly, Secure, SameSite cookie. Only the SHA-256 hash of the refresh token is stored (`sessions` table). Reuse of an already-rotated refresh token revokes the whole session family.

The user's role must always come from the database, never from the login request.

## 2. API Documentation

### 2.1 Login Endpoint

**Endpoint:** `POST /api/auth/login`

| Property | Value |
|---|---|
| Method | POST |
| Access | Public |
| Content-Type | application/json |
| Authentication | Not required |

### 2.2 Request Body

**Email login:**

```json
{
  "emailOrPhone": "abebe@test.com",
  "password": "SecurePassword123"
}
```

**Phone login:**

```json
{
  "emailOrPhone": "+251912345678",
  "password": "SecurePassword123"
}
```

Both fields are required.

The identifier must match a registered email address or phone number.

### 2.3 Successful Response

**Status:** `200 OK`

```json
{
  "success": true,
  "message": "Login successful.",
  "user": {
    "id": 1,
    "fullName": "Abebe Kebede",
    "email": "abebe@test.com",
    "phone": "+251912345678",
    "role": "customer",
    "emailVerified": true,
    "phoneVerified": false
  },
  "token": "JWT_ACCESS_TOKEN"
}
```

Rules:

- Never return the password or password hash.
- Email and phone may be `null` when not provided during registration.
- Verification fields must reflect the database.
- Generate a token only after successful authentication.
- Retrieve the role from the database.

### 2.4 Error Responses

| Status | Meaning |
|---|---|
| 400 | Missing or invalid login information |
| 401 | Incorrect email/phone or password |
| 403 | Account is unverified, suspended, restricted or deactivated |
| 500 | Unexpected server error |

Use the same general error message for unknown accounts and incorrect passwords.

Example:

```json
{
  "success": false,
  "message": "Invalid email/phone or password."
}
```

Do not disclose whether an account exists, whether the contact is verified,
or which credential failed.

## 3. Backend File Structure

Use the existing architecture established in T-01.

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
| `auth.validation.js` | Validate login information |
| `auth.controller.js` | Handle login requests and responses |
| `auth.service.js` | Authenticate users and generate JWT |
| `user.model.js` | Retrieve user and role information |
| `auth.routes.js` | Define the login endpoint |

## 4. Implementation Instructions

### Step 1: Login Validation

Implement `loginValidation`.

Validate that:

- `emailOrPhone` is provided.
- `password` is provided.
- Both fields contain valid non-empty values.

### Step 2: Login Controller

Implement `loginController`.

Responsibilities:

1. Receive the login request.
2. Extract `emailOrPhone` and `password`.
3. Call the login service.
4. Return the appropriate response.
5. Pass unexpected errors to centralized error middleware.

### Step 3: User Model

Implement the required database operations in `user.model.js`.

The model must:

- Find users by email or phone.
- Retrieve `password_hash`.
- Retrieve `role_id` and the corresponding role name from `roles`.
- Retrieve `email_verified` and `phone_verified`.
- Retrieve `account_status`.

Use the existing PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

### Step 4: Login Service

Implement `loginService`.

The service must:

1. Receive validated login information.
2. Identify whether the supplied value is an email or phone number.
3. Find the matching user in PostgreSQL.
4. Reject unknown accounts with a generic error.
5. Compare the password using `bcrypt.compare`.
6. Reject incorrect passwords.
7. Check the required contact verification status.
8. Check that `account_status` is `active`.
9. Retrieve the user's role from the database.
10. Generate a short-lived JWT access token (containing `sub`, `role` and `token_version`) and create the `sessions` row with the hashed refresh token.
11. Return the token and safe user information.

### Step 5: JWT Generation

Use the `jsonwebtoken` package.

Read configuration from the centralized T-01 configuration module.

Required environment variables:

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | JWT signing secret |
| `JWT_EXPIRES_IN` | Access token expiration time (15 minutes recommended) |

Security requirements:

- Never hardcode the JWT secret.
- Never include passwords or password hashes in the token.
- Use the database role.
- Configure token expiration.
- Use a sufficiently strong secret.

### Step 6: Login Route

Define `POST /login` in `auth.routes.js`.

Connect:

1. Login validation middleware.
2. Login controller.

Final endpoint:

`POST /api/auth/login`

### Step 7: Login Rate Limiting

Use the T-01 approved limits:

| Principal | Limit |
|---|---|
| Regular users | 10 attempts per minute |
| Admin | 5 attempts per minute |
| Super Admin | 5 attempts per minute |

The general API limit remains 100 requests per minute and must not replace
the authentication-specific limits.

Key login attempts by account identifier plus verified client IP. Never key
only by IP because shared carrier addresses must not unfairly block many users.
Derive the client IP only from T-01 trusted proxy configuration.

The response must use HTTP `429` and the T-04 safe error shape. Invalid
requests count toward the applicable login limit according to a documented
middleware order.

### Step 8: Refresh and Logout

When a refresh endpoint is implemented through T-10, it must rotate opaque
refresh tokens and store only their SHA-256 hashes. Reuse of an already-used
token must revoke the session family.

Logout must revoke the authenticated session and must not expose whether an
opaque refresh token was known. Existing `users.token_version` and
`sessions.revoked_at` behavior must remain consistent with account suspension
and role changes implemented in later tasks.

## 5. Authentication Rules

1. Users can log in using their registered email or phone.
2. Customers and eligible Sellers can log in.
3. Admins, Super Admins and the Owner can log in using their provisioned accounts.
4. Users cannot select or change their role through login.
5. Required email or phone verification must be completed.
6. Suspended, restricted and deactivated accounts cannot receive access tokens.
7. Only active, eligible accounts can log in.
8. T-10 handles authentication; T-13 handles role-based authorization.

## 6. Login Flow

```mermaid
flowchart TD
    A["Login Request"] --> B["Validate Input"]
    B --> C{"Valid?"}
    C -- No --> D["400 Bad Request"]
    C -- Yes --> E["Find User by Email or Phone"]
    E --> F{"User Found?"}
    F -- No --> G["401 Invalid Credentials"]
    F -- Yes --> H["Compare Password with bcrypt"]
    H --> I{"Password Correct?"}
    I -- No --> G
    I -- Yes --> J["Check Verification and Account Status"]
    J --> K{"Account Eligible?"}
    K -- No --> L["403 Forbidden"]
    K -- Yes --> M["Retrieve Database Role"]
    M --> N["Generate JWT"]
    N --> O["Return Token and Safe User Data"]
```

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-10-user-login

# Implement login functionality

git add .
git commit -m "[T-10] Implement user login and JWT"

git push origin feature/T-10-user-login
```

Create a Pull Request into `main`.

## 8. Testing Requirements

Use Vitest for unit and integration tests and Supertest for HTTP endpoint
tests. Postman may be used only for optional manual testing.

| Test | Expected Result |
|---|---|
| Login with correct email and password | 200 |
| Login with correct phone and password | 200 |
| Login with eligible Customer | 200 |
| Login with eligible Seller | 200 |
| Login with Admin | 200 |
| Login with Super Admin | 200 |
| Login with Owner | 200 |
| Incorrect password | 401 |
| Unknown email or phone | 401 |
| Missing login information | 400 |
| Required verification incomplete | 403 |
| Suspended or restricted account | 403 |
| Password hash in response | Must not appear |
| JWT role | Must match database role |
| JWT expiration | Must be configured |
| Regular-user login threshold exceeded | HTTP 429 |
| Admin login threshold exceeded | HTTP 429 |
| Super Admin login threshold exceeded | HTTP 429 |
| Login identifier plus shared IP | Distinct users are not blocked only because they share an IP |
| Refresh-token reuse | Session family is revoked |
| Logout | Session is revoked and tokens are no longer usable |

## 9. Acceptance Criteria

- [ ] Login endpoint works.
- [ ] Email and phone login work.
- [ ] Login validation is implemented.
- [ ] Passwords are checked using `bcrypt.compare`.
- [ ] Invalid credentials are rejected.
- [ ] Account verification requirements are enforced.
- [ ] Inactive or restricted accounts are rejected.
- [ ] User roles are retrieved from PostgreSQL.
- [ ] JWT access tokens are generated.
- [ ] JWT expiration is configured.
- [ ] Password hashes are never exposed.
- [ ] Shared database connection pool is used.
- [ ] SQL queries are parameterized.
- [ ] Centralized error handling works.
- [ ] Vitest and Supertest tests pass.
- [ ] Login rate limits use account identifier plus verified client IP.
- [ ] Refresh-token rotation and reuse revocation are enforced.
- [ ] Logout revokes the session safely.
- [ ] Implementation follows T-01 architecture and T-08/T-09 registration rules.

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

**Related tasks:**

| Task ID | Task Name |
|---|---|
| T-09 | Seller Registration |
| T-11 | Account Verification |
| T-12 | Password Recovery |
| T-13 | Role and Permission Enforcement |

## 11. Out of Scope

- Customer and Seller registration.
- Email and phone OTP verification.
- Password recovery and reset.
- Role-based authorization.
- Frontend login interface.
- Session-management screens. (Revocation itself, via the `sessions` table and `users.token_version`, belongs to the authentication and role-permission tasks so that suspension takes effect immediately.)

These features belong to their respective tasks.

## 12. Completion and Approval

**Task ID:** T-10  
**Task Name:** User Login  
**Version:** 1.2

- Planning Status: Finalized planning specification.
- Implementation Status: Not started.
- Testing Status: Not started.
- Dependency Status: Blocked until T-01 through T-04 and T-08/T-09 are implemented and test-ready.
- Completion Status: Ready for implementation after dependencies.

---

**Important:** T-10 authenticates existing users using email or phone and password. T-11 handles contact verification, while T-13 handles role-based permissions.