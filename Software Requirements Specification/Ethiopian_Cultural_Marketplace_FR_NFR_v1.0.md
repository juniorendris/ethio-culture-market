# Ethiopian Cultural Marketplace
# Functional Requirements (FR) and Non-Functional Requirements (NFR)

**Document Version:** 1.4 – Proposed Requirements Baseline  
**Project:** Ethiopian Cultural Marketplace  
**Status:** Pending Final Review and Approval  

---

# Part 1: Functional Requirements (FR)

## 1. Introduction

This document defines the proposed functional requirements for the **Ethiopian Cultural Marketplace**, a responsive, multi-vendor web platform for discovering and purchasing Ethiopian cultural products. Version 1.4 is the proposed baseline and remains pending final Owner review and approval. Project Scope Version 1.1 is complementary and also pending final Owner approval.

## 2. User Roles and Governance

The system shall support five roles: **Customer**, **Seller**, **Admin**, **Super Admin**, and **Owner**.

### 2.1 Customer
- Browse, search, and filter products by category, price, availability, and seller; watch seller-posted short product videos.
- View product details, seller information, and verified reviews.
- Chat with sellers strictly within the platform under automated contact-sharing restrictions.
- Manage shopping cart, saved delivery addresses, profile, and order history/status.
- Complete multi-seller checkouts in a single transaction, track each shipment, submit an **appeal/dispute within the applicable 24-hour window** after customer-confirmed delivery, and submit reviews/ratings for eligible purchases.

### 2.2 Seller
- Register under the unified `SELLER` role with an `INDIVIDUAL` or `BUSINESS` classification in the seller profile.
- Manage own shop profile, product listings, images, **short-form product videos**, pricing, and inventory.
- Communicate with customers via the moderated in-platform chat.
- View and fulfill orders belonging strictly to the seller's shop.
- Receive payout only after applicable delivery confirmation and appeal-window requirements are met, with no open appeal; split-shipment payout aggregation remains pending confirmation.

### 2.3 Administrator (Admin)
- Execute daily operations strictly within permissions assigned by the Super Admin (customers, sellers, applications, listings, short videos, categories, orders, reviews, **chat violation alerts**, and **customer appeals/disputes**).
- Shall not manage Admin accounts, Super Admin accounts, or the Owner account.

### 2.4 Super Administrator (Super Admin)
- Create and manage Admin accounts; assign, modify, and revoke Admin permissions.
- Manage marketplace operational resources (products, short videos, inventory, orders, appeals, chat violation alerts, categories, customers, sellers, reviews) and view privileged audit logs.
- Access system-level settings only when explicitly permitted by the Owner.
- Shall not manage other Super Admin accounts or modify the Owner account.

### 2.5 Marketplace Owner (Owner)
- Highest governance authority; manages Super Admin accounts (appoint, suspend, restrict, restore, remove), emergency overrides on Admin accounts/permissions, system-level settings, business/revenue/escrow/payout reports, audit review, and Owner succession.
- Receives **read-only** access to ordinary operational resources (products, videos, inventory, orders, appeals, chat alerts, categories, customers, sellers, reviews) by default—no automatic write access.

## 2.2 Owner Account Invariant
- Exactly **one active Owner** account shall exist during normal operation.
- Owner authority remains independent of Super Admin account status.
- Ownership transfer/succession shall use a protected, auditable process that prevents two active Owners simultaneously.

## 2.3 Roles and Permissions Matrix

| Operation | Customer | Seller | Admin | Super Admin | Owner |
|---|---|---|---|---|---|
| Browse public products & short videos | Yes | Yes | Yes | Yes | Yes |
| Manage own profile | Yes | Yes | Yes | Yes | Yes |
| Use moderated in-platform chat | Yes | Yes | No | No | No |
| Manage own cart, checkouts & appeals (24h window) | Yes | No | No | No | No |
| Manage own products, short videos, inventory & orders | No | Yes | No | No | No |
| View own escrow / payout eligibility status | No | Yes | No | No | No |
| Manage marketplace products, videos, inventory & orders | No | No | As permitted | Yes | Read-only |
| Moderate chat violation alerts & resolve appeals | No | No | As permitted | Yes | Read-only |
| Manage categories, customers, sellers & reviews | No | No | As permitted | Yes | Read-only |
| Manage Admin accounts and permissions | No | No | No | Yes | Emergency override |
| Manage Super Admin accounts | No | No | No | No | Yes |
| View privileged audit logs | No | No | As permitted | Yes | Yes |
| Manage system-level settings | No | No | No | As permitted | Yes |
| Manage Owner appointment and succession | No | No | No | No | Yes |

- **Yes:** Authorized.
- **No:** Denied.
- **As permitted:** Allowed only with explicitly assigned permissions.
- **Read-only:** View-only; no write/mutation access to operational records.
- **Emergency override:** Protected governance override of Admin accounts/permissions.

## 2.4 General Permission Rules
1. Backend RBAC and resource-ownership checks are mandatory on every protected endpoint; UI gating is never sufficient.
2. Customers and sellers can mutate only their own scoped resources.
3. Admins and Super Admins cannot create, modify, remove, or replace the Owner account; Super Admins cannot manage other Super Admins.
4. Owner succession and privileged changes require verification and audit logging.

## 3. Functional Requirements

### FR-01: User Registration
- Support customer and seller registration with password hashing and role assignment; block self-registration as Admin, Super Admin, or Owner.

### FR-02: User Login and Authentication
- Support login via registered email or phone, credential validation, logout, session/token protection, and re-auth/MFA for sensitive privileged actions.

### FR-03: Account Verification
- Support one-time-code verification for customer/seller contact details, seller verification dossiers, and privileged recovery flows.

### FR-04: Password Recovery
- Require verified challenge before password reset; never expose plaintext passwords.
- Support designated-successor verification and formal fallback recovery for Owner accounts without exposing credentials.

### FR-05: Role-Based Access Control (RBAC)
- Enforce all role, permission, read-only Owner, emergency-override, and succession rules on the backend.

### FR-06: Product Browsing
- Display active, approved products organized by category with images, pricing, availability, and seller details for all roles.

### FR-07: Product Search and Filtering
- Support keyword search, category filtering, price-range filtering, and stock-availability indicators.

### FR-08: Product Details
- Display name, description, ETB price, media, linked short videos, seller attribution, moderation/stock status, and verified ratings.

### FR-09: Shopping Cart
- Support add, update quantity, remove, subtotal calculation, and live stock checks across multiple products from one or more sellers.

### FR-10: Checkout
- Require customer authentication, delivery address selection or creation, and atomic stock re-validation; support checkout of multiple products from different sellers in one transaction, creating the appropriate seller-specific orders under a single customer checkout; halt checkout and prompt cart adjustment if any product has insufficient stock. Stock is reserved atomically at checkout creation for 15 minutes and a customer may hold at most 3 unpaid checkouts.
- Support split shipments within a customer order, including separate shipments for products from different sellers. Calculate each shipment's delivery fee using the effective Owner-configured rule, sum item fees under the approved initial rule, treat free-delivery items as zero, and record the applied rule and calculated fee. Lock shipment contents, fee calculation and agreed amount before payment; a later setting change does not change the paid order.

### FR-11: Order Management
- Represent the customer order as a parent checkout with one seller-specific order per seller. Each seller-specific order may contain multiple shipments; preserve immutable purchase-time price, discounted merchandise amount, fee-rule, commission, currency and applicable setting-version snapshots; enforce valid status transitions and role access.

### FR-12: Seller Registration and Profile Management
- Support unified `SELLER` registration with `INDIVIDUAL` or `BUSINESS` metadata, verification status, approval/rejection workflows, and owner-scoped profile edits.

### FR-13: Product Management by Sellers
- Support create, edit, deactivate, image upload, pricing (`> 0`), and non-negative inventory for own products; let the seller choose free delivery or fixed delivery with an entered fee; enforce owner isolation and staff moderation rules.

### FR-14: Seller Order Management
- Restrict order access and fulfillment updates to the owning seller, permitted Admins, Super Admins, and read-only Owner.

### FR-15: Customer Reviews and Ratings
- Restrict review submission to verified purchasers; support staff moderation and read-only Owner visibility.

### FR-16: Administrator Management
- Gate Admin actions by Super Admin-assigned permissions; block Admin edits to Admin, Super Admin, or Owner accounts.

### FR-17: Category Management
- Support create/update/lifecycle management of the six Owner-approved root categories seeded by T-03 (Traditional Clothing, Handicrafts and Jewelry, Home Decor and Furnishings, Coffee, Tea and Spices, Traditional Musical Instruments, and Books and Art) by authorized staff; read-only for Owner.

### FR-18: Payment Processing
- Integrate Telebirr with server-side verification, idempotency keys, and states (`initiated`, `pending`, `successful`, `failed`, `expired`, `partially_refunded`, `refunded`); `successful` means provider-verified paid. Reject unverified client confirmations.
- Separate customer checkout payment collection from seller payout release (see FR-27).
- Store every provider callback before processing, confirm payment only through server-side provider verification, reconcile unsettled payments on a schedule, and handle a payment that arrives after the reservation expired (re-reserve and confirm, otherwise refund in full).
- Do not settle an underpaid checkout. If a verified payment exceeds the agreed checkout amount, preserve the original checkout, order and payment records; record the excess separately. The customer may request a refund of the excess, which an Admin reviews and processes and which is recorded in the financial ledger.

### FR-19: Delivery Management
- Support multiple shipments per customer order, each with its own status, tracking information, delivery-fee calculation, and delivery confirmation. Capture fulfillment mode (seller-managed, platform-coordinated, or partner courier). Record `delivered_at` only after customer OTP or in-app confirmation; never auto-confirm delivery or accept seller-only confirmation.

### FR-20: Super Administrator Management
- Enable Owner appointment, suspension, restriction, restoration, and removal of Super Admins; enable Super Admin management of Admins and delegated settings.

### FR-21: Owner Management and Authority
- Enforce single active Owner, independent authority, read-only operational scope, emergency Admin overrides, system settings, and audited succession. The Owner configures settings and determines which roles may edit each setting; backend authorization is mandatory. Store effective-dated setting history and actor/time, never secrets, and never silently apply changes to existing orders or financial records.

### FR-22: Privileged Account and Activity Management
- Record actor, timestamp, target, and action in an append-only audit log; trigger Owner alerts on Super Admin lifecycle changes.

### FR-23: Saved Delivery Addresses
- Support multiple CRUD addresses per customer with order-history-safe deletion/archiving rules.

### FR-24: Short-Form Product Video Feed
- Allow approved sellers to upload vertical short-form showcase videos linked to their own products.
- Provide a swipeable, TikTok-style discovery feed where customers can watch videos and navigate directly to the tagged product listing.
- Support Admin/Super Admin video moderation (`pending`, `approved`, `rejected`, `removed`) and read-only Owner visibility.

### FR-25: Moderated In-Platform Chat (Customer ↔ Seller)
- Provide persistent in-platform messaging threads between customers and sellers tied to a product or order.
- Automatically detect and block messages containing phone numbers, email addresses, external contact handles/links, or disallowed media attachments intended to move transactions off-platform.
- Immediately issue an automated policy warning to the offending sender when a violation occurs.
- Log every violation event and automatically notify responsible Admins/Super Admins for review and potential account action.

### FR-26: Post-Delivery 24-Hour Customer Appeal / Dispute Window
- The appeal clock starts when the customer confirms receipt of a shipment by OTP or in-app confirmation; `delivered_at` records that event. The window length is the effective `appeal_window_hours` setting, initially 24 hours, and is snapshotted for the order.
- For split shipments, the current proposal applies a separate window to each shipment; the per-shipment granularity and its payout gate remain pending Owner confirmation.
- Allow the owning customer to submit an appeal within the applicable window (reason, description, optional supporting evidence) and identify the affected shipment, order item(s), or both.
- Immediately freeze seller payout eligibility for the affected funds when an appeal is opened.
- Allow authorized Admins/Super Admins to review evidence and set appeal status to `resolved` with resolution type `refund`, `partial_refund`, or `release_to_seller`; record the decision and audit history.

### FR-27: Escrow & Delayed Seller Payout Release
- The initial proposed commission rate is 5% and is configurable through versioned system settings. Calculate commission on each order item's discounted merchandise amount, excluding tax and delivery; snapshot the rate, setting version and calculated amount per item. Round to two decimals using half-away-from-zero rounding. Later rate changes must not affect existing orders.
- Reverse commission proportionally when merchandise is refunded, never exceeding the original item commission. Refund a shipment delivery fee only when no item in that shipment has been delivered.
- Hold collected order funds in platform escrow during fulfillment and throughout the applicable appeal window.
- The Owner configures the active payout mode. Manual payouts require Admin eligibility review, transfer initiation, recorded reference, and verification before marking paid. Automatic payouts require a supported provider, eligibility verification, duplicate prevention, reconciliation, and ledger records; do not activate automatic mode until provider support is reliable.
- Snapshot the payout mode and applicable setting version on each payout so later setting changes do not alter historical payouts.
- Prevent payout release while relevant shipments are undelivered, within their appeal windows, or subject to an open appeal. The aggregate order-level eligibility rule for split shipments is pending Owner confirmation.
- Record payout eligibility, holds, releases, refunds and adjustments with immutable timestamps and actor references. Group every money movement into a balanced double-entry journal using `escrow_transactions.journal_reference`, prevent more than one payout per order, and do not introduce a separate journal-header table.

---

# Part 2: Non-Functional Requirements (NFR)

- **NFR-01 Security:** Strong password hashing, parameterized queries, input validation, secret management outside VCS, `403` RBAC enforcement, rate limiting keyed by account and IP, revocable sessions (short-lived access tokens with rotating refresh tokens), and protected privileged flows.
- **NFR-02 Performance:** Target `< 3s` p95 response for standard catalog/API reads under expected load with indexed queries and optimized image/video delivery.
- **NFR-03 Usability:** Clear role dashboards, intuitive swipeable short-video discovery, clear chat policy warnings, and explicit visual distinction between Owner governance and read-only operational views.
- **NFR-04 Responsiveness:** Adaptive layouts across desktop, tablet, and mobile viewports.
- **NFR-05 Browser Compatibility:** Verified against agreed modern desktop and mobile browser versions before release.
- **NFR-06 Reliability & Data Integrity:** Transactional multi-seller stock reservation, prevention of overselling under concurrent checkouts, immutable order and financial snapshots, valid state transitions across orders/payments/appeals/payouts, and DB constraints.
- **NFR-07 Maintainability:** Modular backend architecture, shared role/permission constants, and documented configuration.
- **NFR-08 Scalability:** Index-backed schema, stateless API design, and decoupled media/video/payment/courier adapters, and a separate background worker for scheduled and queued jobs.
- **NFR-09 Availability & Backup:** `99.5%` monthly uptime target, continuous WAL archiving with daily base backups, `30`-day retention, RPO `<= 5 min`, RTO `<= 4h`, and periodic restore drills.
- **NFR-10 Privacy:** Least-privilege API projections, PII protection, masked/filtered chat contact info, and audit-log access control.
- **NFR-11 Localization & Currency:** `ETB` default display currency; English UI with i18n/schema hooks for future Amharic support.
- **NFR-12 Deployment & Config:** Isolated dev, staging, and production environments with secret-manager/env injection.
- **NFR-13 Testing:** Automated unit, integration, multi-seller checkout concurrency, Telebirr verification and overpayment, chat-filter violation, customer-confirmed 24-hour appeal/payout-hold, and RBAC negative test suites required prior to sign-off.
- **NFR-14 Privileged Account Security:** Hardened Owner credentials, step-up auth for sensitive governance actions, immutable audit trails, and verified succession.

---

# Part 3: Business Rules and Constraints

1. Authentication is required for protected actions, in-platform chat, appeals, and all orders.
2. Only approved sellers can publish active product listings or short-form videos and mutate only their own shop/inventory/videos.
3. Prices must be `> 0`; stock must be `>= 0`; orders cannot exceed available stock.
4. Order records preserve purchase-time price, discounted merchandise, delivery-rule, calculated shipment-fee, commission, applicable setting-version, and currency snapshots.
5. Order, payment, appeal, and payout status changes must follow valid state-machine transitions.
6. A single customer checkout may span multiple sellers in one atomic transaction, creating **one seller-specific order per seller** linked to that checkout; checkout halts if any item has insufficient stock.
7. In-platform chat prohibits exchanging phone numbers, external contact details, or restricted media; violations trigger warnings and automated Admin/Super Admin alerts.
8. **24-Hour Escrow & Appeal Rule:** The clock starts when the customer confirms a shipment through OTP or in-app confirmation. The draft applies a separate window per shipment; aggregate payout eligibility for split shipments remains to be confirmed.
9. Default market is Ethiopia, default currency is `ETB`, and delivery target is a responsive web application.
10. Exactly one active Owner exists; Owner authority is independent of Super Admin status and read-only on ordinary operational records.
11. Only the Owner manages Super Admins, Owner succession, and emergency Admin overrides; Super Admins cannot manage peers or the Owner.
12. All privileged changes, appeal resolutions, payout releases, and Owner recovery/succession events are audited.

## 4. Owner Decision Status and Remaining Questions

The Owner-approved decisions in this version include configurable effective-dated settings with backend-enforced role permissions, the initial summed-item shipment-fee rule, a proposed 5% configurable commission rate, commission snapshots and rounding, 15-minute inventory reservations, a three-unpaid-checkout limit, split shipments, manual customer delivery confirmation, overpayment handling, both payout modes subject to provider support, and the 24-hour initial appeal window. These decisions do not constitute final approval of SRS Version 1.4.

The following details remain unresolved and must not be invented during implementation:

- Tax calculation, whether prices include or exclude tax, and tax allocation.
- Discount calculation and allocation across items, beyond using discounted merchandise as the commission base.
- Exact formulas and enabled alternatives for shipment-, item-, or quantity-based delivery-fee modes, including allocation when an order-item quantity is divided among shipments.
- Whether a split-shipment order uses one appeal per seller order or permits independent open appeals per shipment; the current ERD proposal limits one open appeal per seller order.
- Whether payout eligibility is evaluated independently per shipment or only after every shipment in the seller-specific order has cleared its appeal window.
- Whether a shipment can be partially delivered; if so, per-item delivery confirmation/quantity is needed to enforce the shipment-fee refund condition.
- Automatic payout activation until a supported provider reliably supports eligibility checks, duplicate prevention, and reconciliation.
- Applicable legal approval for holding marketplace funds through delivery and the appeal window, plus provider refund/disbursement capability.