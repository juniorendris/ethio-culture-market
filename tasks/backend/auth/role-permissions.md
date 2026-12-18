# Task: Role-Based Access Control (RBAC)

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation & Authentication  
**Task ID:** T-06  
**Task Name:** Role-Based Access Control  
**Version:** 1.0  
**Status:** Planned — Pending Implementation

---

## 1. Objective

Implement Role-Based Access Control (RBAC) for the Ethiopian Cultural Marketplace.

The system must control access to backend resources and operations according to the authenticated user's role.

Supported roles:

- Customer
- Seller
- Administrator
- Super Administrator

The system must:

- Authenticate users using valid JWT access tokens.
- Identify the authenticated user.
- Retrieve the user's role from trusted authentication information.
- Restrict protected endpoints based on permissions.
- Prevent users from accessing resources they are not authorized to use.
- Ensure sellers can manage only their own products and orders.
- Ensure administrative operations are restricted to authorized administrators.

Authentication is implemented in T-03. This task implements authorization.

## 2. Authentication and Authorization

Authentication and authorization are different processes.

| Process | Responsibility | Task |
|---|---|---|
| Authentication | Confirms who the user is | T-03 |
| Authorization | Determines what the user can access | T-06 |

Example:

A customer successfully logs in and receives a JWT. The customer is authenticated, but cannot access seller or administrator operations.

## 3. Role Definitions

| Role | Description |
|---|---|
| `customer` | Can browse products, manage their cart, place orders, and manage their own profile |
| `seller` | Can manage their own products, inventory, and seller orders |
| `administrator` | Can manage marketplace operations and authorized administrative resources |
| `super_admin` | Has access to system-level administrative operations |

Roles must be assigned through approved account-management processes. Users must never be allowed to choose their own role through public registration or login requests.

## 4. Permission Matrix

| Operation | Customer | Seller | Admin | Super Admin |
|---|---:|---:|---:|---:|
| Browse products | Yes | Yes | Yes | Yes |
| Manage own profile | Yes | Yes | Yes | Yes |
| Manage own cart | Yes | No | No | No |
| Place orders | Yes | No | No | No |
| View own orders | Yes | Yes, seller orders | Yes | Yes |
| Manage own products | No | Yes | Yes | Yes |
| Manage own inventory | No | Yes | Yes | Yes |
| Manage categories | No | No | Yes | Yes |
| Manage customers | No | No | Yes | Yes |
| Manage sellers | No | No | Yes | Yes |
| Manage reviews | No | No | Yes | Yes |
| Manage marketplace orders | No | Limited operational access | Yes | Yes |
| Manage administrator accounts | No | No | No | Yes |
| Manage system-level settings | No | No | No | Yes |

This matrix is the initial permission plan. Each module must enforce its specific business rules as it is implemented.

## 5. Backend File Structure

Use the existing T-01 architecture.

```text
backend/
└── src/
    ├── middleware/
    │   ├── error.middleware.js
    │   ├── not-found.middleware.js
    │   ├── authenticate.middleware.js
    │   └── authorize.middleware.js
    │
    └── modules/
        ├── auth/
        │   ├── controllers/
        │   ├── routes/
        │   ├── services/
        │   ├── validators/
        │   └── models/
        │
        └── user/
            ├── controllers/
            ├── routes/
            ├── services/
            ├── validators/
            └── models/
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| `authenticate.middleware.js` | Validates JWT access tokens and identifies users |
| `authorize.middleware.js` | Checks whether a user's role has permission to access a resource |
| `auth.service.js` | Provides the authentication token generated in T-03 |
| `user.model.js` | Retrieves trusted user and role information |
| Route files | Apply authentication and authorization middleware |

## 6. Implementation Instructions

### Step 1: Implement Authentication Middleware

Create `authenticate.middleware.js`.

Responsibilities:

1. Read the access token from the HTTP Authorization header.
2. Require the Bearer token format.
3. Verify the JWT signature.
4. Check token expiration.
5. Extract the authenticated user's ID.
6. Retrieve current account status and role from the database where required.
7. Attach trusted user information to `req.user`.
8. Reject missing, invalid, or expired tokens.

Example request header:

```http
Authorization: Bearer YOUR_ACCESS_TOKEN
```

The middleware must not trust user IDs or roles supplied in request bodies or query parameters.

### Step 2: Implement Authorization Middleware

Create `authorize.middleware.js`.

Implement reusable role-checking middleware.

Example usage:

```javascript
authorize("admin", "super_admin")
```

Responsibilities:

1. Receive the allowed roles.
2. Read the authenticated user from `req.user`.
3. Check whether the user's role is allowed.
4. Continue to the controller when authorized.
5. Return `403 Forbidden` when the user lacks permission.

### Step 3: Implement User Model Operations

In `user.model.js`, implement database operations needed for authorization.

Responsibilities:

- Find a user by ID.
- Retrieve the user's current role.
- Retrieve account status.
- Retrieve account verification status.

Use the shared PostgreSQL connection pool from:

`src/database/connection.js`

Do not create another database connection pool.

### Step 4: Apply Middleware to Protected Routes

Protected routes must use the appropriate middleware.

Example:

```javascript
router.get(
  "/admin/dashboard",
  authenticate,
  authorize("admin", "super_admin"),
  adminDashboardController
);
```

A seller route must require seller authorization:

```javascript
router.post(
  "/seller/products",
  authenticate,
  authorize("seller"),
  createProductController
);
```

A customer route must require customer authorization:

```javascript
router.post(
  "/customer/orders",
  authenticate,
  authorize("customer"),
  createOrderController
);
```

These examples demonstrate middleware usage. Actual routes will be implemented in their respective feature tasks.

### Step 5: Implement Resource Ownership Checks

Role authorization alone is not enough.

The system must also check whether a user owns the resource they are trying to access.

Examples:

- A seller can update only products belonging to that seller.
- A seller can view only orders containing their own products and permitted order information.
- A customer can view only their own orders.
- A customer can update only their own profile.
- An administrator can access resources according to administrative permissions.

Ownership checks must be performed using trusted database information, not IDs supplied without verification.

### Step 6: Handle Authorization Errors

Use the centralized error middleware established in T-01.

| Situation | HTTP Status |
|---|---|
| Missing authentication token | 401 Unauthorized |
| Invalid JWT | 401 Unauthorized |
| Expired JWT | 401 Unauthorized |
| Authenticated user lacks role permission | 403 Forbidden |
| User attempts to access an unauthorized resource | 403 Forbidden or 404 Not Found, according to the resource policy |

Do not expose sensitive internal information in error responses.

## 7. Security Requirements

1. Verify JWT signatures.
2. Enforce JWT expiration.
3. Never trust roles supplied by clients.
4. Never trust ownership claims supplied by clients.
5. Retrieve current user permissions from trusted server-side information.
6. Deny access by default to protected resources.
7. Apply authorization middleware to every protected route.
8. Enforce resource ownership checks.
9. Prevent customers from accessing seller operations.
10. Prevent sellers from accessing administrator operations.
11. Prevent administrators from accessing Super Admin-only operations.
12. Use centralized error handling.
13. Use parameterized SQL queries.
14. Never expose passwords, JWT secrets, or sensitive user information.

## 8. Authorization Logic

The authorization process follows these steps:

1. Client sends a request to a protected endpoint.
2. Authentication middleware reads the JWT.
3. Verify the token.
4. Identify the authenticated user.
5. Retrieve trusted account and role information.
6. Check account eligibility.
7. Authorization middleware checks allowed roles.
8. If the role is not allowed, return `403 Forbidden`.
9. If the role is allowed, perform resource ownership checks where required.
10. Continue to the controller if all checks pass.

## 9. Logic Diagram

```mermaid
flowchart TD
    A["Client Requests Protected Resource"]
    B["Read Authorization Header"]
    C{"JWT Provided?"}
    D["Return 401 Unauthorized"]
    E["Verify JWT Signature and Expiration"]
    F{"JWT Valid?"}
    G["Return 401 Unauthorized"]
    H["Identify User and Retrieve Trusted Role"]
    I["Check Account Status"]
    J{"Account Eligible?"}
    K["Reject Access"]
    L["Check Required Role"]
    M{"Role Authorized?"}
    N["Return 403 Forbidden"]
    O["Check Resource Ownership"]
    P{"Ownership Allowed?"}
    Q["Return 403 or 404"]
    R["Continue to Controller"]
    S["Return Requested Resource"]

    A --> B
    B --> C
    C -- No --> D
    C -- Yes --> E
    E --> F
    F -- No --> G
    F -- Yes --> H
    H --> I
    I --> J
    J -- No --> K
    J -- Yes --> L
    L --> M
    M -- No --> N
    M -- Yes --> O
    O --> P
    P -- No --> Q
    P -- Yes --> R
    R --> S
```

## 10. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-06-role-permissions

# Make your changes

git add .
git commit -m "[T-06] Implement role-based access control"

git push origin feature/T-06-role-permissions
```

Create a Pull Request from:

`feature/T-06-role-permissions`

into:

`main`

## 11. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully using npm run dev.
- [ ] Authentication middleware is implemented.
- [ ] Authorization middleware is implemented.
- [ ] JWT signatures are verified.
- [ ] JWT expiration is enforced.
- [ ] Missing tokens are rejected.
- [ ] Invalid tokens are rejected.
- [ ] User roles are retrieved from trusted information.
- [ ] Customers cannot access seller-only routes.
- [ ] Customers cannot access admin-only routes.
- [ ] Sellers cannot access admin-only routes.
- [ ] Administrators cannot access Super Admin-only routes.
- [ ] Resource ownership checks are implemented where required.
- [ ] Unauthorized requests return appropriate status codes.
- [ ] Protected routes use authentication middleware.
- [ ] Protected routes use authorization middleware.
- [ ] Database operations use the shared connection pool.
- [ ] SQL queries are parameterized.
- [ ] Centralized error handling works correctly.
- [ ] Postman tests pass.
- [ ] All acceptance criteria are met.
```

## 12. Testing Requirements

Test the following scenarios using Postman.

| Test | Expected Result |
|---|---|
| Access public endpoint without token | Allowed |
| Access protected endpoint without token | 401 Unauthorized |
| Access protected endpoint with invalid token | 401 Unauthorized |
| Access protected endpoint with expired token | 401 Unauthorized |
| Customer accesses customer endpoint | Allowed |
| Customer accesses seller-only endpoint | 403 Forbidden |
| Customer accesses admin endpoint | 403 Forbidden |
| Seller accesses seller endpoint | Allowed |
| Seller accesses admin endpoint | 403 Forbidden |
| Administrator accesses admin endpoint | Allowed |
| Administrator accesses Super Admin-only endpoint | 403 Forbidden |
| Super Admin accesses authorized system endpoint | Allowed |
| Seller updates another seller's product | Rejected |
| Customer views another customer's order | Rejected |
| User submits a fake role in request body | Role is ignored |
| Suspended user accesses protected endpoint | Rejected |

## 13. Acceptance Criteria

- [ ] Authentication middleware is implemented.
- [ ] Authorization middleware is implemented.
- [ ] JWT validation is implemented.
- [ ] Token expiration is enforced.
- [ ] Trusted user identity is attached to requests.
- [ ] Current account eligibility is checked.
- [ ] Customer permissions are enforced.
- [ ] Seller permissions are enforced.
- [ ] Administrator permissions are enforced.
- [ ] Super Administrator permissions are enforced.
- [ ] Resource ownership checks are supported.
- [ ] Unauthorized requests are rejected.
- [ ] Appropriate HTTP status codes are returned.
- [ ] Centralized error handling is used.
- [ ] Postman tests pass.
- [ ] Code follows the agreed T-01 backend architecture.
- [ ] Authentication works consistently with T-03.
- [ ] Account verification works consistently with T-04.

## 14. Dependencies

**Previous tasks:**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |
| T-02 | Customer Registration |
| T-03 | User Login |
| T-04 | Account Verification |
| T-05 | Password Recovery |

**Related future tasks:**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-21 | Seller Registration | Creates seller accounts |
| T-22 | Seller Verification | Verifies seller identity |
| T-23 | Seller Profile Management | Uses seller permissions |
| T-62 | Admin Dashboard | Uses administrator permissions |

## 15. Out of Scope

The following functionality is not implemented in T-06:

- Customer registration.
- User login.
- Password recovery.
- Account verification.
- Seller registration.
- Seller business verification.
- Individual product business logic.
- Individual order business logic.
- Frontend route protection.
- Advanced permission management interface.
- Detailed audit logging and security monitoring.

These features belong to their respective tasks.

## 16. Completion and Approval

**Task ID:** T-06  
**Task Name:** Role-Based Access Control  
**Milestone:** 1 — Project Foundation & Authentication  
**Version:** 1.0

**Planning Status:** Task specification prepared.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Review Status:** Pending.  
**Completion Status:** Pending implementation, testing, review, and approval.

---

**Important:** T-06 completes the initial authentication and authorization planning milestone. T-03 identifies the user, T-04 verifies the contact method, T-05 supports password recovery, and T-06 controls access according to roles and resource ownership.