# Task: Courier Adapter

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 8 — Order Management and Delivery  
**Task ID:** T-54  
**Task Name:** Courier Adapter  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/delivery/courier-integration.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-54` |
| Task Name | Courier Adapter |
| Milestone | 8 — Order Management and Delivery |
| Layer | Backend (Adapter, Webhook API & `pg-boss` Worker) |
| Folder | `backend/src/features/delivery/` |
| Primary Tables | `deliveries`, `delivery_status_history`, `courier_providers`, `provider_webhook_events` *(see schema note §9)*, `notifications` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-05`, `T-13`, `T-51`, and `T-52` are implemented and test-ready, and at least one partner courier API contract/credentials are approved |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §14.1, §14.3–14.4, §11.5); `provider_webhook_events.provider` CHECK scope noted in §9 |

---

## 2. Objective

Implement a **provider-agnostic, retry-safe courier-provider adapter** and **external shipment-status synchronization** for `partner_courier` shipments.

The adapter must:

- define a standardized internal courier adapter interface so real courier integrations plug in without changing core delivery logic;
- support optional **signed inbound courier webhooks** (stored before processing, deduplicated idempotently);
- support **scheduled/queued `pg-boss` polling** for active `partner_courier` shipments with retry/backoff;
- map external courier statuses strictly onto allowed ERD `delivery_status` values using `T-52` transition rules;
- record every synchronized transition in append-only `delivery_status_history` (`changed_by_user_id = NULL` for system sync);
- **never auto-confirm delivery** — even when a courier reports `"delivered"`, `T-54` must **not** set `deliveries.delivery_status = 'delivered'`, `delivered_at`, or `appeal_window_expires_at` (`T-53` customer confirmation remains mandatory).

---

## 3. Critical Boundary Rule (External "Delivered" Events)

> **Hard rule (SRS FR-19, ERD §14.5, `T-52`, `T-53`):**
> A courier reporting `"delivered"` / `"dropped_off"` is **not** customer confirmation.
> When an external courier reports delivery:
> 1. **Do NOT** set `deliveries.delivery_status = 'delivered'`.
> 2. **Do NOT** set `deliveries.delivered_at`, `delivery_confirmation_method`, `delivery_confirmed_by_user_id`, or `appeal_window_expires_at`.
> 3. **Do NOT** call `T-51` to move `orders.order_status` to `delivered`.
> 4. Instead, ensure `delivery_status` is at least `in_transit` (if currently `dispatched` and allowed by `T-52` rules), append an audit note to `delivery_status_history` recording the courier's reported handover event (keeping `new_status = deliveries.delivery_status`), and enqueue a `notifications` outbox message (`T-70`) prompting the customer to confirm receipt via OTP or in-app confirmation (`T-53`).

---

## 4. API Endpoints

| # | Method | Path | Access | Allowed Roles / Auth |
|---|---|---|---|---|
| 4.1 | `POST` | `/api/deliveries/couriers/:providerKey/webhook` | Public (provider-signed) | Valid HMAC/provider signature only (rate-limited, size-limited) |
| 4.2 | `POST` | `/api/deliveries/:deliveryId/sync` | Authenticated | Owning `seller` (read-trigger for own `partner_courier` shipment), `admin`/`super_admin` with `manage_deliveries`. `owner` and `customer` denied (`403`). |

All authenticated endpoints use `T-13` middleware and `T-04` JSON contracts. The webhook route uses raw-body capture and provider signature verification matching the approved courier contract.

---

## 5. Request and Response Contracts

### 5.1 Inbound Courier Status Webhook

**Endpoint:** `POST /api/deliveries/couriers/:providerKey/webhook`  
**Content-Type:** `application/json` (size-limited per `T-01`/`T-05`; exact fields come from each approved courier contract)  
**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `providerKey` | String | Yes | Lowercase allowlisted adapter key (e.g., matching configured active `courier_providers` adapter). Reject unknown keys with `404`. |

**Processing guarantees:**

1. Capture raw body and verify size limit (`413` if oversized).
2. Verify provider signature / authentication using the configured secret for `:providerKey` (from env/secret manager via `T-05` — never hard-coded).
3. Persist the raw sanitized event in `provider_webhook_events` **before** processing (`signature_valid = true/false`).
   - Duplicate `(provider, provider_event_id)` → return `200 OK` immediately (no-op).
   - Invalid signature (`signature_valid = false`) → store for audit evidence, never update `deliveries`, return `401 Unauthorized` (or provider-required safe failure response without internal details).
4. Enqueue a `pg-boss` sync job (or process safely off-thread) keyed by `(provider, provider_event_id)` so webhooks respond quickly and retries are idempotent.

**Success Response:** `200 OK`

```json
{
  "success": true,
  "message": "Event received."
}
```

Never return internal IDs, shipment details, SQL errors, or secret/signature diagnostics in webhook responses.

---

### 5.2 Trigger Manual Status Synchronization

**Endpoint:** `POST /api/deliveries/:deliveryId/sync`  
**Content-Type:** `application/json`  
**Authentication:** Required (`seller` owning shipment, or `admin`/`super_admin` with `manage_deliveries`; `owner` denied with `403`)  
**Path parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `deliveryId` | Integer | Yes | Positive integer `partner_courier` shipment ID. |

**Request body:** None (closed shape — reject unknown fields with `400`).

**Success Response:** `202 Accepted`

```json
{
  "success": true,
  "message": "Shipment status sync queued.",
  "data": {
    "deliveryId": 31,
    "courierProviderId": 2,
    "trackingReference": "ABX-998877",
    "deliveryStatus": "in_transit"
  }
}
```

Enqueues an idempotent `pg-boss` job rather than blocking the HTTP thread on external courier latency.

---

## 6. Adapter Contract & Status Mapping

### 6.1 Internal Courier Adapter Interface

Each approved courier integration implements the same adapter interface inside `backend/src/features/delivery/adapters/`:

| Method | Input | Output |
|---|---|---|
| `verifyWebhook(rawBody, headers)` | Raw Buffer, HTTP headers | `{ valid: boolean, eventId: string \| null, sanitizedPayload: object }` |
| `parseWebhookEvent(sanitizedPayload)` | Sanitized event JSON | `{ eventId, trackingReference, externalStatus, occurredAt, courierNote }` |
| `fetchShipmentStatus(trackingReference)` | String tracking ref | `{ trackingReference, externalStatus, occurredAt, courierNote, rawSanitized }` |
| `mapExternalStatus(externalStatus)` | Provider status code | Normalized internal event: `preparing` \| `awaiting_pickup` \| `picked_up` \| `dispatched` \| `in_transit` \| `failed` \| `returned` \| `cancelled` \| `courier_reported_delivered` \| `unknown` |

No real courier vendor SDK, URL, or field mapping may be invented before an approved provider contract is supplied. Until then, only a **stub/mock adapter** is used in automated tests (disabled in production).

### 6.2 Status Synchronization Rules

1. Only shipments with `delivery_model = 'partner_courier'`, a non-null `tracking_reference`, and an `active` `courier_providers` row are eligible for sync.
2. Terminal shipments (`delivered`, `returned`, `cancelled`) are skipped safely (no-op).
3. `unknown` external statuses are logged safely (without secrets/PII) and **never** mutate `deliveries.delivery_status`.
4. `courier_reported_delivered` triggers the **§3 Critical Boundary Rule** (never sets `delivered` or `delivered_at`; notifies customer to confirm via `T-53`).
5. **Backward / out-of-order events** (e.g., `picked_up` arriving after `in_transit`) are rejected as non-fatal idempotent skips by `T-52`'s `delivery-transition-rules.js` (no state regression and no failure retry loop).
6. **Parent order precondition:** syncing to `dispatched` follows `T-52`'s rule requiring `orders.payment_status = 'successful'`.
7. **History actor:** synchronized status changes write `delivery_status_history.changed_by_user_id = NULL` (system/adapter update) with a sanitized `notes` summary referencing the provider and event time.
8. **Order state separation:** `T-54` does **not** directly mutate `orders.order_status`; order-level transitions remain owned by `T-50`/`T-51` and `T-53`.

---

## 7. Retry, Backoff & Worker Behavior (`pg-boss`)

Uses the separate worker process established by **`T-01`** (`pg-boss` + PostgreSQL):

- **Scheduled polling job (`delivery.courier-sync.poll`):** selects eligible `partner_courier` shipments whose status is in `preparing`, `awaiting_pickup`, `picked_up`, `dispatched`, `in_transit`, or `failed` and enqueues per-delivery sync jobs with singleton/deduplication keys so concurrent workers never double-poll the same shipment.
- **Per-delivery sync job (`delivery.courier-sync.shipment`):**
  - Calls `adapter.fetchShipmentStatus(trackingReference)` with an explicit request timeout.
  - **Retryable errors** (network timeout, DNS, HTTP `429`, HTTP `5xx`): throw so `pg-boss` retries with **exponential backoff** and bounded max attempts (configurable via `T-05` env vars — not hard-coded as Owner-approved).
  - **Non-retryable errors** (invalid tracking ref `404`, auth/credential failure `401`/`403`, malformed `400` payload): stop retrying that event, log a sanitized error alert (`T-92`), and leave the shipment status unchanged.
- **Webhook processing job (`delivery.courier-webhook.process`):**
  - Locks `provider_webhook_events` row (`FOR UPDATE`).
  - If `processed_at IS NOT NULL` or `signature_valid = false`, commit no-op immediately.
  - Applies the status mapping inside one PostgreSQL transaction (`deliveries` + `delivery_status_history` + `notifications` outbox + `provider_webhook_events.processed_at = NOW()`).
  - On transient DB error, rolls back so `pg-boss` retries safely without duplicating history or notifications.
- **Idempotency guarantee:** identical `(provider, provider_event_id)` or already-applied status produces zero duplicate `delivery_status_history` rows and does not mutate `deliveries.updated_at`.
- **Graceful shutdown:** honors `T-01` `SIGTERM`/`SIGINT` shutdown limits.

---

## 8. Possible API Outcomes and Error Responses

| Status | Condition | Safe Response Example |
|---|---|---|
| `200 OK` | Webhook accepted or duplicate event safely ignored | `{ "success": true, "message": "Event received." }` |
| `202 Accepted` | Manual sync job queued | `{ "success": true, "message": "Shipment status sync queued.", "data": { ... } }` |
| `400 Bad Request` | Invalid `deliveryId`, unknown fields in `/sync`, shipment is not `partner_courier` or lacks `tracking_reference` | `{ "success": false, "message": "Shipment is not eligible for courier synchronization." }` |
| `401 Unauthorized` | Missing/invalid JWT on `/sync`, or invalid webhook signature | `{ "success": false, "message": "Authentication required." }` |
| `403 Forbidden` | Cross-seller access, customer/owner calling `/sync`, missing `manage_deliveries` | `{ "success": false, "message": "You do not have permission to perform this action." }` |
| `404 Not Found` | Unknown `providerKey` or nonexistent `deliveryId` | `{ "success": false, "message": "Resource not found." }` |
| `409 Conflict` | Inactive/suspended `courier_providers` row or terminal shipment (`delivered`/`returned`/`cancelled`) | `{ "success": false, "message": "Shipment cannot be synchronized in its current state." }` |
| `413 Payload Too Large` | Webhook body exceeds configured size limit | `{ "success": false, "message": "Request payload is too large." }` |
| `429 Too Many Requests` | Rate limit exceeded on webhook or manual `/sync` | `{ "success": false, "message": "Too many requests. Please try again later." }` |
| `500 Internal Server Error` | Unexpected server error | `{ "success": false, "message": "An unexpected error occurred." }` |

Never expose courier API keys, webhook signing secrets, raw third-party error dumps, SQL, or stack traces.

---

## 9. Database Requirements & Schema Alignment Note

- **`deliveries`** (`db_ design.md` §14.1): reads `delivery_id`, `order_id`, `seller_id`, `delivery_model`, `courier_provider_id`, `tracking_reference`, `delivery_status`, `dispatched_at`; updates only `delivery_status`, `dispatched_at` (first time only), and `updated_at`. **Never** updates `delivered_at`, `delivery_confirmation_method`, `delivery_confirmed_by_user_id`, `appeal_window_expires_at`, fees, or `delivery_items`.
- **`courier_providers`** (§14.3): read-only check that `provider_status = 'active'`.
- **`delivery_status_history`** (§14.4): append-only row with `changed_by_user_id = NULL` for system/adapter updates.
- **`notifications`** (§19.2): transactional outbox row (`T-70`) when courier reports handover/delivery (prompting customer confirmation via `T-53`) or on critical status updates (`failed`/`returned`).
- **`provider_webhook_events`** (§11.5): `event_id`, `provider` (`VARCHAR(30)`), `provider_event_id` (`VARCHAR(150)`), `signature_valid`, `payload` (`JSONB`), `received_at`, `processed_at`. Unique `(provider, provider_event_id)`.

> **Schema alignment note (`T-03`):** `db_ design.md` §11.5 describes `provider_webhook_events.provider` with the example `(telebirr)`. Before enabling live courier webhooks, verify that `T-03`'s `CHECK` constraint on `provider_webhook_events.provider` (if any) permits approved courier adapter keys — **do not** create a duplicate webhook table without Owner approval.

---

## 10. Security Requirements

- Inject all courier API keys, base URLs, and webhook signing secrets strictly via environment variables / secret manager (`T-05`); never store secrets in PostgreSQL, `system_settings`, logs, or VCS.
- Verify webhook signatures using constant-time comparison (`crypto.timingSafeEqual`) over the raw request body; store invalid-signature payloads with `signature_valid = false` and never process them.
- Use HTTPS with certificate verification for all outbound courier requests.
- Enforce strict request timeouts, body-size limits (`413`), and rate limits (`429`).
- Sanitize inbound/outbound payloads before logging or storing in `provider_webhook_events.payload` (strip auth headers, tokens, unnecessary customer PII).
- Enforce `T-13` ownership/permission checks and Owner read-only denial on `POST /api/deliveries/:deliveryId/sync`.
- Parameterized SQL exclusively; `FOR UPDATE` row locking prevents webhook/polling race conditions.
- Guard strictly against external `"delivered"` spoofing (§3).

---

## 11. Backend File Structure

Follows the `T-04` feature-folder convention inside `delivery/`:

```text
backend/
└── src/
    └── features/
        └── delivery/
            ├── adapters/
            │   ├── courier-adapter.interface.js
            │   └── mock-courier.adapter.js
            ├── controllers/
            │   └── courier-sync.controller.js
            ├── services/
            │   └── courier-sync.service.js
            ├── validators/
            │   └── courier-sync.validation.js
            ├── workers/
            │   └── courier-sync.worker.js
            └── routes/
                └── courier-sync.routes.js
```

| File | Responsibility |
|---|---|
| `courier-adapter.interface.js` | Registry & standardized adapter contract (status mapping, signature verification, polling) |
| `mock-courier.adapter.js` | Test-only stub adapter (disabled in production) |
| `courier-sync.controller.js` | Raw-body webhook handler and manual `/sync` enqueue endpoint |
| `courier-sync.service.js` | Deduplication, status mapping, `T-52` rule validation, §3 boundary enforcement, transactional updates |
| `courier-sync.validation.js` | `providerKey` allowlist check and `deliveryId` / closed-body validation |
| `courier-sync.worker.js` | `pg-boss` handlers for polling, per-shipment sync with backoff, and webhook processing |
| `courier-sync.routes.js` | Public signed webhook route and `T-13`-protected `/sync` route |

---

## 12. Implementation Steps

1. Define `courier-adapter.interface.js` and the registry mapping `providerKey` → adapter (fail closed for unknown keys).
2. Implement `mock-courier.adapter.js` for isolated tests only (`NODE_ENV === 'test'`).
3. Create `courier-sync.validation.js` and `courier-sync.service.js`:
   - persist and deduplicate webhook events in `provider_webhook_events`;
   - execute transactional shipment updates with `FOR UPDATE` locking, `T-52` transition validation, and `changed_by_user_id = NULL` history;
   - implement §3 handling for `courier_reported_delivered` (never set `delivered` or `delivered_at`; enqueue `T-70` customer confirmation prompt).
4. Create `courier-sync.worker.js` and register its `pg-boss` handlers inside the `T-01` worker entrypoint (API process never starts polling).
5. Create `courier-sync.controller.js` and `courier-sync.routes.js` (raw-body capture + signature verification + size limit + rate limit) and mount in the central Express router.
6. Document required courier env vars in `T-05` once real courier contracts are approved.

---

## 13. Testing Requirements

Use **Vitest**, **Supertest**, and `mock-courier.adapter.js` against the isolated `T-01` test database:

- **Webhook signature:** valid signature stores `signature_valid = true`, returns `200`, enqueues processing; invalid signature stores `signature_valid = false`, returns `401`, never alters `deliveries`.
- **Webhook replay:** duplicate `(provider, provider_event_id)` returns `200` with zero duplicate history rows or status changes.
- **Webhook limits:** oversized body returns `413`; unknown `providerKey` returns `404`.
- **External `"delivered"` boundary test:** courier event mapped to `courier_reported_delivered` **never** sets `deliveries.delivery_status = 'delivered'`, `delivered_at`, `appeal_window_expires_at`, or `orders.order_status = 'delivered'`, and creates a customer confirmation `notifications` outbox row.
- **Out-of-order / backward event:** stale `picked_up` arriving after `in_transit` is safely ignored without regressing state or retrying endlessly.
- **Unknown external status:** safely logged and ignored without mutating `deliveries`.
- **Unpaid-order guard:** syncing `→ dispatched` on an unpaid order is blocked without mutation.
- **Retry & backoff:** simulated HTTP `503`/timeout triggers retry with backoff; simulated HTTP `400`/`404` stops retrying and logs alert.
- **Manual `/sync` RBAC:** `401` unauthenticated, `403` cross-seller / customer / owner / unauthorized Admin, `400` non-`partner_courier` or missing tracking ref, `409` inactive provider or terminal shipment, `202` success.
- **Concurrency:** simultaneous webhook + polling worker updates for the same shipment preserve valid state with no duplicate `delivery_status_history` rows.
- **Secret redaction:** logs and `provider_webhook_events.payload` contain no API keys, signatures, or raw auth headers.
- **Transaction rollback:** failure writing `delivery_status_history` or `notifications` rolls back `deliveries` and leaves `provider_webhook_events.processed_at` `NULL` for safe retry.

---

## 14. Acceptance Criteria

- [ ] Provider-agnostic adapter interface implemented under `backend/src/features/delivery/adapters/`.
- [ ] All webhooks are stored in `provider_webhook_events` before processing, signature-verified, and deduplicated by `(provider, provider_event_id)`.
- [ ] Invalid-signature webhooks are stored (`signature_valid = false`) and never alter shipment state.
- [ ] Polling and webhook processing run in the `T-01` `pg-boss` worker with timeout, exponential backoff on transient failures, and terminal stop on non-retryable failures.
- [ ] Out-of-order, unknown, and duplicate courier events never corrupt state or duplicate `delivery_status_history`.
- [ ] External `"delivered"` reports **never** mark a shipment or order `delivered`, never set `delivered_at`/`appeal_window_expires_at`, and notify the customer to confirm via `T-53`.
- [ ] Synchronized status history rows use `changed_by_user_id = NULL`.
- [ ] Manual `/sync` enforces `T-13` ownership/permissions and Owner read-only denial.
- [ ] No real courier credentials or unapproved vendor SDKs exist in code or VCS.
- [ ] Vitest and Supertest tests (including retry, replay, concurrency, rollback, and `"delivered"` boundary) pass on the isolated test database.

---

## 15. Pending External / Owner Decisions

- **Courier partner contract:** approved provider(s), API base URLs, auth scheme, webhook signing algorithm, payload schema, and status-code dictionary.
- **Operational tuning (`T-05`):** polling interval, HTTP timeout, max retry attempts, backoff schedule, and webhook size/rate limits.
- **`T-03` schema check:** confirm `provider_webhook_events.provider` allows approved courier provider keys (not restricted solely to `'telebirr'`).
- **Courier tracking creation:** whether `T-54` will also book/create shipments with a courier API in a later revision (currently out of scope — read/sync only).

---

## 16. Dependencies

**Previous / blocking tasks**

| Task ID | Task Name | Relationship |
|---|---|---|
| `T-01` | Backend Project Foundation | Shared pool, `pg-boss` worker process, graceful shutdown, tests |
| `T-02` | Database Schema and Migrations | `deliveries`, `courier_providers`, `delivery_status_history`, `provider_webhook_events`, `notifications` |
| `T-03` | Database Constraints and Seed Data | Constraints, indexes, `manage_deliveries`, `provider_webhook_events.provider` check |
| `T-04` | Shared API Infrastructure | Validation, error handling, JSON response contract |
| `T-05` | Environment and Deployment Configuration | Secret injection, courier env vars, timeouts, webhook limits |
| `T-13` | Role and Permission Enforcement | Auth, `manage_deliveries`, ownership checks |
| `T-51` | Order State Machine | Boundary: order status remains separate from courier sync |
| `T-52` | Delivery Management | Provides `delivery-transition-rules.js` and shipment eligibility rules |

**Related / downstream tasks**

| Task ID | Task Name | Relationship |
|---|---|---|
| `T-53` | Delivery Confirmation | Customer completes manual confirmation after courier handover |
| `T-57` | Delivery Tracking | Displays synchronized tracking statuses & timeline |
| `T-70` | Notification Service | Delivers customer confirmation prompts & failure alerts |
| `T-92` | Privileged Monitoring | Receives persistent courier sync failure alerts |

---

## 17. Out of Scope

- Choosing or hard-coding unapproved courier vendors/SDKs.
- Marking any shipment or order `delivered` or setting `delivered_at` / `appeal_window_expires_at` (`T-53` only).
- Booking/generating shipping labels or courier pickup creation.
- Real-time GPS vehicle telemetry (Future Scope in `MASTER_TASK_LIST.md`).
- Admin CRUD for `courier_providers`.
- Frontend tracking UI (`T-57`).
- Refunds, appeals, or payouts (`T-58`–`T-62`).

---

## 18. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-54-courier-adapter

# Make your changes
git add .
git commit -m "[T-54] Implement courier adapter"

git push origin feature/T-54-courier-adapter
```

Create a Pull Request from `feature/T-54-courier-adapter` into `main`.

---

## 19. Completion and Approval

**Task ID:** `T-54`  
**Task Name:** Courier Adapter  
**Milestone:** 8 — Order Management and Delivery  
**Version:** 1.0

**Planning Status:** Finalized planning specification — Proposed (pending §15 courier contracts, `T-03` webhook-provider check, and `SRS v1.4` / `Scope v1.1`).  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until `T-01`–`T-05`, `T-13`, `T-51`, and `T-52` are implemented and test-ready, and at least one partner courier contract is approved.

---

**Important:** `T-54` synchronizes external `partner_courier` shipment statuses safely through signed deduplicated webhooks and retryable `pg-boss` jobs. An external courier reporting `"delivered"` must **never** auto-confirm delivery — customer confirmation through `T-53` remains mandatory.
