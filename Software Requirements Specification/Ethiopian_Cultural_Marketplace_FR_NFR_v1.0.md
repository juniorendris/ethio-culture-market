# Ethiopian Cultural Marketplace
# Functional Requirements (FR) and Non-Functional Requirements (NFR)

**Document Version:** 1.4 – Final Release Specification  
**Project:** Ethiopian Cultural Marketplace  
**Status:** Pending Final Review and Approval  

---

# Part 1: Functional Requirements (FR)

## 1. Introduction

This document defines the functional requirements for the **Ethiopian Cultural Marketplace**, a responsive, multi-vendor web platform for discovering and purchasing Ethiopian cultural products. It specifies roles, permissions, functional behavior, governance boundaries, and business rules for the final v1.0 release.

## 2. User Roles and Governance

The system shall support five roles: **Customer**, **Seller**, **Admin**, **Super Admin**, and **Owner**.

### 2.1 Customer
- Browse, search, and filter products by category, price, availability, and seller; watch seller-posted short product videos.
- View product details, seller information, and verified reviews.
- Chat with sellers strictly within the platform under automated contact-sharing restrictions.
- Manage shopping cart, saved delivery addresses, profile, and order history/status.
- Complete multi-seller checkouts in a single transaction, track delivery, submit an **appeal/dispute within 24 hours** of confirmed delivery if needed, and submit reviews/ratings for eligible purchases.

### 2.2 Seller
- Register under the unified `SELLER` role with an `INDIVIDUAL` or `BUSINESS` classification in the seller profile.
- Manage own shop profile, product listings, images, **short-form product videos**, pricing, and inventory.
- Communicate with customers via the moderated in-platform chat.
- View and fulfill orders belonging strictly to the seller's shop.
- Receive payout release **only after delivery is confirmed and the 24-hour customer appeal window expires without an open appeal** (or after an appeal is resolved in the seller's favor).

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
- Require customer authentication, delivery address selection or creation, and atomic stock re-validation; support checkout of multiple products from different sellers in one transaction, creating the appropriate seller-specific orders under a single customer checkout; halt checkout and prompt cart adjustment if any product has insufficient stock. Stock is reserved atomically at checkout creation for a limited time (default 15 minutes) and a customer may hold at most 3 unpaid checkouts.

### FR-11: Order Management
- Share a single order record across customer and seller views with immutable purchase-time price/currency snapshots; link seller-specific orders back to their parent customer checkout; enforce valid status transitions and role access.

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
- Support create/update/lifecycle management of initial categories (traditional clothing, traditional shoes, handmade crafts, cultural accessories, traditional gifts) by authorized staff; read-only for Owner.

### FR-18: Payment Processing
- Integrate Telebirr with server-side verification, idempotency keys, and states (`PENDING`, `PAID`, `FAILED`, `REFUNDED`); reject unverified client confirmations.
- Separate customer checkout payment collection from seller payout release (see FR-27).
- Store every provider callback before processing, confirm payment only through server-side provider verification, reconcile unsettled payments on a schedule, and handle a payment that arrives after the reservation expired (re-reserve and confirm, otherwise refund in full).

### FR-19: Delivery Management
- Capture delivery address and fulfillment mode (seller-managed, platform-coordinated, or partner courier), persist shipment details, record delivery confirmation (`delivered_at`) that is established only by the customer's OTP or in-app confirmation and never by the seller alone, and trigger the 24-hour customer appeal window.

### FR-20: Super Administrator Management
- Enable Owner appointment, suspension, restriction, restoration, and removal of Super Admins; enable Super Admin management of Admins and delegated settings.

### FR-21: Owner Management and Authority
- Enforce single active Owner, independent authority, read-only operational scope, emergency Admin overrides, system settings, and audited succession.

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
- Start an inspection and appeal window immediately upon confirmed order delivery (`appeal_window_expires_at = delivered_at + appeal_window_hours`); the window length is a configurable system setting, default 24 hours.
- Allow the owning customer to submit an appeal within that window (reason, description, optional supporting evidence) if an order item is missing, damaged, wrong, or misrepresented.
- Immediately freeze seller payout eligibility for the affected order when an appeal is opened.
- Allow authorized Admins/Super Admins to review evidence and resolve the appeal (`resolved_refund`, `resolved_partial_refund`, `resolved_release_to_seller`) with full audit logging.

### FR-27: Escrow & Delayed Seller Payout Release
- Hold collected order funds in platform escrow during fulfillment and throughout the 24-hour post-delivery appeal window.
- Prevent seller payout release while an order is undelivered, within its 24-hour appeal window, or subject to an open appeal.
- Mark seller payout as `eligible` automatically only when `NOW() >= delivered_at + 24 hours` AND no open appeal exists (or when an appeal is resolved in the seller's favor).
- Record payout eligibility, holds, releases, and refund adjustments with immutable timestamps and actor references.
- Record every money movement as a balanced double-entry ledger journal, and allow an order to be paid out to the seller only once.

---

# Part 2: Non-Functional Requirements (NFR)

- **NFR-01 Security:** Strong password hashing, parameterized queries, input validation, secret management outside VCS, `403` RBAC enforcement, rate limiting keyed by account and IP, revocable sessions (short-lived access tokens with rotating refresh tokens), and protected privileged flows.
- **NFR-02 Performance:** Target `< 3s` p95 response for standard catalog/API reads under expected load with indexed queries and optimized image/video delivery.
- **NFR-03 Usability:** Clear role dashboards, intuitive swipeable short-video discovery, clear chat policy warnings, and explicit visual distinction between Owner governance and read-only operational views.
- **NFR-04 Responsiveness:** Adaptive layouts across desktop, tablet, and mobile viewports.
- **NFR-05 Browser Compatibility:** Verified against agreed modern desktop and mobile browser versions before release.
- **NFR-06 Reliability & Data Integrity:** Transactional multi-seller stock reservation, immutable order price snapshots, valid state transitions across orders/payments/appeals/payouts, and DB constraints.
- **NFR-07 Maintainability:** Modular backend architecture, shared role/permission constants, and documented configuration.
- **NFR-08 Scalability:** Index-backed schema, stateless API design, and decoupled media/video/payment/courier adapters, and a separate background worker for scheduled and queued jobs.
- **NFR-09 Availability & Backup:** `99.5%` monthly uptime target, continuous WAL archiving with daily base backups, `30`-day retention, RPO `<= 5 min`, RTO `<= 4h`, and periodic restore drills.
- **NFR-10 Privacy:** Least-privilege API projections, PII protection, masked/filtered chat contact info, and audit-log access control.
- **NFR-11 Localization & Currency:** `ETB` default display currency; English UI with i18n/schema hooks for future Amharic support.
- **NFR-12 Deployment & Config:** Isolated dev, staging, and production environments with secret-manager/env injection.
- **NFR-13 Testing:** Automated unit, integration, multi-seller checkout concurrency, Telebirr verification, chat-filter violation, 24-hour appeal/payout-hold, and RBAC negative test suites required prior to sign-off.
- **NFR-14 Privileged Account Security:** Hardened Owner credentials, step-up auth for sensitive governance actions, immutable audit trails, and verified succession.

---

# Part 3: Business Rules and Constraints

1. Authentication is required for protected actions, in-platform chat, appeals, and all orders.
2. Only approved sellers can publish active product listings or short-form videos and mutate only their own shop/inventory/videos.
3. Prices must be `> 0`; stock must be `>= 0`; orders cannot exceed available stock.
4. Order records preserve purchase-time price, delivery fee, and currency snapshots.
5. Order, payment, appeal, and payout status changes must follow valid state-machine transitions.
6. A single customer checkout may span multiple sellers in one atomic transaction, creating **one seller-specific order per seller** linked to that checkout; checkout halts if any item has insufficient stock.
7. In-platform chat prohibits exchanging phone numbers, external contact details, or restricted media; violations trigger warnings and automated Admin/Super Admin alerts.
8. **24-Hour Escrow & Appeal Rule:** Sellers cannot be paid until delivery is confirmed **and** 24 hours have passed with no open customer appeal (or an appeal is resolved in the seller's favor).
9. Default market is Ethiopia, default currency is `ETB`, and delivery target is a responsive web application.
10. Exactly one active Owner exists; Owner authority is independent of Super Admin status and read-only on ordinary operational records.
11. Only the Owner manages Super Admins, Owner succession, and emergency Admin overrides; Super Admins cannot manage peers or the Owner.
12. All privileged changes, appeal resolutions, payout releases, and Owner recovery/succession events are audited.