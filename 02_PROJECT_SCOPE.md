# 02 — PROJECT SCOPE

**Project Name:** Ethiopian Cultural Marketplace  
**Document:** Project Scope (Final Release)  
**Version:** 1.1 – Final Project Specification  
**Status:** Pending Final Review and Approval  
**Prepared By:** Development Team  

---

## 1. Project Overview

The **Ethiopian Cultural Marketplace** is a production-ready, multi-vendor e-commerce platform designed to connect customers with individual and business sellers of authentic Ethiopian cultural products.

This document defines the **complete Final Project scope (v1.0)**—not an MVP. All core commerce, storefront, multi-seller checkout, in-platform moderated chat, short-form product video discovery, seller operations, Telebirr payment verification, escrow/payout release rules, dispute/appeal workflows, delivery tracking, review moderation, role-based access control (RBAC), and governance capabilities are included in this release.

The platform initially targets customers in Ethiopia, uses **Ethiopian Birr (ETB)** as its default display currency, and provides dedicated operational and governance interfaces for five distinct actors.

---

## 2. Project Objectives

1. Deliver a centralized, production-grade digital marketplace for Ethiopian cultural products.
2. Support onboarding, verification, and shop management for both individual and business sellers.
3. Provide full product discovery—including a short-form vertical video feed—search, filtering, cart, multi-seller single-transaction checkout, and order lifecycle management.
4. Enable safe in-platform customer-to-seller messaging with anti-circumvention filtering (no phone numbers, external contact details, or restricted media sharing), automated warnings, and staff alerts.
5. Protect both buyers and sellers with a **24-hour post-delivery appeal window** and escrow-based payout release.
6. Implement strict backend-enforced RBAC across five actors with immutable audit logging.
7. Support verified Telebirr payment workflows with idempotency and state-machine enforcement.
8. Separate governance authority (Owner), operational administration (Super Admin), and permission-scoped daily operations (Admin).
9. Deliver complete technical documentation, test coverage, and deployment readiness for final handoff.

---

## 3. Target Users and System Actors

### 3.1 Customer
- Register, authenticate, recover passwords, and manage profiles and multiple saved delivery addresses.
- Browse, search, and filter products by category, price, availability, and seller; watch seller-posted short product videos.
- Chat with sellers strictly within the platform under automated contact-sharing restrictions.
- Manage shopping carts and complete multi-seller checkouts in a single transaction.
- Track orders and delivery confirmation; submit an **appeal/dispute within 24 hours** of confirmed delivery if an issue occurs.
- Submit verified product reviews and ratings for eligible purchases.

### 3.2 Seller (Individual & Business)
- Register under the unified `SELLER` role with an explicit `INDIVIDUAL` or `BUSINESS` classification and verification dossier.
- Create and manage shop profiles, product listings, images, **short-form product videos**, pricing, and inventory.
- Communicate with customers via the moderated in-platform chat.
- Fulfill assigned orders while strictly isolated from other sellers' data.
- Receive payout release **only after delivery is confirmed and the 24-hour customer appeal window passes without an active dispute** (or after Admin/Super Admin resolves the appeal in the seller's favor).

### 3.3 Administrator (Admin)
- Execute daily marketplace tasks strictly within permissions assigned by the Super Admin:
  - Customer and seller account management and application review (approve/reject).
  - Product, short-video, and category management and moderation.
  - Order monitoring, fulfillment support, and **customer appeal/dispute resolution**.
  - Review moderation and **in-platform chat policy-violation alerts**.
- Prohibited from managing Admin accounts, Super Admin accounts, or the Owner account.

### 3.4 Super Administrator (Super Admin)
- Create, update, suspend, and revoke Admin accounts and granular Admin permissions.
- Oversee marketplace operations (products, videos, categories, inventory, orders, appeals, chat moderation alerts, users, reviews).
- View privileged audit logs.
- Access system-level settings only when explicitly delegated by the Owner.
- Prohibited from managing other Super Admin accounts or modifying the Owner account.

### 3.5 Marketplace Owner (Owner)
- Highest governance authority; enforces the **exactly-one-active-Owner** invariant.
- Appoint, suspend, restrict, restore, or remove Super Admin accounts.
- Exercise emergency override authority over Admin accounts and permissions.
- Manage system-level settings, Owner succession/transfer workflows, and business/revenue/payout reporting.
- Access ordinary marketplace operational resources (products, videos, inventory, orders, appeals, chat alerts, categories, users, reviews) in **read-only mode** by default (no automatic write access).

---

## 4. In-Scope Features (Final Project v1.0)

### 4.1 Authentication, Security & RBAC
- Registration, login, logout, password recovery, account verification, and privileged recovery workflows.
- Backend-enforced RBAC and permission checks on every protected route.
- Revocable sessions: short-lived access tokens with rotating refresh tokens, so suspension or role changes take effect immediately.
- Append-only audit logging for privileged actions (role changes, permission updates, approvals, overrides, appeal rulings, payout releases, succession).

### 4.2 Seller Onboarding & Shop Management
- Individual and business seller applications, document/verification status tracking, approval/rejection workflows, and status-based access controls.
- Shop profile management and product CRUD with stock/price validation.

### 4.3 Product Catalog, Search & Short-Form Video Feed
- Initial categories:
  - Traditional Ethiopian clothing
  - Traditional Ethiopian shoes
  - Handmade crafts
  - Cultural accessories
  - Traditional gifts
- Search, category filtering, price range filtering, stock availability, moderation status, and seller attribution.
- **Short-Form Product Video Feed:** Vertical, swipeable short-video feed (TikTok-style) where approved sellers post concise showcase videos linked directly to their product listings, subject to moderation rules. Uploads are size/length limited (default 60 seconds, 100 MB) and processed by a managed video service with adaptive streaming for mobile networks.

### 4.4 In-Platform Moderated Chat (Customer ↔ Seller)
- Real-time or persistent in-platform messaging thread between a customer and seller tied to a product or order context.
- **Anti-Circumvention Guardrails:**
  - Automatically detects and **blocks** phone numbers, email addresses, external messaging links/handles, and disallowed media/image attachments intended to move transactions off-platform.
  - Sends an **immediate warning** to the offending user explaining the policy violation.
  - Records the violation event and **automatically notifies** responsible **Admins / Super Admins** for review and potential account action.
  - Message text is normalised before matching (Ethiopic numerals, spaced or spelled-out digits, zero-width characters) and users can report contact-sharing attempts, because pattern matching alone is easy to bypass.

### 4.5 Shopping Cart, Multi-Seller Checkout & Order Lifecycle
- Cart management with stock validation and immutable price/currency snapshots at purchase.
- **Multi-Seller Single-Transaction Checkout (FR-10):**
  - Requires customer authentication, delivery address selection or creation, and atomic stock re-validation.
  - Supports checking out **multiple products from different sellers in one transaction**, creating **seller-specific child orders grouped under a single customer checkout record**.
  - **All-or-nothing validation:** Halts checkout and prompts cart adjustment if any item in the cart has insufficient stock.
  - **Stock reservation:** Stock is reserved atomically for a limited time (default 15 minutes); a customer may hold at most 3 unpaid checkouts.
- Order history and controlled status transitions for customers, sellers, and authorized staff.

### 4.6 Post-Delivery 24-Hour Appeal Window & Escrow Payout Release
- **Delivery Confirmation:** Records when an order is delivered (e.g., via delivery OTP/confirmation timestamp). The OTP is issued to the customer; the seller cannot confirm delivery alone.
- **24-Hour Appeal Window:** Immediately after confirmed delivery, the order enters a **24-hour buyer inspection and appeal window** (`appeal_window_expires_at = delivered_at + 24 hours`).
- **Customer Appeals / Disputes:**
  - Within those 24 hours, the customer may submit an **appeal** (e.g., wrong item, damaged item, missing item, counterfeit/quality mismatch) with description and supporting evidence.
  - Submitting an appeal automatically **freezes seller payout** for that order and routes the case to authorized Admins/Super Admins for resolution (`resolved_refund`, `resolved_partial_refund`, or `resolved_release_to_seller`).
- **Delayed Seller Payout Rule:**
  - Funds collected at checkout are held by the platform during fulfillment and the 24-hour appeal window.
  - The seller becomes **eligible for payout only after** `NOW() >= delivered_at + 24 hours` **AND** no open appeal exists on that order (or an appeal is resolved in the seller's favor).

### 4.7 Role Dashboards
- **Seller Dashboard:** Shop, products, short videos, inventory, incoming orders, moderated chat inbox, appeal notifications, and **pending vs. released payout status**.
- **Admin Dashboard:** Permission-gated user/seller reviews, catalog/video moderation, orders, **chat policy-violation alerts**, and **customer appeal/dispute resolution queue**.
- **Super Admin Dashboard:** Admin and permission management, operational oversight, audit logs, appeals/chat escalations, and delegated settings.
- **Owner Dashboard:** KPIs, revenue and escrow/payout summaries, business reports, Super Admin and succession controls, audit review, and read-only operational views.

### 4.8 Reviews & Ratings
- Purchase-verified reviews and ratings.
- Moderation by authorized Admins/Super Admins; read-only visibility for Owner.

### 4.9 Payment Processing (Telebirr)
- Telebirr integration with server-side payment verification, idempotency protection, and explicit payment states (`PENDING`, `PAID`, `FAILED`, `REFUNDED`).
- Prevention of client-side or spoofed payment confirmations.
- Separation of **customer payment receipt** from **seller payout eligibility/disbursement**.
- Raw callback storage, scheduled reconciliation of unsettled payments, and a defined rule for payments that arrive after the stock reservation expired.
- All money movements are recorded in a balanced, immutable double-entry ledger; seller payouts are linked to the orders they pay.

### 4.10 Delivery & Fulfillment Management
- Delivery address selection/creation at checkout, fulfillment mode assignment (seller-managed, platform-coordinated, or partner courier), delivery confirmation OTP/proof, and shipment status tracking.

### 4.11 Quality, Documentation & Handoff Deliverables
- Responsive web UI (desktop, tablet, and mobile browsers).
- Backend API, relational database schema/migrations, seed/test fixtures, and RBAC/checkout/escrow/chat-moderation test suites.
- Architecture/ER documentation, environment and deployment runbook, and production deployment configuration.

---

## 5. Deferred to Post-Launch Roadmap (Outside v1.0 Final Scope)

These items are intentionally **deferred** beyond v1.0 so the final project remains verifiable and deliverable:

- Native Android and iOS mobile apps.
- AI-powered personalized feed/recommendation engines (beyond standard chronological/category/popularity video feeds).
- Multi-currency billing and international cross-border expansion.
- Automated warehouse robotics and real-time GPS vehicle telemetry.
- Loyalty/rewards programs and live streaming commerce.

---

## 6. Supported Platforms & Localization

- **Platforms:** Responsive web application across modern desktop, tablet, and mobile browsers.
- **Default Currency:** Ethiopian Birr (`ETB`).
- **Default UI Language:** English for v1.0 (with schema/i18n hooks prepared for future Amharic localization unless client sign-off mandates full Amharic UI in v1.0).

---

## 7. Core Business Rules & Constraints

1. Authentication is required for protected account actions, chat, appeals, and all order placement.
2. Only verified/approved sellers may publish active product listings or short-form videos; sellers may only mutate their own shop, catalog, videos, and fulfillment records.
3. Prices must be greater than zero; stock quantities cannot be negative; checkout enforces stock ceilings atomically across all sellers in a single transaction.
4. One customer checkout may span multiple sellers and produces **one seller-specific order per seller** under a shared checkout group; order line items preserve historical prices and delivery fees.
5. In-platform chat strictly prohibits exchanging phone numbers, external contact details, or restricted media; violations trigger user warnings and automated Admin/Super Admin alerts.
6. **24-Hour Escrow & Appeal Rule:** Sellers cannot be paid until delivery is confirmed **and** the 24-hour customer appeal window has elapsed with no open appeal (or an appeal is resolved).
7. RBAC permissions and ownership checks are enforced server-side (UI gating is never sufficient).
8. Exactly one active Owner account exists in normal operation; Owner succession requires a verified, auditable handover flow.
9. Payment confirmation requires provider-verified callbacks/queries; order, payment, appeal, and payout state transitions follow explicit state machines.

---

## 8. External Dependencies & Configuration

- Telebirr merchant credentials and gateway endpoint.
- Written confirmation from Telebirr that payment verification, refunds and seller disbursement (payout) APIs are available, and confirmation that holding customer funds until the appeal window ends is permitted by applicable regulation. Until confirmed, seller payouts are performed manually by an Admin and recorded (system setting `payout_mode`).
- Object/media storage and video streaming/transcoding provider (for product images and short-form videos).
- Transactional email/notification delivery service.
- SMS delivery provider for OTP verification.
- Background job processing (worker) for reservation expiry, payment reconciliation, payout eligibility, notifications and media processing.
- Hosting, deployment, and domain/DNS infrastructure.
- Agreed delivery and logistics partners.

Finalized provider configs, webhook secrets, and SLA boundaries are documented in the deployment runbook prior to go-live.

---

## 9. Acceptance Criteria & Change Control

### Acceptance Criteria
- All five actor workflows operate as specified.
- RBAC negative tests pass (unauthorized and cross-tenant access are rejected by the backend).
- Multi-seller single-transaction checkout atomically validates stock and creates seller-specific orders under one checkout record (halting if any item lacks stock).
- Short-form video upload, moderation, playback, and product-linking workflows operate cleanly.
- In-platform chat blocks contact-info/media violations, displays a warning, and notifies Admins/Super Admins.
- The 24-hour post-delivery appeal window holds seller payout, allows buyer appeals, freezes payout on open appeals, and releases payout eligibility after 24 hours when undisputed.
- Telebirr server-side verification and idempotency flows pass.
- Privileged actions are captured in the append-only audit log.
- Production deployment configuration is verified and ready for handoff.

### Change Control
Any post-approval change to roles, permissions, payment/escrow/appeal rules, chat moderation policies, delivery contracts, or governance requires a documented change request with impact analysis before implementation.

---

**End of Document — Project Scope (Final Release v1.1)**