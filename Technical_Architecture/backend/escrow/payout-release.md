# Task: Payout Eligibility Worker

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Task ID:** T-61  
**Task Name:** Payout Eligibility Worker  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/escrow/payout-release.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-61` |
| Task Name | Payout Eligibility Worker |
| Milestone | 9 — Appeals, Escrow, and Seller Payouts |
| Layer | Backend (Background Worker via `pg-boss` + Transactional Services) |
| Folder | `backend/src/features/escrow/` |
| Primary Tables | `orders`, `deliveries`, `order_appeals`, `refunds`, `escrow_transactions`, `payout_items` |
| Referenced Tables | `seller_profiles`, `order_status_history`, `notifications`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-47`, `T-51`, `T-52`, `T-53`, `T-58`, `T-59`, and `T-60` are implemented and test-ready (`T-70` delivers notifications; `T-92` receives reconciliation alerts) |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §1.4, §9.1, §12.1–12.2, §13.3, §14.1, §15.1, §26); open items flagged in §3 |

---

## 2. Objective

Implement the automated **background worker jobs** (running in the separate `T-01` `pg-boss` worker process) that:

1. **Evaluate seller-order payout eligibility** and release held escrow funds (`held → eligible`) **only** after:
   - **every** shipment (`deliveries`) belonging to that seller-specific order has been **customer-confirmed** (`delivery_status = 'delivered'`, `delivered_at IS NOT NULL`),
   - **every** shipment's snapshotted 24-hour appeal window has **elapsed** (`NOW() > appeal_window_expires_at`),
   - there is **no open appeal** (`order_appeals`) and **no pending/processing refund** (`refunds`), and
   - no active payout (`payout_items`) already exists for the order.
2. **Post balanced double-entry release journals** into `escrow_transactions` via `T-58` (`journal_reference = 'release:<order_id>'`, `D SELLER/held` → `C SELLER/eligible`) and atomically update `orders.payout_eligibility_status = 'eligible'` in the **same** database transaction.
3. **Prevent duplicate releases and duplicate payouts** using row-level locks (`FOR UPDATE SKIP LOCKED`), deterministic `reference_number` uniqueness, and `payout_items` active-order checks.
4. **Run nightly ledger reconciliation** across `escrow_transactions`, `escrow_accounts`, `orders`, and `payout_items` to verify double-entry balance, non-negative bucket balances, and projection consistency — raising alerts (`T-92` / `notifications`) on any anomaly without silently mutating historical records.

**Hard prohibitions:**

- **Never** confirm delivery automatically or release funds for an order with any unconfirmed shipment.
- **Never** release funds while any shipment's `appeal_window_expires_at` is `NULL` or `>= NOW()`.
- **Never** release funds when an open appeal exists (`submitted`, `under_review`, `awaiting_information`), when `orders.payout_eligibility_status` is `'suspended'`, or when any `refunds` row for the order is `'pending'` or `'processing'`.
- **Never** release funds twice for the same `order_id` or for an order that already has an active `payout_items` row.
- **Never** initiate bank/Telebirr money transfers directly in `T-61` (actual payout requests, manual Admin review/verification, and disbursement belong to `T-62`).
- **Never** store mutable balance columns on `escrow_accounts` or modify/delete existing `escrow_transactions` rows during reconciliation.

---

## 3. Source Conflicts and Open Decisions

| # | Topic | Source Conflict / Open Question | Handling in `T-61` |
|---|---|---|---|
| 3.1 | **Split-shipment aggregation** | `MASTER_TASK_LIST.md` (`T-61`) and `SRS v1.4` (`FR-27`) contain earlier wording saying *"Split-shipment aggregation remains subject to Owner confirmation."* However, `db_ design.md` v1.4 §1.4 (*Approved on 2026-12-21*) explicitly approves: *"The seller order's payout gate opens only when every shipment of that order has been customer-confirmed, each shipment's appeal window has elapsed, and no appeal for the order is open or decided against the seller."* | Follow the **latest dated Owner approval (2026-12-21)**: require **all** shipments of the `order_id` to be confirmed and past their `appeal_window_expires_at`. Preserve the note that final sign-off on `SRS v1.4` remains pending. |
| 3.2 | **`seller_profiles.payout_status` gating** | `db_ design.md` §4.6.2 defines `seller_profiles.payout_status` (`pending_setup`, `active`, `restricted`, `suspended`) and §23.12 notes checking payout restrictions. It is not explicitly specified whether a `suspended`/`restricted` seller profile blocks `held → eligible` ledger movement or blocks `T-62` disbursement only. | `T-61` evaluates **order-level** eligibility (`held → eligible`) once delivery and appeal gates clear, and `T-62` enforces `seller_profiles.payout_status === 'active'` before initiating/approving any payout disbursement. Flag for Owner confirmation if `restricted`/`suspended` sellers should also block `T-61` release. |
| 3.3 | **`T-51` transition after `partial_refund`** | In `T-60` §3.3, an order with a succeeded `partial_refund` retains a positive `held` balance, with `order_status` left as `'disputed'` (since `T-51` currently only defines `disputed → completed` for seller's favor and `disputed → cancelled` for full refund). | When `T-61` releases remaining `held` funds for an order with `order_status IN ('delivered', 'disputed')`, call `T-51` `transitionOrder(orderId, 'completed', null, ...)` if supported, or flag `T-51` to explicitly allow `disputed → completed` after partial-refund settlement. |
| 3.4 | **Schedule intervals** | Neither `SRS v1.4` nor `db_ design.md` fixes the exact sweep interval (beyond *"nightly reconciliation"*). | Make the eligibility sweep cron/interval and nightly reconciliation cron configurable via validated `T-01`/`T-05` environment variables (proposed defaults: every `5 minutes` for eligibility sweep; `02:00 UTC` daily for nightly reconciliation). |

---

## 4. API Documentation

`T-61` is a **background worker module** (`pg-boss`), not a public HTTP API.

- It exposes **no** customer, seller, or public HTTP endpoints.
- Reconciled financial reports and summaries are exposed over HTTP by **`T-63` (Finance Reporting)**.
- Internal worker handlers and services live in `backend/src/features/escrow/workers/` and `backend/src/features/escrow/services/`, started by the `T-01` worker entrypoint.

---

## 5. Worker Jobs and Processing Logic

### 5.1 Job 1: `escrow.payout-eligibility-sweep`

**Schedule:** Periodic (`pg-boss` schedule, proposed default `*/5 * * * *`), singleton/locked per batch so overlapping runs do not collide.

#### Candidate Selection Query (Parameterized)

Select candidate `order_id`s (bounded batch size, e.g., `100` per run, ordered by `orders.appeal_window_expires_at ASC, orders.order_id ASC`) where:

1. `orders.payout_eligibility_status = 'held'`
2. `orders.payment_status IN ('successful', 'partially_refunded')`
3. `orders.order_status NOT IN ('pending_payment', 'cancelled', 'completed')`
4. `orders.appeal_window_expires_at IS NOT NULL AND orders.appeal_window_expires_at < NOW()`
5. **Every** shipment in `deliveries` for `orders.order_id` satisfies:
   - `delivery_status = 'delivered'`
   - `delivered_at IS NOT NULL`
   - `appeal_window_expires_at IS NOT NULL`
   - `appeal_window_expires_at < NOW()`
   - *(and `EXISTS (SELECT 1 FROM deliveries d WHERE d.order_id = o.order_id)` — an order with zero shipments cannot be released)*
6. `NOT EXISTS` any row in `order_appeals` for `o.order_id` with `appeal_status IN ('submitted', 'under_review', 'awaiting_information')`
7. `NOT EXISTS` any row in `refunds` for `o.order_id` with `refund_status IN ('pending', 'processing')`
8. `NOT EXISTS` any row in `payout_items` for `o.order_id` with `item_status = 'active'`

#### Per-Order Release Transaction (`BEGIN ... COMMIT`)

For each candidate `order_id`, execute an isolated transaction so one bad order never blocks other valid orders:

1. Lock the order row: `SELECT * FROM orders WHERE order_id = $1 FOR UPDATE SKIP LOCKED`. If skipped or `payout_eligibility_status !== 'held'`, `ROLLBACK` and continue.
2. Re-verify all 8 eligibility conditions inside the transaction against `deliveries`, `order_appeals`, `refunds`, and `payout_items` (preventing race conditions with concurrent `T-59` appeal submission or `T-60` refund creation).
3. Check idempotency: query `escrow_transactions` for `journal_reference = 'release:' || order_id`.
   - If already present, ensure `orders.payout_eligibility_status` matches (`'eligible'`), `COMMIT`, and continue without inserting duplicate rows.
4. Derive order-level escrow balances via `T-58` `getDerivedOrderBalances(client, orderId)`:
   - Let `heldBalance = derivedBalances.sellerHeld` (exact minor units).
   - **If `heldBalance <= 0.00`** (for example, 100% refunded after `T-60`/`T-62`):
     - Do **not** insert a zero-amount journal (`escrow_transactions.amount > 0` constraint).
     - Set `orders.payout_eligibility_status = 'not_eligible'`, `updated_at = NOW()`.
     - `COMMIT` and continue.
5. Resolve the seller's `escrow_account_id` (`account_type = 'SELLER'`, `seller_id = orders.seller_id`, `currency = orders.currency`).
6. Post the balanced release journal via `T-58` `escrowLedgerService.postJournal(client, ...)`:
   - `journalReference`: `"release:<order_id>"`
   - `currency`: `orders.currency`
   - Entries:
     1. `D` `SELLER` / `held` — `heldBalance` (`transaction_type = 'funds_released'`, `reference_number = "release:<order_id>:held_debit"`, `order_id = orderId`)
     2. `C` `SELLER` / `eligible` — `heldBalance` (`transaction_type = 'funds_released'`, `reference_number = "release:<order_id>:eligible_credit"`, `order_id = orderId`)
7. Update `orders`:
   - `payout_eligibility_status = 'eligible'`
   - `updated_at = NOW()`
   - If `orders.order_status IN ('delivered', 'disputed')`, call `T-51` `transitionOrder(orderId, 'completed', null, 'All shipment appeal windows elapsed; funds released to eligible.', client)`.
8. Insert outbox `notifications` row (`user_id = sellerUserId`, `notification_type = 'escrow_updated'`, `related_entity_type = 'order'`, `related_entity_id = orderId`) informing the seller that order funds are now eligible for payout.
9. Insert `audit_logs` row (`actor_user_id = NULL`, `action = 'escrow.payout_eligible'`, `target_user_id = sellerUserId`, `entity_type = 'order'`, `entity_id = orderId`, `details = { orderNumber, releasedAmount: heldBalance, journalReference }`).
10. `COMMIT`. On any error, `ROLLBACK`, log structured error (`T-04`), and alert monitoring (`T-92`) without crashing the remaining batch.

---

### 5.2 Job 2: `escrow.nightly-reconciliation`

**Schedule:** Daily cron via `pg-boss` (proposed default `0 2 * * *` UTC).

**Processing steps (read-only verification + alert emission — never mutates historical ledger rows):**

1. Call `T-58` `reconcileLedgerBalances(client, { currency: 'ETB' })` to verify:
   - **Journal balance:** Every `(journal_reference, currency)` in `escrow_transactions` has `COUNT(*) >= 2` and `SUM(D) === SUM(C)`.
   - **Non-negative bucket invariants:** Derived balances for `PROVIDER_CLEARING` (`provider_clearing`), `SELLER` (`held`, `eligible`, `paid`), `PLATFORM_COMMISSION` (`platform_commission`), `DELIVERY_PAYABLE` (`delivery_payable`), and `CUSTOMER_REFUND_PAYABLE` (`customer_refund_payable`) are all `>= 0.00`.
   - **System-wide clearing check:** `PROVIDER_CLEARING` net debit equals the sum of all net credits across `SELLER` (`held + eligible + paid`) + `PLATFORM_COMMISSION` + `DELIVERY_PAYABLE` + `CUSTOMER_REFUND_PAYABLE`.
2. **Order & payout projection checks:**
   - Any order with `payout_eligibility_status = 'eligible'` that also has an open appeal (`order_appeals`) or `pending`/`processing` refund (`refunds`) → **CRITICAL discrepancy**.
   - Any order with `payout_eligibility_status = 'eligible'` whose derived order `eligible` balance is `<= 0.00` → **discrepancy**.
   - Any order with `> 1` active `payout_items` row → **CRITICAL discrepancy**.
3. **Output:**
   - Record structured reconciliation result in application logs (`T-04`) and `audit_logs` (`action = 'escrow.reconciliation.completed'` or `'escrow.reconciliation.discrepancy'`, `details` containing counts and affected `orderId`/`journalReference` IDs — no PII/secrets).
   - If any discrepancy is detected (`discrepancyCount > 0`), emit a high-priority alert to `T-92` (Privileged Monitoring) and create `notifications` rows for active `super_admin` / `owner` accounts.

---

## 6. Security and Concurrency Requirements

- **No HTTP exposure:** Workers run strictly inside the isolated `T-01` background worker process (`pg-boss`), never triggered by unauthenticated HTTP requests.
- **Row-level locking & deadlock avoidance:** Use `FOR UPDATE SKIP LOCKED` on `orders` so multiple worker instances (or concurrent `T-59`/`T-60` API requests) never double-process or deadlock on the same order.
- **Idempotency at three layers:**
  1. `orders.payout_eligibility_status = 'held'` gate,
  2. `journal_reference = 'release:<order_id>'` check,
  3. `escrow_transactions.reference_number` `UNIQUE` constraint (`release:<order_id>:held_debit` / `:eligible_credit`).
- **Exact decimal arithmetic:** Uses `T-58` `ledgerMath.js` (integer *santim*), never floating-point math.
- **Transactional notifications & audit logs:** Outbox notifications and audit records are written inside the same DB transaction as the release journal so rolled-back releases never emit false notifications.

---

## 7. Database Requirements

Uses existing ERD tables (no new tables or columns invented):
- **Read / locked:** `orders` (§9.1), `deliveries` (§14.1), `order_appeals` (§15.1), `refunds` (§11.2), `payout_items` (§13.3), `escrow_accounts` (§12.1), `seller_profiles` (§4.6.2)
- **Inserted (append-only):** `escrow_transactions` (§12.2, via `T-58`), `order_status_history` (§9.4, via `T-51`), `notifications` (§19.2), `audit_logs` (§19.1)
- **Updated:** `orders.payout_eligibility_status` (`'held' → 'eligible'` or `'not_eligible'`), `orders.order_status` (`→ 'completed'` via `T-51`)

Key indexes (already defined in `db_ design.md` §26):
- `orders (appeal_window_expires_at) WHERE payout_eligibility_status = 'held'` (powers Job 1 candidate scan)
- `deliveries (appeal_window_expires_at) WHERE delivery_status = 'delivered'`
- `escrow_transactions (journal_reference)` and `(order_id)`
- Partial unique index on `payout_items (order_id) WHERE item_status = 'active'`

---

## 8. Backend File Structure

```text
backend/src/features/escrow/
├── services/
│   ├── escrowLedger.service.js          # T-58 primitives + reconcileLedgerBalances
│   └── payoutEligibility.service.js     # T-61 candidate query, releaseOrderToEligible & reconciliation runner
├── workers/
│   ├── payoutEligibility.worker.js      # pg-boss handler for escrow.payout-eligibility-sweep
│   └── nightlyReconciliation.worker.js  # pg-boss handler for escrow.nightly-reconciliation
└── models/
    └── payoutEligibility.model.js       # Parameterized candidate & projection-check SQL
```

Register both `pg-boss` queues/schedules in the `T-01` worker bootstrap (`src/worker.js`).

---

## 9. Implementation Steps

1. Confirm §3 open items (especially `T-51` `partial_refund` → `completed` alignment and `seller_profiles.payout_status` rule).
2. Implement `payoutEligibility.model.js` with parameterized candidate-order and discrepancy queries using the partial index on `orders`.
3. Implement `payoutEligibility.service.js`:
   - `processEligibleOrdersBatch({ batchSize })`
   - `releaseOrderToEligible(orderId)` (single-order atomic transaction calling `T-58` `postJournal` and `T-51` `transitionOrder`)
   - `runNightlyReconciliation({ currency })`
4. Implement `payoutEligibility.worker.js` and `nightlyReconciliation.worker.js` using `pg-boss`, singleton/concurrency options, and graceful shutdown handling (`T-01`).
5. Register schedules and configurable intervals in `T-01` / `T-05` config.
6. Write Vitest integration tests (§10).

---

## 10. Testing Requirements

Use **Vitest** against the isolated PostgreSQL test database (mocking only `pg-boss` scheduling/timer triggers where needed, while executing real DB transactions):

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Single-shipment order: customer confirmed, 24h window elapsed, no appeal | `releaseOrderToEligible` posts balanced `release:<order_id>` journal (`D held`, `C eligible`); `orders.payout_eligibility_status = 'eligible'`; `order_status = 'completed'`; notification + audit log created. |
| 2 | Split-shipment order: Shipment 1 window elapsed, Shipment 2 still `dispatched` | Not eligible; zero ledger rows posted; `payout_eligibility_status` remains `'held'`. |
| 3 | Split-shipment order: Shipment 1 window elapsed, Shipment 2 delivered but 24h window still active | Not eligible; remains `'held'`. |
| 4 | Split-shipment order: both shipments delivered and both 24h windows elapsed | Eligible; full `held` balance moved to `eligible`. |
| 5 | Order with open appeal (`submitted` / `under_review` / `awaiting_information`), even if 24h passed | Blocked; remains `'suspended'`/`'held'`; zero release rows. |
| 6 | Order with `pending` or `processing` refund after appeal resolution | Blocked; zero release rows. |
| 7 | Order resolved with `release_to_seller` or `rejected` and all windows elapsed | Eligible; `held` moved to `eligible`. |
| 8 | Order resolved with `partial_refund` (succeeded) and remaining `held > 0`, all windows elapsed | Eligible for remaining `held` amount only (e.g., `665.00`). |
| 9 | Order resolved with full `refund` (succeeded, remaining `held = 0.00`) | Sets `payout_eligibility_status = 'not_eligible'`; inserts zero `escrow_transactions` rows. |
| 10 | Order already has active `payout_items` row | Blocked; cannot release again. |
| 11 | Duplicate / retried `releaseOrderToEligible` call | Idempotent no-op; zero duplicate `escrow_transactions` rows. |
| 12 | Concurrent worker runs (`Promise.all` on same candidate batch) | `FOR UPDATE SKIP LOCKED` + unique `reference_number` ensure exactly one release journal is posted. |
| 13 | Nightly reconciliation on clean balanced ledger | Reports `discrepancyCount: 0`; logs `escrow.reconciliation.completed`. |
| 14 | Nightly reconciliation detects negative bucket balance or `eligible` order with open appeal | Reports discrepancies accurately; emits `T-92` alert + `super_admin`/`owner` notification without mutating ledger rows. |
| 15 | Rollback mid-release transaction | No `escrow_transactions`, `order_status_history`, or `notifications` committed. |

---

## 11. Acceptance Criteria

- [ ] Worker runs inside the separate `T-01` `pg-boss` worker process with configurable schedules and graceful shutdown.
- [ ] Funds are released (`held → eligible`) **only** when every shipment of the seller order is customer-confirmed, every shipment's appeal window has expired, no appeal is open, no refund is pending/processing, and no active payout item exists.
- [ ] Release posts a balanced double-entry journal (`journal_reference = 'release:<order_id>'`) via `T-58` and updates `orders.payout_eligibility_status = 'eligible'` in the same transaction.
- [ ] Duplicate release and duplicate payout are prevented under retries and concurrent worker executions.
- [ ] Zero-balance orders (`held = 0.00` after full refund) transition to `'not_eligible'` without inserting invalid zero-amount ledger rows.
- [ ] Nightly reconciliation verifies double-entry balance, non-negative buckets, clearing equation, and order/payout projections, alerting `T-92` on discrepancies.
- [ ] Open items in §3 are confirmed before production activation.
- [ ] All Vitest integration tests in §10 pass.

---

## 12. Dependencies

**Previous tasks:**
- `T-01` — Backend Project Foundation (`pg-boss` worker process & graceful shutdown)
- `T-02`–`T-04` — Schema, constraints, indexes, logging
- `T-47` — Payment State Management
- `T-51` — Order State Machine (`→ completed`)
- `T-52`–`T-53` — Deliveries & customer confirmation (`appeal_window_expires_at`)
- `T-58` — Escrow Ledger (`postJournal`, `getDerivedOrderBalances`, `reconcileLedgerBalances`)
- `T-59`–`T-60` — Appeals & appeal resolution

**Related / consuming tasks:**
- `T-62` — Payout and Refund Ledger (consumes `eligible` balances and `orders.payout_eligibility_status = 'eligible'`)
- `T-63` — Finance Reporting (reads reconciliation outputs and derived balances)
- `T-70` — Notification Service (delivers `escrow_updated` outbox notifications)
- `T-92` — Privileged Monitoring (receives reconciliation discrepancy alerts)

---

## 13. Out of Scope

- HTTP API endpoints (`T-58`, `T-62`, `T-63`).
- Customer delivery confirmation or automatic delivery confirmation (never permitted).
- Manual/automatic seller payout creation, Telebirr payout transfer, and Admin verification (`T-62`).
- Refund execution (`T-62`).

---

## 14. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-61-payout-eligibility-worker

# Implement and test changes

git add .
git commit -m "[T-61] Implement payout eligibility worker and nightly reconciliation"
git push origin feature/T-61-payout-eligibility-worker
```

Create a Pull Request into `main`.

---

## 15. Completion and Approval

**Task ID:** `T-61`  
**Task Name:** Payout Eligibility Worker  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-01`–`T-04`, `T-47`, `T-51`–`T-53`, `T-58`, `T-59`, and `T-60` are implemented and test-ready.
- **Schema Dependency:** Approved draft tables and indexes in `db_ design.md` v1.4; open items in §3 remain pending confirmation.
