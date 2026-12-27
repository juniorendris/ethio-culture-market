# Task: Payment State Management

**Project:** Ethiopian Cultural Marketplace
**Milestone:** 7 — Telebirr Payment Integration
**Task ID:** T-47
**Task Name:** Payment State Management
**Version:** 1.1
**Status:** Planning Specification — Proposed
**Reference:** `/Technical_Architecture/backend/payments/payment-state-management.md`
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the authoritative payment state machine for the Ethiopian Cultural Marketplace.

The state set is:

- `initiated`
- `pending`
- `successful`
- `failed`
- `expired`
- `partially_refunded`
- `refunded`

Only a successful server-side provider verification may move a payment to `successful`.

Payment confirmation is a checkout receipt concept. It must remain separate from seller payout eligibility.

---

## 2. State Definitions

| State | Meaning |
|---|---|
| `initiated` | Payment record created and provider initiation attempted or returned a launch request. |
| `pending` | Provider confirms receipt or the payment remains unresolved pending verification/reconciliation. |
| `successful` | Telebirr server-side query verifies a matching paid payment. |
| `failed` | Provider explicitly rejects, or verification determines that payment cannot be collected. |
| `expired` | Provider or checkout deadline expires without verified success. |
| `partially_refunded` | Verified funds have been partially refunded through completed refund transactions. |
| `refunded` | Verified payment funds have been fully refunded through completed refund transactions. |

`successful` does not mean:

- funds are settled in escrow;
- seller payout is eligible;
- every provider callback is complete;
- a refund was initiated.

---

## 3. Allowed Transitions

| From | To | Trigger |
|---|---|---|
| `initiated` | `pending` | Provider confirms the request was received or reconciliation begins. |
| `initiated` | `failed` | Provider or verification returns a terminal failure. |
| `initiated` | `expired` | Initiation/reconciliation deadline expires. |
| `pending` | `successful` | Server-side provider verification confirms the paid amount and identity. |
| `pending` | `failed` | Provider returns terminal failure. |
| `pending` | `expired` | Payment deadline expires. |
| `successful` | `partially_refunded` | One or more completed refunds leave an unrefunded balance greater than zero. |
| `successful` | `refunded` | Completed refunds cover the full verified refundable amount. |
| `partially_refunded` | `refunded` | Remaining refundable verified amount becomes zero. |

Allowed transitions must be enforced both in service code and by transactional database logic.

All transitions not listed above are invalid.

Repeatedly applying an already-completed result must be idempotent and must not change `updated_at` or append duplicate transition history.

---

## 4. Verification Rules

A transition to `successful` requires all of the following:

1. A valid, matched payment record exists.
2. Server-side provider verification succeeded.
3. Provider transaction identity matches the stored provider reference or merchant reference.
4. Provider currency matches `ETB`.
5. Verified amount is equal to or greater than the original checkout amount.
6. Verification occurred through T-45; browser redirect parameters cannot trigger success.
7. T-46 callback or request idempotency confirms the event has not already been applied.

A verified underpayment must not transition to `successful`. It remains `pending`, `failed`, or `expired` according to provider and deadline rules.

If the provider reports an overpayment, the original payment and checkout amounts remain unchanged. The excess is preserved as a separate overpayment record and may later receive a refund request.

---

## 5. API Documentation

### 5.1 Get Payment Status

**Endpoint:** `GET /api/payments/:paymentId`

**Access:** Payment owner or authorized payment-support role.

**Path parameters**

| Parameter | Type | Required | Description |
|---|---|---|---|
| paymentId | Integer | Yes | Payment record ID. |

**Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "paymentId": 18,
    "checkoutId": 41,
    "status": "successful",
    "verified": true,
    "amount": "2400.00",
    "currency": "ETB",
    "confirmedAt": "2026-01-03T00:05:12Z",
    "createdAt": "2026-01-03T00:00:00Z",
    "updatedAt": "2026-01-03T00:05:12Z"
  }
}
```

Do not expose provider credentials, raw callback payloads, or internal database errors.

### 5.2 Internal Transition Service

The HTTP controller must not directly set state. It must call `paymentStateService.transition(...)`.

Example internal input:

```json
{
  "paymentId": 18,
  "toState": "successful",
  "source": "provider-verification",
  "providerEventId": "TX-001",
  "verifiedAmount": "2400.00",
  "reason": null
}
```

Only the provider adapter, reconciliation worker, refund service, and expiry worker may invoke authorized transition operations. Direct privileged state assignment is not an API feature.

---

## 6. Successful Payment Transaction

When a payment becomes `successful`, all of the following must occur atomically:

1. Lock and validate the payment row.
2. Verify that the transition is allowed.
3. Set `payment_status = 'successful'`.
4. Set `confirmed_at` if it is not already set.
5. Mark the associated checkout paid/paid-confirmed according to the T-40 checkout model.
6. Consume or preserve stock reservations according to T-28 and T-40.
7. Preserve every seller order and snapshot unchanged.
8. Create escrow ledger entries if T-58 owns that posting.
9. Record the transition in the append-only audit or transition history mechanism.
10. Commit all changes together.

Rollback if the late-payment re-reservation, stock consumption, checkout update, or required escrow posting fails.

A successful payment must not create seller payout eligibility by itself.

---

## 7. Expiry and Failure Handling

A payment reaches `expired` only after the configured checkout/payment deadline.

Expiry handling must atomically:

1. lock the payment;
2. reject any invalid transition;
3. set `payment_status = 'expired'`;
4. mark the checkout failed/expired if no later or retrying payment may settle it;
5. release active stock reservations through T-28;
6. record the reason and audit event.

A provider-reported terminal failure uses `failed`. Failure handling must release active stock reservations unless a retry is explicitly supported.

Provider timeout or indeterminate response is not failure or expiry; leave the payment `initiated` or `pending` for reconciliation.

---

## 8. Late-Payment Handling

T-45 detects a verified payment that arrives after reservation expiry.

The state service must run the late-payment decision atomically:

1. Attempt to re-reserve the exact locked checkout contents.
2. If successful:
   - set `late_payment = true`;
   - transition the payment to `successful`;
   - mark the checkout paid;
   - consume the re-reservation.
3. If stock cannot be re-reserved:
   - keep the original payment records;
   - initiate T-45/T-62 full-refund processing;
   - transition to `refunded` only after the refund provider result succeeds.

Do not create a duplicate checkout or duplicate child order.

---

## 9. Refund State Handling

Refund state is updated only after a refund succeeds with the provider and required ledger effects commit.

For a successful partial refund:

- transition `successful → partially_refunded`;
- or remain `partially_refunded` for additional partial refunds.

For a successful full refund:

- transition `successful` or `partially_refunded` to `refunded`.

The implementation must calculate remaining refundable amount from refund records and immutable payment data. It must not infer refund completion from a customer request or provider callback alone.

Original checkout and payment amounts must never be mutated.

---

## 10. State Separation

The following concepts remain separate:

| Concept | Owner |
|---|---|
| Customer payment receipt | T-45/T-47 |
| Stock reservation | T-28/T-40/T-47 |
| Checkout paid status | T-47 |
| Escrow holding | T-58 |
| Refund processing | T-62 |
| Seller payout eligibility | T-61/T-62/T-63 |
| Delivery and appeal release | T-52/T-53/T-54 |

No successful payment state transition may itself make a seller payout eligible.

---

## 11. Backend File Structure

```text
backend/
└── src/
    └── features/
        └── payments/
            ├── controllers/
            │   └── payment.controller.js
            ├── services/
            │   ├── payment-state.service.js
            │   └── late-payment.service.js
            ├── workers/
            │   └── payment-expiry.worker.js
            └── models/
                └── payment.model.js
```

Framework and file naming may differ to match the implementation established in T-01.

---

## 12. Dependencies

**Previous:**

- T-01 project setup and worker infrastructure
- T-02 payment and checkout database structures
- T-03 database constraints
- T-04 API infrastructure
- T-13 role and permission enforcement
- T-28 stock reservation
- T-40/T-41/T-42 checkout and immutable snapshots
- T-45 Telebirr adapter
- T-46 idempotency and callback deduplication

**Future:**

- T-48 Telebirr payment frontend
- T-62 refund processing
- T-58 escrow ledger
- T-61/T-62/T-63 seller payouts

---

## 13. Acceptance Criteria

- [ ] Every defined state is protected by a database constraint.
- [ ] Only allowed transitions are committed.
- [ ] `successful` requires provider verification and matching amount/currency/reference.
- [ ] Replayed provider results are no-ops.
- [ ] Underpayments do not become successful.
- [ ] Overpayments do not alter original checkout/payment records.
- [ ] Successful payment updates are atomic with checkout and required stock effects.
- [ ] Expiry and failure release reservations safely.
- [ ] Late payment re-reservation or full refund is enforced.
- [ ] Partial and full refund transitions reflect completed refunds only.
- [ ] Transition history or append-only audit evidence is retained.
- [ ] Successful payment does not trigger payout eligibility.
- [ ] Authorization and SQL injection tests pass.
- [ ] Vitest and Supertest tests pass.

---

## 14. Testing Requirements

Test:

- every valid transition;
- every invalid transition;
- duplicate transition/no-op behavior;
- concurrent transition attempts;
- provider-verified exact payment;
- provider-verified underpayment;
- provider-verified overpayment;
- browser redirect-only success rejection;
- expiry and stock reservation release;
- terminal provider failure;
- indeterminate provider timeout;
- late payment with successful re-reservation;
- late payment requiring full refund;
- partial refund;
- repeated partial refund;
- full refund;
- rollback of partial transaction;
- payout eligibility remaining unchanged after success;
- unauthorized direct transition;
- sanitized API errors;
- parameterized SQL.

---

## 15. Out of Scope

- Telebirr initiation and provider credential management (T-45).
- Provider callback deduplication and generic idempotency storage (T-46).
- Refund API and ledger implementation (T-58/T-62).
- Seller payout calculations and release (T-61 through T-63).
- Telebirr frontend (T-48).

---

## 16. Completion Status

**Planning Status:** Proposed planning specification.
**Implementation Status:** Not implemented.
**Testing Status:** Not run.
**Dependency Status:** Blocked until T-45 and T-46 are test-ready and the checkout, stock, and database constraints from T-02/T-03/T-28/T-40 through T-42 are available.
