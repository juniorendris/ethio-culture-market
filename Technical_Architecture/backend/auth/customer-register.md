# Task: Customer Registration

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation & Authentication  
**Task ID:** T-02  
**Task Name:** Customer Registration  
**Version:** 1.3
**Status:** Finalized Planning Specification — Ready for Implementation

---

## 1. Objective

Implement secure customer account registration for the Ethiopian Cultural Marketplace.

Customers must be able to register using their first name, last name, at least one contact method (email address or phone number), and password.

The registration process must securely store customer information, hash passwords, prevent duplicate accounts, assign the customer role automatically, and prepare newly registered accounts for email or phone verification.

Actual account verification will be implemented separately in T-04.

The registration process must follow the backend architecture established in T-01 and the approved database design.

## 1.1 Approved T-02 Decisions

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

### Account Status

Every successful customer registration must set:

```text
account_status = 'pending_verification'
```

Account activation and verification belong to T-04, not T-02.

### Phone Number Rules

Only Ethiopian phone numbers are accepted:

- Local `09...`
- Local `07...`
- International `+2519...`
- International `+2517...`

Use the following explicit numbering shape:

```text
0[79] + 8 digits
+251[79] + 8 digits
```

Examples:

- `0912345678` normalizes to `+251912345678`
- `0712345678` normalizes to `+251712345678`
- `+251912345678` remains `+251912345678`

Reject unsupported international prefixes and unsupported Ethiopian shapes.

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
2. At least one of email or phone must be provided.
3. If provided, email must have a valid format.
4. If provided, phone must have a valid format.
5. Email must be normalized consistently before storage and duplicate checking.
6. Phone numbers must be normalized consistently before storage and duplicate checking.
7. Password must contain 12-64 Unicode characters and must not exceed 72 UTF-8 bytes.
8. Duplicate email addresses and phone numbers must not be allowed.
9. Unexpected fields must not be used to assign roles, verification statuses, or account permissions.
10. Public registration must always assign the customer role.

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

**Important:**

- Never return the password or password hash.
- New accounts must initially be unverified.
- Email and phone verification statuses must initially be false.
- Do not issue JWTs or authentication tokens.
- Do not allow clients to select their own role.
- The account status must initially be `pending_verification`.
- Email and phone verification belong to T-04.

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

Error responses must not expose database credentials, SQL statements, password information, stack traces, or internal implementation details.

## 3. Backend File Structure

Use the existing backend architecture established in T-01.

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
2. Reject empty names.
3. Normalize email by trimming and lowercasing ASCII addresses.
4. Normalize valid Ethiopian phones to `+251...`.
5. Reject malformed email addresses and phone numbers.
6. Reject passwords outside 12-64 Unicode characters.
7. Reject passwords whose UTF-8 representation exceeds 72 bytes.
8. Do not truncate passwords or require uppercase, lowercase, number or symbol combinations.
7. Prevent clients from submitting privileged role information or verification statuses.

Validation must execute before the registration controller.

### Step 2: Registration Controller

Implement `registerCustomerController` in `auth.controller.js`.

Responsibilities:

1. Extract registration information from `req.body`.
2. Call `registerCustomerService`.
3. Return HTTP `201 Created` after successful registration.
4. Return HTTP `409 Conflict` for duplicate contact information.
5. Pass unexpected errors to centralized error middleware.
6. Return only safe customer information.

The controller must not contain database queries or password-hashing business logic.

### Step 3: User Model Operations

Implement the required database operations in `user.model.js`.

Responsibilities:

- Find users by email.
- Find users by phone.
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
2. Normalize email and phone values.
3. Check for existing email or phone numbers when provided.
4. Reject duplicate account information.
5. Hash the password using bcrypt.
6. Retrieve the customer role from the existing `roles` table.
7. Begin a PostgreSQL transaction.
8. Create the user record.
9. Create the corresponding customer profile.
10. Set email verification status to false.
11. Set phone verification status to false.
12. Set account status according to the approved account policy.
13. Commit the transaction only after both records are successfully created.
14. Return safe customer information.

**Important transaction and concurrency requirements:**

- Application-level duplicate checks improve error handling but are not sufficient to guarantee uniqueness.
- Database unique constraints must enforce email and phone uniqueness.
- PostgreSQL unique-constraint violations must be handled safely.
- PostgreSQL error code `23505` must be handled as a possible duplicate registration.
- If either insert fails, roll back the transaction.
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
- Email must be unique when provided.
- Phone must be unique when provided.
- At least one contact method must be provided.
- Password hash must not be null.
- Role ID must reference the customer role.
- Email verification must initially be false.
- Phone verification must initially be false.
- User and customer profile creation must be transactional.
- A customer profile must not be created more than once for the same user.
- The customer role must be retrieved from the existing roles table.

**Recommended PostgreSQL constraints:**

```sql
CHECK (email IS NOT NULL OR phone IS NOT NULL)
```

Use unique constraints or unique indexes on normalized email and phone values. PostgreSQL permits multiple NULL values in ordinary unique constraints, which supports customers registering with only one contact method.

Use the existing database naming conventions and actual schema definitions when implementing these constraints.

## 5. Registration Logic

The customer registration process follows these steps:

1. Client sends a registration request.
2. Validate registration information.
3. Reject invalid input.
4. Normalize email and phone values.
5. Check existing email or phone numbers.
6. Reject duplicate account information.
7. Hash password using bcrypt.
8. Acquire a connection from the shared PostgreSQL pool.
9. Begin a database transaction.
10. Retrieve the customer role ID.
11. Create the user record.
12. Create the customer profile.
13. Set email and phone verification statuses to false.
14. Set account status according to the approved account policy.
15. Commit the transaction.
16. Return HTTP `201 Created` with safe customer information.
17. Release the database connection.

**Error handling:**

- Validation failure: return `400 Bad Request`.
- Existing email or phone: return `409 Conflict`.
- Unique-constraint violation: roll back and return `409 Conflict` when it represents duplicate contact information.
- Other database or unexpected errors: roll back and pass the error to centralized error middleware.
- Never expose internal database errors to the client.

**Security requirements:**

- Never store plain-text passwords.
- Never return password hashes.
- Use bcrypt with an appropriate configurable work factor.
- Use parameterized SQL queries.
- Use the shared database connection pool.
- Enforce uniqueness through database constraints.
- Handle concurrent registration requests safely.
- Roll back transactions when database operations fail.
- Normalize contact information consistently.
- Never expose database credentials or internal errors.
- Do not issue authentication tokens.
- Do not allow public registration to create privileged accounts.

## 6. Logic Diagram

```mermaid
flowchart TD
    A["Customer Registration Request"]
    B["Validate Registration Input"]
    C{"Input Valid?"}
    D["Return 400 Bad Request"]
    E["Normalize Email and Phone"]
    F["Check Existing Contact Information"]
    G{"Duplicate Found?"}
    H["Return 409 Conflict"]
    I["Hash Password Using bcrypt"]
    J["Acquire Shared Database Connection"]
    K["Begin Database Transaction"]
    L["Retrieve Customer Role"]
    M["Create User Record"]
    N["Create Customer Profile"]
    O["Set Verification Statuses to False"]
    P["Commit Transaction"]
    Q["Return 201 Created"]
    R["Rollback Transaction"]
    S["Handle Duplicate Constraint Violation"]
    T["Centralized Error Handling"]

    A --> B
    B --> C
    C -- No --> D
    C -- Yes --> E
    E --> F
    F --> G
    G -- Yes --> H
    G -- No --> I
    I --> J
    J --> K
    K --> L
    L --> M
    M --> N
    N --> O
    O --> P
    P --> Q
    K --> R
    R --> S
    S --> H
    R --> T
```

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

into `main`.

## 8. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] Registration endpoint works correctly.
- [ ] Required fields are validated.
- [ ] Email and phone formats are validated.
- [ ] At least one contact method is required.
- [ ] Email and phone are normalized consistently.
- [ ] Password strength requirements are enforced.
- [ ] Password is hashed using bcrypt.
- [ ] Duplicate email and phone are rejected.
- [ ] Database unique constraints enforce contact uniqueness.
- [ ] Concurrent duplicate registrations are handled safely.
- [ ] Customer role is assigned correctly.
- [ ] New accounts are initially unverified.
- [ ] Customer profile is created successfully.
- [ ] User and profile creation use one database transaction.
- [ ] Failed profile creation rolls back user creation.
- [ ] Password hashes are never returned.
- [ ] Authentication tokens are not issued.
- [ ] Shared database connection pool is used.
- [ ] SQL queries are parameterized.
- [ ] PostgreSQL duplicate errors are handled safely.
- [ ] Centralized error handling works.
- [ ] Postman tests pass.
- [ ] All acceptance criteria are met.
```

## 9. Testing Requirements

| Test | Expected Result |
|---|---|
| Register with email and phone | 201 Created |
| Register with email only | 201 Created |
| Register with phone only | 201 Created |
| Missing first name | 400 Bad Request |
| Missing last name | 400 Bad Request |
| Missing email and phone | 400 Bad Request |
| Empty first name | 400 Bad Request |
| Empty last name | 400 Bad Request |
| Invalid email | 400 Bad Request |
| Invalid phone | 400 Bad Request |
| Weak password | 400 Bad Request |
| Existing email | 409 Conflict |
| Existing phone | 409 Conflict |
| Verify password storage | Password is hashed |
| Check customer role | customer |
| Check email verification field | false |
| Check phone verification field | false |
| Check customer profile | Profile created |
| Check response data | No password or password hash |
| Check authentication response | No JWT or authentication token |
| Simulate profile creation failure | Transaction rolled back |
| Simulate missing customer role | Transaction rolled back and configuration error handled |
| Simulate concurrent duplicate email registration | Only one registration succeeds |
| Simulate concurrent duplicate phone registration | Only one registration succeeds |
| Submit privileged role in request | Role cannot be changed from customer |

Testing must include successful registration, validation failures, database failures, duplicate registration, and transaction rollback.

## 10. Acceptance Criteria

- [ ] Customer registration endpoint is implemented.
- [ ] Registration validation is implemented.
- [ ] Customer name is stored correctly.
- [ ] At least one contact method is required.
- [ ] Email and phone formats are validated.
- [ ] Contact information is normalized consistently.
- [ ] Password strength requirements are enforced.
- [ ] Passwords are securely hashed using bcrypt.
- [ ] Duplicate email and phone numbers are prevented.
- [ ] Database constraints enforce contact uniqueness.
- [ ] Customer role is assigned automatically.
- [ ] Public registration cannot assign privileged roles.
- [ ] New accounts are initially unverified.
- [ ] Customer profile is created.
- [ ] User information is stored in PostgreSQL.
- [ ] Database transactions are implemented.
- [ ] Failed profile creation rolls back user creation.
- [ ] Registration response does not expose sensitive information.
- [ ] Authentication tokens are not issued.
- [ ] Appropriate HTTP status codes are returned.
- [ ] Centralized error handling is used.
- [ ] Concurrent duplicate registrations are handled safely.
- [ ] Postman tests pass.
- [ ] Code follows the agreed T-01 architecture and database design.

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
| T-06 | Role-Based Access Control | Enforces user permissions |

## 12. Out of Scope

The following functionality is not implemented in T-02:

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

**Task ID:** T-02  
**Task Name:** Customer Registration  
**Milestone:** 1 — Project Foundation & Authentication  
**Version:** 1.2

**Planning Status:** Task specification prepared.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Review Status:** Pending.  
**Completion Status:** Pending implementation, testing, review and approval.

---

**Important:** T-02 creates customer accounts securely and prepares them for verification. Email and phone verification are separate responsibilities of T-04. A newly registered customer must not be treated as verified until the corresponding verification process is successfully completed.