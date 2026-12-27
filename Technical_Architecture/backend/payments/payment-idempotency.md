# Task: Payment Idempotency (T-46)

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 7 — Telebirr Payment Integration  
**Task ID:** T-46  
**Task Name:** Payment Idempotency  
**Version:** 1.1  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/payments/payment-idempotency.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement idempotency keys and duplicate callback or repeated-request protection for all payment state changes, and idempotent ledger postings keyed by business event.

---

## 2. API Documentation

### 2.1 Idempotency Key Header

All payment state-changing endpoints accept an `Idempotency-Key` header.

| Header | Type | Required | Description |
|---|---|---|---|
| Idempotency-Key | String | Yes | Client-generated unique key per payment request. Max 128 characters. |

### 2.2 Idempotent Request (Representative)

**Endpoint:** `POST /api/checkouts/:checkoutId/payment` (applies to all payment state-changing endpoints)

**Authentication:** Required

**Role:** `customer`

**Path parameters**

| Field | Type | Required | Description |
|---|---|---|---|
| checkoutId | Integer | Yes | Checkout owned by the authenticated customer. |

**Request body:** None.

| Header | Type | Required | Description |
|---|---|---|---|
| Idempotency-Key | String | Yes | Unique key per payment initiation. |

**Response:** `201 Created` on first request; `200 OK` with stored response on repeated key.

| Field | Type | Description |
|---|---|---|
| paymentId | Integer | Payment ID (same on repeated key). |
| checkoutId | Integer | Linked checkout ID. |
| status | String | Payment status. |
| repeated | Boolean | True when response was served from stored idempotency record. |

**Error responses**

| Status | Description |
|---|---|
| 400 | Missing or malformed idempotency key |
| 401 | Authentication required |
| 409 | Conflicting state change in progress |
| 429 | Idempotency replay rate exceeded |
| 500 | Unexpected server error |

---

## 3. Backend File Structure

```text
backend/
└── src/
    └── features/
        └── payments/
            ├── services/
            │   ├── idempotency.service.js
            │   └── telebirr.service.js
            └── models/
                ├── idempotency-key.model.js
                └── provider-webhook-event.model.js
```

---

## 4. Implementation Instructions

1. Idempotency key validation: reject missing or malformed keys with `400`.
2. On first request with a new key: process the payment state change, store the key with the response status and result.
3. On repeated request with same key: return the stored response without re-executing the state change.
4. Provider callback deduplication: store raw webhook events in `provider_webhook_events` keyed by provider event ID; reject duplicate event IDs.
5. Ledger postings: key each escrow/ledger entry by `journal_reference` derived from business event; reject duplicate journal references.
6. All idempotency writes within database transactions.

---

## 5. Idempotency Storage

- `payments.idempotency_key` (`UNIQUE NOT NULL`, per ERD §11.1) — enforces duplicate prevention on payment initiation.
- `provider_webhook_events` (per ERD §11.5): `provider`, `provider_event_id`, `payload`, `processed_at`.
- **Schema gap (pending ERD change):** a generic `idempotency_keys` table (`key`, `request_hash`, `response_status`, `response_body`, `created_at`, `expires_at`) is **not** in the current ERD (`db_ design.md`). Do not assume this table exists without an approved ERD/T-02 update; use `payments.idempotency_key` and `provider_webhook_events` under the current schema.

---

## 6. Dependencies

Previous: T-01, T-02, T-03, T-04, T-13.  
Consumed by: T-45, T-47, T-48.

---

## 7. Out of Scope

- Payment state machine details (T-47).
- Frontend payment screen (T-48).
- Telebirr adapter business logic (T-45).

---

## 8. Acceptance Criteria

- [ ] Idempotency key required on payment state-changing endpoints.
- [ ] Duplicate key returns stored response without side effects.
- [ ] Duplicate provider webhook event ID rejected.
- [ ] Ledger postings keyed by journal_reference reject duplicates.
- [ ] SQL parameterized; errors sanitized.
- [ ] Vitest and Supertest tests pass.

---

## 9. Completion Status

**Planning status:** Planning specification.  
**Implementation status:** Not started.  
**Dependency status:** Blocked until T-01, T-02, T-03, T-04, and T-13 are ready.
