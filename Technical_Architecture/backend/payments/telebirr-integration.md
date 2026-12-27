# Task: Telebirr Adapter

**Project:** Ethiopian Cultural Marketplace
**Milestone:** 7 — Telebirr Payment Integration
**Task ID:** T-45
**Task Name:** Telebirr Adapter
**Version:** 1.0
**Status:** Planning Specification — Proposed
**Reference:** `/Technical_Architecture/backend/payments/telebirr-integration.md`
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the backend Telebirr merchant adapter for marketplace checkout payments.

The adapter must:

- initiate a payment only for a valid customer checkout;
- create a unique, immutable marketplace merchant reference;
- verify all payment outcomes through the provider;
- store every provider callback before processing;
- protect against replayed callbacks and duplicate requests;
- reconcile pending payments on a schedule;            
- handle payments that arrive after their checkout reservation expires;
- preserve and separately record overpayments;
- support customer excess-refund requests that require Admin review;
- keep payment confirmation separate from seller payout eligibility.

A customer redirect or screenshot is never payment proof.

---

## 2. Approved Payment Decisions

### 2.1 Server-Side Verification

Payment success is assigned only after the backend receives a successful, authenticated provider response for the exact checkout amount and merchant reference.

The backend must not trust:

- client-supplied success parameters;
- browser redirects;
- callbacks without valid provider authentication;
- merchant or transaction amounts reported only by the customer;
- a callback without a matching, initiated payment.

### 2.2 Payment Amount Rules

| Verified amount | Required behavior |
|---|---|
| Less than checkout amount | Do not settle the checkout. Record the payment outcome and remain pending or failed according to provider verification rules. |
| Equal to checkout amount | Mark the payment successful after verification. |
| Greater than checkout amount | Mark the verified payment successful for the original checkout amount and preserve the excess in a separate overpayment record. |

The original `checkout`, `payment`, and order amounts must never be changed by an overpayment or excess refund.

### 2.3 Late Payments

If a payment is verified after the checkout stock reservation expires:

1. attempt to re-reserve the exact locked checkout contents atomically;
2. if all stock is available and the reservation succeeds, confirm the original successful payment and mark it as late payment;
3. if re-reservation fails, issue or initiate a full refund of the verified payment and mark the payment refunded after the provider confirms the refund.

Late payment handling must not create a duplicate checkout or duplicate order.

### 2.4 Excess Refund Requests

An excess payment is not included in the original checkout payment amount.

The customer may submit a request for the excess. An authorized Admin must review and approve or reject it. A provider refund is created only after approval. The original checkout and payment records remain unchanged.

Refund processing and ledger posting are implemented with T-62/T-58/T-46 and must remain idempotent.

---

## 3. API Documentation

The exact provider SDK, endpoint, callback route, signature mechanism and field names are selected only from the approved Telebirr merchant integration contract. Secrets and credentials must come from environment or a secret manager.

### 3.1 Initiate Payment

**Endpoint:** `POST /api/checkouts/:checkoutId/payment`

**Authentication:** Required

**Role:** `customer`

**Path parameters**

| Field | Type | Required | Description |
|---|---|---|---|
| checkoutId | Integer | Yes | Checkout owned by the authenticated customer. |

**Request body:** None.

**Idempotency**

The client may provide an `Idempotency-Key` header. T-46 supplies general duplicate-request protection and the final key format.

**Validation**

1. The checkout must exist and belong to the authenticated customer.
2. The checkout must be payable.
3. The checkout reservation must not be expired.
4. No successful payment may already exist for the checkout.
5. The agreed checkout amount and currency must be final snapshots.
6. Credentials and the provider configuration must be available.

**Response:** `201 Created`

| Field | Type | Description |
|---|---|---|
| paymentId | Integer | Payment ID. |
| checkoutId | Integer | Linked checkout ID. |
| merchantReference | String | Unique marketplace merchant reference. |
| amount | Numeric(12,2) | Checkout payment amount. |
| currency | String | Payment currency. |
| status | String | Payment status (`pending`). |
| provider | String | Payment provider name (`telebirr`). |
| providerPayload | Object | Approved provider launch fields only. No secrets. |
| expiresAt | Timestamptz | Payment expiry time. |

Example:

```json
{
  "success": true,
  "message": "Payment initiation created.",
  "data": {
    "paymentId": 18,
    "checkoutId": 41,
    "merchantReference": "MKT-20260103-000018",
    "amount": "2400.00",
    "currency": "ETB",
    "status": "pending",
    "provider": "telebirr",
    "providerPayload": {},
    "expiresAt": "2026-01-03T00:15:00Z"
  }
}
```

The `providerPayload` field must contain only approved provider fields needed to launch the payment. Provider secrets must never be returned.

**Error responses**

| Status | Description |
|---|---|
| 400 | Invalid checkout or provider configuration |
| 401 | Authentication required |
| 403 | Checkout does not belong to the customer |
| 404 | Checkout not found |
| 409 | Payment already initiated or checkout is no longer payable |
| 422 | Checkout amount or reservation is invalid |
| 502 | Telebirr initiation failed |

Provider initiation failures must be persisted as a failed payment attempt when a payment record can be uniquely assigned.

### 3.2 Get Payment Status

**Endpoint:** `GET /api/payments/:paymentId`

**Authentication:** Required

**Path parameters**

| Field | Type | Required | Description |
|---|---|---|---|
| paymentId | Integer | Yes | Payment ID. |

**Request body:** None.

The response is accessible only to the payment owner or authorized payment-support roles. The service must return only the provider-verified stored status. Browser redirect parameters and unverified callback fields must not affect the response.

**Response:** `200 OK`

| Field | Type | Description |
|---|---|---|
| paymentId | Integer | Payment ID. |
| checkoutId | Integer | Linked checkout ID. |
| amount | Numeric(12,2) | Payment amount. |
| currency | String | Payment currency. |
| status | String | Payment state enum. |
| verified | Boolean | Provider-verified paid flag. |
| confirmedAt | Timestamptz | Verification confirmation time. |
| providerTransactionId | String | Provider transaction reference. |

Example:

```json
{
  "success": true,
  "data": {
    "paymentId": 18,
    "checkoutId": 41,
    "amount": "2400.00",
    "currency": "ETB",
    "status": "successful",
    "verified": true,
    "confirmedAt": "2026-01-03T00:05:12Z",
    "providerTransactionId": "TX-001"
  }
}
```

### 3.3 Provider Callback

**Endpoint:** `POST /api/payments/telebirr/callback`

**Authentication:** N/A (provider-signed webhook)

**Request body:** Raw provider callback payload, size-limited.

The callback route must:

1. receive and size-limit the raw request body;
2. preserve the exact provider event identifier and callback payload;
3. verify the provider signature or authentication mechanism;
4. store the callback in `provider_webhook_events`;
5. process only callbacks with a valid signature;
6. locate the payment by merchant reference or the provider reference field;
7. perform server-side payment query verification;
8. apply the verified provider state exactly once.

Invalid-signature callbacks are stored for audit evidence but must never update payment state. Repeated callbacks with the same provider event identifier are no-ops.

**Response:** Provider-compatible acknowledgment. It must not expose detailed internal records or provider credentials.

### 3.4 Provider Redirect

A browser redirect may return the customer to a success or pending page. It must never confirm a payment.

The success page must call or poll the authenticated payment-status endpoint. The backend remains the authority on verified status.

### 3.5 Excess Refund Request

**Endpoint:** `POST /api/payments/:paymentId/excess-refund-request`

**Authentication:** Required

**Role:** `customer`

**Path parameters**

| Field | Type | Required | Description |
|---|---|---|---|
| paymentId | Integer | Yes | Payment ID. |

**Request body:** None.

Only a payment owner may request a refund of a separately recorded verified overpayment.

The request must:

- require an existing successful overpayment record;
- calculate the requested excess from immutable payment data;
- prevent duplicate pending requests;
- preserve the original payment and checkout amounts;
- leave the provider refund amount separate from the original amount;
- wait for authorized Admin review.

**Response:** `202 Accepted` or `200 OK` with request acknowledgment; exact fields follow T-62 refund/Admin review contract.


## 4. Processing Flow

### 4.1 Initiation

1. Revalidate the checkout and reservation.
2. Insert or obtain the payment attempt with `payment_status = 'initiated'` and the idempotency key.
3. Generate a unique merchant reference.
4. Call the Telebirr initiation endpoint.
5. Store sanitized initiation/response data and transition to `pending` via T-47 once Telebirr acknowledges receipt.
6. Return the provider launch payload and `pending` (or `initiated` if acknowledgment is still in flight) status.

No stock is released or settled during initiation.

### 4.2 Callback

1. Store the raw sanitized callback in `provider_webhook_events`.
2. Verify its provider authentication.
3. On a valid callback, look up the payment.
4. Query Telebirr server-side using the provider transaction or merchant reference.
5. Compare returned amount, currency, merchant reference and transaction identity with the stored payment.
6. Apply state transitions using T-47 rules.
7. Run late-payment re-reservation/refund logic when applicable.
8. Record the reconciliation result and verification timestamp.
9. Mark provider event processing complete exactly once.

Callback processing must be transactional and must not publish or execute a partial state transition.

### 4.3 Scheduled Reconciliation

A worker must periodically select payments in `initiated` or `pending` that have not exceeded their configured reconciliation limit.

For each payment:

1. query Telebirr server-side;
2. compare provider identity and amount;
3. apply a verified provider state;
4. use the same callback-verification service so callbacks and reconciliation share one outcome path;
5. update `reconciled_at`;
6. release or handle stock according to T-47/T-28.

The reconciliation interval and unresolved-payment timeout are environment/configuration values, not hard-coded operational values.

### 4.4 State and Ledger Boundaries

T-45 owns provider adapter behavior and verified payment outcomes.

T-46 owns duplicate-request and callback protection.

T-47 owns payment state transitions and stock expiry transitions.

T-62/T-58 own refunds, excess-refund Admin review, and ledger postings.

This task must not bypass the state or ledger services implemented by those tasks.

---

## 5. Data Requirements

The ERD payment fields are the minimum persisted data set:

- checkout ID;
- customer ID;
- payment method;
- original payment amount and currency;
- merchant reference;
- provider transaction ID;
- provider reference;
- sanitized provider response;
- idempotency key;
- status;
- failure reason;
- late-payment flag;
- reconciliation timestamp;
- initiated and confirmed timestamps.

Do not store full secret credentials or unnecessary sensitive provider payloads in database records or application logs.

### 5.1 Callback Evidence

Each provider callback must be recorded in `provider_webhook_events` with:

- provider;
- provider event/transaction reference;
- signature-valid result;
- sanitized callback payload;
- receipt time;
- processing time.

Repeated callbacks use a provider-plus-event identity and must be no-ops.

An invalid signature callback remains stored but is never processed.

### 5.2 Overpayment Record

The implementation must separately identify the excess amount and retain a link to the original checkout and payment.

It must not alter the original:

- checkout total;
- order item or shipment snapshots;
- payment amount;
- payment currency;
- merchant reference.

---

## 6. Security Requirements

- Credentials must be injected through environment variables or a secret manager.
- Credentials and private keys must never appear in source, logs, responses or frontend configuration.
- Callback authentication must use the provider-approved mechanism.
- Callback and query results must be compared against the exact merchant reference and amount.
- Apply request size limits and provider-specific replay protection.
- Use HTTPS and validate provider certificates.
- Return generic failures to external callers and log detailed provider errors without secrets.
- Store the minimum necessary provider data.
- Restrict payment status and excess-refund operations by backend RBAC.
- Keep provider callback processing off public request threads if queue infrastructure is available.

---

## 7. Backend File Structure

Use the existing backend architecture established in T-01:

```text
backend/
└── src/
    └── features/
        └── payments/
            ├── controllers/
            │   └── telebirrPayment.controller.js
            ├── services/
            │   ├── telebirrAdapter.service.js
            │   ├── telebirrVerification.service.js
            │   ├── telebirrReconciliation.service.js
            │   └── latePayment.service.js
            ├── routes/
            │   └── telebirrPayment.routes.js
            ├── workers/
            │   └── telebirrReconciliation.worker.js
            └── models/
                └── payment.model.js
```

Framework and file naming may differ only to match the implementation selected for T-01.

---

## 8. Dependencies

**Previous tasks**

| Task | Dependency |
|---|---|
| T-01 | Project setup and worker infrastructure |
| T-02 | Checkout and payment database structures |
| T-03 | Database constraints and migration rules |
| T-04 | API validation, errors and infrastructure |
| T-13 | Role and permission enforcement |
| T-40 | Checkout creation and immutable reservation context |
| T-41 | Immutable checkout snapshots and locked amounts |
| T-42 | Seller child-order creation |
| T-46 | Idempotency for requests, callbacks and ledger postings |

**Related tasks**

| Task | Relationship |
|---|---|
| T-47 | Payment state machine and stock expiry behavior |
| T-48 | Telebirr checkout frontend |
| T-58 | Escrow ledger integration |
| T-62 | Payout, refund, overpayment ledger effects and Admin excess-refund review |

---

## 9. Acceptance Criteria

- [ ] A payment can be initiated only for a valid, owned, payable checkout.
- [ ] Each payment attempt has a unique merchant reference and idempotency key.
- [ ] Every callback is stored before processing.
- [ ] Invalid signatures are stored but never alter payment state.
- [ ] Repeated callbacks are handled without duplicate state changes.
- [ ] Success is established only through server-side provider verification.
- [ ] Underpayments do not settle the checkout.
- [ ] Overpayments preserve original checkout/payment records and track excess separately.
- [ ] Late payments re-reserve exact stock or trigger a full refund.
- [ ] Reconciliation verifies unresolved payments on schedule.
- [ ] Excess refunds require customer request and Admin review.
- [ ] Provider callback and initiation data are sanitized and secret-free.
- [ ] Payment status is inaccessible to unrelated users.
- [ ] Verified success remains separate from seller payout eligibility.
- [ ] Unit, callback, reconciliation and negative-RBAC tests pass.

---

## 10. Testing Requirements

Test:

- successful initiation;
- duplicate initiation;
- invalid and expired checkout;
- callback signature validation;
- replayed callback;
- callback and query amount mismatch;
- underpayment;
- exact payment;
- overpayment;
- server-side verification failure;
- browser-only success parameter;
- pending and failed reconciliation;
- late-payment successful re-reservation;
- late-payment full refund;
- provider timeout and retry behavior;
- excess refund request and duplicate request;
- Admin approval/rejection;
- no change to original payment or checkout amount;
- owner and unrelated-customer access denial;
- no secrets in logs or responses.

---

## 11. Out of Scope

- General payment state-machine implementation (T-47).
- Generic idempotency infrastructure (T-46).
- Telebirr frontend payment screen (T-48).
- Refund API/ledger implementation beyond excess refund integration (T-58/T-62).
- Seller payout release (T-61-T-63).
- Support for additional payment providers.
- Choosing a provider contract that has not been supplied and approved.

---

## 12. Completion Status

**Planning Status:** Proposed planning specification.
**Implementation Status:** Not implemented.
**Testing Status:** Not run.
**Dependency Status:** Blocked until Telebirr merchant credentials and API contract are approved, and T-40 through T-42 are test-ready.
