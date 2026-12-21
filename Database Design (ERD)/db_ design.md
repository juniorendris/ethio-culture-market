# ETHIOPIAN CULTURAL MARKETPLACE
# DATABASE DESIGN DOCUMENT

**Document Version:** 1.4 – Review-Ready Database Design Draft  
**Project:** Ethiopian Cultural Marketplace  
**Database Management System:** PostgreSQL  
**Status:** Review Draft – Pending Approval of Listed Assumptions  
**Based On:** Project Scope Version 1.0 and Marketplace FR/NFR Version 1.4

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
26. Refund amounts must be allocated to order items.

## 1.4 Proposed Business Rules and Unresolved Assumptions

### Proposed rules used in this draft

- Delivery fees are charged per shipment. A seller may select free or fixed delivery for a product listing; the actual fee charged is recorded on the shipment.
- The proposed platform commission rate is 5%. The draft stores the applied rate and amount with each order item so historical orders retain the rate used.
- Stock is reserved transactionally when checkout is created and held until the checkout is paid, cancelled, or expires.
- Refund records identify the order item(s) being refunded; a partial refund is not recorded only as an unallocated order-level amount.

### Assumptions requiring approval (a default decision is applied below so implementation is not blocked)

1. **Shipment fee calculation:** The SRS captures a free/fixed delivery choice and fee on each product listing, while the proposed charging unit is a shipment. The fee-selection/aggregation rule when a shipment contains multiple products with different delivery settings is not yet defined. This draft stores the listing settings separately from the actual shipment fee.
2. **Commission base and refunds:** This draft assumes the 5% commission is calculated from each order item's merchandise subtotal, excluding delivery fees. Whether discounts, taxes, and refunds change the commission base, the rounding method, how commission is deducted from seller payouts, and whether refunds reverse commission are unconfirmed.
3. **Reservation expiry:** Reservations expire with their checkout's payment deadline. The payment deadline duration, retry behavior, and whether failed payments release stock immediately or at expiry need approval.
4. **Refund scope:** Refunds are allocated to item quantities and amounts. Whether shipment fees are refundable, and how refund amounts affect commission and seller payout, needs approval.
5. **Shipment splitting:** The schema allows one seller order to contain multiple shipments and an order item quantity to be split across them. This draft assumes shipment composition and its fee are fixed before payment; post-payment splits require an approved fee-adjustment/refund process. Confirm whether shipment splitting is needed in the initial release.
6. **Delivery confirmation:** For split shipments, this draft assumes the seller order is considered delivered and its 24-hour appeal window starts only after all of its shipments are confirmed delivered. Confirm whether appeals should instead be tracked per shipment or item.
7. **Commission configuration:** The applied 5% rate is snapshotted per order item. Confirm who may change the rate, when a changed rate takes effect, and whether an effective-dated commission-rule table is needed.
8. **Requirements baseline:** The requirements filename says `v1.0`, while its header identifies Version 1.4. Confirm the approved version before generating implementation migrations.

### Default decisions applied to the assumptions above (change only through a change request)

1. **Shipment fee:** the fee of a shipment is `0` when every item in it has free delivery; otherwise it is the highest fixed fee among its items. It is fixed and shown to the customer before payment.
2. **Commission:** 5% of the merchandise subtotal only (delivery fees excluded), rounded per order line to 2 decimals (half away from zero), deducted from the seller's amount when the payment is received. A refunded item reverses its commission proportionally.
3. **Reservation expiry:** 15 minutes (`reservation_ttl_minutes` system setting). A failed payment releases the stock immediately; an abandoned checkout releases it at expiry. A customer may hold at most 3 unpaid checkouts (`max_open_checkouts`).
4. **Refund scope:** item amounts are refundable; the delivery fee is refundable only when nothing was delivered.
5. **Shipment splitting:** supported by the schema, but shipment composition and fee are fixed before payment; post-payment splits require a documented fee-adjustment process.
6. **Appeal level:** appeals are per order; for split shipments the appeal window starts when all shipments are confirmed delivered.
7. **Commission configuration:** the rate is changed only by the Owner, is effective-dated, and applies to new checkouts only. It is stored as a system setting with history (applied rate stays snapshotted on each order item).
8. **Requirements baseline:** FR/NFR Version 1.4 is the baseline used.

Business rule values (appeal window hours, reservation TTL, open-checkout limit, auto-confirm days, payout mode manual/automatic) are held as **system settings** (seeded in T-03), not hard-coded constants.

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
34. `refunds`
35. `refund_items`
36. `escrow_accounts`
37. `escrow_transactions`
38. `seller_payouts`
39. `payout_adjustments`

### Delivery and Appeals

40. `deliveries`
41. `delivery_items`
42. `delivery_status_history`
43. `delivery_confirmation_otps`
44. `order_appeals`
45. `appeal_evidence`
46. `appeal_status_history`

### Customer-Seller Communication

47. `chat_conversations`
48. `chat_participants`
49. `chat_messages`
50. `chat_violation_events`
51. `chat_policy_warnings`

### Other Marketplace Modules

52. `product_reviews`
53. `seller_verification_records`
54. `audit_logs`
55. `notifications`
56. `verification_codes`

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
    PAYMENTS ||--o{ REFUNDS : refunded_by
    ORDERS ||--o{ REFUNDS : refunded
    REFUNDS ||--|{ REFUND_ITEMS : allocates
    ORDER_ITEMS ||--o{ REFUND_ITEMS : refunded
    PAYMENTS ||--o{ ESCROW_TRANSACTIONS : funds
    REFUNDS ||--o{ ESCROW_TRANSACTIONS : reverses
    SELLER_PROFILES ||--o{ ESCROW_ACCOUNTS : owns
    SELLER_PROFILES ||--o{ SELLER_PAYOUTS : receives
    SELLER_PAYOUTS ||--o{ PAYOUT_ADJUSTMENTS : adjusted_by

    ORDERS ||--o{ DELIVERIES : ships_as
    DELIVERIES ||--|{ DELIVERY_ITEMS : contains
    ORDER_ITEMS ||--o{ DELIVERY_ITEMS : shipped_in
    DELIVERIES ||--o{ DELIVERY_STATUS_HISTORY : records
    DELIVERIES ||--o{ DELIVERY_CONFIRMATION_OTPS : verifies

    ORDERS ||--o{ ORDER_APPEALS : disputed_by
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
    SELLER_PROFILES ||--o{ SELLER_VERIFICATION_RECORDS : submits
```

The diagram is a high-level representation. Some rules require additional backend validation, database constraints, and transactional workflows.

## 3.3 Core Transactional ERD

The following focused ERD visualizes the product, checkout, stock reservation, shipment, commission, refund, and escrow flows. The detailed table specifications in this document remain authoritative.

![Core transactional ERD](./mermaid-diagram-2026-12-20-171344.png)

Mermaid source: [marketplace-core-erd.mmd](./marketplace-core-erd.mmd).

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
| subtotal | NUMERIC(12,2) | NOT NULL | Total product amount |
| delivery_total | NUMERIC(12,2) | NOT NULL | Sum of shipment delivery fees |
| commission_total | NUMERIC(12,2) | NOT NULL | Sum of item-level commission snapshots |
| total_amount | NUMERIC(12,2) | NOT NULL | Total payable amount |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Currency |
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
| line_subtotal | NUMERIC(12,2) | NOT NULL | Product amount |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Rules:

- Quantity must be positive.
- Unit price must be positive.
- `line_subtotal` must equal `quantity * unit_price`.
- Configured delivery fee must be non-negative and must match the product's listing setting.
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
| subtotal | NUMERIC(12,2) | NOT NULL | Product subtotal |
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
5. `order.total_amount = order.subtotal + order.delivery_total`; commission is accounted for separately and is not added to the customer's amount due.
6. `order.delivery_total` equals the total actual fees on its shipments.
7. `order.commission_total` equals the sum of its order-item commission amounts.
8. Product prices, product delivery settings, shipment charges, and commission values must be preserved as purchase-time snapshots.
9. Payment must be verified before the order is confirmed; all seller orders of a checkout are confirmed in the same transaction as the payment.
10. Delivery confirmation must be recorded after all shipments for the order are delivered.
11. The appeal window must follow the approved business policy: `appeal_window_hours` system setting (default 24).
12. Seller payout must not be released while an applicable appeal is open.
13. Payout eligibility must be separate from payment status.
14. Order status changes must be recorded.
15. Financial and order history must not be silently overwritten.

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
| line_subtotal | NUMERIC(12,2) | NOT NULL | Product subtotal |
| commission_rate | NUMERIC(5,4) | NOT NULL, DEFAULT 0.0500, CHECK (commission_rate BETWEEN 0 AND 1) | Commission rate applied to this line; proposed default 5% |
| commission_amount | NUMERIC(12,2) | NOT NULL, CHECK (commission_amount >= 0) | Commission amount snapshot for this line |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Rules:

- Quantity must be greater than zero.
- Unit price must be greater than zero.
- `line_subtotal` must equal `quantity * unit_price`.
- Product delivery-setting snapshots must match the associated checkout item.
- Commission rate and amount are snapshotted when the order is created; the rate must be between 0 and 1.
- Commission amount is calculated from the line subtotal using the approved rounding policy.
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
7. Verified amount must match the expected checkout amount.
8. Payment records must be preserved for auditing.
9. Provider credentials must not be stored in plaintext.
10. Successful payment does not mean seller payout is completed.
11. `provider_transaction_id` must be unique when present (partial unique index).
12. Payment confirmation, creation/confirmation of every seller order of the checkout, consumption of reservations and the escrow ledger journal for the payment happen in one database transaction, so a checkout is never left half-paid.
13. A scheduled reconciliation job queries the provider for payments still `initiated` or `pending` after 5 minutes and settles or expires them.
14. Every provider callback is stored raw (see 11.4) before it is processed; only the server-side provider verification result may mark a payment `successful`.
15. Payment status values are protected by a CHECK constraint.

## 11.2 `refunds`

Stores provider refund attempts associated with an order and its original checkout payment.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| refund_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Refund ID |
| order_id | BIGINT | FK, NOT NULL | Seller-specific order being refunded |
| payment_id | BIGINT | FK, NOT NULL | Original checkout payment |
| refund_reference | VARCHAR(100) | UNIQUE, NOT NULL | Marketplace refund reference |
| refund_amount | NUMERIC(12,2) | NOT NULL, CHECK (refund_amount > 0) | Total amount requested for this refund |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Refund currency |
| refund_status | VARCHAR(30) | NOT NULL | Refund status |
| provider_refund_id | VARCHAR(150) | NULL | Provider refund reference |
| idempotency_key | VARCHAR(150) | UNIQUE, NOT NULL | Duplicate prevention |
| reason | TEXT | NOT NULL | Refund reason |
| initiated_by_user_id | BIGINT | FK, NULL | Authorized initiator |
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

- Each refund belongs to one seller-specific order and references the original payment for that order's checkout.
- Refund item allocations must sum to `refund_amount`.
- Refund requests and provider callbacks must be idempotent.
- Refund records must preserve provider references and failure details.
- A refund must not exceed the remaining refundable amount for its order items; enforce this transactionally.

## 11.3 `refund_items`

Allocates each refund to one or more order items.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| refund_item_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Refund allocation ID |
| refund_id | BIGINT | FK, NOT NULL | Parent refund |
| order_item_id | BIGINT | FK, NOT NULL | Refunded order item |
| refunded_quantity | INTEGER | NOT NULL, DEFAULT 0, CHECK (refunded_quantity >= 0) | Refunded units; zero for an amount-only adjustment |
| refund_amount | NUMERIC(12,2) | NOT NULL, CHECK (refund_amount > 0) | Amount allocated to this item |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |

Rules:

- `refund_amount` must be greater than zero and `refunded_quantity` must be non-negative.
- Unique constraint: `(refund_id, order_item_id)`; a refund has at most one allocation row per order item.
- Each allocation's order item must belong to the same order as its parent refund.
- The sum of pending, processing, and successful allocations for an order item must not exceed its refundable balance.
- Total refunded quantity for an order item must not exceed the purchased quantity.
- Repeated refund allocations for an item must be retained as separate records; do not overwrite refund history.

## 11.4 `provider_webhook_events`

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

Stores seller-related escrow balances.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| escrow_account_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Account ID |
| account_type | VARCHAR(30) | NOT NULL, CHECK (account_type IN ('SELLER','PROVIDER_CLEARING','PLATFORM_COMMISSION','DELIVERY_PAYABLE')) | Seller account or platform account |
| seller_id | BIGINT | FK, NULL, UNIQUE per currency | Seller (required for SELLER accounts, NULL for platform accounts) |
| currency | VARCHAR(3) | DEFAULT 'ETB' | Currency |
| held_balance | NUMERIC(12,2) | DEFAULT 0 | Funds currently held |
| eligible_balance | NUMERIC(12,2) | DEFAULT 0 | Funds eligible for payout |
| paid_balance | NUMERIC(12,2) | DEFAULT 0 | Historical paid total |
| account_status | VARCHAR(30) | NOT NULL | Account status |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update |

Rules:

- Monetary balances must never be negative.
- Balance updates must occur through financial transactions.
- Account balances must reconcile with escrow transaction records.
- A balance field is a maintained summary, not the sole financial source of truth.
- Platform accounts (`PROVIDER_CLEARING`, `PLATFORM_COMMISSION`, `DELIVERY_PAYABLE`) exist so every payment, commission, delivery fee, release, refund and payout has both sides recorded.
- Seller balances have `CHECK (balance >= 0)`; because every posting locks the account row, two concurrent payouts can never overdraw a seller.

## 12.2 `escrow_transactions`

Records financial movements in escrow.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| escrow_transaction_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Transaction ID |
| escrow_account_id | BIGINT | FK, NOT NULL | Escrow account |
| payment_id | BIGINT | FK, NULL | Source payment |
| order_id | BIGINT | FK, NULL | Related order |
| seller_payout_id | BIGINT | FK, NULL | Related payout |
| refund_id | BIGINT | FK, NULL | Related refund |
| transaction_type | VARCHAR(40) | NOT NULL | Transaction type |
| journal_reference | VARCHAR(120) | NOT NULL | Groups all balanced entries of one financial event |
| direction | CHAR(1) | NOT NULL, CHECK (direction IN ('D','C')) | Debit or credit |
| balance_bucket | VARCHAR(30) | NOT NULL | held, eligible, paid, provider_clearing, platform_commission or delivery_payable |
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
- payout_reserved
- payout_completed
- payout_reversed

Rules:

- Financial transactions must be immutable: UPDATE, DELETE and TRUNCATE are blocked by triggers and revoked from the application role.
- Double-entry rule: all entries sharing a `journal_reference` must have debits equal to credits, enforced by a deferred constraint trigger at COMMIT, with at least two entries per journal.
- Postings are retry-safe: `reference_number` is derived from the business event (for example `payment:<id>`, `release:<order_id>`, `payout:<payout_id>`, `refund:<refund_id>`) and is unique.
- Money flow: payment received (debit provider clearing; credit seller held, platform commission, delivery payable); release after the appeal window (debit held; credit eligible); payout (debit eligible; credit provider clearing); refund (debit held and commission reversal; credit provider clearing).
- A nightly reconciliation job compares every account balance with the sum of its entries and alerts on any difference.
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
| payout_method | VARCHAR(40) | NOT NULL | Payout method |
| payout_status | VARCHAR(30) | NOT NULL | Payout status |
| provider_reference | VARCHAR(150) | NULL | External reference |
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
- completed
- failed
- rejected
- reversed

Rules:

- Payout amount must be positive.
- Seller payout must be supported by eligible escrow funds.
- Payout amount equals the sum of its `payout_items` (13.3).
- Payout mode is a system setting: `manual` (an Admin pays through Telebirr and records the provider reference) until written Telebirr confirmation of seller disbursement and the legal check on holding funds are obtained; then `automatic`.
- Open appeals must block release of affected funds.
- Payout requests must be auditable.
- Completed payouts must not be silently edited.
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
| currency | VARCHAR(3) | DEFAULT 'ETB' | Shipment fee currency |
| delivery_model | VARCHAR(40) | NOT NULL | Delivery model |
| delivery_method | VARCHAR(40) | NULL | Delivery method |
| courier_provider_id | BIGINT | FK, NULL | Courier provider |
| transport_provider | VARCHAR(150) | NULL | Transport provider |
| tracking_reference | VARCHAR(150) | NULL | Tracking reference |
| delivery_status | VARCHAR(30) | NOT NULL | Delivery status |
| dispatched_at | TIMESTAMPTZ | NULL | Dispatch time |
| delivered_at | TIMESTAMPTZ | NULL | Delivery time |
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
- A shipment delivery fee is charged once for that shipment, not once for every item in it.
- Free shipment delivery requires `delivery_fee_type = 'free'` and `delivery_fee = 0`; fixed shipment delivery requires `delivery_fee_type = 'fixed'` and `delivery_fee > 0`.
- Combined field check: `CHECK ((delivery_fee_type = 'free' AND delivery_fee = 0) OR (delivery_fee_type = 'fixed' AND delivery_fee > 0))`.
- The order's `delivery_total` equals the sum of its shipment fees; the checkout's `delivery_total` equals the sum of its seller orders' shipment fees.
- The actual shipment fee must be established before the customer pays and preserved as a snapshot.
- Only authorized parties may manage delivery information.
- Seller-managed delivery is controlled by the responsible seller.
- Platform-coordinated delivery is controlled by authorized platform personnel.
- Partner-courier delivery must reference the assigned courier provider.
- Delivery status changes must be recorded.
- Delivery model, product listing delivery setting, and actual shipment fee are separate concepts.
- Default shipment fee rule: `0` if every item in the shipment is free-delivery; otherwise the highest fixed fee among the items (see 1.4).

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
- The OTP is generated for the customer and shown only to the customer; delivery is confirmed only when the OTP is entered by the delivering party or the customer confirms receipt in the app. A seller can never confirm delivery without the customer's OTP or confirmation, because confirmation starts the appeal clock and the payout path.
- A courier-dispatched order that is never confirmed is auto-confirmed after `auto_confirm_delivery_days` (default 7) by a scheduled job.

---

# PART 15: CUSTOMER APPEALS AND DISPUTES

## 15.1 `order_appeals`

Stores customer appeals related to orders and delivery.

| Field | PostgreSQL Type | Constraint | Description |
|---|---|---|---|
| appeal_id | BIGINT | PK, GENERATED ALWAYS AS IDENTITY | Appeal ID |
| order_id | BIGINT | FK, NOT NULL | Related order |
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
- seller_resolution
- rejected

Rules:

- The appeal must belong to the customer who placed the order.
- The appeal must reference the correct seller.
- The appeal must follow the approved submission window.
- Disputed funds must be held according to the approved financial policy.
- Appeal decisions must be recorded.
- Appeal resolution must trigger the appropriate escrow and payout updates.
- Only one open appeal per order: partial unique index on `order_id` where `appeal_status IN ('submitted','under_review','awaiting_information')`.
- `disputed_amount` must be zero or greater and cannot exceed the order total.
- Only authorized personnel may resolve an appeal.

## 15.2 `appeal_evidence`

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

## 15.3 `appeal_status_history`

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

1. System generates a delivery confirmation OTP for a shipment.
2. OTP is sent to the customer's verified phone.
3. Seller or authorized delivery personnel completes the shipment handover.
4. Customer provides the OTP.
5. Backend verifies the OTP.
6. The shipment becomes delivered.
7. When every shipment for the seller order is delivered, the order receives its delivery confirmation timestamp.
8. The 24-hour appeal window is calculated from that order timestamp.
9. Shipment and order status histories are recorded.
10. Customer and seller receive notifications.

Tables:

- `deliveries`
- `delivery_items`
- `delivery_confirmation_otps`
- `orders`
- `delivery_status_history`
- `order_status_history`
- `notifications`

## 23.10 Customer Submits an Appeal

1. Customer opens an eligible order.
2. Backend verifies order ownership.
3. Backend checks the appeal submission window.
4. Customer selects an appeal reason.
5. Customer submits an explanation.
6. Customer may submit supporting evidence.
7. Appeal record is created.
8. Appeal status becomes submitted.
9. Relevant disputed funds are held.
10. Authorized personnel receive a notification.
11. Appeal status history is recorded.

Tables:

- `order_appeals`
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
5. Any refund is allocated to the affected order item(s) and submitted to the original payment provider.
6. Refund status and provider result are recorded.
7. Escrow transactions are updated.
8. Payout eligibility is recalculated.
9. Customer and seller receive notifications.
10. Audit records are created.

Tables:

- `order_appeals`
- `appeal_status_history`
- `refunds`
- `refund_items`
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
- Purchase-time product information must be preserved.
- Stock must be checked and reserved when checkout is created.
- Overselling must be prevented.
- Checkout and stock reservation must be transactional.

## 24.4 Payment and Escrow Integrity

- Payment confirmation must be provider-verified.
- Duplicate payment notifications must be handled idempotently.
- Payment amount must match checkout amount.
- Financial records must preserve transaction history.
- Refunds must allocate amounts to order items and must not exceed the remaining refundable balance.
- Commission rate and amount must be snapshotted for each order item.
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
- Delivery confirmation requires a valid OTP.
- OTPs must be hashed and expire.
- Used OTPs must not be reusable.
- Delivery status changes must be recorded.

## 24.6 Appeal Integrity

- Appeals must reference valid orders.
- Only the customer who owns the order may submit its appeal.
- Appeal submission must follow the approved time window.
- For split shipments, the draft starts the order's appeal window after all shipments are delivered; confirm this rule before implementation.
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

The escrow account's balance fields should be reconciled against its transaction history.

## 25.2 Concurrency Control

The backend must use appropriate transaction isolation and row-level locking when necessary.

Stock reservations must lock or atomically update the relevant product variant records to prevent overselling.

Payment callbacks must be idempotent.

Payout processing must prevent the same eligible balance from being paid twice.

Appeal resolution and payout release must not execute in a way that releases disputed funds.

Additional concurrency and reliability rules:

- Variants are reserved in ascending `variant_id` order with one guarded atomic update each (see 10.2).
- Notifications, emails and SMS are created as outbox rows inside the same transaction as the business event and delivered by the worker with retries, so no event is lost or sent for a rolled-back transaction.
- Scheduled and queued work (reservation expiry, payment reconciliation, auto-confirm delivery, payout eligibility, ledger reconciliation, notification delivery, video processing) runs in a separate worker process; every job is idempotent.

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
| refunds | payment_id | Original payment lookup |
| refund_items | order_item_id | Item refund history |
| escrow_transactions | escrow_account_id | Financial history |
| escrow_transactions | order_id | Order financial history |
| seller_payouts | seller_id | Seller payout history |
| seller_payouts | payout_status | Payout processing |
| stock_movements | variant_id | Stock history |
| stock_movements | reservation_id | Reservation movement history |
| stock_reservations | checkout_id | Checkout reservations |
| deliveries | order_id | Delivery lookup |
| delivery_items | delivery_id | Shipment contents |
| delivery_items | order_item_id | Item shipment lookup |
| delivery_status_history | delivery_id | Delivery history |
| order_appeals | order_id | Appeal lookup |
| order_appeals | appeal_status | Appeal processing |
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

Version 1.4 proposes a schema that supports:

1. Project Scope Version 1.0.
2. Marketplace FR/NFR Version 1.4, subject to final requirement-by-requirement verification.
3. Five-role permission and governance structure.
4. Multi-seller checkout.
5. Product images and short-form videos.
6. Product and video moderation.
7. Customer-seller chat and moderation.
8. Customer appeals and disputes.
9. Telebirr payment processing.
10. Escrow management.
11. Seller payout processing.
12. Shipment-level delivery fees, with listing-level delivery choices retained as snapshots.
13. Checkout-time stock reservations.
14. A proposed 5% item-level commission snapshot.
15. Item-allocated refunds.
16. Delivery confirmation, financial and administrative auditing, and Owner recovery and succession.

**Document Version:** 1.4 – Review-Ready Database Design Draft  
**Status:** Review Draft – Pending Approval of Listed Assumptions

**Next Development Document:** PostgreSQL Database Implementation Script, including table creation, primary keys, foreign keys, constraints, indexes, triggers, transaction-supporting structures, and initial role and permission records.