# Task: Customer Registration

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation & Authentication  
**Task ID:** T-02  
**Task Name:** Customer Registration  
**Version:** 1.0  
**Status:** Planned — Pending Implementation

---

## 1. Objective

Implement customer account registration for the Ethiopian Cultural Marketplace.

Customers must be able to create an account using their personal information, email address or phone number, and password.

The registration process must securely store customer information, hash passwords, prevent duplicate accounts, and prepare newly registered accounts for email or phone verification.

Actual account verification will be implemented separately in T-04.

## 2. API Documentation

### 2.1 Register Customer

**Endpoint:** `POST /api/auth/register/customer`

| Property | Value |
|---|---|
| Method | `POST` |
| URL | `/api/auth/register/customer` |
| Access | Public |
| Content-Type | `application/json` |
| Authentication | Not required |

### 2.2 Request Body

```json
{
  "firstName": "Abebe",
  "lastName": "Kebede",
  "email": "abebe@test.com",
  "phone": "+251912345678",
  "password": "SecurePassword123"
}
```

**Field requirements:**

| Field | Type | Required | Description |
|---|---|---|---|
| `firstName` | String | Yes | Customer's first name |
| `lastName` | String | Yes | Customer's last name |
| `email` | String | At least one contact method | Valid email address |
| `phone` | String | At least one contact method | Valid phone number |
| `password` | String | Yes | Account password |

**Validation rules:**

1. `firstName` must not be empty.
2. `lastName` must not be empty.
3. At least one of `email` or `phone` must be provided.
4. If provided, `email` must have a valid email format.
5. If provided, `phone` must have a valid phone number format.
6. Password must meet the project's password-strength policy.
7. Duplicate email addresses must not be allowed.
8. Duplicate phone numbers must not be allowed.

### 2.3 Successful Response

**Status:** `201 Created`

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
    "isVerified": false
  }
}
```

**Important:**

- Never return the password or `password_hash`.
- A newly registered account must initially be unverified.
- Do not issue an authentication token as part of this registration task.
- Verification will be handled by T-04.

### 2.4 Error Responses

**400 Bad Request — Invalid input**

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "email",
      "message": "A valid email address is required."
    }
  ]
}
```

**409 Conflict — Duplicate account information**

```json
{
  "success": false,
  "message": "An account with this email or phone number already exists."
}
```

**500 Internal Server Error — Unexpected server failure**

```json
{
  "success": false,
  "message": "An unexpected error occurred."
}
```

---

## 3. Backend File Structure

The registration functionality will use the existing `auth` and `user` modules established in T-01.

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
            ├── controllers/
            ├── routes/
            ├── services/
            ├── validators/
            └── models/
                └── user.model.js
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| `auth.validation.js` | Validate registration input |
| `auth.controller.js` | Receive registration requests and return responses |
| `auth.service.js` | Execute customer registration business logic |
| `user.model.js` | Handle user-related database operations |
| `auth.routes.js` | Define the customer registration endpoint |

The `auth` module coordinates registration, while the `user` module manages shared account information and database operations.

---

## 4. Implementation Instructions

### Step 1: Create Registration Validation

In `auth.validation.js`, implement `registerValidation`.

It must validate:

- First name.
- Last name.
- Email or phone number.
- Email format when email is provided.
- Phone format when phone is provided.
- Password requirements.

Invalid input must be rejected before the registration service executes.

### Step 2: Implement the Registration Controller

In `auth.controller.js`, implement `registerCustomerController`.

Responsibilities:

1. Extract registration information from `req.body`.
2. Pass the validated information to the registration service.
3. Receive the registration result.
4. Return an appropriate HTTP response.
5. Pass unexpected errors to centralized error middleware.

### Step 3: Implement User Model Operations

In `user.model.js`, implement database operations needed for registration.

Responsibilities:

- Find a user by email.
- Find a user by phone.
- Create a new user.
- Return safe user information without the password hash.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

### Step 4: Implement Registration Service

In `auth.service.js`, implement `registerCustomerService`.

The service must:

1. Receive validated customer information.
2. Check whether the email or phone number is already registered.
3. Reject duplicate account information.
4. Hash the password using `bcrypt`.
5. Create a customer account in the database.
6. Assign the `customer` role.
7. Set the initial verification status to `false`.
8. Return the newly created customer's safe information.

### Step 5: Implement Registration Route

In `auth.routes.js`, define:

`POST /register/customer`

Connect the route to:

1. Registration validation middleware.
2. Customer registration controller.

The final API endpoint must be:

`POST /api/auth/register/customer`

### Step 6: Database Requirements

The registration process will use the shared `users` table.

The table must support the following information:

| Column | Purpose |
|---|---|
| `id` | Unique user identifier |
| `first_name` | Customer first name |
| `last_name` | Customer last name |
| `email` | Customer email address, nullable if phone is used |
| `phone` | Customer phone number, nullable if email is used |
| `password_hash` | Securely hashed password |
| `role` | Account role, set to `customer` |
| `is_verified` | Account verification status |
| `created_at` | Account creation timestamp |
| `updated_at` | Last account update timestamp |

**Database constraints:**

- `id` must be a primary key.
- Email must be unique when provided.
- Phone must be unique when provided.
- At least one contact method must be provided.
- Password hash must not be null.
- Role must be assigned correctly.
- Verification status must initially be `false`.

The database must enforce uniqueness to prevent duplicate accounts, including concurrent registration requests.

---

## 5. Registration Logic

The customer registration process follows these steps:

1. Client sends a registration request.
2. Validate the request body.
3. Reject invalid input.
4. Check whether the email or phone already exists.
5. Reject duplicate account information.
6. Hash the customer's password using bcrypt.
7. Create the customer account in PostgreSQL.
8. Assign the customer role.
9. Set verification status to `false`.
10. Return a successful registration response.

**Security requirements:**

- Never store plain-text passwords.
- Never return password hashes.
- Never expose database credentials or internal errors.
- Use parameterized SQL queries.
- Enforce unique email and phone constraints in PostgreSQL.
- Handle unexpected errors through centralized error middleware.

---

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Client Request: POST /api/auth/register/customer"]
    B["Validate Registration Input"]
    C{"Input Valid?"}
    D["Return 400 Bad Request"]
    E["Check Existing Email or Phone"]
    F{"Account Already Exists?"}
    G["Return 409 Conflict"]
    H["Hash Password Using bcrypt"]
    I["Create Customer Account in PostgreSQL"]
    J["Set Role = customer"]
    K["Set is_verified = false"]
    L["Return 201 Created"]
    M["Customer Account Created Successfully"]

    A --> B
    B --> C
    C -- No --> D
    C -- Yes --> E
    E --> F
    F -- Yes --> G
    F -- No --> H
    H --> I
    I --> J
    J --> K
    K --> L
    L --> M
```

---

## 7. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-02-customer-registration

# Make your changes

git add .
git commit -m "[T-02] Implement customer registration"

git push origin feature/T-02-customer-registration
```

Create a Pull Request from:

`feature/T-02-customer-registration`

into:

`main`

---

## 8. PR Checklist

Include this checklist in every Pull Request description.

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully using npm run dev.
- [ ] Registration endpoint works correctly.
- [ ] Required fields are validated.
- [ ] Email format is validated when provided.
- [ ] Phone format is validated when provided.
- [ ] At least one contact method is required.
- [ ] Password is securely hashed using bcrypt.
- [ ] Duplicate email addresses are rejected.
- [ ] Duplicate phone numbers are rejected.
- [ ] Customer role is assigned correctly.
- [ ] New accounts are initially unverified.
- [ ] Password hashes are never returned in API responses.
- [ ] Database operations use the shared connection pool.
- [ ] SQL queries are parameterized.
- [ ] Postman tests pass for all registration scenarios.
- [ ] Centralized error handling works correctly.
- [ ] All acceptance criteria are met.
- [ ] Files match the paths listed in the task.
```

---

## 9. Testing Requirements

Test the following scenarios using Postman.

| Test | Expected Result |
|---|---|
| Register with valid email and phone | 201 Created |
| Register with email only | 201 Created |
| Register with phone only | 201 Created |
| Register without first name | 400 Bad Request |
| Register without last name | 400 Bad Request |
| Register without email and phone | 400 Bad Request |
| Register with invalid email | 400 Bad Request |
| Register with invalid phone | 400 Bad Request |
| Register with weak password | 400 Bad Request |
| Register with existing email | 409 Conflict |
| Register with existing phone | 409 Conflict |
| Verify password storage | Password is hashed |
| Check new account role | `customer` |
| Check new account verification status | `false` |

---

## 10. Acceptance Criteria

- [ ] Customer registration endpoint is implemented.
- [ ] Registration validation is implemented.
- [ ] Customer first name and last name are stored.
- [ ] At least one contact method is required.
- [ ] Email and phone formats are validated when provided.
- [ ] Password strength requirements are enforced.
- [ ] Passwords are securely hashed using bcrypt.
- [ ] Duplicate email addresses are prevented.
- [ ] Duplicate phone numbers are prevented.
- [ ] Customer role is assigned automatically.
- [ ] New accounts are created with unverified status.
- [ ] User information is stored in PostgreSQL.
- [ ] Registration response does not expose sensitive information.
- [ ] Appropriate HTTP status codes are returned.
- [ ] Centralized error handling is used.
- [ ] Postman tests pass.
- [ ] Code follows the agreed T-01 backend architecture.

---

## 11. Dependencies

**Previous task:**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-03 | User Login | Authenticates registered users |
| T-04 | Account Verification | Verifies newly registered accounts |
| T-05 | Password Recovery | Allows users to recover passwords |
| T-06 | Role-Based Access Control | Enforces customer and other user roles |

---

## 12. Out of Scope

The following functionality is not implemented in T-02:

- User login.
- JWT generation and authentication.
- Email verification implementation.
- Phone OTP verification implementation.
- Password recovery.
- Role-based authorization middleware.
- Seller registration.
- Administrator registration.
- Customer profile management.
- Product catalog functionality.

These features will be implemented in their respective tasks.

---

## 13. Completion and Approval

**Task ID:** T-02  
**Task Name:** Customer Registration  
**Milestone:** 1 — Project Foundation & Authentication  
**Version:** 1.0

**Planning Status:** Task specification prepared.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Review Status:** Pending.  
**Completion Status:** Pending implementation, testing, review, and approval.

---

**Important:** T-02 is responsible for creating customer accounts securely. Account verification is a separate task (T-04). A newly registered customer must not be treated as verified until the verification process is successfully completed.