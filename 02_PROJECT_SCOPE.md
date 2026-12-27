# 02 — PROJECT SCOPE

**Project Name:** Ethiopian Cultural Marketplace  
**Document:** Proposed Project Scope (v1.0 Release)  
**Version:** 1.1 – Proposed Scope  
**Status:** Pending Final Review and Approval  
**Prepared By:** Development Team  

---

## 1. Project Overview

The **Ethiopian Cultural Marketplace** is a production-ready, multi-vendor e-commerce platform designed to connect customers with individual and business sellers of authentic Ethiopian cultural products.

This document defines the proposed complete project scope (v1.0)—not an MVP. Project Scope Version 1.1 complements proposed SRS Version 1.4; both remain pending final Owner review and approval.

The platform initially targets customers in Ethiopia, uses **Ethiopian Birr (ETB)** as its default display currency, and provides dedicated operational and governance interfaces for five distinct actors.

---

## 2. Project Objectives

1. Deliver a centralized, production-grade digital marketplace for Ethiopian cultural products.
2. Support onboarding, verification, and shop management for both individual and business sellers.
3. Provide full product discovery—including a short-form vertical video feed—search, filtering, cart, multi-seller single-transaction checkout, and order lifecycle management.
4. Enable safe in-platform customer-to-seller messaging with anti-circumvention filtering (no phone numbers, external contact details, or restricted media sharing), automated warnings, and staff alerts.
5. Protect both buyers and sellers with a **24-hour appeal window after customer-confirmed delivery** and escrow-based payout release.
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
- Track orders and each shipment; submit an **appeal/dispute within the applicable 24-hour window** after customer-confirmed delivery if an issue occurs.
- Submit verified product reviews and ratings for eligible purchases.

### 3.2 Seller (Individual & Business)
- Register under the unified `SELLER` role with an explicit `INDIVIDUAL` or `BUSINESS` classification and verification dossier.
- Create and manage shop profiles, product listings, images, **short-form product videos**, pricing, and inventory.
- Communicate with customers via the moderated in-platform chat.
- Fulfill assigned orders while strictly isolated from other sellers' data.
- Receive payout only after applicable delivery confirmation and appeal-window requirements are met, with no open appeal; split-shipment payout aggregation remains pending confirmation.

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

## 4. In-Scope Features (Proposed v1.0 Release)

### 4.1 Authentication, Security & RBAC
- Registration, login, logout, password recovery, account verification, and privileged recovery workflows.
- Backend-enforced RBAC and permission checks on every protected route.
- Revocable sessions: short-lived access tokens with rotating refresh tokens, so suspension or role changes take effect immediately.
- Append-only audit logging for privileged actions (role changes, permission updates, approvals, overrides, appeal rulings, payout releases, succession).
- Effective-dated setting registry and append-only history; the Owner decides which roles may edit each setting and the backend enforces access. Never store secrets in setting tables.

### 4.2 Seller Onboarding & Shop Management
- Individual and business seller applications, document/verification status tracking, approval/rejection workflows, and status-based access controls.
- Shop profile management and product CRUD with stock/price validation.

### 4.3 Product Catalog, Search & Short-Form Video Feed
- Initial six Owner-approved root categories (seeded by T-03):
  - Traditional Clothing
  - Handicrafts and Jewelry
  - Home Decor and Furnishings
  - Coffee, Tea and Spices
  - Traditional Musical Instruments
  - Books and Art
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
- **Split Shipments and Delivery Fees:** A customer order may contain multiple shipments, including separate shipments for products from different sellers. Each shipment has independent status, tracking, customer delivery confirmation, and fee calculation. The approved initial fee rule sums the fees of all items in the shipment; free-delivery items contribute zero. The Owner can change the versioned fee-calculation rule, including shipment-, item-, or quantity-based modes. Record the applied rule and calculated fee and lock shipment contents and fees before payment. Alternate mode formulas remain unresolved.
- **Commission Snapshot:** Initial proposed rate is 5%, configurable by the Owner. Commission is calculated per order item from discounted merchandise amount, excluding tax and delivery; snapshot rate and calculated amount and round half-away-from-zero to two decimals. Rate changes do not affect existing orders.
- **Refunds:** Reverse commission proportionally when merchandise is refunded, capped at the original item commission. Refund a shipment delivery fee only when no item in that shipment has been delivered.
- Order history and controlled status transitions for customers, sellers, and authorized staff.

### 4.6 Post-Delivery 24-Hour Appeal Window & Escrow Payout Release
- **Delivery Confirmation:** Each shipment is confirmed manually by customer OTP or in-app confirmation. The seller cannot confirm delivery alone, and no automatic confirmation is permitted.
- **24-Hour Appeal Window:** The clock starts when the customer confirms the shipment; the initial window is 24 hours and is registered as a system setting and snapshotted for the order. The current proposal applies a separate window to each shipment; confirm this granularity and the aggregate payout gate before implementation.
- **Customer Appeals / Disputes:**
  - Within the applicable window, the customer may submit an **appeal** (e.g., wrong item, damaged item, missing item, counterfeit/quality mismatch) with description and supporting evidence, identifying the affected shipment, order item(s), or both.
  - Submitting an appeal automatically **freezes the affected payout funds** and routes the case to authorized Admins/Super Admins for resolution (appeal status `resolved`, with resolution type `refund`, `partial_refund`, or `release_to_seller`).
- **Delayed Seller Payout Rule:**
  - Funds collected at checkout are held by the platform during fulfillment and the 24-hour appeal window.
  - Payout is blocked while a relevant shipment is undelivered, its appeal window is open, or an applicable appeal is unresolved. The order-level release rule for split shipments remains pending confirmation.

### 4.7 Role Dashboards
- **Seller Dashboard:** Shop, products, short videos, inventory, incoming orders, moderated chat inbox, appeal notifications, and **pending vs. released payout status**.
- **Admin Dashboard:** Permission-gated user/seller reviews, catalog/video moderation, orders, **chat policy-violation alerts**, and **customer appeal/dispute resolution queue**.
- **Super Admin Dashboard:** Admin and permission management, operational oversight, audit logs, appeals/chat escalations, and delegated settings.
- **Owner Dashboard:** KPIs, revenue and escrow/payout summaries, business reports, Super Admin and succession controls, audit review, read-only operational views, and configurable system settings with per-setting role delegation.

### 4.8 Reviews & Ratings
- Purchase-verified reviews and ratings.
- Moderation by authorized Admins/Super Admins; read-only visibility for Owner.

### 4.9 Payment Processing (Telebirr)
- Telebirr integration with server-side payment verification, idempotency protection, and explicit states (`initiated`, `pending`, `successful`, `failed`, `expired`, `partially_refunded`, `refunded`); `successful` means provider-verified paid.
- Prevention of client-side or spoofed payment confirmations.
- Separation of **customer payment receipt** from **seller payout eligibility/disbursement**.
- Raw callback storage, scheduled reconciliation of unsettled payments, and a defined rule for payments that arrive after the stock reservation expired.
- Do not settle an underpaid checkout. If a verified payment exceeds the agreed total, preserve the original order, checkout, and payment amounts. The customer may request a refund of the excess; an Admin reviews and processes it, and the financial ledger records it.
- All money movements are recorded in a balanced, immutable double-entry ledger; `escrow_transactions.journal_reference` groups related entries. Do not create a separate journal-header table.

### 4.10 Delivery & Fulfillment Management
- Delivery address selection/creation at checkout, fulfillment mode assignment (seller-managed, platform-coordinated, or partner courier), multiple separately tracked shipments, customer OTP or in-app confirmation, and per-shipment delivery-fee calculation. Do not automatically confirm delivery after a fixed period.

### 4.11 Quality, Documentation & Handoff Deliverables
- Responsive web UI (desktop, tablet, and mobile browsers).
- Backend API, relational database schema/migrations, seed/test fixtures, and RBAC/checkout/escrow/chat-moderation test suites.
- Architecture/ER documentation, environment and deployment runbook, and production deployment configuration.

---

## 5. Deferred to Post-Launch Roadmap (Outside Proposed v1.0 Scope)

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
4. One customer order is a parent checkout that may span multiple sellers and shipments; it produces **one seller-specific order per seller**, with one or more shipments per seller order. Order items and shipments preserve historical price, discounted amount, delivery rule/fee, commission, and applicable setting-version snapshots.
5. In-platform chat strictly prohibits exchanging phone numbers, external contact details, or restricted media; violations trigger user warnings and automated Admin/Super Admin alerts.
6. **24-Hour Escrow & Appeal Rule:** The appeal clock begins at customer confirmation of a shipment by OTP or in-app confirmation. The draft applies a separate window per shipment; aggregate payout eligibility for split shipments remains unresolved.
7. RBAC permissions and ownership checks are enforced server-side (UI gating is never sufficient).
8. Exactly one active Owner account exists in normal operation; Owner succession requires a verified, auditable handover flow.
9. Payment confirmation requires provider-verified callbacks/queries; order, payment, appeal, and payout state transitions follow explicit state machines.

### 7.1 Remaining Business Requirements

- Tax treatment and discount calculation/allocation are not defined beyond calculating commission on discounted merchandise while excluding tax and delivery.
- Alternate shipment-, item-, or quantity-based delivery-fee formulas require Owner definition before being enabled.
- Confirm whether appeals and payout eligibility are independent per shipment or aggregated across all shipments in a seller-specific order.
- Confirm whether each shipment is delivered atomically or may be partially delivered; partial delivery would require item-level confirmation to enforce delivery-fee refunds.
- Automatic payouts remain gated on reliable supported-provider integration.

---

## 8. External Dependencies & Configuration

- Telebirr merchant credentials and gateway endpoint.
- Payment verification and refund support, and written confirmation that holding customer funds until the appeal window ends is permitted by applicable regulation. The Owner may configure manual or automatic payout mode. Manual payouts use Admin review, transfer, reference recording, and verification; automatic payouts must not be activated until supported provider integration reliably enforces eligibility, duplicate prevention, and reconciliation.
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
- Split-shipment contents, delivery-fee rule and calculated fee are snapshotted before payment; concurrent checkout attempts cannot oversell.
- Short-form video upload, moderation, playback, and product-linking workflows operate cleanly.
- In-platform chat blocks contact-info/media violations, displays a warning, and notifies Admins/Super Admins.
- Customer-confirmed shipment delivery starts the 24-hour appeal clock; there is no automatic delivery confirmation. Split-shipment window aggregation remains subject to Owner confirmation.
- Customer-requested excess-payment refunds require Admin review and appear in the immutable financial ledger without changing the original order/payment amounts.
- Telebirr server-side verification and idempotency flows pass.
- Privileged actions are captured in the append-only audit log.
- Production deployment configuration is verified and ready for handoff.

### Change Control
Any post-approval change to roles, permissions, payment/escrow/appeal rules, chat moderation policies, delivery contracts, or governance requires a documented change request with impact analysis before implementation.

---

**End of Document — Project Scope Version 1.1 (Pending Final Owner Approval)**