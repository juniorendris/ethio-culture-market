# T-13: Role and Permission Enforcement (RBAC)

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 2 — Authentication and User Management  
**Task ID:** T-13  
**Task Name:** Role and Permission Enforcement  
**Version:** 1.3  
**Status:** Finalized Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-10  
**Priority:** Critical  
**Related Documents:** Proposed SRS Version 1.4 (pending final Owner approval), complementary Project Scope Version 1.1 (pending final Owner approval), Database Design Document Version 1.4 (review draft), T-10 User Login

---

## 1. Objective

Implement a centralized, secure, backend Role-Based Access Control (RBAC) system for the Ethiopian Cultural Marketplace.

The system must ensure that users can access only the features, resources, and administrative operations permitted by their assigned roles and permissions.

The RBAC system must support exactly these five database role names:

- `customer`
- `seller`
- `admin`
- `super_admin`
- `owner`

Display labels may be human-readable, but role middleware and database checks
must use these exact seeded names. T-03 does not seed a role-to-permission grant
matrix, so permission access remains default-deny until an approved grant
matrix or protected runtime assignment is defined.

Authorization must be enforced on the backend. Frontend route protection may improve the user experience but must never replace backend authorization.

## 2. Scope

### In Scope

- Authentication verification for protected requests.
- Retrieving the user's current role and account status from the database.
- Role-based authorization.
- Permission-based authorization.
- Resource ownership checks.
- Admin permission management.
- Super Admin administrative authority.
- Owner governance authority.
- Protection of privileged operations.
- Denial of unauthorized access.
- Reusable authentication and authorization middleware.
- RBAC testing for all five roles.

### Out of Scope

- Customer registration (T-08) and Seller registration (T-09).
- User login and JWT issuance (T-10).
- Password recovery (T-12).
- Contact verification implementation.
- Product, cart, checkout, and order business logic.
- Frontend-only route protection.
- Full audit-log implementation.
- Owner governance, recovery, and succession workflow (T-77).

This task establishes the reusable backend security foundation required by protected marketplace features.

## 3. User Roles

### 3.1 Customer

A Customer can:

- Browse publicly available products.
- Manage their own profile.
- Manage their own saved addresses.
- Manage their own shopping cart.
- Place and view their own orders.
- Submit eligible product reviews.

A Customer cannot:

- Access another customer's private information.
- Manage seller products or inventory.
- Access administrative dashboards.
- Manage marketplace settings or users.

### 3.2 Seller

A Seller can:

- Browse publicly available products.
- Manage their own seller profile.
- Manage their own seller addresses.
- Create and manage their own product listings.
- Manage their own product images, prices, and stock.
- View and process orders belonging to their own store.
- Access only the customer and order information needed to fulfill their own orders.

A Seller cannot:

- Modify another seller's products or inventory.
- Access another seller's private orders.
- Manage customers or other sellers.
- Access Admin or Super Admin functions.

### 3.3 Admin

An Admin can:

- Browse publicly available products.
- Manage their own profile.
- Perform assigned marketplace administration tasks.
- Manage marketplace products, categories, customers, sellers, orders, or reviews only when the corresponding permissions are assigned.
- View privileged audit information only when explicitly permitted.

An Admin cannot:

- Manage Admin accounts or their permissions.
- Manage Super Admin accounts.
- Perform Owner-only governance operations.
- Access operations outside assigned permissions.

### 3.4 Super Admin

A Super Admin can:

- Browse publicly available products.
- Manage their own profile.
- Perform all Admin operations.
- Manage marketplace products, inventory, orders, categories, customers, sellers, and reviews.
- Create and manage Admin accounts.
- Assign, modify, and revoke Admin permissions.
- View privileged audit logs.
- Manage system-level settings only when specifically permitted.

A Super Admin cannot:

- Create, remove, suspend, or restore another Super Admin.
- Change another Super Admin's role.
- Modify, remove, replace, or appoint the Owner.
- Perform Owner-only governance or succession operations.

Only the Owner can appoint, remove, suspend, restrict, or restore Super Admin accounts.

### 3.5 Owner

The Owner has the highest platform governance authority.

The Owner can:

- Browse publicly available products.
- Manage their own profile.
- View marketplace products, inventory, orders, categories, customers, sellers, and reviews in a read-only capacity.
- Create, modify, remove, suspend, restrict, or restore Super Admin accounts.
- Perform emergency overrides on Admin accounts and permissions.
- Manage system-level settings and decide which roles may edit each specific setting; backend authorization must enforce active per-setting delegations.
- View privileged audit logs.
- Manage Owner appointment and succession.
- Initiate the approved Owner recovery and succession process.

The Owner cannot use ordinary Owner access to directly modify marketplace products, inventory, orders, categories, customers, sellers, or reviews.

Owner governance authority must remain independent of the Super Admin account status.

The system must enforce exactly one active Owner at a time.

## 4. Role and Permission Matrix

| Operation | Customer | Seller | Admin | Super Admin | Owner |
|---|---|---|---|---|---|
| Browse public products | Yes | Yes | Yes | Yes | Yes |
| Manage own profile | Yes | Yes | Yes | Yes | Yes |
| Manage own cart and orders | Yes | No | No | No | No |
| Manage own products, inventory and orders | No | Yes | No | No | No |
| Manage marketplace products, inventory and orders | No | No | As permitted | Yes | Read-only |
| Manage categories, customers, sellers and reviews | No | No | As permitted | Yes | Read-only |
| Manage Admin accounts and permissions | No | No | No | Yes | Emergency override |
| Manage Super Admin accounts | No | No | No | No | Yes |
| View privileged audit logs | No | No | As permitted | Yes | Yes |
| Manage system-level settings | No | No | No | As permitted | Yes |
| Manage Owner appointment and succession | No | No | No | No | Yes |

**Important authorization rules:**

1. T-03 seeds permission definitions but no role-to-permission grants.
2. Super Admin inheritance from Admin permissions is not approved as a seed
   grant and must not be assumed until an approved role-grant matrix exists.
3. Admin permissions must be individually assigned and checked by the backend.
4. Admin permission assignments must never grant Super Admin or Owner governance authority.
5. Owner governance operations must use dedicated server-side authorization checks.
6. Owner read-only access to marketplace records must not grant ordinary operational write permissions.
7. Owner emergency override must be limited to protected Admin account and permission operations.
8. Only the Owner can manage Super Admin accounts and Owner succession.
9. Super Admin cannot manage another Super Admin or modify the Owner.
10. Exactly one active Owner must exist.
11. No public registration or ordinary permission assignment can create an Owner or Super Admin account.
12. Only the Owner grants or revokes role access to individual settings. Backend writes must verify an active `system_setting_role_permissions` record for delegated roles; general Admin permissions do not implicitly grant setting access.

## 5. Permission Management

### 5.1 Database Integration

Use the existing database tables defined in the Database Design Document:

- `roles`
- `permissions`
- `role_permissions`
- `user_permissions`
- `system_setting_role_permissions`
- `users`

Do not create duplicate role or permission tables.

### 5.2 Effective Permissions

The backend must calculate effective permissions using the user's current database role and assigned permissions.

Rules:

- Customer: receives Customer role permissions.
- Seller: receives Seller role permissions.
- Admin: receives the Admin role baseline and individually assigned permissions.
- Super Admin: receives Admin permissions and dedicated Super Admin permissions.
- Owner: receives dedicated Owner governance permissions and explicitly defined read-only marketplace permissions.

Individual Admin permission assignments must never grant Owner or Super Admin privileges.

Owner-only governance actions must not depend solely on ordinary entries in `user_permissions`.

### 5.3 Default Deny

The authorization system must follow a default-deny policy.

If a permission is missing, invalid, or not explicitly granted, access must be denied.

## 6. Authentication Middleware

Create:

`src/middleware/authenticate.middleware.js`

Responsibilities:

1. Read the Bearer token from the Authorization header.
2. Verify the JWT signature and expiration using the existing T-10 configuration.
3. Extract the user ID from the token's `sub` claim.
4. Retrieve the current user from the database.
5. Retrieve the user's current role and account status.
6. Attach the authenticated user information to `req.user`.
7. Reject invalid, expired, or unauthorized sessions.

The middleware must use the database as the authoritative source for the user's current role and account status.

The JWT role claim, if present, must not be trusted for authorization.

A token must not contain passwords, password hashes, or sensitive personal information.

### Example authenticated user object

```javascript
req.user = {
  id: user.id,
  email: user.email,
  phone: user.phone,
  role: currentRole,
  accountStatus: user.account_status
};
```

The actual implementation must use the existing database column names and project conventions.

## 7. Authorization Middleware

Create:

`src/middleware/authorize.middleware.js`

Responsibilities:

- Check whether the authenticated user has the required role.
- Check whether the authenticated user has the required permission.
- Support multiple permitted roles where necessary.
- Enforce dedicated Super Admin and Owner restrictions.
- Deny access by default.
- Return consistent authorization errors.

### Example role middleware

```javascript
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action."
      });
    }

    next();
  };
};
```

### Example permission middleware

```javascript
const authorizePermission = (permissionName) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    try {
      const hasPermission = await permissionService.userHasPermission(
        req.user.id,
        permissionName
      );

      if (!hasPermission) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to perform this action."
        });
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
```

The permission service must evaluate current database permissions and must not rely on unverified client-supplied roles or permissions.

## 8. Account Status Enforcement

The authorization system must consider account status before allowing protected operations.

| Account Status | Expected Behavior |
|---|---|
| Active | Allow access when authorization requirements are satisfied |
| Pending | Deny protected operations until applicable requirements are met |
| Suspended | Deny access to protected operations |
| Deactivated | Deny access to protected operations |
| Restricted | Enforce the restrictions assigned to the account |

The implementation must follow the account-status definitions established by the authentication and account-management tasks.

Email and phone verification must be checked according to the specific operation's requirements. The system must not require both contact methods to be verified for every protected request unless a separate requirement explicitly demands it.

## 9. Resource Ownership and Data Protection

Authorization must protect individual resources, not just routes.

### Customer restrictions

- Customers can access only their own profiles and addresses.
- Customers can access only their own carts and orders.
- Customers cannot retrieve another customer's private account information.

### Seller restrictions

- Sellers can modify only products belonging to their seller account.
- Sellers can manage only their own inventory.
- Sellers can view and process only their own orders.
- Sellers can access only the customer information needed for fulfillment.

### Admin restrictions

- Admins can perform only the administrative operations granted by their permissions.
- Admins cannot manage privileged accounts unless a separate authorized workflow explicitly allows it.

### Super Admin restrictions

- Super Admins can manage Admin accounts and permissions.
- Super Admins cannot manage other Super Admin accounts.
- Super Admins cannot modify Owner accounts or governance records.

### Owner restrictions

- Owner marketplace operational access is read-only.
- Owner governance operations are separately authorized.
- Owner emergency override must use a protected administrative workflow.

Resource ownership must be checked using trusted authenticated user IDs and database relationships.

The backend must never rely on a client-supplied `user_id`, `seller_id`, or similar ownership field as proof of authorization.

## 10. Protected Route Integration

Protected routes must use authentication middleware followed by the appropriate authorization middleware.

### Customer route example

```javascript
router.get(
  "/my-orders",
  authenticate,
  authorizeRoles("customer"),
  orderController.getMyOrders
);
```

### Seller route example

```javascript
router.put(
  "/my-products/:productId",
  authenticate,
  authorizeRoles("seller"),
  productController.updateOwnProduct
);
```

The product service must additionally verify that the requested product belongs to the authenticated seller.

### Admin route example

```javascript
router.post(
  "/admin/products/:productId/approve",
  authenticate,
  authorizePermission("approve_products"),
  productController.approveProduct
);
```

### Super Admin route example

```javascript
router.post(
  "/super-admin/admins",
  authenticate,
  authorizeRoles("super_admin"),
  adminController.createAdmin
);
```

### Owner route example

```javascript
router.post(
  "/owner/super-admins",
  authenticate,
  authorizeRoles("owner"),
  ownerController.createSuperAdmin
);
```

These are illustrative examples. Actual route names, role identifiers, permission names, and controller names must match the project implementation.

Owner read-only marketplace routes must use read permissions and must not expose ordinary write operations.

## 11. Privileged Account Protection

The system must enforce the following rules:

- Public registration cannot create Admin, Super Admin, or Owner accounts.
- Admin accounts can be created and managed by authorized Super Admins.
- Super Admin accounts can be created and managed only by the Owner.
- The Owner can perform emergency overrides on Admin accounts and permissions.
- Super Admins cannot change their own role to Owner.
- Super Admins cannot appoint, remove, suspend, or restore another Super Admin.
- Super Admins cannot modify Owner accounts or succession records.
- Owner appointment and succession operations must be protected.
- There must be exactly one active Owner.

Changes to privileged accounts must be performed through protected backend workflows and database transactions.

The Owner's authority must not be removed or disabled by changing a Super Admin account.

## 12. Permission Changes and Revocation

Role and permission changes must take effect promptly.

The backend must check current permissions for protected operations or use a cache with reliable invalidation.

When an Admin permission is revoked, the Admin must lose that permission without needing to receive a newly issued JWT.

When an account is suspended or deactivated, subsequent protected requests must be denied even if the user still possesses an otherwise valid JWT.

The implementation must not rely exclusively on role or permission values stored in an issued token.

## 13. Error Handling

Use consistent HTTP responses.

| Situation | HTTP Status |
|---|---:|
| Missing authentication | 401 Unauthorized |
| Invalid or expired JWT | 401 Unauthorized |
| Missing required role | 403 Forbidden |
| Missing required permission | 403 Forbidden |
| Unauthorized resource access | 403 Forbidden |
| Resource not found | 404 Not Found |
| Unexpected server error | 500 Internal Server Error |

Responses must not expose password hashes, internal security configuration, or sensitive account information.

## 14. Testing Requirements

### 14.1 Authentication Tests

- Valid JWT is accepted.
- Missing JWT is rejected.
- Invalid JWT is rejected.
- Expired JWT is rejected.
- Suspended accounts are denied.
- Deactivated accounts are denied.
- Current database role is used instead of a stale token role.

### 14.2 Customer Tests

- Customer can access their own profile.
- Customer can access their own orders.
- Customer cannot access another customer's orders.
- Customer cannot access seller or administrative operations.

### 14.3 Seller Tests

- Seller can manage their own products.
- Seller can manage their own inventory.
- Seller can access their own orders.
- Seller cannot modify another seller's products.
- Seller cannot access another seller's private orders.

### 14.4 Admin Tests

- Admin can perform assigned administrative operations.
- Admin cannot perform unassigned operations.
- Admin cannot create or manage Admin accounts.
- Admin cannot access Super Admin or Owner governance operations.

### 14.5 Super Admin Tests

- Super Admin inherits no permission grant unless an approved runtime grant or future grant matrix explicitly provides it.
- Super Admin can create and manage Admin accounts.
- Super Admin can assign and revoke Admin permissions.
- Super Admin can manage marketplace operations.
- Super Admin cannot manage another Super Admin.
- Super Admin cannot modify, remove, or replace the Owner.

### 14.6 Owner Tests

- Owner can manage Super Admin accounts.
- Owner can manage system-level settings.
- Owner can view privileged audit logs.
- Owner can perform authorized Admin emergency overrides.
- Owner has read-only access to marketplace operational records.
- Owner cannot use ordinary Owner access to modify products, inventory, orders, categories, customers, sellers, or reviews.
- Owner governance authority remains independent of Super Admin account status.
- The system prevents more than one active Owner.

### 14.7 Security Tests

- Forged role values in requests are rejected.
- Client-supplied ownership IDs cannot bypass resource checks.
- Revoked permissions take effect promptly.
- Suspended accounts cannot continue protected operations with an existing JWT.
- Unauthorized requests cannot bypass middleware.
- Permission failures do not expose sensitive information.

## 15. Deliverables

1. `authenticate.middleware.js`
2. `authorize.middleware.js`
3. Role and permission checking service.
4. Protected route integration examples.
5. Resource ownership enforcement guidance and integration.
6. Owner and Super Admin governance authorization checks.
7. RBAC test cases.
8. Updated technical documentation.

## 16. Acceptance Criteria

This task is complete when:

- All five roles are supported.
- Backend authentication and authorization middleware work correctly.
- Current database roles and permissions determine access.
- Admin permissions are individually enforced.
- Super Admin has only the authority granted by protected role/permission assignments and the approved dedicated Super Admin workflow.
- Super Admin cannot manage another Super Admin or the Owner.
- Only the Owner can manage Super Admin accounts and Owner succession.
- Owner operational marketplace access is read-only.
- Owner emergency Admin override is protected.
- Exactly one active Owner is enforced.
- Customers and Sellers can access only their authorized resources.
- Unauthorized access is denied with appropriate HTTP responses.
- Permission changes and account restrictions take effect promptly.
- All required RBAC tests pass.

## 17. Related Tasks

| Task ID | Task Name | Relationship |
|---|---|---|
| T-08 | Customer Registration | Creates Customer accounts |
| T-09 | Seller Registration | Creates Seller accounts |
| T-10 | User Login | Issues authentication tokens |
| T-12 | Password Recovery | Handles account password recovery |
| T-77 | Owner Governance | Handles Owner recovery and succession |
| T-13 | Role and Permission Enforcement | Establishes backend authorization |

## 18. Final Status

**Task ID:** T-13  
**Task Name:** Role and Permission Enforcement  
**Status:** Finalized Planning Specification — Ready for Implementation After T-01/T-02/T-03/T-04/T-10

**Planning Status:** Finalized planning specification.
**Implementation Status:** Not started.
**Testing Status:** Not run.
**Dependency Status:** Blocked until T-01 through T-04 and T-10 are implemented and test-ready.

**Priority:** Critical

**Approval:** Pending review and approval.

This task establishes the centralized backend authorization foundation for the Ethiopian Cultural Marketplace and must align with proposed SRS Version 1.4 and Database Design Document Version 1.4, both pending final Owner approval where applicable.