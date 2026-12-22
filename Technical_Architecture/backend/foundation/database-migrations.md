# Database Schema and Migrations — T-02

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation and Architecture  
**Task ID:** T-02  
**Task Name:** Database Schema and Migrations  
**Version:** 1.0  
**Status:** Planning Specification — Owner Decisions Recorded; Deferred Requirements Excluded

## 1. Objective

Create versioned PostgreSQL migrations for the marketplace schema using the
`node-pg-migrate` tooling established by T-01. The schema must follow the
[Database Design Document](<../../Database%20Design%20%28ERD%29/db_%20design.md>),
including Owner-approved decisions and clearly labeled unresolved proposals.

This task creates and evolves database structures. It does not implement
business seed data, application queries, or marketplace workflows.

## 2. Scope and Ownership

### T-02 owns

- Ordered, versioned migrations for the entities listed in Section 3.
- Column names, PostgreSQL types, defaults, identity columns, and structural
  primary-key and foreign-key relationships from the current ERD design.
- Data structures for checkout-time inventory reservations, provider webhook
  events, revocable sessions, seller payout items, and financial journal
  entries.
- Reversible development migrations and documentation for applying them.

### T-03 owns

- Verifying the primary keys and foreign-key relationships created by T-02,
  and adding the remaining uniqueness rules and business-rule `CHECK`
  constraints.
- Required indexes, partial unique indexes, ledger balance and immutability
  triggers, and other database integrity mechanisms.
- Initial role, permission, category, and system-setting seed data.

Coordinate the migrations so T-03 extends or verifies T-02's schema without
creating duplicate objects.

### Out of scope

- Customer, seller, product, or other development sample records.
- ORM-generated schemas or migrations; no ORM is permitted.
- Running migrations automatically when the API or worker starts.
- Production migration execution or automatic production rollback.
- Application-level validation and transaction workflows.

## 3. Schema Coverage

Create the tables and fields specified by the current ERD design, grouped as follows:

1. **Accounts and governance:** `roles`, `users`, `permissions`,
   `role_permissions`, `user_permissions`, `customer_profiles`,
   `seller_profiles`, `admin_profiles`, `super_admin_profiles`,
   `owner_profiles`, `owner_successors`, and `owner_recovery_events`.
2. **Addresses and seller verification:** `customer_addresses`,
   `seller_addresses`, and `seller_verification_records`, plus the T-18
   `seller_verification_submissions` and `seller_verification_upload_sessions`
   tables (pending T-18/T-02 approval).
3. **Catalog and moderation:** `categories`, `products`, `product_variants`,
   `product_images`, `product_videos`, `product_categories`,
   `product_approval_history`, and `video_moderation_history`.
4. **Cart and checkout:** `carts`, `cart_items`, `checkouts`, and
   `checkout_items`.
5. **Orders and inventory:** `orders`, `order_items`,
   `order_delivery_addresses`, `order_status_history`, `stock_reservations`,
   and `stock_movements`.
6. **Payments and refunds:** `payments`, `provider_webhook_events`, `refunds`,
   `refund_items`, and `refund_delivery_items`.
7. **Escrow and payouts:** `escrow_accounts`, `escrow_transactions`,
   `seller_payouts`, `payout_adjustments`, and `payout_items`.
8. **Delivery and appeals:** `courier_providers`, `deliveries`,
   `delivery_items`, `delivery_status_history`, `delivery_confirmation_otps`,
   `order_appeals`, `appeal_items`, `appeal_evidence`, and
   `appeal_status_history`.
9. **Chat, reviews, and operations:** `chat_conversations`,
   `chat_participants`, `chat_messages`, `chat_violation_events`,
   `chat_policy_warnings`, `product_reviews`, `audit_logs`, `notifications`,
   `system_settings`, `system_setting_versions`, and
   `system_setting_role_permissions`.
10. **Authentication:** `verification_codes` and `sessions`.

The schema must include:

- `product_variants.reserved_quantity` for checkout-time stock reservation.
- `provider_webhook_events` for preserving and deduplicating provider callbacks.
- `sessions` for hashed, rotating refresh-token records.
- `payout_items` to link payouts to the orders they pay.
- `system_setting_role_permissions` for Owner-delegated setting editors.
- `appeal_items` and `refund_delivery_items` to scope disputes and refunds to
  their affected order items or shipments.
- `escrow_transactions` journal fields (`journal_reference`, `direction`,
  `balance_bucket`, `amount`, and `currency`) for grouped debit/credit entries.
- `seller_verification_submissions` and `seller_verification_upload_sessions`
  per the T-18 specification, with `seller_profiles.verification_status` absent
  (single source of truth is submission status).

Do not store uploaded media files or plaintext passwords, verification codes,
refresh tokens, or provider secrets in PostgreSQL.

## 4. Migration Order

Use ordered migrations that respect table dependencies. The following is a
logical sequence; split or combine files when needed to keep each migration
clear and safely reversible:

1. Create foundational account and role tables.
2. Create role profiles, addresses, verification records, sessions, and owner
    governance records.
3. Create the system-setting registry, append-only versions, and role-edit
   permission table before order, delivery, and payout tables that reference
   setting versions.
4. Create categories and catalog tables, including variants and moderation
   history.
5. Create carts, checkouts, checkout items, orders, order items, and immutable
   purchase snapshots.
6. Create stock reservations and stock movements.
7. Create payments, provider webhook events, refunds, and item refund
   allocations.
8. Create escrow accounts and seller payouts, then escrow journal entries,
   payout adjustments, and payout items.
9. Create courier, delivery, delivery-item, status-history, OTP, and
    shipment-fee refund-allocation tables.
10. Create appeals, affected-item associations, evidence, and status history.
11. Create chat, review, audit, and notification tables.
12. Add remaining foreign keys for cyclic relationships after both referenced
    tables exist.

The final order must be verified against all foreign-key dependencies in the
current ERD design. Seed data must be provided separately by T-03.

## 5. Data-Type and Design Rules

- Use PostgreSQL 18 and `node-pg-migrate`, as specified by T-01.
- Use `BIGINT GENERATED ALWAYS AS IDENTITY` for ERD integer identifiers and
  `UUID` where the ERD specifies UUIDs.
- Use `NUMERIC(12,2)` for monetary amounts, `TIMESTAMPTZ` for date/time values,
  and `JSONB` only for fields identified as structured metadata or snapshots.
- Keep status fields as `VARCHAR` values compatible with the ERD. T-03 adds
  and verifies the allowed-value constraints.
- Preserve the ERD's `ETB` defaults and money separation: customer payment,
  escrow balance, and seller payout are distinct records.
- Do not hard-code a commission-rate default on order items. New checkouts
  must snapshot the effective system-setting value explicitly; later setting
  changes must not rewrite existing orders or ledger entries.
- Store object-storage references and metadata, not media binaries.
- Preserve order and checkout snapshots even when the source catalog records
  later change.
- Snapshot the applied delivery-fee rule/version and line/shipment calculation
  before payment; record each order item's discounted merchandise amount,
  commission rate/version, and commission amount.
- Preserve the original checkout and payment amounts for overpayments. Link
  excess refunds to the checkout/payment and post them through the ledger;
  never mutate the original records.
- Create database objects only in the application schema agreed for the
  environment; do not assume production credentials or schema names.

## 6. Migration Safety

- Every migration must have an `up` operation and a reviewed `down` operation
  where reversal is safe.
- Do not silently drop or rewrite business data in a rollback. When reversal
  could lose data, document the limitation and use a corrective forward
  migration in production.
- Do not execute migrations from API or worker startup.
- Development and test databases may use the documented migration command.
  Production migrations require the manual review, backup, approval, and
  execution procedure in T-01.
- Keep seeds separate from schema migrations and make them repeatable under
  T-03.
- Never include credentials, tokens, or real customer information in migration
  files or fixtures.

## 7. Owner Decisions and Deferred Requirements

The [ERD](../../Database%20Design%20%28ERD%29/db_%20design.md) records the
Owner-approved requirements and labels requirements that remain deferred.
T-02 must implement only requirements that have enough definition for a stable
schema; do not turn deferred alternatives into constraints or seeds.

### Owner-approved requirements

1. Use `system_settings` as the registry and `system_setting_versions` as
   append-only history. The Owner configures settings, chooses which roles may
   edit each setting, and the backend enforces those permissions. Record actor,
   time, prior values, and effective dates. Resolve a value using the latest
   `effective_from <= requested time`. Never store secrets or let a setting
   change rewrite existing orders or financial records.
2. The initial shipment-fee rule sums delivery fees for all items in a
   shipment; free-delivery items contribute zero. The Owner may configure
   shipment-, item-, or quantity-based fee rules in future, but only
   `sum_item_fees` is enabled until alternative formulas and allocation rules
   are defined. Snapshot the applied rule version and calculated fee with the
   checkout/order and shipment. Lock shipment contents and fees before payment.
3. Initial proposed commission is 5%, configurable through system settings.
   Calculate per item from discounted merchandise amount, excluding tax and
   delivery; snapshot the rate/version and amount on each order item and round
   to two decimal places using half-away-from-zero. Refund commission
   proportionally, capped at original item commission. Refund shipment fees
   only when no item in that shipment has been delivered.
4. Reservation TTL is 15 minutes; maximum three unpaid checkouts per customer.
   Release inventory after verified payment failure or expiry. For late
   verified payments, attempt to reserve again and initiate a full refund if
   unavailable. Prevent overselling under concurrent checkouts.
5. Support split shipments within one customer order, including shipments
   across sellers. Each shipment has status, tracking, customer delivery
   confirmation, and its own fee calculation. Appeals and refunds identify
   affected shipments or order items. A shipment is treated as delivered as a
   whole; partial item delivery within a shipment is not supported.
6. Never increase a paid order amount or mutate its original payment/order
   records. An overpayment may be refunded on customer request after Admin
   review; record the refund in the financial ledger. If an order cannot be
   fulfilled at its agreed price, use the cancellation/refund workflow.
7. Appeal window is initially 24 hours and recorded in system settings. A
   separate window applies to each shipment and starts on customer OTP or
   in-app delivery confirmation. Do not automatically confirm delivery. Keep
   one open appeal per seller-specific order.
8. Support Owner-configured manual and automatic payout modes and snapshot
   the mode on each payout. Manual mode is the initially selected and only
   currently usable mode. Automatic payouts remain unavailable until reliable
   provider support and applicable legal requirements are confirmed.
9. Use `escrow_transactions.journal_reference` for grouped debit/credit
   entries. Preserve double-entry accounting and immutable audit records; do
   not add a journal-header table.
10. Use SRS Version 1.4 as the proposed requirements baseline, pending final
     Owner review and approval. Project Scope Version 1.1 is complementary and
     also pending final approval.
11. Seller verification (T-18): store one dossier submission per attempt in
    `seller_verification_submissions` with a dossier-level status
    (`unsubmitted`, `submitted`, `under_review`, `approved`, `rejected`); each
    document belongs to one submission; `seller_verification_records` carries
    only document metadata/ownership via the submission (no document-level
    status or reviewer fields); `seller_verification_upload_sessions` stores
    short-lived, single-use upload capability owned by a seller/document type;
    `seller_profiles.verification_status` is removed so submission status is the
    single source of truth; historical submissions/decisions are preserved and
    not rewritten. Pending design choices (storage/MIME/size/scanning, private
    read mechanism, reapplication eligibility, identity type, notification on
    submit) must remain deferred and must not become schema constraints.

### Explicitly deferred requirements

- Tax treatment and discount calculation/allocation, beyond the approved
  commission base, remain undefined; this includes whether prices include tax
  and how any discount is allocated across order items. T-02 must not define
  or enable tax or discount behavior.
- Formulas for alternative shipment-, item-, or quantity-based delivery-fee
  modes, and allocation when an item quantity is divided among shipments,
  remain undefined. Only `sum_item_fees` is enabled; do not seed alternatives.
- The complete role-to-permission grant matrix is not specified. T-03 may seed
  the documented permission catalog only; it must not invent role grants.
- Detailed event-by-event financial posting rules and provider/refund
  capabilities, including legal requirements for holding funds through
  delivery and the appeal window, remain outside the defined schema behavior.

Do not encode deferred requirements as migration constraints, active settings,
or seed data.

## 8. Separate T-01 Dependency Status

This is a status check for the separate T-01 task, not additional T-02 scope.
T-01 is **not implemented or tested** in the current workspace. Its project
setup specification exists, but there is no backend source, package manifest,
locked dependencies, migration tooling, isolated test database, or test suite.
Before T-02 migrations can be executed and verified, T-01 must provide:

- Node.js project setup and locked dependencies, including PostgreSQL client
  and `node-pg-migrate`.
- Validated PostgreSQL configuration and a shared connection/pool module.
- Migration commands and an isolated test database.
- Automated test infrastructure and a test command for migration checks.
- Separate API and worker entrypoints, health checks, and graceful shutdown.
- Foundation documentation and the worker queue configuration.

Track all of this as the separate T-01 implementation task. T-01 completion
and test readiness must not be inferred from this T-02 planning document.

## 9. Testing and Acceptance Criteria

Use the isolated test database and migration tooling from T-01. Verify:

- [ ] A clean PostgreSQL database can apply all T-02 migrations in order.
- [ ] All tables and columns in Section 3 match the reviewed ERD design, with deferred business requirements explicitly excluded from schema behavior.
- [ ] Structural primary keys and foreign-key relationships are present and
  reference existing tables and columns.
- [ ] `reserved_quantity`, session token hashes, webhook event fields, payout
  items, and escrow journal fields are present.
- [ ] `system_settings`, `system_setting_versions`, and
  `system_setting_role_permissions` support secret-free, effective-dated,
  append-only settings with backend-enforced role delegation.
- [ ] Order, delivery, payout, refund, and appeal structures preserve the
  applicable setting versions, shipment/item targets, overpayment handling,
  and immutable agreed amounts.
- [ ] Migrations can be rolled back and reapplied in the isolated test database
  where their documented `down` operations are safe.
- [ ] Migration failure is visible and does not leave an undocumented partial
  schema.
- [ ] T-03 constraints and seed migrations can follow without duplicate
  objects.
- [ ] T-02 and T-03 ownership of structural keys, business constraints, and
  seed data is unambiguous and consistent with the master task list.
- [ ] Remaining requirements affecting schema and seed data are either
  approved or explicitly deferred before implementation migrations are
  finalized.
- [ ] No migration or seed operation runs automatically during application
  startup.
- [ ] No development sample data or secrets are included in schema migrations.

T-02 is complete when the migration set, migration instructions, and these
checks have been reviewed. This document does not claim that migrations have
been implemented or run.

## 10. Dependencies

- **T-01 — Backend Project Foundation:** provides PostgreSQL configuration,
  `node-pg-migrate`, and the approved migration execution process.
- **Database Design Document, Version 1.4:** schema source; Owner decisions
  are recorded and deferred business requirements remain excluded.
- **SRS Version 1.4:** proposed requirements baseline pending final Owner
  review and approval.
- **Project Scope Version 1.1:** complementary scope pending final Owner
  review and approval.
- **T-03 — Database Constraints and Seed Data:** follows T-02 and adds or
  verifies database integrity constraints and repeatable seed data.
- **T-18 — Seller Verification Dossier:** defines the submission/upload-session
  tables, dossier-level status, single-use sessions, and the removal of
  `seller_profiles.verification_status`; T-02 must document/verify these schema
  requirements but must not implement T-18 application logic. No T-18 migration
  has been created or run.
- **T-19 — Seller Application Moderation:** consumes
  `seller_verification_submissions` for start-review/approve/reject transitions
  and audit/notification events. T-19 requires no new business table under the
  current model; T-02 must ensure the submission columns, five-value `CHECK`,
  active-submission partial unique index, and moderation queue indexes exist.
  No T-19 migration has been created or run.
- **T-20 — Seller Publishing Restrictions:** read-only consumer of
  `seller_verification_submissions.status` for publish/activation eligibility
  and ownership enforcement. T-20 requires no new business table; T-02 must
  ensure the submission columns, indexes (including latest-terminal lookup),
  and partial unique active index exist. No T-20 migration has been created or
  run.
