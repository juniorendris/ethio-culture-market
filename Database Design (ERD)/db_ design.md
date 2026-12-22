# ETHIOPIAN CULTURAL MARKETPLACE
# DATABASE DESIGN DOCUMENT

**Document Version:** 1.4 – Review-Ready Database Design Draft  
**Project:** Ethiopian Cultural Marketplace  
**Database Management System:** PostgreSQL  
**Status:** Review Draft – Pending Approval of Listed Assumptions  
**Based On:** Proposed SRS Version 1.4 and complementary Project Scope Version 1.1; both pending final Owner approval

---

# PART 1: DATABASE INTRODUCTION

## 1.1 Purpose

This document defines the database architecture and data structures for the Ethiopian Cultural Marketplace.

The database will store and manage:

- User accounts and five marketplace roles.
- Customer, seller, Admin, Super Admin, and Owner profiles.
- Administrative permissions and governance.
- Customer and seller addresses.
- Products, variants, images, videos, and categories.
- Product approval and video moderation.
- Shopping carts and multi-seller checkout.
- Seller-specific orders and order items.
- Inventory, stock reservations, and stock movements.
- Telebirr payments and payment verification.
- Escrow transactions and seller payouts.
- Seller-managed, platform-coordinated, and partner-courier shipments with shipment-level delivery fees.
- Delivery confirmation and customer appeals.
- Customer-seller communication and chat moderation.
- Product reviews and ratings.
- Seller verification.
- Notifications and administrative audit logs.
- Authentication, verification, Owner recovery, and succession.

The database is designed to support the marketplace's functional requirements, security requirements, financial operations, and future expansion.

## 1.2 Database Technology

The project will use PostgreSQL as its relational database management system.

PostgreSQL will support:

- Relational data management.
- Primary and foreign key constraints.
- Database transactions.
- Role and permission management.
- JSONB for structured metadata.
- Inventory and order management.
- Payment and escrow records.
- Audit logging.
- Data integrity and security.
- Indexing and query optimization.

## 1.3 Database Design Principles

1. Every table must have a primary key.
2. Related records must use foreign keys.
3. Passwords must be stored as secure password hashes.
4. Monetary values must use `NUMERIC(12,2)`.
5. Date and time values must use `TIMESTAMPTZ`.
6. Product prices must be greater than zero.
7. Stock quantities must not be negative.
8. Orders must preserve product, variant, price, and delivery information at purchase time.
9. Stock operations must use database transactions.
10. Sensitive verification information must never be stored in plaintext.
11. Backend authorization must enforce roles and permissions.
12. Privileged activities must be recorded in audit logs.
13. Exactly one active Owner must exist.
14. Customer checkout may contain products from multiple sellers.
15. Each seller must receive a separate order from a multi-seller checkout.
16. Customer payment and seller payout must be treated as separate financial events.
17. Seller funds must follow the approved escrow release rules.
18. Open customer appeals must prevent release of the disputed funds.
19. Financial transactions must preserve an immutable history.
20. Product videos and chat content must support moderation.
21. Delivery records must represent shipments and support the approved delivery models.
22. Database constraints and backend validation must work together to maintain data integrity.
23. Delivery fees must be recorded and totaled at shipment level.
24. Commission rates and amounts must be snapshotted at order-item level.
25. Stock must be reserved when checkout is created.
26. Refunds and appeals must identify affected order items or shipments.
27. A customer order may contain multiple seller-specific orders and shipments.
28. Each shipment must preserve its own status, tracking, delivery confirmation,
    delivery-fee rule, and calculated delivery fee.

## 1.4 Owner Decisions and Remaining Assumptions

### Owner decisions recorded for this design

The following decisions were provided by the Owner and are reflected in this
revision:

1. **System settings and history:** Use `system_settings` as the setting
   registry and `system_setting_versions` as append-only value history. The
   Owner configures settings and decides which roles may edit each setting;
   the backend enforces those permissions. Record actor, time, previous
   values, and effective dates. Resolve a value using the latest
   `effective_from` not later than the requested time. Never store secrets or
   let setting changes rewrite existing orders or financial records.
2. **Split shipments and delivery fees:** One customer order may contain
   multiple shipments, including shipments across sellers. Each shipment has
   its own status, tracking, customer delivery confirmation, and fee
   calculation. The initial fee rule sums the fees of all items in a shipment;
   free-delivery items contribute zero (ETB 50 + ETB 30 = ETB 80). The Owner
   may configure the fee rule, including shipment-, item-, or quantity-based
   modes. Snapshot the rule and calculated fee; lock shipment contents and
   fees before payment.
3. **Commission and refunds:** The initial proposed commission rate is 5% and
   is Owner-configurable. Calculate commission per order item from discounted
   merchandise amount, excluding tax and delivery; snapshot the rate/version
   and amount and round half-away-from-zero to two decimal places. Reverse
   commission proportionally for merchandise refunds, capped at the original
   item commission. Refund a shipment fee only when no item in that shipment
   has been delivered. Rate changes do not affect existing orders.
4. **Inventory reservations:** Set the reservation TTL to 15 minutes and the
   maximum to three unpaid checkouts per customer. Reserve stock atomically.
   Release it after verified payment failure or checkout expiry. For late
   verified payment, try to reserve stock again; if unavailable, initiate a
   full refund. Prevent overselling under concurrent checkouts.
5. **Post-payment adjustments:** Never increase a paid order amount or mutate
   the original order/payment. A customer may request a refund of excess
   payment after Admin review; record it in the ledger. If an order cannot be
   fulfilled at its agreed price, use the approved cancellation/refund
   workflow.
6. **Appeals and delivery confirmation:** The initial appeal window is 24
   hours and is registered as a system setting. Its clock starts when the
   customer confirms shipment delivery through OTP or in-app confirmation.
   Delivery confirmation is manual; never auto-confirm. Appeal and refund
   records identify affected shipments or order items.
7. **Seller payout modes:** Support Owner-configured manual and automatic
   modes and snapshot the mode on each payout. Manual payouts require Admin
   review, transfer, reference recording, and verification before being marked
   paid. Automatic payouts require reliable provider support, eligibility
   checks, duplicate prevention, reconciliation, and ledger records.
8. **Financial journal:** Use `escrow_transactions.journal_reference` to group
   debit and credit entries. Preserve double-entry accounting and immutable,
   auditable records. Do not create a separate journal-header table.
9. **Requirements baseline:** Use SRS Version 1.4 as the proposed baseline,
   pending final Owner review and approval. Project Scope Version 1.1 is
   complementary and also pending approval.

### Approved on 2026-12-21 (Owner approval instruction)

The following proposals are approved as the working design. Approval covers
exactly what is stated here; nothing is inferred beyond it.

1. **Schema structures:** The `system_setting_role_permissions`, `appeal_items`
   and `refund_delivery_items` tables, the per-record setting-version snapshot
   fields, and the `CUSTOMER_REFUND_PAYABLE` ledger account are approved as the
   structures that implement the approved requirements. The detailed accounting
   postings for each financial event must still be confirmed against this
   document before migrations are generated. No separate journal-header table
   is created; `escrow_transactions.journal_reference` groups each journal.
2. **Appeal clock granularity:** The appeal clock starts when the customer
   confirms a shipment by OTP or in-app confirmation. A separate 24-hour window
   (the order's snapshotted appeal-window length) applies to each shipment. The
   seller order's payout gate opens only when every shipment of that order has
   been customer-confirmed, each shipment's appeal window has elapsed, and no
   appeal for the order is open or decided against the seller.
3. **Open appeals:** The existing rule of one open appeal per seller order is
   kept. `appeal_items` identify the affected shipments or order items. Allowing
   separate open appeals per shipment requires a change request.
4. **Automatic payouts:** Automatic payout remains unavailable until a supported
   payment provider can reliably initiate, prevent duplicate, and reconcile
   payouts, and the legal requirements for holding funds are confirmed. Until
   then manual payout is the only usable mode. Which mode is active remains an
   Owner configuration setting.
5. **Delivery-fee rule:** The initial rule (sum of item fees, free-delivery
   items contribute zero) is approved. Alternative modes stay disabled until
   the Owner defines them.

### Still open (cannot be approved until the Owner defines them)

These items are undefined in this document. Approval cannot supply a definition,
so they are not inferred, and the system must not enable behaviour that depends
on them until they are defined:

- **Tax:** whether listed or discounted prices include tax, and whether tax is
  charged separately.
- **Discounts:** how a discount is calculated and how it is allocated across
  order items for commission and refund purposes. Until defined, no discount
  calculation is enabled.
- **Delivery-fee alternatives:** the formulas for shipment-, item- or
  quantity-based modes, and fee allocation when one order-item quantity is
  split across multiple shipments.
- **Item-level delivery evidence:** delivery status is shipment-level. If items
  in one shipment can be delivered at different times, item-level delivery
  evidence or quantities must be defined so the shipment-fee refund condition
  can be evaluated.
- **Role-permission grant matrix:** the permission identifiers are examples
  for the permission catalog, but the complete approved mapping of roles to
  permissions has not been defined. Seed permission definitions only; do not
  infer or seed role grants.

Business rule values are stored as versioned **system settings** and seeded
separately by T-03. Owner-approved initial values include a 15-minute
reservation TTL, a three-checkout limit, a 5% proposed commission rate, a
24-hour appeal window, and the sum-of-item-fees delivery rule. SRS Version 1.4
and Project Scope Version 1.1 remain pending final Owner approval.

---

# PART 2: DATABASE SCOPE AND USER ROLES

## 2.1 Database Scope

The database supports the following marketplace modules.

| Module | Database Support |
|---|---|
| Authentication | User accounts, passwords, verification |
| Authorization | Five roles and permissions |
| Customer management | Profiles and saved addresses |
| Seller management | Profiles, addresses, verification |
| Product catalog | Products, variants, images, videos, categories |
| Product moderation | Product approval and video moderation |
| Shopping cart | Carts and cart items |
| Multi-seller checkout | Checkout sessions and checkout items |
| Order management | Seller-specific orders and order items |
| Inventory | Stock, reservations, and movements |
| Payments and refunds | Telebirr payment records and item-allocated refunds |
| Marketplace commission | Proposed percentage rate and item-level commission snapshots |
| Escrow | Escrow accounts and transactions |
| Seller payouts | Payout requests and adjustments |
| Delivery | Shipments, shipment-level fees, and three delivery models |
| Delivery confirmation | OTP verification |
| Customer appeals | Appeals, evidence, and status history |
| Customer-seller chat | Conversations, participants, messages |
| Chat moderation | Violation events and policy warnings |
| Reviews | Product reviews and ratings |
| Administration | Admin permissions and marketplace management |
| Governance | Super Admin and Owner management |
| Security | Audit logs, notifications, recovery records |

## 2.2 User Roles

The marketplace has exactly five primary roles:

1. Customer
2. Seller
3. Admin
4. Super Admin
5. Owner

Each registered account has one primary role.

A user may not independently assign or change their own privileged role.

## 2.3 Role and Permission Matrix

| Operation | Customer | Seller | Admin | Super Admin | Owner |
|---|---|---|---|---|---|
| Browse public products | Yes | Yes | Yes | Yes | Yes |
| Manage own profile | Yes | Yes | Yes | Yes | Yes |
| Manage own cart and checkout | Yes | No | No | No | No |
| Manage own orders | Yes | No | No | No | No |
| Manage own products and inventory | No | Yes | No | No | No |
| Manage own seller orders | No | Yes | No | No | No |
| Manage own deliveries | No | Yes | No | No | No |
| Send permitted customer-seller messages | Yes | Yes | No | No | No |
| Manage marketplace products | No | No | As permitted | Yes | Read-only |
| Moderate products and videos | No | No | As permitted | Yes | Read-only |
| Manage categories | No | No | As permitted | Yes | Read-only |
| Manage customers and sellers | No | No | As permitted | Yes | Read-only |
| Moderate reviews and chat violations | No | No | As permitted | Yes | Read-only |
| Manage appeals and disputes | No | No | As permitted | Yes | Read-only |
| Manage Admin accounts | No | No | No | Yes | Emergency override |
| Manage Admin permissions | No | No | No | Yes | Emergency override |
| Manage Super Admin accounts | No | No | No | No | Yes |
| View privileged audit logs | No | No | As permitted | Yes | Yes |
| Manage system-level settings | No | No | No | As permitted | Yes |
| Manage Owner succession | No | No | No | No | Yes |

The Owner's read-only access applies to ordinary operational records. Governance and emergency override operations are separate protected capabilities.

## 2.4 Authorization Rules

- Customers can manage their own profiles, addresses, carts, checkouts, orders, appeals, and permitted conversations.
- Sellers can manage their own profiles, products, variants, inventory, seller orders, deliveries, and permitted conversations.
- Admins can perform marketplace management operations according to assigned permissions.
- Super Admins have all ordinary Admin permissions.
- Super Admins can create, manage, suspend, and remove Admin accounts.
- Super Admins can assign and revoke Admin permissions.
- Super Admins cannot manage another Super Admin or modify, remove, or replace the Owner.
- Only the Owner can appoint, suspend, restrict, restore, or remove Super Admins.
- The Owner has read-only access to ordinary marketplace operational records.
- The Owner has emergency override authority over Admin accounts and permissions.
- The Owner manages system-level settings, Super Admin accounts, and Owner succession.
- Owner authority remains independent of Super Admin account status.

All authorization must be enforced by the backend. Frontend visibility restrictions are not sufficient security.

---

# PART 3: DATABASE RELATIONSHIP OVERVIEW

## 3.1 Main Entities

The database contains the following main entity groups.

### Account and Governance

1. `users`
2. `roles`
3. `permissions`
4. `role_permissions`
5. `user_permissions`
6. `customer_profiles`
7. `seller_profiles`
8. `admin_profiles`
9. `super_admin_profiles`
10. `owner_profiles`
11. `owner_successors`
12. `owner_recovery_events`

### Address Management

13. `customer_addresses`
14. `seller_addresses`

### Product Management

15. `products`
16. `product_variants`
17. `product_images`
18. `product_videos`
19. `video_moderation_history`
20. `categories`
21. `product_categories`
22. `product_approval_history`

### Cart and Checkout

23. `carts`
24. `cart_items`
25. `checkouts`
26. `checkout_items`

### Order Management

27. `orders`
28. `order_items`
29. `order_delivery_addresses`
30. `order_status_history`

### Inventory

31. `stock_movements`
32. `stock_reservations`

### Payment and Financial Management

33. `payments`
34. `provider_webhook_events`
35. `refunds`
36. `refund_items`
37. `escrow_accounts`
38. `escrow_transactions`
39. `seller_payouts`
40. `payout_adjustments`
41. `payout_items`

### Delivery and Appeals

42. `deliveries`
43. `delivery_items`
44. `delivery_status_history`
45. `delivery_confirmation_otps`
46. `order_appeals`
47. `appeal_evidence`
48. `appeal_status_history`

### Customer-Seller Communication

49. `chat_conversations`
50. `chat_participants`
51. `chat_messages`
52. `chat_violation_events`
53. `chat_policy_warnings`

### Other Marketplace Modules

54. `product_reviews`
55. `seller_verification_records`
56. `audit_logs`
57. `notifications`
58. `verification_codes`
59. `sessions`
60. `system_settings`
61. `system_setting_versions`
62. `refund_delivery_items` (Payment and Financial Management)
63. `appeal_items` (Delivery and Appeals)
64. `system_setting_role_permissions` (Other Marketplace Modules)

## 3.2 Main Database Relationship Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigned_to

    USERS ||--o| CUSTOMER_PROFILES : has
    USERS ||--o| SELLER_PROFILES : has
    USERS ||--o| ADMIN_PROFILES : has
    USERS ||--o| SUPER_ADMIN_PROFILES : has
    USERS ||--o| OWNER_PROFILES : has

    ROLES ||--o{ ROLE_PERMISSIONS : defines
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : assigned
    USERS ||--o{ USER_PERMISSIONS : receives
    PERMISSIONS ||--o{ USER_PERMISSIONS : assigned
    ROLES ||--o{ SYSTEM_SETTING_ROLE_PERMISSIONS : may_edit
    SYSTEM_SETTINGS ||--o{ SYSTEM_SETTING_ROLE_PERMISSIONS : delegates
    USERS ||--o{ SYSTEM_SETTING_ROLE_PERMISSIONS : grants_or_revokes

    CUSTOMER_PROFILES ||--o{ CUSTOMER_ADDRESSES : owns
    SELLER_PROFILES ||--o{ SELLER_ADDRESSES : owns

    SELLER_PROFILES ||--o{ PRODUCTS : manages
    PRODUCTS ||--|{ PRODUCT_VARIANTS : contains
    PRODUCTS ||--o{ PRODUCT_IMAGES : has
    PRODUCTS ||--o{ PRODUCT_VIDEOS : has
    PRODUCT_VIDEOS ||--o{ VIDEO_MODERATION_HISTORY : reviewed

    CATEGORIES ||--o{ CATEGORIES : parent_of
    PRODUCTS ||--o{ PRODUCT_CATEGORIES : assigned
    CATEGORIES ||--o{ PRODUCT_CATEGORIES : contains
    PRODUCTS ||--o{ PRODUCT_APPROVAL_HISTORY : reviewed

    CUSTOMER_PROFILES ||--o{ CARTS : owns
    CARTS ||--o{ CART_ITEMS : contains
    PRODUCT_VARIANTS ||--o{ CART_ITEMS : selected

    CUSTOMER_PROFILES ||--o{ CHECKOUTS : creates
    CHECKOUTS ||--|{ CHECKOUT_ITEMS : contains
    PRODUCT_VARIANTS ||--o{ CHECKOUT_ITEMS : selected
    CHECKOUT_ITEMS ||--o| STOCK_RESERVATIONS : reserved

    CHECKOUTS ||--o{ ORDERS : generates
    CUSTOMER_PROFILES ||--o{ ORDERS : places
    SELLER_PROFILES ||--o{ ORDERS : receives
    ORDERS ||--|{ ORDER_ITEMS : contains
    CHECKOUT_ITEMS ||--o| ORDER_ITEMS : converted_to
    ORDERS ||--o| ORDER_DELIVERY_ADDRESSES : snapshots
    ORDERS ||--o{ ORDER_STATUS_HISTORY : records

    PRODUCT_VARIANTS ||--o{ STOCK_MOVEMENTS : tracks
    PRODUCT_VARIANTS ||--o{ STOCK_RESERVATIONS : reserved
    STOCK_RESERVATIONS ||--o{ STOCK_MOVEMENTS : logs

    CHECKOUTS ||--o{ PAYMENTS : paid_by
    CHECKOUTS ||--o{ REFUNDS : excess_refunded
    PAYMENTS ||--o{ REFUNDS : refunded_by
    ORDERS ||--o{ REFUNDS : refunded
    REFUNDS ||--o{ REFUND_ITEMS : allocates
    ORDER_ITEMS ||--o{ REFUND_ITEMS : refunded
    REFUNDS ||--o{ REFUND_DELIVERY_ITEMS : allocates
    DELIVERIES ||--o{ REFUND_DELIVERY_ITEMS : refunded
    PAYMENTS ||--o{ ESCROW_TRANSACTIONS : funds
    REFUNDS ||--o{ ESCROW_TRANSACTIONS : reverses
    SELLER_PROFILES ||--o{ ESCROW_ACCOUNTS : owns
    SELLER_PROFILES ||--o{ SELLER_PAYOUTS : receives
    SELLER_PAYOUTS ||--o{ PAYOUT_ADJUSTMENTS : adjusted_by
    SELLER_PAYOUTS ||--o{ PAYOUT_ITEMS : includes
    ORDERS ||--o{ PAYOUT_ITEMS : paid_by

    ORDERS ||--o{ DELIVERIES : ships_as
    DELIVERIES ||--|{ DELIVERY_ITEMS : contains
    ORDER_ITEMS ||--o{ DELIVERY_ITEMS : shipped_in
    DELIVERIES ||--o{ DELIVERY_STATUS_HISTORY : records
    DELIVERIES ||--o{ DELIVERY_CONFIRMATION_OTPS : verifies

    ORDERS ||--o{ ORDER_APPEALS : disputed_by
    DELIVERIES ||--o{ ORDER_APPEALS : identifies
    ORDER_APPEALS ||--o{ APPEAL_ITEMS : targets
    ORDER_ITEMS ||--o{ APPEAL_ITEMS : disputed
    ORDER_APPEALS ||--o{ APPEAL_EVIDENCE : contains
    ORDER_APPEALS ||--o{ APPEAL_STATUS_HISTORY : records

    CHAT_CONVERSATIONS ||--o{ CHAT_PARTICIPANTS : includes
    CHAT_CONVERSATIONS ||--o{ CHAT_MESSAGES : contains
    CHAT_MESSAGES ||--o{ CHAT_VIOLATION_EVENTS : monitored
    CHAT_CONVERSATIONS ||--o{ CHAT_POLICY_WARNINGS : generates

    ORDER_ITEMS ||--o| PRODUCT_REVIEWS : reviewed
    CUSTOMER_PROFILES ||--o{ PRODUCT_REVIEWS : writes
    PRODUCTS ||--o{ PRODUCT_REVIEWS : receives

    USERS ||--o{ AUDIT_LOGS : performs
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ VERIFICATION_CODES : verifies
    USERS ||--o{ SESSIONS : owns
    SYSTEM_SETTINGS ||--o{ SYSTEM_SETTING_VERSIONS : versions
    USERS ||--o{ SYSTEM_SETTING_VERSIONS : changes
    SYSTEM_SETTING_VERSIONS ||--o{ CHECKOUTS : appeal_window_snapshot
    SYSTEM_SETTING_VERSIONS ||--o{ ORDER_ITEMS : commission_snapshot
    SYSTEM_SETTING_VERSIONS ||--o{ DELIVERIES : delivery_fee_snapshot
    SYSTEM_SETTING_VERSIONS ||--o{ SELLER_PAYOUTS : payout_mode_snapshot
    SELLER_PROFILES ||--o{ SELLER_VERIFICATION_RECORDS : submits
```

The diagram is a high-level representation. Some rules require additional backend validation, database constraints, and transactional workflows.

## 3.3 Core Transactional ERD

The table specifications and Section 3.2 relationship diagram are authoritative.
A separate core transactional diagram image/source is not present in the
workspace; no additional visual artifact is assumed.

---

# PART 4: USER ACCOUNTS AND ROLE MANAGEMENT

## 4.1 `users`

Stores common account information for all marketplace roles.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| user_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Unique user ID |
| full_name | VARCHAR(150) | NOT NULL | Full name |
| email | VARCHAR(255) | UNIQUE, NULL allowed | Email address |
| phone | VARCHAR(20) | UNIQUE, NULL allowed | Phone number |
| password_hash | VARCHAR(255) | NOT NULL | Secure password hash |
| role_id | BIGINT | FK, NOT NULL | Assigned role |
| account_status | VARCHAR(30) | NOT NULL | Account status |
| email_verified | BOOLEAN | DEFAULT FALSE | Email verification |
| phone_verified | BOOLEAN | DEFAULT FALSE | Phone verification |
| token_version | INTEGER | NOT NULL, DEFAULT 0 | Incremented to revoke every issued access token immediately (suspension, role change, emergency override) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Account statuses:

- active
- pending_verification
- suspended
- restricted
- deactivated

Rules:

- At least one of email or phone must be provided.
- Email and phone must be unique when provided.
- Every user must have one valid role.
- Public registration may create only Customer or Seller accounts.
- Privileged accounts must be created through authorized workflows.
- Passwords must be securely hashed.
- Login identifiers must be normalized before storage and comparison.

## 4.2 `roles`

Stores the five marketplace roles.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| role_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Role ID |
| role_name | VARCHAR(50) | UNIQUE, NOT NULL | Role name |
| description | TEXT | NULL | Role description |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Initial roles:

| role_name |
|---|
| customer |
| seller |
| admin |
| super_admin |
| owner |

Role records should be created through controlled database migrations.

## 4.3 `permissions`

Stores individual permission definitions.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| permission_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Permission ID |
| permission_name | VARCHAR(100) | UNIQUE, NOT NULL | Permission identifier |
| description | TEXT | NULL | Permission description |
| permission_group | VARCHAR(80) | NULL | Permission category |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Example permissions:

- manage_customers
- manage_sellers
- view_products
- manage_products
- approve_products
- manage_product_videos
- moderate_product_videos
- manage_categories
- manage_orders
- manage_inventory
- manage_deliveries
- manage_appeals
- moderate_reviews
- moderate_chat
- view_chat_reports
- manage_payments
- manage_payouts
- view_escrow
- manage_admins
- manage_admin_permissions
- view_audit_logs

The permission catalog must represent approved Admin permissions. Super Admin capabilities and Owner governance authority must remain protected by their separate authorization rules.

## 4.4 `role_permissions`

Connects roles to standard permissions.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| role_id | BIGINT | PK, FK | Role |
| permission_id | BIGINT | PK, FK | Permission |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Assignment time |

Composite primary key: `(role_id, permission_id)`.

## 4.5 `user_permissions`

Stores additional permissions assigned to individual Admin accounts.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| user_permission_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Record ID |
| user_id | BIGINT | FK, NOT NULL | Admin account |
| permission_id | BIGINT | FK, NOT NULL | Permission |
| assigned_by_user_id | BIGINT | FK, NOT NULL | Assigning Super Admin |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Assignment time |
| revoked_at | TIMESTAMPTZ | NULL | Revocation time |

Rules:

- This table is intended for Admin-specific permissions.
- Only an authorized Super Admin may ordinarily assign or revoke Admin permissions.
- The Owner's emergency override uses a separate protected backend workflow.
- Permission assignments must be validated against the target user's role.
- Permission changes must be audited.
- A partial unique index must prevent duplicate active assignments.

## 4.6 Role-Specific Profile Tables

### 4.6.1 `customer_profiles`

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| customer_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Customer ID |
| user_id | BIGINT | FK, UNIQUE, NOT NULL | User account |
| profile_image | TEXT | NULL | Profile image reference |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Customer date of birth will not be collected unless explicitly required by an approved future requirement.

### 4.6.2 `seller_profiles`

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| seller_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Seller ID |
| user_id | BIGINT | FK, UNIQUE, NOT NULL | User account |
| seller_type | VARCHAR(20) | NOT NULL | individual or business |
| shop_name | VARCHAR(150) | NOT NULL | Shop name |
| shop_description | TEXT | NULL | Shop description |
| shop_logo | TEXT | NULL | Shop logo reference |
| verification_status | VARCHAR(30) | NOT NULL | Verification status |
| payout_status | VARCHAR(30) | NOT NULL | Payout eligibility status |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Payout statuses:

- pending_setup
- active
- restricted
- suspended

Payout status must not be treated as proof that a payout has been completed.

### 4.6.3 `admin_profiles`

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| admin_profile_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Profile ID |
| user_id | BIGINT | FK, UNIQUE, NOT NULL | Admin user |
| created_by_user_id | BIGINT | FK, NOT NULL | Creating Super Admin |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

### 4.6.4 `super_admin_profiles`

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| super_admin_profile_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Profile ID |
| user_id | BIGINT | FK, UNIQUE, NOT NULL | Super Admin user |
| appointed_by_user_id | BIGINT | FK, NOT NULL | Appointing Owner |
| appointed_at | TIMESTAMPTZ | NOT NULL | Appointment time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

### 4.6.5 `owner_profiles`

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| owner_profile_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Owner profile ID |
| user_id | BIGINT | FK, UNIQUE, NOT NULL | Owner user |
| appointed_at | TIMESTAMPTZ | NOT NULL | Appointment time |
| ownership_status | VARCHAR(30) | NOT NULL | Ownership status |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Ownership statuses:

- active
- suspended_pending_recovery
- transferred
- inactive

A partial unique index must prevent more than one active Owner. A protected provisioning and recovery process must ensure that the system cannot enter production without an active Owner.

---

# PART 5: CUSTOMER AND SELLER ADDRESSES

## 5.1 `customer_addresses`

Stores multiple customer delivery addresses.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| address_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Address ID |
| customer_id | BIGINT | FK, NOT NULL | Customer |
| address_label | VARCHAR(50) | NULL | Home, work, etc. |
| recipient_name | VARCHAR(150) | NOT NULL | Recipient name |
| recipient_phone | VARCHAR(20) | NOT NULL | Recipient phone |
| region | VARCHAR(100) | NOT NULL | Region |
| city | VARCHAR(100) | NOT NULL | City |
| sub_city_or_zone | VARCHAR(100) | NULL | Sub-city or zone |
| woreda | VARCHAR(100) | NULL | Woreda |
| kebele | VARCHAR(100) | NULL | Kebele |
| street_or_area | VARCHAR(150) | NULL | Street or area |
| house_number | VARCHAR(50) | NULL | House number |
| additional_details | TEXT | NULL | Additional directions |
| is_default | BOOLEAN | DEFAULT FALSE | Default address |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Each customer may have at most one default address.

## 5.2 `seller_addresses`

Stores seller business and pickup addresses.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| seller_address_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Address ID |
| seller_id | BIGINT | FK, NOT NULL | Seller |
| address_label | VARCHAR(50) | NULL | Shop or pickup point |
| region | VARCHAR(100) | NOT NULL | Region |
| city | VARCHAR(100) | NOT NULL | City |
| sub_city_or_zone | VARCHAR(100) | NULL | Sub-city or zone |
| woreda | VARCHAR(100) | NULL | Woreda |
| kebele | VARCHAR(100) | NULL | Kebele |
| street_or_area | VARCHAR(150) | NULL | Street or area |
| additional_details | TEXT | NULL | Additional information |
| is_default | BOOLEAN | DEFAULT FALSE | Default address |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Each seller may have multiple addresses but no more than one default address.

---

# PART 6: PRODUCT AND CATEGORY MANAGEMENT

## 6.1 `products`

Stores product information.

Each product belongs to exactly one seller.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| product_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Product ID |
| seller_id | BIGINT | FK, NOT NULL | Product owner |
| product_name | VARCHAR(200) | NOT NULL | Product name |
| description | TEXT | NULL | Product description |
| product_status | VARCHAR(30) | NOT NULL | Product status |
| delivery_fee_type | VARCHAR(20) | NOT NULL, CHECK (delivery_fee_type IN ('free', 'fixed')) | Listing setting |
| delivery_fee | NUMERIC(12,2) | NOT NULL, CHECK (delivery_fee >= 0) | Configured fixed-fee value; actual charge is stored per shipment |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Product statuses:

- draft
- pending_review
- approved
- rejected
- inactive

Shipping rules:

- Free delivery requires `delivery_fee_type = 'free'` and `delivery_fee = 0`.
- Fixed shipping requires `delivery_fee_type = 'fixed'` and `delivery_fee > 0`.
- Combined field check: `CHECK ((delivery_fee_type = 'free' AND delivery_fee = 0) OR (delivery_fee_type = 'fixed' AND delivery_fee > 0))`.
- The selected shipping fee must be displayed before payment.
- The listing delivery setting must be snapshotted at checkout.
- The actual delivery charge is recorded once per shipment, not once per product line.
- Delivery fee is separate from product variant price.

## 6.2 `product_variants`

Stores product variations.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| variant_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Variant ID |
| product_id | BIGINT | FK, NOT NULL | Parent product |
| sku | VARCHAR(80) | UNIQUE, NOT NULL | System-generated SKU |
| variant_name | VARCHAR(150) | NULL | Variant label |
| size | VARCHAR(50) | NULL | Size |
| color | VARCHAR(50) | NULL | Color |
| price | NUMERIC(12,2) | NOT NULL | Selling price |
| stock_quantity | INTEGER | NOT NULL | Physical stock |
| reserved_quantity | INTEGER | NOT NULL, DEFAULT 0, CHECK (reserved_quantity >= 0 AND reserved_quantity <= stock_quantity) | Units currently reserved by active checkouts |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Rules:

- Price must be greater than zero.
- Stock quantity cannot be negative.
- SKU must be unique.
- Every submitted product must have at least one variant.
- A product without selectable variations must have a default variant.
- `stock_quantity` represents physical on-hand stock.
- Reserved quantities are tracked separately in `reserved_quantity`; available stock = `stock_quantity - reserved_quantity`.

## 6.3 `product_images`

Stores product image references.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| image_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Image ID |
| product_id | BIGINT | FK, NOT NULL | Product |
| image_url | TEXT | NOT NULL | Storage reference |
| is_primary | BOOLEAN | DEFAULT FALSE | Main image |
| display_order | INTEGER | DEFAULT 0 | Display order |
| moderation_status | VARCHAR(20) | NOT NULL | pending, approved, rejected |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Upload time |

Images are stored in external object storage. PostgreSQL stores references and metadata.

Each product may have multiple images and no more than one approved primary image.

## 6.4 `product_videos`

Stores short-form product video references and metadata.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| video_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Video ID |
| product_id | BIGINT | FK, NOT NULL | Related product |
| seller_id | BIGINT | FK, NOT NULL | Uploading seller |
| video_url | TEXT | NOT NULL | Protected storage reference |
| thumbnail_url | TEXT | NULL | Thumbnail reference |
| video_title | VARCHAR(200) | NULL | Video title |
| video_description | TEXT | NULL | Description |
| duration_seconds | INTEGER | NOT NULL | Video duration |
| file_size_bytes | BIGINT | NOT NULL | File size |
| moderation_status | VARCHAR(30) | NOT NULL | Moderation status |
| rejection_reason | TEXT | NULL | Rejection explanation |
| display_order | INTEGER | DEFAULT 0 | Display order |
| uploaded_at | TIMESTAMPTZ | DEFAULT NOW() | Upload time |
| moderated_at | TIMESTAMPTZ | NULL | Moderation time |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Record creation |

Moderation statuses:

- pending
- approved
- rejected
- hidden
- removed

Rules:

- Video duration must be greater than zero.
- File size must be positive.
- Video ownership must match the seller who owns the product.
- Only approved videos may be publicly displayed.
- Upload limits must be validated by the backend.
- Video files must be stored outside PostgreSQL.
- Video moderation decisions must be recorded.

## 6.5 `video_moderation_history`

Records video moderation decisions.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| moderation_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Record ID |
| video_id | BIGINT | FK, NOT NULL | Video |
| reviewed_by_user_id | BIGINT | FK, NOT NULL | Reviewing Admin or Super Admin |
| previous_status | VARCHAR(30) | NULL | Previous status |
| new_status | VARCHAR(30) | NOT NULL | New status |
| moderation_reason | TEXT | NULL | Reason |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Review time |

Every moderation decision must be preserved.

## 6.6 `categories`

Stores product categories and subcategories.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| category_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Category ID |
| category_name | VARCHAR(120) | NOT NULL | Category name |
| parent_category_id | BIGINT | FK, NULL | Parent category |
| description | TEXT | NULL | Description |
| status | VARCHAR(20) | NOT NULL | active or inactive |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

## 6.7 `product_categories`

Connects products to categories.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| product_id | BIGINT | PK, FK | Product |
| category_id | BIGINT | PK, FK | Category |
| is_primary | BOOLEAN | DEFAULT FALSE | Primary category |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Assignment time |

Composite primary key: `(product_id, category_id)`.

A partial unique index must ensure that a product has no more than one primary category.

## 6.8 `product_approval_history`

Stores product approval and rejection decisions.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| approval_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Approval ID |
| product_id | BIGINT | FK, NOT NULL | Product |
| reviewed_by_user_id | BIGINT | FK, NOT NULL | Reviewing Admin |
| decision | VARCHAR(30) | NOT NULL | approved or rejected |
| review_notes | TEXT | NULL | Review feedback |
| reviewed_at | TIMESTAMPTZ | DEFAULT NOW() | Review time |

A product must be approved before public publication.

---

# PART 7: SHOPPING CART

## 7.1 `carts`

Stores customer shopping carts.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| cart_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Cart ID |
| customer_id | BIGINT | FK, NOT NULL | Cart owner |
| status | VARCHAR(20) | NOT NULL | active, converted, abandoned |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

The initial design supports one active cart per customer.

## 7.2 `cart_items`

Stores products selected by customers.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| cart_item_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Cart item ID |
| cart_id | BIGINT | FK, NOT NULL | Cart |
| variant_id | BIGINT | FK, NOT NULL | Selected variant |
| quantity | INTEGER | NOT NULL | Quantity |
| added_at | TIMESTAMPTZ | DEFAULT NOW() | Added time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Rules:

- Quantity must be greater than zero.
- The same variant must not appear twice in one cart.
- Prices must be checked again during checkout.
- Stock must be checked again during checkout.
- A cart may contain products from multiple sellers.
- Multi-seller cart contents must be separated into seller-specific orders during checkout.

Unique constraint: `(cart_id, variant_id)`.

---

# PART 8: MULTI-SELLER CHECKOUT

## 8.1 `checkouts`

Stores a customer's checkout transaction.

One checkout can generate multiple seller-specific orders.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| checkout_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Checkout ID |
| checkout_number | VARCHAR(40) | UNIQUE, NOT NULL | Checkout reference |
| customer_id | BIGINT | FK, NOT NULL | Customer |
| cart_id | BIGINT | FK, NULL | Source cart |
| checkout_status | VARCHAR(30) | NOT NULL | Checkout status |
| subtotal | NUMERIC(12,2) | NOT NULL | Agreed discounted merchandise subtotal |
| delivery_total | NUMERIC(12,2) | NOT NULL | Sum of shipment delivery fees |
| commission_total | NUMERIC(12,2) | NOT NULL | Sum of item-level commission snapshots |
| total_amount | NUMERIC(12,2) | NOT NULL | Total payable amount |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Currency |
| appeal_window_hours | INTEGER | NOT NULL | Appeal-window length snapshotted for this customer order |
| appeal_window_setting_version_id | BIGINT | FK, NOT NULL | Effective setting version snapshotted for this customer order |
| payment_deadline | TIMESTAMPTZ | NOT NULL | Payment deadline |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Checkout statuses:

- pending_payment
- payment_processing
- paid
- partially_processed
- cancelled
- expired
- refunded

Rules:

- A checkout belongs to one customer.
- A checkout may generate multiple orders.
- Each order belongs to one seller.
- Checkout totals must equal the sum of seller orders.
- `checkout.total_amount = checkout.subtotal + checkout.delivery_total`; commission is not an additional customer charge.
- `checkout.subtotal` equals the sum of its agreed discounted merchandise amounts; the discount calculation/allocation policy remains unresolved.
- `checkout.commission_total` equals the sum of seller-order commission totals.
- Payment collection must be associated with the checkout.
- Checkout creation and stock reservation must be transactional.
- Payment deadlines must follow the approved payment policy.

## 8.2 `checkout_items`

Stores the individual products selected during checkout.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| checkout_item_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Checkout item ID |
| checkout_id | BIGINT | FK, NOT NULL | Checkout |
| variant_id | BIGINT | FK, NOT NULL | Product variant |
| seller_id | BIGINT | FK, NOT NULL | Seller |
| product_name | VARCHAR(200) | NOT NULL | Product snapshot |
| variant_details | JSONB | NOT NULL | Variant snapshot |
| sku | VARCHAR(80) | NOT NULL | SKU snapshot |
| quantity | INTEGER | NOT NULL | Quantity |
| unit_price | NUMERIC(12,2) | NOT NULL | Price snapshot |
| product_delivery_fee_type | VARCHAR(20) | NOT NULL | Product's free/fixed delivery setting snapshot |
| product_delivery_fee | NUMERIC(12,2) | NOT NULL | Product's configured fee snapshot, not the charged shipment total |
| delivery_fee_rule_version_id | BIGINT | FK, NOT NULL | Fee-calculation setting version applied at checkout |
| calculated_delivery_fee | NUMERIC(12,2) | NOT NULL | This line's contribution under the applied rule |
| line_subtotal | NUMERIC(12,2) | NOT NULL | Product amount |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Rules:

- Quantity must be positive.
- Unit price must be positive.
- `line_subtotal` must equal `quantity * unit_price`.
- Configured delivery fee must be non-negative and must match the product's listing setting.
- The fee-rule version and calculated line contribution are locked before payment and copied to the order item.
- Shipment fees are totaled separately from product line subtotals.
- Seller ownership must match the selected variant's product.
- Purchase-time values must be preserved.
- Checkout items must be assigned to the correct seller order.

---

# PART 9: ORDERS AND ORDER MANAGEMENT

## 9.1 `orders`

Stores seller-specific orders created from customer checkouts.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| order_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Order ID |
| checkout_id | BIGINT | FK, NOT NULL | Parent checkout |
| order_number | VARCHAR(30) | UNIQUE, NOT NULL | Order reference |
| customer_id | BIGINT | FK, NOT NULL | Customer |
| seller_id | BIGINT | FK, NOT NULL | Responsible seller |
| order_status | VARCHAR(30) | NOT NULL | Order status |
| payment_status | VARCHAR(30) | NOT NULL | Payment status |
| subtotal | NUMERIC(12,2) | NOT NULL | Agreed discounted merchandise subtotal |
| delivery_total | NUMERIC(12,2) | NOT NULL | Delivery total |
| commission_total | NUMERIC(12,2) | NOT NULL | Commission calculated from item snapshots |
| total_amount | NUMERIC(12,2) | NOT NULL | Final amount |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Currency |
| placed_at | TIMESTAMPTZ | DEFAULT NOW() | Order time |
| confirmed_at | TIMESTAMPTZ | NULL | Confirmation time |
| cancelled_at | TIMESTAMPTZ | NULL | Cancellation time |
| cancellation_reason | TEXT | NULL | Cancellation reason |
| delivered_at | TIMESTAMPTZ | NULL | Delivery confirmation time |
| appeal_window_expires_at | TIMESTAMPTZ | NULL | Appeal deadline |
| appeal_status | VARCHAR(30) | NOT NULL | Appeal state |
| payout_eligibility_status | VARCHAR(30) | NOT NULL | Payout eligibility |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Order statuses:

- pending_payment
- confirmed
- processing
- dispatched
- delivered
- cancelled
- disputed
- completed

Payment statuses:

- pending
- successful
- failed
- expired
- partially_refunded
- refunded

Appeal statuses:

- not_eligible
- eligible
- open
- under_review
- resolved
- rejected
- closed

Payout eligibility statuses:

- not_eligible
- held
- eligible
- processing
- paid
- suspended

Rules:

1. Every order belongs to one customer and one seller.
2. Every order belongs to one checkout.
3. Each order contains at least one order item.
4. Orders from one checkout may belong to different sellers.
5. `order.subtotal` equals the sum of its agreed discounted merchandise amounts. `order.total_amount = order.subtotal + order.delivery_total`; commission is accounted for separately and is not added to the customer's amount due.
6. `order.delivery_total` equals the total actual fees on its shipments.
7. `order.commission_total` equals the sum of its order-item commission amounts.
8. Product prices, product delivery settings, shipment charges, and commission values must be preserved as purchase-time snapshots.
9. Payment must be verified before the order is confirmed; all seller orders of a checkout are confirmed in the same transaction as the payment.
10. A seller-specific order may have multiple shipments; each shipment has its own status, tracking, delivery confirmation, and fee calculation.
11. `delivered_at` on the order is an aggregate timestamp set after all its shipments are customer-confirmed.
12. The appeal-window length is snapshotted on the parent checkout from the effective `appeal_window_hours` setting; each shipment's deadline is based on its customer-confirmed delivery time. Under the per-shipment proposal, the seller order's `appeal_window_expires_at` is the latest shipment deadline.
13. Seller payout must not be released while an applicable appeal is open or any applicable shipment appeal window remains active.
14. Payout eligibility must be separate from payment status.
15. Order status changes must be recorded.
16. Financial and order history must not be silently overwritten.

## 9.2 `order_items`

Stores products purchased in an order.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| order_item_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Order item ID |
| order_id | BIGINT | FK, NOT NULL | Order |
| checkout_item_id | BIGINT | FK, NULL | Original checkout item |
| variant_id | BIGINT | FK, NULL | Original variant reference |
| product_name | VARCHAR(200) | NOT NULL | Product snapshot |
| variant_details | JSONB | NOT NULL | Variant snapshot |
| sku | VARCHAR(80) | NOT NULL | SKU snapshot |
| quantity | INTEGER | NOT NULL | Purchased quantity |
| unit_price | NUMERIC(12,2) | NOT NULL | Purchase price |
| product_delivery_fee_type | VARCHAR(20) | NOT NULL | Product listing delivery setting snapshot |
| product_delivery_fee | NUMERIC(12,2) | NOT NULL | Configured listing fee snapshot |
| delivery_fee_rule_version_id | BIGINT | FK, NOT NULL | Fee-calculation setting version applied at checkout |
| calculated_delivery_fee | NUMERIC(12,2) | NOT NULL | This line's calculated shipment-fee contribution |
| line_subtotal | NUMERIC(12,2) | NOT NULL | Product subtotal |
| discounted_merchandise_amount | NUMERIC(12,2) | NOT NULL, CHECK (discounted_merchandise_amount >= 0 AND discounted_merchandise_amount <= line_subtotal) | Discounted merchandise base used for commission |
| commission_rate | NUMERIC(5,4) | NOT NULL, CHECK (commission_rate BETWEEN 0 AND 1) | Rate snapshot effective when the checkout was created |
| commission_setting_version_id | BIGINT | FK, NOT NULL | Commission setting version applied at checkout |
| commission_amount | NUMERIC(12,2) | NOT NULL, CHECK (commission_amount >= 0) | Commission amount snapshot for this line |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Rules:

- Quantity must be greater than zero.
- Unit price must be greater than zero.
- `line_subtotal` must equal `quantity * unit_price`.
- Product delivery-setting snapshots must match the associated checkout item.
- The application must explicitly snapshot the rate effective when the checkout is created and its calculated amount on each order item; do not use a fixed database default.
- Later system-setting changes apply only to new checkouts and must not modify existing order items or historical financial transactions.
- Commission rate must be between 0 and 1.
- The delivery-fee rule version and calculated line contribution are preserved with the order item.
- Commission amount is calculated from `discounted_merchandise_amount`, excluding tax and delivery, using half-away-from-zero rounding to two decimal places.
- Shipment fees are stored on deliveries and must not be duplicated on order items.
- Snapshot information must remain available if the original product or variant changes.
- Each order item must belong to the seller associated with its order.

## 9.3 `order_delivery_addresses`

Stores delivery address snapshots.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| order_delivery_address_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Record ID |
| order_id | BIGINT | FK, UNIQUE, NOT NULL | Order |
| source_address_id | BIGINT | FK, NULL | Original saved address |
| recipient_name | VARCHAR(150) | NOT NULL | Recipient |
| recipient_phone | VARCHAR(20) | NOT NULL | Phone |
| region | VARCHAR(100) | NOT NULL | Region |
| city | VARCHAR(100) | NOT NULL | City |
| sub_city_or_zone | VARCHAR(100) | NULL | Sub-city |
| woreda | VARCHAR(100) | NULL | Woreda |
| kebele | VARCHAR(100) | NULL | Kebele |
| street_or_area | VARCHAR(150) | NULL | Street or area |
| house_number | VARCHAR(50) | NULL | House number |
| additional_details | TEXT | NULL | Directions |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Snapshot time |

Each seller-specific order receives the correct delivery address snapshot.

## 9.4 `order_status_history`

Records order status changes.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| history_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | History ID |
| order_id | BIGINT | FK, NOT NULL | Order |
| old_status | VARCHAR(30) | NULL | Previous status |
| new_status | VARCHAR(30) | NOT NULL | New status |
| changed_by_user_id | BIGINT | FK, NULL | Actor |
| notes | TEXT | NULL | Explanation |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Change time |

---

# PART 10: STOCK AND INVENTORY MANAGEMENT

## 10.1 `stock_movements`

Records changes to product variant stock.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| stock_movement_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Movement ID |
| variant_id | BIGINT | FK, NOT NULL | Product variant |
| checkout_id | BIGINT | FK, NULL | Related checkout |
| order_id | BIGINT | FK, NULL | Related order |
| reservation_id | BIGINT | FK, NULL | Related reservation |
| movement_type | VARCHAR(30) | NOT NULL | Movement type |
| quantity | INTEGER | NOT NULL | Quantity changed |
| reference_note | TEXT | NULL | Explanation |
| created_by_user_id | BIGINT | FK, NULL | Responsible user |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Movement time |

Movement types:

- stock_in
- reserved
- released
- sold
- adjustment
- returned

## 10.2 `stock_reservations`

Tracks reserved stock for checkout items.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| reservation_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Reservation ID |
| checkout_id | BIGINT | FK, NOT NULL | Checkout |
| checkout_item_id | BIGINT | FK, UNIQUE, NOT NULL | Checkout item; one reservation per item |
| order_id | BIGINT | FK, NULL | Generated order |
| variant_id | BIGINT | FK, NOT NULL | Product variant |
| quantity | INTEGER | NOT NULL | Reserved quantity |
| reservation_status | VARCHAR(30) | NOT NULL | Reservation status |
| expires_at | TIMESTAMPTZ | NOT NULL | Expiry time |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| released_at | TIMESTAMPTZ | NULL | Release time |

Reservation statuses:

- active
- consumed
- released
- expired

Rules:

- Physical stock and reserved stock must be tracked separately.
- Available stock equals `stock_quantity - reserved_quantity` on the variant (no aggregate over reservation rows on the hot path).
- Reservation is one guarded atomic statement per variant: `UPDATE product_variants SET reserved_quantity = reserved_quantity + :qty WHERE variant_id = :id AND stock_quantity - reserved_quantity >= :qty`; zero rows updated means unavailable and the whole checkout is rolled back.
- Variants are always reserved in ascending `variant_id` order so concurrent checkouts cannot deadlock.
- A reservation is created when checkout is created, in the same transaction that verifies availability and creates checkout items.
- Each checkout item has one reservation record; reservation creation must be transactionally protected against concurrent checkout requests.
- Unique constraint: `checkout_item_id`.
- Successful payment consumes the appropriate reservation.
- Expired or cancelled checkout releases reservations.
- Reservation expiry matches the checkout payment deadline (default 15 minutes) and is released by a scheduled worker job that scans `expires_at` for active reservations.
- A customer may hold at most 3 unpaid checkouts at once, to prevent stock hoarding.
- Late payment rule: if a verified payment arrives after the reservation expired, the system tries to reserve the stock again; if available the order is confirmed and the payment is flagged `late_payment`; if not, the payment is refunded in full and the customer is notified.
- Concurrent checkouts must not oversell products.
- Reservation operations must be recorded in stock movements.

---

# PART 11: PAYMENT MANAGEMENT

## 11.1 `payments`

Stores payment attempts associated with a checkout.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| payment_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Payment ID |
| checkout_id | BIGINT | FK, NOT NULL | Related checkout |
| customer_id | BIGINT | FK, NOT NULL | Customer |
| payment_method | VARCHAR(30) | NOT NULL | telebirr |
| amount | NUMERIC(12,2) | NOT NULL | Payment amount |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Currency |
| payment_status | VARCHAR(30) | NOT NULL | Payment status |
| merchant_reference | VARCHAR(100) | UNIQUE, NOT NULL | Marketplace reference |
| provider_transaction_id | VARCHAR(150) | NULL | Telebirr transaction ID |
| provider_reference | VARCHAR(150) | NULL | Provider reference |
| provider_response | JSONB | NULL | Sanitized provider response |
| idempotency_key | VARCHAR(150) | UNIQUE, NOT NULL | Duplicate prevention |
| failure_reason | TEXT | NULL | Failure explanation |
| late_payment | BOOLEAN | NOT NULL, DEFAULT FALSE | Payment verified after the checkout reservation expired |
| reconciled_at | TIMESTAMPTZ | NULL | Last successful reconciliation with the provider |
| initiated_at | TIMESTAMPTZ | DEFAULT NOW() | Initiation time |
| confirmed_at | TIMESTAMPTZ | NULL | Confirmation time |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Payment statuses:

- initiated
- pending
- successful
- failed
- expired
- refunded
- partially_refunded

Rules:

1. Telebirr is the initial payment method.
2. Payment is collected for the customer checkout.
3. Payment confirmation must use the provider-supported verification process.
4. Customer screenshots or redirects are not sufficient proof of payment.
5. Duplicate provider notifications must be handled idempotently.
6. Provider transaction references must be unique where supplied.
7. A verified payment below the original checkout amount does not settle it. A payment above that amount preserves both original records and records the excess separately for a customer-requested, Admin-reviewed refund.
8. Payment records must be preserved for auditing.
9. Provider credentials must not be stored in plaintext.
10. Successful payment does not mean seller payout is completed.
11. `provider_transaction_id` must be unique when present (partial unique index).
12. Payment confirmation, creation/confirmation of every seller order of the checkout, consumption of reservations and the escrow ledger journal for the payment happen in one database transaction, so a checkout is never left half-paid.
13. A scheduled reconciliation job queries the provider for payments still `initiated` or `pending` after 5 minutes and settles or expires them.
14. Every provider callback is stored raw (see 11.5) before it is processed; only the server-side provider verification result may mark a payment `successful`.
15. Payment status values are protected by a CHECK constraint.

## 11.2 `refunds`

Stores provider refund attempts associated with an original checkout payment. Order-related refunds identify their order-item or shipment allocations; excess-payment refunds are checkout-level.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| refund_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Refund ID |
| checkout_id | BIGINT | FK, NOT NULL | Checkout that was paid |
| order_id | BIGINT | FK, NULL | Seller-specific order; NULL for checkout-level excess refunds |
| payment_id | BIGINT | FK, NOT NULL | Original checkout payment |
| refund_scope | VARCHAR(30) | NOT NULL | Item, shipment-fee, order-cancellation, or checkout-overpayment refund |
| refund_reference | VARCHAR(100) | UNIQUE, NOT NULL | Marketplace refund reference |
| refund_amount | NUMERIC(12,2) | NOT NULL, CHECK (refund_amount > 0) | Total amount requested for this refund |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Refund currency |
| refund_status | VARCHAR(30) | NOT NULL | Refund status |
| provider_refund_id | VARCHAR(150) | NULL | Provider refund reference |
| idempotency_key | VARCHAR(150) | UNIQUE, NOT NULL | Duplicate prevention |
| reason | TEXT | NOT NULL | Refund reason |
| requested_by_user_id | BIGINT | FK, NULL | Customer or authorized user requesting the refund |
| initiated_by_user_id | BIGINT | FK, NULL | Authorized initiator |
| reviewed_by_user_id | BIGINT | FK, NULL | Admin who reviewed the request |
| reviewed_at | TIMESTAMPTZ | NULL | Review time |
| review_notes | TEXT | NULL | Review decision details |
| failure_reason | TEXT | NULL | Failure explanation |
| requested_at | TIMESTAMPTZ | DEFAULT NOW() | Request time |
| processed_at | TIMESTAMPTZ | NULL | Completion time |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Refund statuses:

- pending
- processing
- succeeded
- failed
- cancelled

Rules:

- Each refund references the original checkout payment and checkout. `order_id` is NULL only for checkout-level refunds such as overpayment.
- Item and shipment-fee allocations identify the affected order items or deliveries. Overpayment refunds have no item or shipment-fee allocation.
- An overpayment refund requires a customer request and Admin review; the original checkout and payment amounts remain unchanged.
- Refund item and shipment-fee allocations, when present, must reconcile to `refund_amount`.
- Refund requests and provider callbacks must be idempotent.
- Refund records must preserve provider references and failure details.
- A refund must not exceed the remaining refundable amount for its order items; enforce this transactionally.
- Excess refunds must not exceed the verified payment amount above the original checkout amount, less prior excess refunds.

## 11.3 `refund_items`

Allocates each refund to one or more order items.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| refund_item_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Refund allocation ID |
| refund_id | BIGINT | FK, NOT NULL | Parent refund |
| order_item_id | BIGINT | FK, NOT NULL | Refunded order item |
| refunded_quantity | INTEGER | NOT NULL, DEFAULT 0, CHECK (refunded_quantity >= 0) | Refunded units; zero for an amount-only adjustment |
| refunded_merchandise_amount | NUMERIC(12,2) | NOT NULL, DEFAULT 0, CHECK (refunded_merchandise_amount >= 0) | Refunded discounted merchandise portion |
| commission_reversed_amount | NUMERIC(12,2) | NOT NULL, DEFAULT 0, CHECK (commission_reversed_amount >= 0) | Commission reversal for this allocation |
| refund_amount | NUMERIC(12,2) | NOT NULL, CHECK (refund_amount > 0) | Amount allocated to this item |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Rules:

- `refund_amount` must be greater than zero and `refunded_quantity` must be non-negative.
- Unique constraint: `(refund_id, order_item_id)`; a refund has at most one allocation row per order item.
- Each allocation's order item must belong to the same order as its parent refund.
- The sum of pending, processing, and successful allocations for an order item must not exceed its refundable balance.
- Total refunded quantity for an order item must not exceed the purchased quantity.
- Commission reversal is proportional to the refunded discounted merchandise amount and must never exceed the original order-item commission.
- Repeated refund allocations for an item must be retained as separate records; do not overwrite refund history.

## 11.4 `refund_delivery_items`

Allocates a refund to one or more shipment delivery fees.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| refund_delivery_item_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Allocation ID |
| refund_id | BIGINT | FK, NOT NULL | Parent refund |
| delivery_id | BIGINT | FK, NOT NULL | Affected shipment |
| refund_amount | NUMERIC(12,2) | NOT NULL, CHECK (refund_amount > 0) | Delivery-fee amount refunded |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Allocation time |

Rules:

- Unique constraint: `(refund_id, delivery_id)`.
- Each shipment allocation must belong to the same seller order as the refund when `order_id` is set.
- A shipment delivery fee may be refunded only when no item in that shipment has been delivered.
- The sum of shipment and item allocations must reconcile to the refund amount; overpayment refunds instead reconcile against the verified excess payment.

## 11.5 `provider_webhook_events`

Stores every provider callback exactly as received so retries are deduplicated and evidence is preserved.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| event_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Event ID |
| provider | VARCHAR(30) | NOT NULL | Provider name (telebirr) |
| provider_event_id | VARCHAR(150) | NOT NULL | Provider's event or transaction reference |
| signature_valid | BOOLEAN | NOT NULL | Result of signature verification |
| payload | JSONB | NOT NULL | Raw sanitized callback |
| received_at | TIMESTAMPTZ | DEFAULT NOW() | Receipt time |
| processed_at | TIMESTAMPTZ | NULL | Processing time |

Rules:

- Unique constraint: `(provider, provider_event_id)`; a repeated callback is a no-op.
- A callback with an invalid signature is stored but never processed.

---

# PART 12: ESCROW MANAGEMENT

## 12.1 `escrow_accounts`

Stores account identities for seller-related and platform escrow ledger postings.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| escrow_account_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Account ID |
| account_type | VARCHAR(30) | NOT NULL, CHECK (account_type IN ('SELLER','PROVIDER_CLEARING','PLATFORM_COMMISSION','DELIVERY_PAYABLE','CUSTOMER_REFUND_PAYABLE')) | Seller account or platform account |
| seller_id | BIGINT | FK, NULL, UNIQUE per currency | Seller (required for SELLER accounts, NULL for platform accounts) |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Currency |
| account_status | VARCHAR(30) | NOT NULL | Account status |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Rules:

- Do not store mutable balance columns or cached balance summaries on
  `escrow_accounts`. Account and balance-bucket balances are derived from the
  immutable `escrow_transactions` entries.
- The ledger is the financial source of truth. Balance reads must aggregate
  posted entries according to the applicable account/bucket debit-credit
  convention; the convention and transaction-type posting rules must be
  documented before financial workflows are implemented.
- Platform accounts (`PROVIDER_CLEARING`, `PLATFORM_COMMISSION`, `DELIVERY_PAYABLE`, `CUSTOMER_REFUND_PAYABLE`) exist so every payment, commission, delivery fee, excess-payment liability, refund and payout has both sides recorded.
- Payout eligibility and available amounts must be calculated from ledger
  entries and the approved payout eligibility rules. Do not use a mutable
  `balance` field as the source of truth.

## 12.2 `escrow_transactions`

Records financial movements in escrow.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| escrow_transaction_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Transaction ID |
| escrow_account_id | BIGINT | FK, NOT NULL | Escrow account |
| payment_id | BIGINT | FK, NULL | Source payment |
| checkout_id | BIGINT | FK, NULL | Related customer checkout |
| order_id | BIGINT | FK, NULL | Related order |
| seller_payout_id | BIGINT | FK, NULL | Related payout |
| refund_id | BIGINT | FK, NULL | Related refund |
| transaction_type | VARCHAR(40) | NOT NULL | Transaction type |
| journal_reference | VARCHAR(120) | NOT NULL | Groups all balanced entries of one financial event |
| direction | CHAR(1) | NOT NULL, CHECK (direction IN ('D','C')) | Debit or credit |
| balance_bucket | VARCHAR(30) | NOT NULL | held, eligible, paid, provider_clearing, platform_commission, delivery_payable or customer_refund_payable |
| amount | NUMERIC(12,2) | NOT NULL, CHECK (amount > 0) | Amount |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Currency |
| reference_number | VARCHAR(120) | UNIQUE, NOT NULL | Reference |
| transaction_status | VARCHAR(30) | NOT NULL | Status |
| description | TEXT | NULL | Description |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Transaction time |

Transaction types:

- funds_received
- funds_held
- funds_released
- funds_adjusted
- funds_refunded
- overpayment_received
- overpayment_refunded
- payout_reserved
- payout_completed
- payout_reversed

Rules:

- Financial transactions must be immutable: UPDATE, DELETE and TRUNCATE are blocked by triggers and revoked from the application role.
- Double-entry rule: all entries sharing a `journal_reference` must have debits equal to credits, enforced by a deferred constraint trigger at COMMIT, with at least two entries per journal.
- Postings are retry-safe: `reference_number` is derived from the business event (for example `payment:<id>`, `release:<order_id>`, `payout:<payout_id>`, `refund:<refund_id>`) and is unique.
- Money flow: payment received (debit provider clearing; credit seller held, platform commission, delivery payable, and any customer-refund payable excess); release after the applicable appeal windows (debit held; credit eligible); payout (debit eligible; credit provider clearing); refund (debit held and commission reversal or customer-refund payable; credit provider clearing).
- A nightly reconciliation job derives account and bucket balances from
  `escrow_transactions` and verifies journal balance and posting integrity.
- Corrections must use compensating transactions.
- Escrow transactions must have valid references.
- Transactions must be processed atomically.
- Open appeals must prevent release of the disputed amount.
- Partial disputes must hold only the applicable amount when the business rules permit it.

---

# PART 13: SELLER PAYOUT MANAGEMENT

## 13.1 `seller_payouts`

Stores seller payout requests and processing records.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| payout_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Payout ID |
| seller_id | BIGINT | FK, NOT NULL | Seller |
| escrow_account_id | BIGINT | FK, NOT NULL | Escrow account |
| payout_reference | VARCHAR(120) | UNIQUE, NOT NULL | Payout reference |
| amount | NUMERIC(12,2) | NOT NULL | Payout amount |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Currency |
| payout_mode | VARCHAR(20) | NOT NULL | Manual or automatic mode snapshot |
| payout_mode_setting_version_id | BIGINT | FK, NOT NULL | Active payout-mode setting version |
| payout_method | VARCHAR(40) | NOT NULL | Payout method |
| payout_status | VARCHAR(30) | NOT NULL | Payout status |
| idempotency_key | VARCHAR(150) | UNIQUE, NOT NULL | Duplicate payout prevention |
| provider_reference | VARCHAR(150) | NULL | External reference |
| initiated_by_user_id | BIGINT | FK, NULL | Admin initiator for manual payout; NULL for system initiation |
| verified_by_user_id | BIGINT | FK, NULL | Verifier for manual payout |
| verified_at | TIMESTAMPTZ | NULL | Time payout completion was verified |
| failure_reason | TEXT | NULL | Failure reason |
| requested_at | TIMESTAMPTZ | DEFAULT NOW() | Request time |
| processed_at | TIMESTAMPTZ | NULL | Processing time |
| completed_at | TIMESTAMPTZ | NULL | Completion time |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Payout statuses:

- pending
- under_review
- approved
- processing
- paid
- failed
- rejected
- reversed

Rules:

- Payout amount must be positive.
- Seller payout must be supported by eligible escrow funds.
- Payout amount equals the sum of its `payout_items` (13.3).
- The Owner configures the active payout mode. The selected mode and setting version are snapshotted on each payout and do not change historical payouts.
- Manual payout: an Admin reviews eligible balances, initiates the transfer, records the payment reference, and marks the payout paid only after verification.
- Automatic payout: available only after a supported provider integration reliably checks eligibility, prevents duplicate payouts, reconciles confirmations, and records the transactions in the ledger.
- Open appeals must block release of affected funds.
- Payout requests must be auditable.
    - A payout is marked `paid` only after verification; paid payouts must not be silently edited.
- Failed payouts must preserve their failure information.
- Seller payout status must be visible to the relevant seller.

## 13.2 `payout_adjustments`

Stores adjustments to seller payout balances.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| adjustment_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Adjustment ID |
| payout_id | BIGINT | FK, NULL | Related payout |
| seller_id | BIGINT | FK, NOT NULL | Seller |
| order_id | BIGINT | FK, NULL | Related order |
| adjustment_type | VARCHAR(40) | NOT NULL | Adjustment type |
| amount | NUMERIC(12,2) | NOT NULL | Adjustment amount |
| reason | TEXT | NOT NULL | Explanation |
| created_by_user_id | BIGINT | FK, NOT NULL | Responsible Admin |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Adjustments must be audited and must not silently rewrite previous financial transactions.

## 13.3 `payout_items`

Links each payout to the orders it pays, so one order can never be paid twice.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| payout_item_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Item ID |
| payout_id | BIGINT | FK, NOT NULL | Payout |
| order_id | BIGINT | FK, NOT NULL | Paid order |
| amount | NUMERIC(12,2) | NOT NULL, CHECK (amount > 0) | Amount paid for this order |
| item_status | VARCHAR(20) | NOT NULL, DEFAULT 'active', CHECK (item_status IN ('active','reversed')) | Status |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Rules:

- Partial unique index on `order_id` where `item_status = 'active'`: an order can have only one active payout.
- `orders.payout_eligibility_status` is a projection of the ledger and is changed only in the same transaction as the journal that changes it.

---

# PART 14: DELIVERY MANAGEMENT

## 14.1 `deliveries`

Stores shipment information and the actual delivery charge for each shipment.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| delivery_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Delivery ID |
| order_id | BIGINT | FK, NOT NULL | Related seller-specific order |
| seller_id | BIGINT | FK, NOT NULL | Responsible seller |
| delivery_fee_type | VARCHAR(20) | NOT NULL, CHECK (delivery_fee_type IN ('free', 'fixed')) | Shipment fee type |
| delivery_fee | NUMERIC(12,2) | NOT NULL, CHECK (delivery_fee >= 0) | Actual charge for this shipment |
| delivery_fee_rule_version_id | BIGINT | FK, NOT NULL | Fee-calculation setting version applied to the shipment |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Shipment fee currency |
| delivery_model | VARCHAR(40) | NOT NULL | Delivery model |
| delivery_method | VARCHAR(40) | NULL | Delivery method |
| courier_provider_id | BIGINT | FK, NULL | Courier provider |
| transport_provider | VARCHAR(150) | NULL | Transport provider |
| tracking_reference | VARCHAR(150) | NULL | Tracking reference |
| delivery_status | VARCHAR(30) | NOT NULL | Delivery status |
| dispatched_at | TIMESTAMPTZ | NULL | Dispatch time |
| delivered_at | TIMESTAMPTZ | NULL | Delivery time |
| delivery_confirmation_method | VARCHAR(20) | NULL | Customer OTP or in-app confirmation |
| delivery_confirmed_by_user_id | BIGINT | FK, NULL | Customer who confirmed receipt |
| appeal_window_expires_at | TIMESTAMPTZ | NULL | Shipment-specific deadline, based on the order's snapshotted appeal window |
| delivery_notes | TEXT | NULL | Additional information |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Delivery models:

- seller_managed
- platform_coordinated
- partner_courier

Delivery methods may include:

- direct_delivery
- transport_service
- courier_delivery

Delivery statuses:

- preparing
- awaiting_pickup
- picked_up
- dispatched
- in_transit
- delivered
- failed
- returned
- cancelled

Rules:

- One shipment belongs to one seller-specific order; a seller-specific order may have multiple shipments.
- A shipment contains order items through `delivery_items`.
- Store one shipment-level delivery fee, calculated by summing the delivery
  fees for its items; free-delivery items contribute zero.
- Free shipment delivery requires `delivery_fee_type = 'free'` and `delivery_fee = 0`; fixed shipment delivery requires `delivery_fee_type = 'fixed'` and `delivery_fee > 0`.
- Combined field check: `CHECK ((delivery_fee_type = 'free' AND delivery_fee = 0) OR (delivery_fee_type = 'fixed' AND delivery_fee > 0))`.
- The order's `delivery_total` equals the sum of its shipment fees; the checkout's `delivery_total` equals the sum of its seller orders' shipment fees.
- The actual shipment fee, shipment contents, and applied fee-rule version must be established before payment and preserved as snapshots. Do not silently change a paid shipment; an unfulfillable agreed order follows cancellation/refund workflow.
- Only authorized parties may manage delivery information.
- Seller-managed delivery is controlled by the responsible seller.
- Platform-coordinated delivery is controlled by authorized platform personnel.
- Partner-courier delivery must reference the assigned courier provider.
- Delivery status changes must be recorded.
- Delivery model, product listing delivery setting, and actual shipment fee are separate concepts.
- Owner-approved initial shipment fee rule: sum the delivery fee of all items
  in the shipment; free-delivery items contribute zero. The Owner can change
  the versioned rule, including shipment-, item-, or quantity-based modes. The
  exact formulas for alternate modes remain unresolved.

## 14.2 `delivery_items`

Maps quantities of order items to shipments.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| delivery_item_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Shipment item ID |
| delivery_id | BIGINT | FK, NOT NULL | Shipment |
| order_item_id | BIGINT | FK, NOT NULL | Shipped order item |
| quantity | INTEGER | NOT NULL, CHECK (quantity > 0) | Quantity assigned to this shipment |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Assignment time |

Constraints and rules:

- Unique constraint: `(delivery_id, order_item_id)`.
- Quantity must be greater than zero.
- The order item and shipment must belong to the same seller order.
- The total quantity assigned across shipments must not exceed the order item's purchased quantity; enforce transactionally.

## 14.3 `courier_providers`

Stores approved delivery partner information.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| courier_provider_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Provider ID |
| provider_name | VARCHAR(150) | UNIQUE, NOT NULL | Courier name |
| contact_phone | VARCHAR(20) | NULL | Contact phone |
| contact_email | VARCHAR(255) | NULL | Contact email |
| provider_status | VARCHAR(30) | NOT NULL | Provider status |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Provider statuses:

- active
- inactive
- suspended

## 14.4 `delivery_status_history`

Records delivery status changes.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| delivery_history_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | History ID |
| delivery_id | BIGINT | FK, NOT NULL | Delivery |
| previous_status | VARCHAR(30) | NULL | Previous status |
| new_status | VARCHAR(30) | NOT NULL | New status |
| changed_by_user_id | BIGINT | FK, NULL | Actor |
| notes | TEXT | NULL | Explanation |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Change time |

## 14.5 `delivery_confirmation_otps`

Stores hashed OTP information for customer delivery confirmation.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| otp_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | OTP ID |
| delivery_id | BIGINT | FK, NOT NULL | Delivery |
| customer_id | BIGINT | FK, NOT NULL | Customer |
| phone_number | VARCHAR(20) | NOT NULL | Recipient phone |
| otp_hash | VARCHAR(255) | NOT NULL | Hashed OTP |
| expires_at | TIMESTAMPTZ | NOT NULL | Expiry time |
| attempt_count | INTEGER | DEFAULT 0 | Attempts |
| max_attempts | INTEGER | DEFAULT 5 | Maximum attempts |
| verified_at | TIMESTAMPTZ | NULL | Verification time |
| used_at | TIMESTAMPTZ | NULL | Use time |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Rules:

- OTPs must be securely hashed.
- OTPs must expire.
- Verification attempts must be limited.
- Used OTPs cannot be reused.
- OTP verification must match the correct customer and delivery.
- Delivery confirmation must be recorded transactionally.
- The OTP is generated for the customer and shown only to the customer; delivery is confirmed only when the customer confirms receipt through OTP or in-app confirmation. A seller or courier cannot confirm delivery on the customer's behalf.
- `delivered_at` is set only by that manual customer confirmation. There is no automatic delivery confirmation after a fixed period.
- Each shipment's appeal clock starts at its `delivered_at` and uses the order's snapshotted appeal-window length (approved 2026-12-21); the aggregate payout gate opens only when every shipment's window has elapsed with no open appeal.

---

# PART 15: CUSTOMER APPEALS AND DISPUTES

## 15.1 `order_appeals`

Stores customer appeals related to orders and delivery.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| appeal_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Appeal ID |
| order_id | BIGINT | FK, NOT NULL | Related order |
| delivery_id | BIGINT | FK, NULL | Related shipment, when the appeal concerns a shipment |
| customer_id | BIGINT | FK, NOT NULL | Appealing customer |
| seller_id | BIGINT | FK, NOT NULL | Related seller |
| appeal_number | VARCHAR(40) | UNIQUE, NOT NULL | Appeal reference |
| appeal_reason | VARCHAR(80) | NOT NULL | Appeal category |
| appeal_description | TEXT | NOT NULL | Customer explanation |
| appeal_status | VARCHAR(30) | NOT NULL | Appeal status |
| disputed_amount | NUMERIC(12,2) | NOT NULL | Disputed amount |
| resolution_type | VARCHAR(40) | NULL | Resolution type |
| resolution_notes | TEXT | NULL | Resolution details |
| reviewed_by_user_id | BIGINT | FK, NULL | Reviewing Admin |
| submitted_at | TIMESTAMPTZ | DEFAULT NOW() | Submission time |
| resolved_at | TIMESTAMPTZ | NULL | Resolution time |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Appeal reasons may include:

- item_not_received
- item_damaged
- wrong_item
- incomplete_order
- delivery_problem
- other

Appeal statuses:

- submitted
- under_review
- awaiting_information
- resolved
- rejected
- closed

Resolution types:

- refund
- partial_refund
- replacement
- release_to_seller
- rejected

Rules:

- The appeal must belong to the customer who placed the order.
- The appeal must reference the correct seller.
- Each appeal must identify the relevant shipment, order item(s), or both. Item-specific targets are stored in `appeal_items`.
- The appeal must follow the approved submission window.
- Disputed funds must be held according to the approved financial policy.
- Appeal decisions must be recorded.
- Appeal resolution must trigger the appropriate escrow and payout updates.
- Existing proposal: only one open appeal per seller-specific order, enforced by a partial unique index on `order_id` where `appeal_status IN ('submitted','under_review','awaiting_information')`. Confirm whether separate open appeals per shipment are required.
- `disputed_amount` must be zero or greater and cannot exceed the order total.
- Only authorized personnel may resolve an appeal.

## 15.2 `appeal_items`

Associates an appeal with each affected order item.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| appeal_item_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Association ID |
| appeal_id | BIGINT | FK, NOT NULL | Related appeal |
| order_item_id | BIGINT | FK, NOT NULL | Affected order item |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Association time |

Rules:

- Unique constraint: `(appeal_id, order_item_id)`.
- Each item must belong to the appeal's seller-specific order; if a shipment is also identified, the item must be assigned to that shipment.
- An appeal must identify at least one shipment or one order item. Enforce the cross-table requirement transactionally.

## 15.3 `appeal_evidence`

Stores evidence references submitted for appeals.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| evidence_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Evidence ID |
| appeal_id | BIGINT | FK, NOT NULL | Related appeal |
| submitted_by_user_id | BIGINT | FK, NOT NULL | Submitter |
| evidence_type | VARCHAR(40) | NOT NULL | Image, video, document, or text |
| evidence_reference | TEXT | NULL | Protected storage reference |
| evidence_description | TEXT | NULL | Explanation |
| submitted_at | TIMESTAMPTZ | DEFAULT NOW() | Submission time |

Rules:

- Evidence files must be stored in protected object storage.
- Evidence access must be restricted to authorized parties.
- Evidence references must not expose private files publicly.
- Evidence records must not be silently deleted during an active dispute.

## 15.4 `appeal_status_history`

Records appeal status changes.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| appeal_history_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | History ID |
| appeal_id | BIGINT | FK, NOT NULL | Appeal |
| previous_status | VARCHAR(30) | NULL | Previous status |
| new_status | VARCHAR(30) | NOT NULL | New status |
| changed_by_user_id | BIGINT | FK, NULL | Actor |
| notes | TEXT | NULL | Explanation |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Change time |

All appeal status transitions must be preserved.

---

# PART 16: CUSTOMER-SELLER CHAT AND MODERATION

## 16.1 `chat_conversations`

Stores conversations between customers and sellers.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| conversation_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Conversation ID |
| customer_id | BIGINT | FK, NOT NULL | Customer |
| seller_id | BIGINT | FK, NOT NULL | Seller |
| product_id | BIGINT | FK, NULL | Related product |
| order_id | BIGINT | FK, NULL | Related order |
| conversation_status | VARCHAR(30) | NOT NULL | Conversation status |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Conversation statuses:

- active
- restricted
- closed
- archived

Rules:

- A conversation must identify its customer and seller.
- Only authorized participants may access its messages.
- A conversation may be linked to a product or order.
- Access must be checked by the backend.

## 16.2 `chat_participants`

Stores conversation participants.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| participant_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Participant ID |
| conversation_id | BIGINT | FK, NOT NULL | Conversation |
| user_id | BIGINT | FK, NOT NULL | Participant |
| participant_role | VARCHAR(30) | NOT NULL | customer or seller |
| joined_at | TIMESTAMPTZ | DEFAULT NOW() | Join time |
| last_read_at | TIMESTAMPTZ | NULL | Last read time |
| participant_status | VARCHAR(30) | NOT NULL | Participation status |

Unique constraint: `(conversation_id, user_id)`.

The backend must verify that each participant matches the customer or seller associated with the conversation.

## 16.3 `chat_messages`

Stores customer-seller messages.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| message_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Message ID |
| conversation_id | BIGINT | FK, NOT NULL | Conversation |
| sender_user_id | BIGINT | FK, NOT NULL | Sender |
| message_type | VARCHAR(30) | NOT NULL | Message type |
| message_text | TEXT | NULL | Message text |
| attachment_reference | TEXT | NULL | Protected attachment reference |
| moderation_status | VARCHAR(30) | NOT NULL | Moderation status |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Message time |
| edited_at | TIMESTAMPTZ | NULL | Edit time |
| deleted_at | TIMESTAMPTZ | NULL | Soft deletion time |

Message types:

- text
- image
- document
- system

Moderation statuses:

- pending
- approved
- flagged
- hidden
- removed

Rules:

- Messages must belong to valid conversations.
- The sender must be an authorized participant.
- Attachment references must be protected.
- Moderation events must be preserved.
- Message deletion should use controlled soft deletion where historical evidence is required.
- Message editing must not erase moderation history.

## 16.4 `chat_violation_events`

Records chat policy violations.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| violation_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Violation ID |
| conversation_id | BIGINT | FK, NOT NULL | Conversation |
| message_id | BIGINT | FK, NULL | Related message |
| reported_user_id | BIGINT | FK, NOT NULL | Reported user |
| detected_by_user_id | BIGINT | FK, NULL | Moderator or system |
| violation_type | VARCHAR(80) | NOT NULL | Violation category |
| severity | VARCHAR(20) | NOT NULL | Severity |
| violation_status | VARCHAR(30) | NOT NULL | Status |
| moderation_notes | TEXT | NULL | Notes |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Event time |
| resolved_at | TIMESTAMPTZ | NULL | Resolution time |

## 16.5 `chat_policy_warnings`

Stores policy warnings issued to users.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| warning_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Warning ID |
| user_id | BIGINT | FK, NOT NULL | Warned user |
| conversation_id | BIGINT | FK, NULL | Related conversation |
| violation_id | BIGINT | FK, NULL | Related violation |
| warning_level | VARCHAR(30) | NOT NULL | Warning level |
| warning_message | TEXT | NOT NULL | Warning content |
| issued_by_user_id | BIGINT | FK, NULL | Issuing moderator |
| acknowledged_at | TIMESTAMPTZ | NULL | Acknowledgement |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Issue time |

Rules:

- Chat moderation must follow the approved marketplace policy.
- Warning history must be preserved.
- Only authorized moderators may issue administrative warnings.
- Automated detection must not be treated as a final administrative decision unless the approved requirements explicitly authorize it.
- Moderation actions must be audited.

---

# PART 17: PRODUCT REVIEWS AND RATINGS

## 17.1 `product_reviews`

Stores reviews submitted by eligible customers.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| review_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Review ID |
| product_id | BIGINT | FK, NOT NULL | Reviewed product |
| order_item_id | BIGINT | FK, UNIQUE, NOT NULL | Purchased order item |
| customer_id | BIGINT | FK, NOT NULL | Reviewer |
| rating | SMALLINT | NOT NULL | Rating from 1 to 5 |
| review_text | TEXT | NULL | Review text |
| review_status | VARCHAR(20) | NOT NULL | Review status |
| moderated_by_user_id | BIGINT | FK, NULL | Moderator |
| moderated_at | TIMESTAMPTZ | NULL | Moderation time |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Review time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Review statuses:

- pending
- approved
- rejected
- hidden

Rules:

- Rating must be between 1 and 5.
- Only eligible purchasers may submit reviews.
- A customer may submit one review per order item.
- Backend must verify order ownership and delivery eligibility.
- Authorized Admins may moderate reviews.
- Super Admins have marketplace review oversight.
- Owner access is read-only.

---

# PART 18: SELLER VERIFICATION

## 18.1 `seller_verification_records`

Stores seller verification history and document references.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| verification_record_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Record ID |
| seller_id | BIGINT | FK, NOT NULL | Seller |
| document_type | VARCHAR(80) | NOT NULL | Document type |
| document_reference | TEXT | NOT NULL | Protected file reference |
| verification_status | VARCHAR(30) | NOT NULL | Verification status |
| reviewed_by_user_id | BIGINT | FK, NULL | Reviewing Admin |
| review_notes | TEXT | NULL | Review comments |
| submitted_at | TIMESTAMPTZ | DEFAULT NOW() | Submission time |
| reviewed_at | TIMESTAMPTZ | NULL | Review time |

Rules:

- Verification documents must be stored securely.
- PostgreSQL stores protected references rather than public document URLs.
- Only authorized personnel may access verification records.
- Verification decisions must be recorded.
- Seller verification status must remain consistent with seller profile status.

---

# PART 19: ADMINISTRATIVE SECURITY AND NOTIFICATIONS

## 19.1 `audit_logs`

Records important administrative, financial, and security activities.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| audit_log_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Log ID |
| actor_user_id | BIGINT | FK, NULL | Actor |
| action | VARCHAR(150) | NOT NULL | Action identifier |
| target_user_id | BIGINT | FK, NULL | Affected user |
| entity_type | VARCHAR(80) | NULL | Record type |
| entity_id | BIGINT | NULL | Record ID |
| details | JSONB | NULL | Non-sensitive details |
| ip_address | INET | NULL | Request IP |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Action time |

Audited activities include:

- Admin account creation and modification.
- Admin permission assignment and revocation.
- Owner emergency override.
- Super Admin appointment and removal.
- Product and video moderation.
- Chat moderation and warnings.
- Appeal decisions.
- Payment verification.
- Escrow transactions.
- Payout requests and completion.
- Delivery status changes.
- Owner recovery and succession.

Audit logs must be protected against unauthorized modification and deletion.

Sensitive credentials, passwords, plaintext verification codes, and payment secrets must never be logged.

## 19.2 `notifications`

Stores marketplace notifications.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| notification_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Notification ID |
| user_id | BIGINT | FK, NOT NULL | Recipient |
| notification_type | VARCHAR(80) | NOT NULL | Notification type |
| title | VARCHAR(200) | NOT NULL | Notification title |
| message | TEXT | NOT NULL | Notification message |
| related_entity_type | VARCHAR(80) | NULL | Related record type |
| related_entity_id | BIGINT | NULL | Related record ID |
| is_read | BOOLEAN | DEFAULT FALSE | Read status |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Notification types may include:

- order_created
- order_confirmed
- order_cancelled
- payment_successful
- payment_failed
- delivery_update
- delivery_confirmed
- appeal_submitted
- appeal_updated
- appeal_resolved
- chat_message
- chat_warning
- video_approved
- video_rejected
- escrow_updated
- payout_requested
- payout_completed
- payout_failed
- account_security
- governance_update

The Owner must receive notifications about Super Admin governance operations.

## 19.3 `system_settings`

Stores the registry and type information for versioned business settings. It
does not store credentials or other secrets.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| system_setting_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Setting ID |
| setting_key | VARCHAR(100) | UNIQUE, NOT NULL | Stable setting identifier |
| value_type | VARCHAR(20) | NOT NULL | Expected JSON value type |
| description | TEXT | NOT NULL | Purpose and valid range |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Supported `value_type` values are `integer`, `decimal`, `boolean`, `string`,
and `json`. The value stored for each version must match the registered type.
T-03 adds the allowed-type check, version index, and a trigger to validate the
JSON value against the registry type.

## 19.4 `system_setting_versions`

Stores an append-only history of setting values, including scheduled changes.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| setting_version_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Version ID |
| system_setting_id | BIGINT | FK, NOT NULL | Setting definition |
| setting_value | JSONB | NOT NULL | Typed value for this version |
| effective_from | TIMESTAMPTZ | NOT NULL | Time this value takes effect |
| recorded_at | TIMESTAMPTZ | DEFAULT NOW() | Time the version was recorded |
| changed_by_user_id | BIGINT | FK, NULL | User who made the change; NULL for seeds/system changes |
| change_source | VARCHAR(20) | NOT NULL | `seed`, `user`, or `system` |
| change_reason | TEXT | NOT NULL | Reason for the change |

Rules:

- The effective value at time `t` is the version with the greatest
  `effective_from` that is less than or equal to `t`.
- A unique constraint on `(system_setting_id, effective_from)` prevents
  ambiguous versions. T-03 implements this constraint.
- Owner-approved changes take effect now or at a future time; they cannot be
  backdated. A correction is a new, audited version rather than an edit to
  prior history.
- Versions are append-only. Corrections create a new version; existing
  versions must not be updated or deleted by the application.
- User-initiated setting changes require `changed_by_user_id` and record
  `recorded_at`; seed/system versions may have a NULL actor. Setting updates and their
  audit-log event are committed in one transaction.
- The backend always authorizes the Owner and enforces any active
  `system_setting_role_permissions` delegation for other roles.
- The application validates that each JSON value matches `value_type` and the
  setting's allowed range. Passwords, payment credentials, API keys, and all
  other secrets are prohibited.
- A setting update cannot rewrite an existing order, payment, payout, or
  financial journal. Applicable setting versions and calculated snapshots are
  retained on those records.
- Initial versions are seeded by T-03 with `change_source = 'seed'`.

## 19.5 `system_setting_role_permissions`

Records which roles the Owner has authorized to edit each setting. The
presence of an unrevoked row grants the delegated permission; backend checks
are required on every write.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| setting_role_permission_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Permission record |
| system_setting_id | BIGINT | FK, NOT NULL | Setting |
| role_id | BIGINT | FK, NOT NULL | Authorized role |
| granted_by_user_id | BIGINT | FK, NOT NULL | Owner who delegated the permission |
| granted_at | TIMESTAMPTZ | DEFAULT NOW() | Grant time |
| revoked_by_user_id | BIGINT | FK, NULL | Owner who revoked the permission |
| revoked_at | TIMESTAMPTZ | NULL | Revocation time |

Rules:

- Only the Owner may grant or revoke setting-edit delegations.
- A partial unique index prevents duplicate active `(system_setting_id,
  role_id)` grants.
- Delegations and revocations are audit logged. The Owner remains authorized
  regardless of delegated rows.

Initial settings and approval state:

| `setting_key` | Type | Initial value | Decision |
|---|---|---|---|
| `appeal_window_hours` | integer | `24` | Owner-approved initial appeal window |
| `reservation_ttl_minutes` | integer | `15` | Owner-approved |
| `max_open_checkouts` | integer | `3` | Owner-approved |
| `commission_rate` | decimal | `0.0500` | Owner-approved initial proposed rate |
| `delivery_fee_calculation_rule` | string | `sum_item_fees` | Owner-approved initial rule; alternate formulas pending definition |
| `payout_mode` | string | Not seeded until configured | Manual and automatic are supported modes; automatic activation requires reliable provider support |

---

# PART 20: AUTHENTICATION AND VERIFICATION

## 20.1 `verification_codes`

Stores account verification and recovery codes.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| verification_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Verification ID |
| user_id | BIGINT | FK, NOT NULL | Related user |
| purpose | VARCHAR(40) | NOT NULL | Verification purpose |
| delivery_method | VARCHAR(20) | NOT NULL | Email or SMS |
| destination | VARCHAR(255) | NOT NULL | Contact destination |
| code_hash | VARCHAR(255) | NOT NULL | Hashed code |
| expires_at | TIMESTAMPTZ | NOT NULL | Expiry time |
| attempt_count | INTEGER | DEFAULT 0 | Attempts |
| verified_at | TIMESTAMPTZ | NULL | Verification time |
| used_at | TIMESTAMPTZ | NULL | Use time |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Verification purposes:

- email_verification
- phone_verification
- password_reset
- privileged_account_recovery

Rules:

- Codes must be short-lived.
- Codes must be single-use.
- Codes must be hashed.
- Repeated guessing must be restricted.
- Privileged account recovery must require additional verification.

## 20.2 `sessions`

Stores revocable login sessions (rotating refresh tokens).

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| session_id | UUID | PK, DEFAULT gen_random_uuid() | Session ID |
| user_id | BIGINT | FK, NOT NULL | User |
| family_id | UUID | NOT NULL | One login = one family of rotating refresh tokens |
| refresh_token_hash | BYTEA | UNIQUE, NOT NULL | SHA-256 of the opaque refresh token (the token itself is never stored) |
| parent_session_id | UUID | FK, NULL | Previous token in the rotation chain |
| user_agent | TEXT | NULL | Client description |
| ip_address | INET | NULL | Client address |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| last_used_at | TIMESTAMPTZ | NULL | Last use |
| used_at | TIMESTAMPTZ | NULL | Set when rotated |
| expires_at | TIMESTAMPTZ | NOT NULL | Expiry |
| revoked_at | TIMESTAMPTZ | NULL | Revocation time |
| revoked_reason | VARCHAR(40) | NULL | Reason |

Rules:

- Refresh tokens are rotated on every use; presenting an already-used token revokes the whole family (token-theft detection).
- Suspension, restriction, role change and emergency override increment `users.token_version` and revoke the user's sessions so they take effect immediately.
- Privileged routes also re-check `account_status` and permissions in the database on each request.

---

# PART 21: OWNER RECOVERY AND SUCCESSION

## 21.1 `owner_successors`

Stores designated successors for Owner recovery.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| successor_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Successor record |
| owner_user_id | BIGINT | FK, NOT NULL | Current Owner |
| successor_user_id | BIGINT | FK, NOT NULL | Designated successor |
| verification_status | VARCHAR(30) | NOT NULL | Verification status |
| designated_at | TIMESTAMPTZ | DEFAULT NOW() | Designation time |
| verified_at | TIMESTAMPTZ | NULL | Verification time |
| revoked_at | TIMESTAMPTZ | NULL | Revocation time |

## 21.2 `owner_recovery_events`

Records formal Owner recovery and succession events.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| recovery_event_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Recovery ID |
| current_owner_user_id | BIGINT | FK, NULL | Existing Owner |
| proposed_owner_user_id | BIGINT | FK, NULL | Proposed successor |
| recovery_method | VARCHAR(40) | NOT NULL | Recovery method |
| recovery_status | VARCHAR(30) | NOT NULL | Recovery status |
| verification_details | JSONB | NULL | Protected verification details |
| initiated_at | TIMESTAMPTZ | DEFAULT NOW() | Start time |
| completed_at | TIMESTAMPTZ | NULL | Completion time |

Owner governance rules:

1. Exactly one active Owner must exist.
2. Only the Owner manages Super Admin accounts.
3. Super Admins cannot manage or replace the Owner.
4. Owner authority is independent of Super Admin status.
5. Owner recovery requires identity and ownership verification.
6. Ownership transfer must be transactional.
7. Ownership transfer must not create two active Owners.
8. Owner emergency override actions must be audited.
9. Ordinary Admin and Super Admin operations must not change Owner ownership.

---

# PART 22: EXAMPLE MARKETPLACE RECORDS

All records below are illustrative examples.

## 22.1 Example Users

| user_id | full_name | role | account_status |
|---|---|---|---|
| 101 | Hana Bekele | customer | active |
| 102 | Dawit Alemu | seller | active |
| 103 | Admin Example | admin | active |
| 104 | Super Admin Example | super_admin | active |
| 105 | Owner Example | owner | active |

## 22.2 Example Sellers

| seller_id | user_id | shop_name | verification_status |
|---|---|---|---|
| 201 | 102 | Habesha Traditional Wear | verified |
| 202 | 106 | Ethiopian Handmade Crafts | verified |

## 22.3 Example Products

| product_id | seller_id | product_name | status | delivery_fee |
|---|---|---|---|---:|
| 301 | 201 | Traditional Habesha Dress | approved | 150.00 |
| 302 | 202 | Handmade Cultural Basket | approved | 0.00 |

## 22.4 Example Variants

| variant_id | product_id | sku | price | stock |
|---|---|---|---:|---:|
| 401 | 301 | HAB-DRESS-001 | 2500.00 | 12 |
| 402 | 302 | HAB-BASKET-001 | 850.00 | 20 |

## 22.5 Example Multi-Seller Checkout

A customer purchases:

- One traditional dress from Seller A.
- One handmade basket from Seller B.

| Item | Amount |
|---|---:|
| Traditional dress | ETB 2,500 |
| Dress shipment delivery | ETB 150 |
| Handmade basket | ETB 850 |
| Basket shipment delivery | ETB 0 |
| Total checkout | ETB 3,500 |

The checkout creates two separate orders:

| Order | Seller | Amount |
|---|---|---:|
| Order A | Seller A | ETB 2,650 |
| Order B | Seller B | ETB 850 |
| Total | Both sellers | ETB 3,500 |

One customer payment can cover the checkout total, while each seller order maintains its own delivery, appeal, escrow, and payout records.

---

# PART 23: END-TO-END DATABASE WORKFLOWS

## 23.1 Customer Registration

1. Customer submits registration information.
2. Backend validates the information.
3. User record is created.
4. Customer role is assigned.
5. Customer profile is created.
6. Verification code is generated.
7. Customer verifies the contact information.
8. Account becomes available for normal customer use.

Tables:

- `users`
- `roles`
- `customer_profiles`
- `verification_codes`

## 23.2 Seller Registration

1. Seller submits registration information.
2. User record is created.
3. Seller role is assigned.
4. Seller profile is created.
5. Seller selects Individual or Business.
6. Seller submits verification information.
7. Verification records are stored.
8. Authorized personnel review the seller.
9. Seller verification status is updated.

Tables:

- `users`
- `roles`
- `seller_profiles`
- `seller_addresses`
- `seller_verification_records`

## 23.3 Seller Creates a Product

1. Seller authenticates.
2. Backend verifies seller authority.
3. Seller enters product information.
4. Seller selects categories.
5. Seller creates at least one variant.
6. System generates unique SKUs.
7. Seller enters prices and stock quantities.
8. Seller uploads product images.
9. Seller uploads optional short-form videos.
10. Seller selects either free delivery or fixed delivery and enters the fee amount for fixed delivery.
11. Product is submitted for review.
12. Authorized Admin or Super Admin reviews the product.
13. Product approval is recorded.
14. Approved product becomes publicly visible.

Tables:

- `products`
- `product_variants`
- `product_images`
- `product_videos`
- `video_moderation_history`
- `categories`
- `product_categories`
- `product_approval_history`

## 23.4 Customer Adds Products to Cart

1. Customer selects products.
2. Customer chooses variants.
3. Customer selects quantities.
4. Backend checks availability.
5. Cart items are stored.
6. Cart displays current product prices.
7. Customer is notified when relevant product prices change.

Tables:

- `carts`
- `cart_items`
- `products`
- `product_variants`
- `notifications`

## 23.5 Multi-Seller Checkout

1. Customer authenticates.
2. Customer proceeds to checkout.
3. Customer selects or enters a delivery address.
4. Backend reads all cart items.
5. Backend groups cart items by seller.
6. Backend checks product approval and availability.
7. Backend checks current prices.
8. Backend groups items into planned shipments and calculates shipment fees from product delivery settings using the fee rule approved for the release.
9. A checkout record is created.
10. Checkout items are saved with purchase-time snapshots.
11. A separate order is created for each seller.
12. Shipment records, shipment-item assignments, and order delivery address snapshots are created; shipment totals are recorded on the orders and checkout.
13. Stock reservations are created transactionally as part of checkout creation.
14. Checkout payment deadline and matching reservation expiry are established.
15. Customer proceeds to payment.

Tables:

- `carts`
- `cart_items`
- `checkouts`
- `checkout_items`
- `orders`
- `order_items`
- `order_delivery_addresses`
- `deliveries`
- `delivery_items`
- `stock_reservations`
- `stock_movements`

The complete operation must be transactional to prevent partially created orders, shipment totals, and inconsistent stock reservations.

## 23.6 Payment Through Telebirr

1. Customer selects Telebirr.
2. Backend initiates checkout payment.
3. Payment record is created.
4. Telebirr processes the payment.
5. Backend verifies the provider result.
6. Payment becomes successful after verification.
7. Checkout payment status is updated.
8. Related seller orders become confirmed.
9. Reserved stock is consumed.
10. Customer and sellers receive notifications.

Duplicate payment notifications must not cause duplicate financial transactions.
If the verified amount exceeds the checkout total, preserve both recorded
amounts, post the excess to the customer-refund-payable ledger account, and
allow a customer-requested refund after Admin review. Never increase the
original order or checkout total.

## 23.7 Payment Expiration

1. The payment deadline passes without successful payment.
2. Backend checks the current payment status.
3. Checkout becomes expired.
4. Pending orders are cancelled according to the checkout policy.
5. Active stock reservations are released.
6. Stock movements are recorded.
7. Customer receives a notification.

The expiration process must be idempotent and transactional.

## 23.8 Seller Processes an Order

1. Seller authenticates.
2. Seller views orders belonging to their account.
3. Seller opens a seller-specific order.
4. Seller prepares purchased products.
5. Seller fulfills the shipment plan established for the order using an authorized delivery model.
6. Shipment information and order-item quantities are recorded against each shipment.
7. Shipment statuses are updated.
8. Customer receives delivery notifications.

Tables:

- `orders`
- `order_items`
- `deliveries`
- `delivery_status_history`
- `notifications`

## 23.9 Customer Confirms Delivery

1. The system issues a delivery confirmation OTP to the customer, or presents in-app confirmation.
2. Seller or authorized delivery personnel completes the shipment handover.
3. The customer confirms receipt using the OTP or in-app confirmation.
4. The backend verifies the confirmation and records the customer, method, and `delivered_at` for that shipment.
5. The shipment-specific appeal deadline is recorded using the appeal-window length snapshotted on the order.
6. When every shipment for the seller order is customer-confirmed, the order receives its aggregate delivery timestamp.
7. Shipment and order status histories are recorded.
8. Customer and seller receive notifications.

The confirmation event is the start of the 24-hour appeal clock. The current
approved rule applies a separate clock to each shipment; the seller order's
payout gate opens only when every shipment's appeal window has elapsed with no
open appeal. No scheduled job may confirm
delivery automatically.

Tables:

- `deliveries`
- `delivery_items`
- `delivery_confirmation_otps`
- `orders`
- `delivery_status_history`
- `order_status_history`
- `notifications`

## 23.10 Customer Submits an Appeal

1. Customer opens an eligible shipment or order item.
2. Backend verifies order ownership and the applicable appeal deadline.
3. Customer selects an appeal reason and identifies the affected shipment, order item(s), or both.
4. Customer submits an explanation and optional supporting evidence.
5. Appeal and target-association records are created.
6. Appeal status becomes submitted.
7. Relevant disputed funds are held.
8. Authorized personnel receive a notification.
9. Appeal status history is recorded.

Tables:

- `order_appeals`
- `appeal_items`
- `appeal_evidence`
- `appeal_status_history`
- `orders`
- `escrow_transactions`
- `notifications`

## 23.11 Appeal Resolution

1. Authorized personnel review the appeal.
2. Customer and seller evidence is evaluated.
3. Resolution is recorded.
4. Appeal status changes.
5. Any refund is allocated to the affected order item(s), shipment delivery fee(s), or checkout overpayment and submitted to the original payment provider.
6. Refund status and provider result are recorded.
7. Escrow transactions are updated.
8. Payout eligibility is recalculated.
9. Customer and seller receive notifications.
10. Audit records are created.

Tables:

- `order_appeals`
- `appeal_status_history`
- `appeal_items`
- `refunds`
- `refund_items`
- `refund_delivery_items`
- `payments`
- `escrow_transactions`
- `audit_logs`

All financial effects must be performed transactionally.

## 23.12 Seller Payout

1. Seller views available payout information.
2. Backend calculates eligible escrow funds.
3. Backend checks unresolved appeals.
4. Backend checks payout restrictions.
5. Eligible payout amount is calculated using the order-item commission snapshots and the approved settlement policy.
6. Payout request is created or initiated according to the approved payout policy.
7. Authorized processing takes place.
8. External payout result is verified.
9. Payout status is updated.
10. Escrow records are updated.
11. Seller receives a payout notification.

Tables:

- `escrow_accounts`
- `escrow_transactions`
- `seller_payouts`
- `payout_adjustments`
- `orders`
- `order_appeals`
- `notifications`
- `audit_logs`

## 23.13 Customer-Seller Chat

1. Customer opens a product or order.
2. Customer starts a conversation with the seller.
3. Conversation record is created.
4. Customer and seller are registered as participants.
5. Messages are stored.
6. Moderation rules evaluate messages according to the approved policy.
7. Violations are recorded when detected.
8. Authorized moderation personnel review flagged content.
9. Warnings or restrictions are applied where appropriate.
10. Relevant users receive notifications.

Tables:

- `chat_conversations`
- `chat_participants`
- `chat_messages`
- `chat_violation_events`
- `chat_policy_warnings`
- `notifications`
- `audit_logs`

## 23.14 Customer Submits a Review

1. Customer opens an eligible purchased product.
2. Backend verifies order ownership.
3. Backend checks delivery and review eligibility.
4. Customer submits a rating and review.
5. Review is stored.
6. Authorized Admin may moderate the review.
7. Moderation decision is recorded.

Tables:

- `product_reviews`
- `order_items`
- `orders`
- `customer_profiles`
- `products`

## 23.15 Super Admin Manages Admin Accounts

1. Super Admin authenticates.
2. Backend verifies Super Admin authority.
3. Super Admin creates or updates an Admin account.
4. Super Admin assigns or revokes Admin permissions.
5. Backend validates the operation.
6. Audit record is created.

## 23.16 Owner Manages Super Admin Accounts

1. Owner authenticates through the protected Owner process.
2. Owner initiates a governance operation.
3. Backend verifies Owner authority.
4. Super Admin account is appointed, suspended, restricted, restored, or removed.
5. Audit record is created.
6. Relevant notifications are generated.

## 23.17 Owner Recovery and Succession

1. Authorized Owner recovery process is initiated.
2. Identity and ownership verification is performed.
3. Designated successor or approved formal recovery process is evaluated.
4. Ownership transfer is performed transactionally.
5. Previous Owner status is updated.
6. New Owner becomes the single active Owner.
7. Recovery and audit records are updated.

---

# PART 24: DATABASE INTEGRITY AND SECURITY RULES

## 24.1 User and Role Integrity

- Email and phone must be unique when provided.
- Every user must have one valid role.
- Public registration must not create privileged accounts.
- Profile records must reference valid users.
- Exactly one active Owner must exist.
- Only Owner can manage Super Admin governance.
- Super Admins cannot modify or replace the Owner.

## 24.2 Product Integrity

- Every product must belong to one seller.
- Every submitted product must have at least one variant.
- Product prices must be greater than zero.
- Stock must not be negative.
- SKUs must be unique.
- Product images and videos must reference valid products.
- Video ownership must match product ownership.
- Only approved products and videos may be publicly displayed.
- Each product may have no more than one primary category.
- Free delivery must have a zero fee.
- Fixed delivery fees must be greater than zero.

## 24.3 Cart and Checkout Integrity

- Cart item quantities must be positive.
- A cart may contain products from multiple sellers.
- Multi-seller checkout must generate separate seller-specific orders.
- Checkout totals must equal the sum of its seller orders.
- Checkout amount due equals product subtotal plus actual shipment fees; commission is not added to the customer's amount due.
- Shipment contents, fee-rule version, calculated shipment fees, and agreed order amount are locked before payment.
- Purchase-time product information must be preserved.
- Stock must be checked and reserved when checkout is created.
- Overselling must be prevented.
- Checkout and stock reservation must be transactional.

## 24.4 Payment and Escrow Integrity

- Payment confirmation must be provider-verified.
- Duplicate payment notifications must be handled idempotently.
- An underpayment does not settle a checkout; an overpayment never changes the agreed checkout or order amount.
- Excess-payment refunds are customer-requested, reviewed and processed by an Admin, and recorded as separate financial-ledger transactions.
- Financial records must preserve transaction history.
- Refunds must identify affected order items or shipments; checkout-level overpayment refunds identify the checkout and payment.
- Refunds must not exceed the remaining refundable item, shipment-fee, or overpayment balance.
- Commission rate and amount must be snapshotted for each order item.
- Commission is calculated on discounted merchandise amount, excluding tax and delivery, using half-away-from-zero rounding to two decimal places.
- Customer payment and seller payout must remain separate.
- Seller payout must not exceed eligible funds.
- Open appeals must block release of the disputed funds.
- Financial corrections must use compensating transactions.

## 24.5 Delivery Integrity

- Each shipment must reference a valid seller-specific order.
- Shipment fees must be recorded once per shipment and summed into the parent order and checkout totals.
- Shipment items must belong to the same seller order as the shipment.
- Quantities assigned to shipments must not exceed the purchased quantity.
- The order is delivered only after all of its shipments are delivered.
- Delivery model must be valid.
- Partner-courier deliveries must reference an approved courier.
- Delivery confirmation requires customer OTP or in-app confirmation; there is no automatic delivery confirmation.
- Each shipment has its own delivery status, tracking reference, confirmation record, and calculated fee.
- OTPs must be hashed and expire.
- Used OTPs must not be reusable.
- Delivery status changes must be recorded.

## 24.6 Appeal Integrity

- Appeals must reference valid orders.
- Only the customer who owns the order may submit its appeal.
- Appeal submission must follow the approved time window.
- The appeal clock starts when the customer confirms a shipment through OTP or in-app confirmation. The 24-hour window applies per shipment (approved 2026-12-21); the order-level payout gate opens only when every shipment's window has elapsed with no open appeal.
- Evidence access must be restricted.
- Appeal decisions must be recorded.
- Financial consequences must be processed transactionally.

## 24.7 Chat Integrity

- Only conversation participants may send or read messages.
- Customer and seller identities must match the conversation.
- Moderation history must be preserved.
- Unauthorized users must not access private conversations.
- Moderation actions must be audited.

## 24.8 Administrative Integrity

- Admin permissions are managed by authorized Super Admins.
- Owner emergency override authority must be preserved.
- Super Admin management is restricted to the Owner.
- Owner records must be protected.
- Privileged operations must be logged.
- Audit logs must be protected against unauthorized modification.

---

# PART 25: DATABASE TRANSACTIONS AND BUSINESS RULES

Database transactions are required for:

1. Checkout creation.
2. Multi-seller order generation.
3. Stock reservation.
4. Payment confirmation.
5. Stock consumption.
6. Stock release.
7. Order cancellation.
8. Escrow funding.
9. Escrow release.
10. Refund processing.
11. Payout reservation.
12. Payout completion.
13. Appeal resolution.
14. Delivery confirmation.
15. Admin permission changes.
16. Super Admin governance actions.
17. Owner succession and ownership transfer.

## 25.1 Financial Transaction Principles

Financial operations should use an immutable transaction ledger.

A completed financial transaction must not be overwritten to represent a different transaction.

If a transaction must be corrected, a new compensating transaction must be created.

Escrow account and bucket balances are computed from immutable
`escrow_transactions`; no mutable balance columns are stored on
`escrow_accounts`. Reconciliation verifies the derived balances and journal
integrity against the transaction history.

## 25.2 Concurrency Control

The backend must use appropriate transaction isolation and row-level locking when necessary.

Stock reservations must lock or atomically update the relevant product variant records to prevent overselling.

Payment callbacks must be idempotent.

Payout processing must prevent the same eligible balance from being paid twice.

Appeal resolution and payout release must not execute in a way that releases disputed funds.

Additional concurrency and reliability rules:

- Variants are reserved in ascending `variant_id` order with one guarded atomic update each (see 10.2).
- Notifications, emails and SMS are created as outbox rows inside the same transaction as the business event and delivered by the worker with retries, so no event is lost or sent for a rolled-back transaction.
- Scheduled and queued work (reservation expiry, payment reconciliation, payout eligibility, ledger reconciliation, notification delivery, video processing) runs in a separate worker process; every job is idempotent. Delivery is never auto-confirmed.

---

# PART 26: RECOMMENDED DATABASE INDEXES

| Table | Column(s) | Purpose |
|---|---|---|
| users | email | Login lookup |
| users | phone | Login lookup |
| users | role_id | Role filtering |
| products | seller_id | Seller products |
| products | product_status | Product filtering |
| product_variants | product_id | Variant lookup |
| product_variants | sku | SKU lookup |
| product_videos | product_id | Product videos |
| product_videos | moderation_status | Video moderation |
| product_categories | category_id | Category lookup |
| carts | customer_id | Customer cart |
| cart_items | cart_id | Cart contents |
| checkouts | customer_id | Checkout history |
| checkouts | checkout_status | Checkout processing |
| checkout_items | checkout_id | Checkout contents |
| orders | checkout_id | Related orders |
| orders | customer_id | Customer order history |
| orders | seller_id | Seller order management |
| orders | order_status | Order filtering |
| orders | payout_eligibility_status | Payout processing |
| order_items | order_id | Order details |
| payments | checkout_id | Payment lookup |
| payments | merchant_reference | Payment verification |
| refunds | order_id | Order refund history |
| refunds | checkout_id | Checkout-level refund history |
| refunds | payment_id | Original payment lookup |
| refund_items | order_item_id | Item refund history |
| refund_delivery_items | delivery_id | Shipment-fee refund history |
| escrow_transactions | escrow_account_id | Financial history |
| escrow_transactions | order_id | Order financial history |
| seller_payouts | seller_id | Seller payout history |
| seller_payouts | payout_status | Payout processing |
| stock_movements | variant_id | Stock history |
| stock_movements | reservation_id | Reservation movement history |
| stock_reservations | checkout_id | Checkout reservations |
| deliveries | order_id | Delivery lookup |
| deliveries | appeal_window_expires_at WHERE delivery_status = 'delivered' | Per-shipment appeal deadline and payout processing |
| delivery_items | delivery_id | Shipment contents |
| delivery_items | order_item_id | Item shipment lookup |
| delivery_status_history | delivery_id | Delivery history |
| order_appeals | order_id | Appeal lookup |
| order_appeals | appeal_status | Appeal processing |
| appeal_items | order_item_id | Item-scoped appeal lookup |
| system_setting_versions | (system_setting_id, effective_from DESC) | Effective-dated setting resolution |
| system_setting_role_permissions | (system_setting_id, role_id) WHERE revoked_at IS NULL | Backend setting-edit authorization |
| chat_conversations | customer_id | Customer conversations |
| chat_conversations | seller_id | Seller conversations |
| chat_messages | conversation_id | Conversation messages |
| chat_violation_events | violation_status | Moderation processing |
| product_reviews | product_id | Product reviews |
| audit_logs | actor_user_id | Audit lookup |
| audit_logs | created_at | Audit history |
| notifications | user_id | User notifications |
| orders | (seller_id, order_status) | Seller order lists |
| orders | appeal_window_expires_at WHERE payout_eligibility_status = 'held' | Payout-eligibility worker scan |
| stock_reservations | expires_at WHERE reservation_status = 'active' | Reservation expiry job |
| payments | initiated_at WHERE payment_status IN ('initiated','pending') | Payment reconciliation job |
| payments | provider_transaction_id UNIQUE WHERE NOT NULL | Duplicate provider transaction prevention |
| checkouts | customer_id WHERE checkout_status IN ('pending_payment','payment_processing') | Open-checkout limit |
| escrow_transactions | journal_reference | Journal balance check and reconciliation |
| sessions | user_id WHERE revoked_at IS NULL | Active sessions |
| products | GIN on `to_tsvector('simple', product_name \|\| ' ' \|\| description)` and GIN trigram on `product_name` | Product search |

## 26.1 Recommended Partial Unique Indexes

Partial unique indexes should enforce:

- One default customer address per customer.
- One default seller address per seller.
- One active cart per customer.
- One primary category per product.
- One primary image per product.
- One active Owner.
- One active assignment of a particular permission to an Admin.
- One active escrow account per seller and currency, if the account model uses that rule.
- One open appeal per order.
- One active payout item per order.
- One active setting-edit permission per setting and role.

Additional indexes must be selected based on actual query patterns and performance testing.

---

# PART 27: ALIGNMENT WITH MARKETPLACE FUNCTIONAL REQUIREMENTS

The following table provides a preliminary module-level mapping. Exact FR identifiers and wording must be verified against the approved FR/NFR Version 1.4 document.

| Functional Area | Database Tables |
|---|---|
| Customer registration and login | users, roles, customer_profiles, verification_codes |
| Seller registration and login | users, roles, seller_profiles |
| Role-based authorization | roles, permissions, role_permissions, user_permissions |
| Customer profiles | customer_profiles, customer_addresses |
| Seller profiles | seller_profiles, seller_addresses |
| Product listing | products, product_variants, product_images |
| Product short videos | product_videos, video_moderation_history |
| Product categories | categories, product_categories |
| Product approval | product_approval_history |
| Shopping cart | carts, cart_items |
| Multi-seller checkout | checkouts, checkout_items |
| Seller-specific orders | orders, order_items |
| Order history | orders, order_status_history |
| Inventory management | product_variants, stock_movements, stock_reservations |
| Telebirr payments | payments |
| Item-level refunds | refunds, refund_items |
| Marketplace commission | checkouts, orders, order_items |
| Escrow management | escrow_accounts, escrow_transactions |
| Seller payout | seller_payouts, payout_adjustments |
| Seller-managed delivery | deliveries, delivery_items, delivery_status_history |
| Platform-coordinated delivery | deliveries, delivery_items, courier_providers |
| Partner-courier delivery | deliveries, delivery_items, courier_providers |
| Delivery confirmation | delivery_confirmation_otps |
| Customer appeals | order_appeals, appeal_evidence, appeal_status_history |
| Customer-seller chat | chat_conversations, chat_participants, chat_messages |
| Chat moderation | chat_violation_events, chat_policy_warnings |
| Product reviews | product_reviews |
| Seller verification | seller_verification_records |
| Admin management | users, admin_profiles, user_permissions |
| Super Admin governance | super_admin_profiles |
| Owner governance | owner_profiles, owner_successors, owner_recovery_events |
| Administrative auditing | audit_logs |
| User notifications | notifications |

---

# PART 28: NON-FUNCTIONAL DATABASE CONSIDERATIONS

## 28.1 Security

- Passwords must use secure password hashing.
- Backend authorization must enforce role permissions.
- Seller data must be protected from other sellers.
- Customer conversations must be accessible only to authorized participants and moderators.
- Owner and Super Admin accounts must receive stronger protection.
- Sensitive verification information must be protected.
- Payment provider secrets must not be stored in plaintext.
- Financial and audit records must be protected.

## 28.2 Performance

- Frequently queried fields must be indexed.
- Queries must avoid unnecessary repeated operations.
- Pagination must be used for large product, chat, and order lists.
- Transactions must minimize unnecessary locking.
- Video and image files must be stored outside PostgreSQL.
- Database performance must support the application response-time targets.
- Product search must use PostgreSQL full-text search (`tsvector`, `simple` configuration) and trigram indexes, not unindexed `ILIKE` scans.

## 28.3 Data Integrity

- Foreign keys must maintain relationships.
- Unique constraints must prevent duplicate records.
- Check constraints must validate prices, stock, quantities, and ratings.
- Transactions must protect checkout, payment, escrow, and payout operations.
- Historical order and financial data must be preserved.
- All important state transitions must have corresponding history records.
- Every status column must be protected by a CHECK constraint (or enum) listing its permitted values; transition order is enforced in the service layer.

## 28.4 Backup and Recovery

The database implementation must support the approved project backup and recovery requirements.

The initial targets are:

- Continuous WAL archiving (point-in-time recovery) plus daily base backups.
- 30-day backup retention.
- Recovery Point Objective (RPO) of no more than 5 minutes, because the database holds payments and ledger records.
- Recovery Time Objective (RTO) of no more than 4 hours.

Backup restoration must be tested before production release.

## 28.5 Maintainability

The database must support:

- Clear table naming.
- Consistent data types.
- Appropriate normalization.
- Foreign key relationships.
- Documented constraints.
- Maintainable database migrations.
- Future expansion without unnecessary redesign.

## 28.6 Media Storage

Images, videos, and evidence files should be stored in external object storage.

PostgreSQL should store:

- Protected file references.
- File metadata.
- Ownership information.
- Moderation status.
- Upload timestamps.

Private documents and chat attachments must not be exposed through unrestricted public URLs.

---

# PART 29: DOCUMENT STATUS

This document defines the review-ready ERD and database schema draft for the Ethiopian Cultural Marketplace.

Version 1.4 proposes a schema aligned with:

1. Project Scope Version 1.1 as complementary scope, pending final Owner approval.
2. SRS Version 1.4 as the proposed requirements baseline, pending final Owner approval.
3. Five-role permission and governance structure.
4. Multi-seller checkout.
5. Product images and short-form videos.
6. Product and video moderation.
7. Customer-seller chat and moderation.
8. Customer appeals and disputes scoped to shipments and order items.
9. Telebirr payment processing.
10. Escrow management.
11. Owner-configured manual and automatic payout modes, subject to provider readiness.
12. Split shipments and shipment-level delivery fees with versioned fee-rule snapshots.
13. Checkout-time stock reservations.
14. A configurable 5% proposed item-level commission snapshot and proportional reversals.
15. Item-, shipment-, and checkout-level refunds, including overpayment handling.
16. Secret-free effective-dated settings with role permissions and append-only history.
17. Manual customer delivery confirmation without automatic confirmation.
18. Financial and administrative auditing, and Owner recovery and succession.

**Document Version:** 1.4 – Review-Ready Database Design Draft  
**Status:** Review Draft – Pending Approval of Listed Assumptions

**Next Development Document:** T-02 Database Schema and Migrations
(`backend/foundation/database-migrations.md`). Implementation migrations may
begin only after the remaining policy questions are approved or deferred, the
SRS receives final approval, and T-01 migration tooling and an isolated test
database are available.look and consider you are pro level designer then fix it