# Database Constraints and Seed Data — T-03

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation and Architecture  
**Task ID:** T-03  
**Task Name:** Database Constraints and Seed Data  
**Version:** 1.0  
**Status:** Finalized Planning Specification — Ready for Implementation After T-01/T-02
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Purpose and Authority

T-03 verifies and completes the integrity layer for the database structures
created by T-02. It adds only constraints, indexes, triggers, and repeatable
seed data that belong to T-03. It must extend T-02 without duplicating its
tables, columns, primary keys, or foreign keys.

The source of schema meaning is the [Database Design Document](<../../../Database%20Design%20%28ERD%29/db_%20design.md>).
The schema-construction boundary is the [T-02 Database Schema and Migrations
specification](./database-migrations.md). The [Master Task List](../../../MASTER_TASK_LIST.md)
is authoritative for task IDs: T-03 is Database Constraints and Seed Data;
User Login is T-10.

The ERD contains Owner decisions dated 2026-12-21 that are newer than some
remaining-question text in T-02. T-03 follows the latest Owner decisions in
the ERD and the additional T-03 seed choices recorded below. T-02 must be
aligned with those decisions before its migrations are finalized.

## 2. Status and Preconditions

- T-01 has a finalized planning specification, but implementation and testing
  have not started.
- T-02 has a planning specification, but its migrations have not been
  implemented or tested.
- T-03 is planning-only. This document does not create application code,
  database objects, migrations, triggers, indexes, or seed scripts.
- T-03 migration implementation depends on T-01 migration tooling and an
  isolated PostgreSQL test database, plus a reviewed and applied T-02 schema.
- Production application of any T-03 migration remains subject to the manual
  review, backup, approval, and execution controls in T-01.

## 3. Ownership Boundary

| Area | T-02 responsibility | T-03 responsibility |
|---|---|---|
| Tables and columns | Create tables, columns, types, defaults, and identity definitions from the ERD | Verify that T-02 objects match the ERD; do not recreate or rename them |
| Primary and foreign keys | Create structural primary keys and foreign keys | Verify coverage and references; add only specifically approved missing integrity objects |
| Uniqueness and checks | Define columns and basic types | Add and verify remaining `UNIQUE`, partial unique, and row-level `CHECK` rules |
| Indexes | Create only indexes explicitly assigned to T-02 | Add required lookup, worker, partial, expression, and full-text indexes without duplicates |
| Triggers | Create no T-03-specific integrity triggers | Add documented settings type validation, financial immutability, journal balancing, and other database integrity triggers |
| Seed data | Keep seed data separate from schema migrations | Seed the approved role and permission catalog, categories, and initial system-setting versions |
| Workflows | No application workflows | Do not implement checkout, payment, refund, payout, authorization, or other service workflows |

T-03 must be delivered as migrations that follow the T-02 migration sequence,
plus repeatable seed operations. It must not edit or rewrite previously
applied T-02 migration history.

## 4. Approved Decisions and Explicit Deferrals

### 4.1 Owner-approved decisions carried into T-03

1. Use the existing `system_settings`, `system_setting_versions`, and
   `system_setting_role_permissions` structures. Settings are effective-dated,
   append-only, secret-free, and must not rewrite existing orders or financial
   records.
2. Resolve a setting at time `t` from the row with the greatest
   `effective_from` not later than `t`. A setting may not have two versions
   with the same setting and effective time.
3. Use the initial shipment delivery-fee rule `sum_item_fees`. Free-delivery
   items contribute zero. Other fee modes remain disabled until their formulas
   and allocation rules are approved.
4. Use an initial proposed commission rate of 5%, calculated per order item
   from the discounted merchandise amount, excluding tax and delivery, and
   rounded to two decimal places using half-away-from-zero rounding.
5. Use a 15-minute reservation TTL and a maximum of three unpaid checkouts
   per customer. Concurrent checkouts must not oversell inventory.
6. Apply a separate 24-hour appeal window to each shipment from customer OTP
   or in-app delivery confirmation. Keep one open appeal per seller-specific
   order.
7. Treat each shipment as delivered as a whole for delivery-fee refund
   eligibility in this phase. Partial item delivery within a shipment is not
   supported by this T-03 design. A delivery fee is refundable only when no
   item in that shipment has been delivered.
8. Use manual payout mode as the initial seeded active mode. Automatic payout
   remains unavailable until provider capabilities and applicable legal
   requirements are confirmed.
9. Use `escrow_transactions.journal_reference` to group balanced journal
   entries. Do not create a journal-header table.
10. Preserve immutable financial records. Corrections are made through
    compensating entries, not edits or deletion.
11. SRS Version 1.4 remains a proposed requirements baseline pending final
    Owner approval. Project Scope Version 1.1 is complementary and also
    pending final approval.

### 4.2 T-03 choices recorded for this planning specification

The following choices were provided by the Owner during preparation of this
document:

- Seed `payout_mode` as `manual`.
- Seed the six supplied marketplace categories as top-level categories with
  no child categories.
- Seed only permission names explicitly listed in the ERD. Do not invent
  additional permission names or role-to-permission grants.
- Defer tax and discount behavior until their calculation and allocation rules
  are defined. T-03 must not enable tax or discount behavior.
- Do not enable alternative shipment-fee formulas or item-level partial
  delivery behavior.

### 4.3 Deferred requirements

These are statements of scope and deferral, not questions for the
implementation team:

- Tax treatment and discount calculation/allocation are not defined. T-03
  must not add rules that assume tax inclusion or a discount allocation
  method.
- Alternate shipment-, item-, or quantity-based delivery-fee formulas remain
  disabled. The initial `sum_item_fees` rule is the only seedable rule.
- Partial delivery of items within a shipment is unsupported. Adding it
  requires approved item-level delivery evidence or delivered quantities and
  corresponding refund rules.
- The permission catalog below is seedable, but a complete role-to-permission
  grant matrix is not specified. No unspecified grants may be seeded.
- Automatic payout remains unavailable pending reliable provider support and
  confirmation of legal requirements for holding funds.
- Detailed event-by-event accounting postings remain subject to the approved
  financial workflow design. T-03 enforces journal integrity, not business
  posting policy.

## 5. T-03 Integrity Requirements

### 5.1 Verification of T-02 structure

Before adding T-03 objects, verify that:

- Every T-02 table and column in the T-02 schema coverage list exists with the
  ERD-specified name and PostgreSQL type.
- Every primary key and foreign key exists, references the intended columns,
  and uses the intended delete/update behavior.
- Identity and UUID defaults, nullability, and monetary/date types match the
  ERD.
- No object planned for T-03 already exists under another name or in an
  earlier migration.
- Circular relationships are created only after both referenced tables
  exist.

T-03 must report structural mismatches rather than silently changing the
meaning of the T-02 schema.

### 5.2 Row-level checks and uniqueness rules

Add or verify the following database rules. Where a rule already exists in
T-02, verify it and do not duplicate it.

| Area | Required integrity rule |
|---|---|
| Accounts | At least one of email or phone is present; email and phone are unique when supplied; account status is one of the ERD values; `token_version` is non-negative |
| Roles and permissions | The five role names are unique; permission names are unique; composite keys and user-permission uniqueness are verified; only one active duplicate permission assignment is allowed |
| Owner governance | A partial unique index permits at most one active Owner; provisioning must ensure an active Owner exists before production use |
| Profile records | Each role profile references one user only; role/profile consistency is verified by the authorized write path and integration tests |
| Addresses | At most one default customer address per customer and at most one default seller address per seller |
| Products | Product status and delivery type use the ERD's allowed values; product price is positive; delivery fee is non-negative; free delivery requires fee zero and fixed delivery requires fee greater than zero |
| Variants and stock | Variant price is positive; physical and reserved stock are non-negative; reserved stock cannot exceed physical stock; SKU is unique |
| Media and moderation | Image/video ordering and size/duration values are non-negative or positive as specified; moderation/status fields use the ERD's allowed values; at most one approved primary image per product |
| Categories | Category status uses the ERD's allowed values; a product-category pair is unique; each product has at most one primary category |
| Carts | Cart status uses the ERD's allowed values; item quantity is positive; each variant appears at most once per cart; a customer has at most one active cart |
| Checkout and orders | Checkout/order statuses use the ERD's allowed values; amounts are non-negative; item quantity and unit price are positive; line subtotal is consistent with quantity and unit price |
| Commission | Discounted merchandise amount is between zero and line subtotal; commission rate is between zero and one; commission amount is non-negative and matches the approved per-item rounding rule |
| Reservations | Reservation quantity is positive; reservation status uses the ERD's allowed values; one reservation exists per checkout item; active reservations use the configured TTL and do not exceed available stock |
| Payments and webhooks | Payment amount is positive; payment status uses the ERD's allowed values; provider transaction ID is unique when present; provider event identity is unique by provider and event ID |
| Refunds | Refund amount is positive; refund status and scope use the ERD's allowed values; refunded quantity and allocation amounts are non-negative; allocation rows are unique by their specified parent/target pair |
| Escrow accounts | Account type and status use the ERD's allowed values; no mutable balance columns are stored |
| Escrow entries | Amount is positive; direction is debit or credit; balance bucket, transaction type, and status use the ERD's allowed values; `reference_number` is unique |
| Payouts | Payout amount is positive; mode and status use the ERD's allowed values; payout item amounts are positive; one order has at most one active payout item |
| Deliveries | Fee is non-negative; fee type, delivery model, delivery method, and status use the ERD's allowed values; a free shipment fee is zero and a fixed shipment fee is positive |
| Delivery items | Quantity is positive; a delivery/order-item pair is unique; assigned quantities across shipments cannot exceed the purchased order-item quantity |
| Appeals | Appeal status, reason, and resolution type use the ERD's allowed values; disputed amount is non-negative; one open appeal exists per seller order; appeal target rows are unique |
| Chat and reviews | Status/type fields use the ERD's allowed values; conversation participant is unique; rating is from 1 through 5; a purchased order item can be reviewed at most once |
| System settings | Setting key is unique; value type is one of `integer`, `decimal`, `boolean`, `string`, or `json`; setting versions are unique by setting and `effective_from`; active setting-role delegation is unique |
| Authentication | Verification attempt counts and session fields use valid non-negative values; refresh-token hashes are unique; session status/expiry fields follow the ERD rules |

Every `VARCHAR` status, type, direction, mode, reason, and bucket field with
an enumerated value list in the ERD must receive a `CHECK` constraint using
that exact list. Values not listed in the ERD must not be added by T-03.
Where the ERD has not enumerated a field's allowed values, the mismatch must
be resolved in the ERD before the constraint is authored.

Cross-row and cross-table invariants must not be represented as ordinary
row-level `CHECK` constraints. They require a documented database trigger,
transaction-safe write-path guard, or an explicitly identified application
invariant with an integration test. This applies to order/checkout totals,
refund allocation totals, payout totals, shipment assignment totals, and
ownership consistency.

### 5.3 Concurrent unpaid-checkout limit

The approved limit is three open unpaid checkouts per customer. The ERD's
suggested partial unique index on customer and open-checkout status would
permit only one such checkout and is therefore not a valid enforcement
mechanism for the approved limit.

T-03 must not create that single-row partial unique index. The implementation
must use a transaction-safe customer-scoped admission guard that serializes
concurrent checkout creation, checks the current open count, and rejects a
fourth unpaid checkout. An ordinary non-unique partial index may support this
count. Integration tests must demonstrate that concurrent requests cannot
exceed three.

### 5.4 Inventory and reservation integrity

- Preserve the ERD's guarded atomic reservation update and consistent
  `variant_id` lock ordering.
- Keep `reserved_quantity` consistent with active reservation records through
  transactional updates and reconciliation tests.
- Prevent a reservation from being consumed, released, or expired more than
  once.
- Enforce reservation expiry using the checkout deadline and the
  `reservation_ttl_minutes` setting.
- Exercise concurrent checkout attempts against the isolated PostgreSQL
  database and prove that available stock never becomes negative and stock is
  never oversold.

T-03 does not implement checkout or worker behavior; those remain application
and worker responsibilities.

### 5.5 Settings integrity

- Validate that each `system_setting_versions.setting_value` JSON value
  matches the registered `system_settings.value_type`.
- Enforce unique `(system_setting_id, effective_from)` values.
- Provide an index supporting effective-time lookup by setting and
  `effective_from`.
- Prevent updates and deletes to existing setting-version rows. New values
  are new rows.
- Require a valid actor for user-originated changes; seed and system-originated
  changes may use a null actor as specified by the ERD.
- Require a `change_source` value from the ERD's allowed set.
- Keep setting-role delegations unique while active. Revocation preserves the
  history and permits a later grant.
- Do not store credentials, passwords, API keys, payment secrets, tokens, or
  other secrets in the setting registry or versions.
- Verify that setting changes and their audit records are committed
  atomically by the application integration test suite.

### 5.6 Financial ledger integrity

T-03 must provide and test the following database-level protections for
`escrow_transactions`:

1. Each journal is identified by `journal_reference`; there is no journal
   header table.
2. Every completed journal has at least two entries.
3. For each `journal_reference` and currency, total debits equal total
   credits. Validate at transaction commit so a journal can be inserted as
   multiple rows in one transaction.
4. Each entry has a positive amount, a valid debit/credit direction, a valid
   balance bucket, and a unique business-event `reference_number`.
5. `UPDATE`, `DELETE`, and `TRUNCATE` of financial entries are blocked for
   the application role. Corrections use compensating entries.
6. A duplicate business event cannot post a second journal entry set.
7. Reconciliation tests derive account and bucket balances from ledger
   entries, verify journal balance and posting integrity, and report
   discrepancies.
8. Open appeals prevent release of the affected funds through the application
   transaction path. T-03 does not decide event-specific posting amounts.

Balances are computed from immutable `escrow_transactions`; do not add
`balance`, `held_balance`, `eligible_balance`, `paid_balance`, or another
mutable balance summary column to `escrow_accounts`. The account/bucket
debit-credit convention and event-specific posting rules must be documented
before financial workflows are implemented; T-03 must not invent those
postings.

### 5.7 Append-only records

Protect these records from silent updates or deletion according to their
approved history requirements:

- `system_setting_versions`
- `escrow_transactions`
- `audit_logs`
- status-history and moderation-history records where the ERD requires
  preserved history

Where correction or retention procedures are not fully specified, retain the
record and use an explicit compensating or superseding record rather than
silently changing the historical row. Do not broaden immutability to ordinary
mutable operational records without an ERD requirement.

### 5.8 Seller verification (T-18) constraints

- `seller_verification_submissions.status` uses a `CHECK` limited to exactly
  `unsubmitted`, `submitted`, `under_review`, `approved`, `rejected`; status
  transitions are not enforced by a row `CHECK` (they are transaction/workflow
  rules with integration tests).
- `seller_verification_submissions.seller_id` is not null and references an
  existing seller; `submitted_at` is non-null only for non-`unsubmitted`
  statuses; the primary key is unique by definition.
- One **active** dossier submission per seller is allowed: a partial unique
  index on `seller_id` for statuses `submitted` and `under_review`. Terminal
  `approved`/`rejected` rows do not block history, so a rejected seller may
  create a new submission and a rejected row is preserved.
- `seller_verification_records.submission_id` is not null and references a
  submission. There is **no** document-level `verification_status`,
  `reviewed_by_user_id`, `review_notes`, or `reviewed_at` column; documents
  carry only document metadata/ownership. An optional unique
  `(submission_id, document_type)` applies only where the T-18 document catalog
  requires a distinct type; it must not imply that one document covers multiple
  types.
- `seller_verification_upload_sessions` has a unique ID (primary key) and
  `seller_id`; `expires_at` is later than `created_at`; `consumed_at` is
  nullable. Single-use is enforced by a conditional/consuming update in one
  transaction plus an integration test; the session is never reused or accepted
  after expiry.
- Cross-row rule: the upload session's seller and document type must match the
  associated submission/document. This is a write-path guard or trigger with
  an integration test, not an ordinary row `CHECK`.
- `seller_profiles.verification_status` must be absent (removed). No T-03 seed,
  constraint, or index may reference or recreate it. Any existing seed/constraint
  referencing the old column must be removed or adjusted.
- No `CHECK` is created for document status because documents have no status
  field; adding one would contradict the approved dossier-level-only model.

## 6. Required Indexes

T-03 must verify the following indexes from ERD query patterns. Reuse an
existing primary-key, unique, or foreign-key-supporting index when it covers
the same lookup. Do not create duplicate indexes.

### 6.1 Unique and partial unique indexes

- Unique non-null `users.email` and `users.phone`.
- Unique `roles.role_name`, `permissions.permission_name`, and
  `product_variants.sku`.
- Unique `provider_webhook_events(provider, provider_event_id)`.
- Unique `payments.provider_transaction_id` where it is not null.
- Unique `payments.merchant_reference`, idempotency keys, refund references,
  payout references, session refresh-token hashes, and ledger reference
  numbers as defined by T-02.
- One default customer address per customer.
- One default seller address per seller.
- One active cart per customer.
- One primary category per product.
- One approved primary image per product.
- At most one active Owner.
- One active Admin permission assignment per user and permission.
- One active escrow account per seller and currency where the account model
  applies that rule.
- One open appeal per seller-specific order, with open states
  `submitted`, `under_review`, and `awaiting_information`.
- One active payout item per order.
- At most one active dossier submission (`submitted`/`under_review`) per seller;
  terminal `approved`/`rejected` rows remain preserved.
- One upload session per session ID (primary key).
- One active setting-edit delegation per setting and role.
- One reservation per checkout item.
- One review per order item.

### 6.2 Lookup, worker, and reporting indexes

Verify or add indexes for:

- User role; product seller/status; variant product; video product/status;
  product-category category; cart customer; cart items by cart.
- Checkout customer/status and checkout items by checkout.
- Orders by checkout, customer, seller, status, and payout eligibility;
  order items by order.
- Payments by checkout and merchant reference; pending-payment reconciliation
  by initiation time and payment status.
- Refunds by order, checkout, and payment; refund allocations by order item or
  delivery.
- Escrow transactions by account, order, and `journal_reference`.
- Seller payouts by seller and payout status.
- Stock movements by variant and reservation; reservations by checkout and
  active expiry time.
- Deliveries by order; delivered shipments by appeal-window expiry; delivery
  items by delivery and order item; delivery history by delivery.
- Appeals by order and status; appeal items by order item.
- System-setting versions by `(system_setting_id, effective_from DESC)`;
  active setting-role delegations by setting and role.
- Conversations by customer and seller; messages by conversation; chat
  violations by status.
- Reviews by product; audit logs by actor and creation time; notifications by
  user.
- Held orders by seller/status and payout-window expiry.
- Active sessions by user.
- Seller verification submissions by seller and status (including active-status
  lookup), by `(status, submitted_at DESC)` for the moderation queue,
  `(status, decided_at DESC)` for terminal reporting, and
  `(seller_id, decided_at DESC)` for latest-terminal seller eligibility checks;
  upload sessions by seller and expiry time; verification records by submission.
- Products by the ERD-defined full-text search expression and trigram
  product-name search.

The open-checkout count index must be non-unique and partial on the statuses
used by the approved unpaid-checkout limit. It must not be used as a
substitute for the transaction-safe limit guard in Section 5.3.

## 7. Seed Data Specification

Seed operations must be separate from schema migrations, repeatable, and safe
to run more than once. Use stable natural keys and update only seed-owned
descriptive values. Never overwrite Owner-managed settings, permission
delegations, operational records, or user data during a re-run.

### 7.1 Roles

Seed exactly these unique role names:

- `customer`
- `seller`
- `admin`
- `super_admin`
- `owner`

### 7.2 Permission catalog

Seed only these permission identifiers explicitly listed in the ERD:

- `manage_customers`
- `manage_sellers`
- `view_products`
- `manage_products`
- `approve_products`
- `manage_product_videos`
- `moderate_product_videos`
- `manage_categories`
- `manage_orders`
- `manage_inventory`
- `manage_deliveries`
- `manage_appeals`
- `moderate_reviews`
- `moderate_chat`
- `view_chat_reports`
- `manage_payments`
- `manage_payouts`
- `view_escrow`
- `manage_admins`
- `manage_admin_permissions`
- `view_audit_logs`

Do not invent additional permission identifiers or default role-to-permission
grants. Unspecified `role_permissions` rows remain unseeded and authorization
uses the default-deny rule until the approved permission matrix is complete.
Do not seed `system_setting_role_permissions`; Owner delegation is a
runtime-governed action.

### 7.3 Categories

Seed these six categories as root categories. No child hierarchy is supplied
or implied:

- Traditional Clothing
- Handicrafts and Jewelry
- Home Decor and Furnishings
- Coffee, Tea and Spices
- Traditional Musical Instruments
- Books and Art

On each run, match a supplied category by its exact `category_name` and
`parent_category_id IS NULL`; insert only when that root category is absent.
If duplicate matching roots already exist, fail visibly rather than choosing
one. This T-03 seed does not add example products or sellers and does not
introduce an unapproved category identifier column or uniqueness rule.

### 7.4 Initial system-setting versions

Seed the following setting registry records and first versions. The initial
version is effective from the time the seed is applied, has
`change_source = 'seed'`, and has a null actor as permitted by the ERD.

| Setting key | Type | Initial value | Seed rule |
|---|---|---:|---|
| `reservation_ttl_minutes` | integer | `15` | Owner-approved |
| `max_open_checkouts` | integer | `3` | Owner-approved |
| `commission_rate` | decimal | `0.0500` | Initial proposed rate, Owner-configurable |
| `appeal_window_hours` | integer | `24` | Owner-approved; clock is per shipment |
| `delivery_fee_calculation_rule` | string | `sum_item_fees` | Only enabled delivery-fee formula |
| `payout_mode` | string | `manual` | Owner-selected initial active mode |

The setting registry descriptions must state purpose and validation range.
Versions are append-only and must not contain secrets. Seed execution must
not modify historical settings or existing order, payment, payout, or ledger
records.

### 7.5 Explicitly excluded seed data

- No development users, sellers, products, orders, payments, or sample
  financial records.
- No automatic payout mode.
- No alternative delivery-fee formula.
- No tax or discount rule.
- No partial item-delivery rule.
- No role-to-permission grants not explicitly approved.
- No setting-edit delegations.
- No Ethiopian location records in this T-03 seed. T-01 requires an
  independently sourced, documented, repeatable Ethiopia-only location seed.

## 8. Testing Requirements

Testing uses the isolated PostgreSQL test database and commands established
by T-01. No test may connect to staging or production.

### 8.1 Schema and constraint tests

- Apply T-02, then T-03, to a clean database in order.
- Verify all required unique, partial unique, and check constraints.
- Attempt invalid rows for each constrained value and confirm the database
  rejects them.
- Verify foreign-key and cross-table invariants through the transaction-safe
  paths or documented triggers.
- Confirm T-03 does not create duplicate T-02 objects.
- Confirm there is no one-open-checkout uniqueness constraint that conflicts
  with the approved maximum of three.

### 8.2 Concurrency and business-invariant tests

- Concurrent checkout creation never permits more than three unpaid
  checkouts for one customer.
- Concurrent reservation requests never oversell a variant.
- Reservation consume/release/expiry is idempotent and cannot decrement
  `reserved_quantity` more than once.
- Shipment-item quantities cannot exceed purchased item quantity.
- Item, shipment-fee, and overpayment refund allocations reconcile to their
  allowed balances and parent refund amounts.
- One order cannot receive multiple active payout items.
- One seller order cannot have multiple open appeals.

### 8.3 Settings and seed tests

- Run each seed operation twice and verify stable row counts and values.
- Verify all six categories remain root-level and are not duplicated.
- Verify only the listed role and permission identifiers are seeded.
- Verify unspecified role grants and setting-edit delegations are absent.
- Verify the six initial setting values and effective-time lookup behavior.
- Reject setting-version JSON values that do not match the registry type.
- Confirm existing setting versions cannot be updated or deleted by the
  application role.
- Confirm secrets are absent from all seed data.

### 8.4 Financial integrity tests

- A journal with fewer than two entries cannot commit.
- An unbalanced journal cannot commit.
- Balanced journals can be written atomically across multiple entries.
- Journals are balanced separately by currency.
- Duplicate business-event references are rejected.
- `UPDATE`, `DELETE`, and `TRUNCATE` of financial entries are rejected for
  the application role.
- Compensating entries remain possible and preserve the original journal.
- Account balance reconciliation detects a deliberately introduced mismatch
  in an isolated test fixture.

### 8.5 Migration and quality tests

- T-03 migrations can be applied after T-02 and safely rolled back/reapplied
  in the isolated database where documented reversal is safe.
- A failed migration is visible and does not leave an undocumented partial
  schema.
- Seed operations are independently repeatable and do not run at API or
  worker startup.
- Run the T-01 automated test command and meet its minimum 80% statement,
  branch, function, and line coverage requirement for the project test suite.

## 9. Acceptance Criteria

T-03 is complete only when:

- [ ] T-02 structure has been checked against the ERD without duplicating
  objects.
- [ ] Required row-level constraints, uniqueness rules, partial unique
  indexes, query indexes, and integrity triggers are documented and verified.
- [ ] Cross-row rules are enforced by an identified trigger or transaction-safe
  write-path guard and covered by PostgreSQL integration tests.
- [ ] The unpaid-checkout cap permits up to three and rejects a concurrent
  fourth checkout.
- [ ] Inventory reservations prevent overselling and remain consistent with
  `reserved_quantity`.
- [ ] The ledger enforces balanced, multi-entry journals by reference and
  currency, unique posting references, and immutability.
- [ ] Settings history is append-only, effective-dated, correctly typed, and
  secret-free.
- [ ] Seller verification enforces the five-value dossier status, one active
  submission per seller, preserved rejected/approved history, no document-level
  status/reviewer fields, single-use upload sessions with expiry, and absence
  of `seller_profiles.verification_status`.
- [ ] All approved role, permission-catalog, category, and setting seeds are
  repeatable and match Section 7 exactly.
- [ ] No unspecified permission grants or unresolved business rules are
  silently seeded or enforced.
- [ ] The test suite verifies clean apply, repeatable seed, invalid-data
  rejection, concurrency, immutability, and safe rollback behavior.
- [ ] No production migration or seed execution occurs without the T-01
  manual approval process.
- [ ] T-03 migration and seed instructions are documented.

## 10. Dependencies and Required Alignment

1. **T-01 — Backend Project Foundation:** provides locked dependencies,
   PostgreSQL configuration, `node-pg-migrate`, separate seed commands,
   isolated test database, automated testing, and production migration
   controls. T-01 is not implemented or tested yet.
2. **T-02 — Database Schema and Migrations:** provides all structures that
   T-03 extends. T-02 is not implemented or tested yet.
3. **Database Design Document Version 1.4:** defines schema semantics and the
   Owner decisions used by T-03. It remains a review draft.
4. **SRS Version 1.4:** proposed baseline pending final Owner approval.
5. **Project Scope Version 1.1:** complementary scope pending final Owner
   approval.
6. **RBAC design:** currently does not provide a complete role-to-permission
   grant matrix. T-03 seeds only the explicitly named permission catalog and
   does not invent grants.
7. **T-18 Seller Verification Dossier:** defines the new verification tables,
   the single dossier-level status, the removed profile status column, and the
   single-use upload-session behavior. T-03 must document/verify those schema
   and constraint requirements but must not implement T-18 application logic.
   No T-18 migration or seed has been created or executed.

T-02's Owner decision and deferred-requirement sections now match the latest
ERD and T-03 decisions: appeal windows are per shipment, one open appeal is
allowed per seller order, manual payout is initially selected, and
`sum_item_fees` is the only enabled delivery-fee rule. Tax, discounts,
alternative fee modes, partial-item delivery, and unspecified role grants
remain deferred.

The ERD now defines ledger-derived balances and no mutable escrow balance
columns. Financial debit-credit conventions and event-specific postings
remain to be documented before financial workflows are implemented.

Existing authentication and RBAC task documents contain legacy task numbers
that conflict with the Master Task List. This T-03 specification follows the
Master Task List; those auth-document references require a separate
documentation alignment.

## 11. Completion Status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-01 and T-02 are implemented and the T-02 migration set is applied to the isolated test database.
**Database changes:** None created or executed.  
**Approval status:** Pending Owner review; SRS and Project Scope remain
unapproved.
