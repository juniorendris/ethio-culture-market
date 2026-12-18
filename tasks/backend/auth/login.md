 
# Task: User Login

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation & Authentication  
**Task ID:** T-03  
**Task Name:** User Login  
**Version:** 1.0  
**Status:** Planned — Pending Implementation

---

## 1. Objective

Implement secure user login for the Ethiopian Cultural Marketplace.

The login system must support:

- Customers
- Sellers
- Administrators
- Super Administrators, if provisioned

Users must be able to log in using their registered email address or phone number and password.

After successful authentication, the backend must generate a JSON Web Token (JWT) that identifies the authenticated user.

The user's role must come from the database, not from the login request.

## 2. API Documentation

### 2.1 User Login

**Endpoint:** `POST /api/auth/login`

| Property | Value |
|---|---|
| Method | `POST` |
| URL | `/api/auth/login` |
| Access | Public |
| Content-Type | `application/json` |
| Authentication | Not required |

### 2.2 Request Body

Users can provide either their registered email address or phone number.

**Example 1 — Login using email**

```json
{
  "emailOrPhone": "abebe@test.com",
  "password": "SecurePassword123"
}
```

**Example 2 — Login using phone**

```json
{
  "emailOrPhone": "+251912345678",
  "password": "SecurePassword123"
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| `emailOrPhone` | String | Yes | Registered email address or phone number |
| `password` | String | Yes | Account password |

**Validation rules:**

1. `emailOrPhone` must not be empty.
2. `password` must not be empty.
3. The supplied identifier must match a registered email or phone number.
4. The password must match the stored password hash.
5. The account must satisfy the applicable verification and account-status requirements.

### 2.3 Successful Response

**Status:** `200 OK`

```json
{
  "success": true,
  "message": "Login successful.",
  "user": {
    "id": 1,
    "firstName": "Abebe",
    "lastName": "Kebede",
    "email": "abebe@test.com",
    "phone": "+251912345678",
    "role": "customer",
    "isVerified": true
  },
  "token": "JWT_ACCESS_TOKEN"
}
```

**Important:**

- Never return the password or password hash.
- The token must be generated only after successful authentication.
- The role must be retrieved from the database.
- The response must contain only safe user information.
- A user registered with phone only may have a `null` email.
- A user registered with email only may have a `null` phone.

### 2.4 Error Responses

**400 Bad Request — Missing or invalid input**

```json
{
  "success": false,
  "message": "Email or phone number and password are required."
}
```

**401 Unauthorized — Invalid credentials**

```json
{
  "success": false,
  "message": "Invalid email or phone number or password."
}
```

Use the same general error message for an unknown account and an incorrect password to reduce account enumeration.

**403 Forbidden — Account not eligible to log in**

```json
{
  "success": false,
  "message": "Your account is not verified or is currently restricted."
}
```

**500 Internal Server Error — Unexpected server failure**

```json
{
  "success": false,
  "message": "An unexpected error occurred."
}
```

## 3. Backend File Structure

The login functionality will use the existing `auth` and `user` modules established in T-01.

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
| `auth.validation.js` | Validate login input |
| `auth.controller.js` | Receive login requests and return responses |
| `auth.service.js` | Execute authentication and JWT generation |
| `user.model.js` | Find users and retrieve account information |
| `auth.routes.js` | Define the login endpoint |

The `auth` module coordinates authentication, while the `user` module manages shared account information and database operations.

## 4. Implementation Instructions

### Step 1: Create Login Validation

In `auth.validation.js`, implement `loginValidation`.

It must validate:

- `emailOrPhone` is provided.
- `password` is provided.
- Both fields contain valid non-empty values.

Reject invalid input before the login service executes.

### Step 2: Implement the Login Controller

In `auth.controller.js`, implement `loginController`.

Responsibilities:

1. Extract `emailOrPhone` and `password` from `req.body`.
2. Pass the information to the login service.
3. Receive the authentication result.
4. Return the appropriate HTTP response.
5. Pass unexpected errors to centralized error middleware.

### Step 3: Implement User Model Operations

In `user.model.js`, implement the database operations needed for login.

Responsibilities:

- Find a user by email or phone number.
- Retrieve the user's password hash.
- Retrieve the user's role.
- Retrieve the user's verification status.
- Retrieve the user's account status.
- Return safe user information.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

### Step 4: Implement Login Service

In `auth.service.js`, implement `loginService`.

The service must:

1. Receive validated login information.
2. Determine whether `emailOrPhone` is an email address or phone number.
3. Find the matching user in PostgreSQL.
4. Return a generic invalid-credentials error if the user does not exist.
5. Compare the submitted password with the stored password hash using `bcrypt.compare`.
6. Reject incorrect passwords.
7. Check account verification requirements.
8. Check whether the account is active and eligible to log in.
9. Retrieve the user's role from the database.
10. Generate a JWT access token.
11. Return the token and safe user information.

### Step 5: Implement JWT Generation

Use the `jsonwebtoken` package.

JWT configuration must come from the centralized configuration established in T-01.

Required environment variables:

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Secret used to sign JWTs |
| `JWT_EXPIRES_IN` | Access token expiration time |

Example JWT payload:

```json
{
  "id": 1,
  "firstName": "Abebe",
  "lastName": "Kebede",
  "role": "customer"
}
```

Security requirements:

- Never hardcode the JWT secret.
- Never include passwords or password hashes in the token.
- Use the role stored in PostgreSQL.
- Set a token expiration time.
- Keep JWT configuration in the centralized configuration module.
- Use a sufficiently strong secret.

### Step 6: Implement Login Route

In `auth.routes.js`, define:

`POST /login`

Connect the route to:

1. Login validation middleware.
2. Login controller.

The final API endpoint must be:

`POST /api/auth/login`

## 5. Authentication and Account Rules

1. Customers can log in using their registered email or phone number.
2. Sellers can log in using their registered email or phone number once their accounts have been created and are eligible.
3. Administrators can log in using their registered credentials.
4. Super Administrators can log in if their accounts have been provisioned.
5. Users cannot choose or change their role through the login request.
6. The role must always come from the database.
7. Accounts requiring verification must be verified before login is allowed.
8. Suspended or restricted accounts must not receive an access token.
9. Login authenticates the user; T-06 handles role-based authorization.

## 6. Login Logic

The login process follows these steps:

1. Client sends a login request.
2. Validate `emailOrPhone` and `password`.
3. Reject invalid input.
4. Determine whether the identifier is an email or phone number.
5. Find the user in PostgreSQL.
6. Check whether the user exists.
7. Compare the submitted password with the stored hash.
8. Check account verification and account status.
9. Retrieve the user's role.
10. Generate a JWT access token.
11. Return the token and safe user information.

## 7. Logic Diagram

```mermaid
flowchart TD
    A["Client Request: POST /api/auth/login"]
    B["Validate emailOrPhone and password"]
    C{"Input Valid?"}
    D["Return 400 Bad Request"]
    E["Find User by Email or Phone"]
    F{"User Exists?"}
    G["Return 401 Invalid Credentials"]
    H["Compare Password Using bcrypt"]
    I{"Password Correct?"}
    J["Return 401 Invalid Credentials"]
    K["Check Verification and Account Status"]
    L{"Account Eligible?"}
    M["Return 403 Forbidden"]
    N["Retrieve User Role from Database"]
    O["Generate JWT Access Token"]
    P["Return 200 OK with Token and Safe User Data"]

    A --> B
    B --> C
    C -- No --> D
    C -- Yes --> E
    E --> F
    F -- No --> G
    F -- Yes --> H
    H --> I
    I -- No --> J
    I -- Yes --> K
    K --> L
    L -- No --> M
    L -- Yes --> N
    N --> O
    O --> P
```

## 8. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-03-user-login

# Make your changes

git add .
git commit -m "[T-03] Implement user login and JWT generation"

git push origin feature/T-03-user-login
```

Create a Pull Request from:

`feature/T-03-user-login`

into:

`main`

## 9. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully using npm run dev.
- [ ] Login endpoint works correctly.
- [ ] Email login works.
- [ ] Phone login works.
- [ ] Required fields are validated.
- [ ] Unknown accounts are rejected.
- [ ] Incorrect passwords are rejected.
- [ ] Passwords are checked using bcrypt.compare.
- [ ] Unverified accounts are handled correctly.
- [ ] Restricted accounts are rejected.
- [ ] User role is retrieved from PostgreSQL.
- [ ] JWT is generated successfully.
- [ ] JWT secret comes from environment configuration.
- [ ] JWT expiration is configured.
- [ ] Password hashes are never returned.
- [ ] Database operations use the shared connection pool.
- [ ] SQL queries are parameterized.
- [ ] Postman tests pass.
- [ ] Centralized error handling works correctly.
- [ ] All acceptance criteria are met.
```

## 10. Testing Requirements

Test the following scenarios using Postman.

| Test | Expected Result |
|---|---|
| Login with registered email and correct password | 200 OK |
| Login with registered phone and correct password | 200 OK |
| Login with customer account | 200 OK |
| Login with eligible seller account | 200 OK |
| Login with administrator account | 200 OK |
| Login with provisioned Super Administrator account | 200 OK |
| Login with incorrect password | 401 Unauthorized |
| Login with unknown email | 401 Unauthorized |
| Login with unknown phone | 401 Unauthorized |
| Login without identifier | 400 Bad Request |
| Login without password | 400 Bad Request |
| Login with unverified account where verification is required | 403 Forbidden |
| Login with suspended account | 403 Forbidden |
| Check returned user information | No password hash |
| Check JWT payload | Correct user ID and database role |
| Check JWT expiration | Token has configured expiration |

## 11. Acceptance Criteria

- [ ] User login endpoint is implemented.
- [ ] Users can log in using email.
- [ ] Users can log in using phone number.
- [ ] Login validation is implemented.
- [ ] Passwords are verified using bcrypt.
- [ ] Invalid credentials are rejected.
- [ ] Account verification requirements are enforced.
- [ ] Restricted accounts cannot log in.
- [ ] User roles are retrieved from PostgreSQL.
- [ ] JWT access tokens are generated successfully.
- [ ] JWT expiration is configured.
- [ ] Password hashes are never exposed.
- [ ] Appropriate HTTP status codes are returned.
- [ ] Centralized error handling is used.
- [ ] Postman tests pass.
- [ ] Code follows the agreed T-01 backend architecture.
- [ ] Login supports the registration options defined in T-02.

## 12. Dependencies

**Previous tasks:**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |
| T-02 | Customer Registration |

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-04 | Account Verification | Provides account verification |
| T-05 | Password Recovery | Supports password recovery |
| T-06 | Role-Based Access Control | Enforces permissions |
| T-21 | Seller Registration | Creates seller accounts |

## 13. Out of Scope

The following functionality is not implemented in T-03:

- Customer registration.
- Seller registration.
- Administrator account creation.
- Email verification.
- Phone OTP verification.
- Password recovery and reset.
- Full role-based authorization middleware.
- Frontend login interface.
- Frontend protected routes.
- Advanced session management.
- Full token revocation and logout management.

These features must be handled by their respective tasks or explicitly assigned in the project plan.

## 14. Completion and Approval

**Task ID:** T-03  
**Task Name:** User Login  
**Milestone:** 1 — Project Foundation & Authentication  
**Version:** 1.0

**Planning Status:** Task specification prepared.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Review Status:** Pending.  
**Completion Status:** Pending implementation, testing, review, and approval.

---

**Important:** T-03 authenticates existing users. It must support both email and phone login to remain consistent with T-02 Customer Registration. Account verification is handled separately in T-04, and role-based permissions are handled in T-06.