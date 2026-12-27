# Task: Telebirr Payment Screen

**Project:** Ethiopian Cultural Marketplace
**Milestone:** 7 — Telebirr Payment Integration
**Task ID:** T-48
**Task Name:** Telebirr Payment Screen
**Version:** 1.1
**Status:** Planning Specification — Proposed
**Reference:** `/Technical_Architecture/frontend/payment/telebirr-payment.md`
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Build the authenticated customer payment screen at `/checkout/payment`.

The page must:

- receive and validate a checkout identifier;
- display the verified checkout summary and payable amount;
- initiate a Telebirr payment through the backend;
- prevent duplicate submission;
- open or launch the provider-approved payment flow;
- poll or query only backend-verified payment state;
- display success, pending, failed, expired and retry outcomes;
- never accept browser redirect parameters as payment proof.

---

## 2. Route

**Suggested route:** `/checkout/payment`

Access:

- authenticated customer;
- the checkout must belong to the authenticated customer;
- the route must be reached only after checkout creation or through a valid existing payment.

The checkout ID may be provided through protected route state or a query parameter agreed with T-44. The frontend must not allow a client-supplied amount.

Missing or invalid checkout identifiers must show a safe navigation error and return the customer to the cart or checkout flow.

---

## 3. Page Behavior

### 3.1 Initial Load

1. Read the checkout ID.
2. Fetch the checkout summary through the approved checkout API.
3. Confirm the checkout is still payable and owned by the customer.
4. Display locked merchandise, delivery, and total amounts.
5. Display a Telebirr payment button.
6. Do not display or process any client-provided success status.

### 3.2 Payment Initiation

On submit:

1. disable the submission control immediately;
2. call the backend payment initiation endpoint;
3. use an idempotency key if required by T-46;
4. display a loading state;
5. receive the provider launch payload and payment ID;
6. launch the approved provider flow;
7. store no provider secret or customer credential.

The frontend must never calculate or replace the payment amount.

### 3.3 Provider Status

The provider redirect or launch callback is not proof of success.

After redirect or while the provider flow remains unresolved:

1. query `GET /api/payments/:paymentId`;
2. display backend-reported `initiated`, `pending`, `successful`, `failed`, `expired`, `partially_refunded`, or `refunded`;
3. continue controlled polling for `initiated` or `pending` only;
4. stop polling for terminal states;
5. require provider verification before showing a success result.

Polling interval and timeout must be configuration or backend metadata, not a client-side simulation of payment confirmation.

### 3.4 Successful State

For `verified: true` and `status: successful`:

- show a verified payment success state;
- display the checkout and payment reference;
- stop polling;
- provide a route to order confirmation or order history;
- never display unverified redirect parameters as success evidence.

### 3.5 Failed, Expired or Unresolved State

For `failed`:

- show the provider-safe failure reason from the backend;
- provide a retry action if the checkout remains payable;
- do not expose provider credentials or raw callback data.

For `expired`:

- show that the reservation or payment deadline expired;
- direct the customer back to cart or checkout;
- do not allow retry against expired reservation data.

For unresolved `initiated` or `pending`:

- show that verification is in progress;
- allow the customer to leave safely;
- preserve a way to return using the payment ID or checkout ID.

### 3.6 Retry

Retry is available only while backend validation confirms the checkout remains payable.

Duplicate initiation is prevented:

- in the UI while a request is processing;
- by T-46 idempotency for repeated requests;
- by T-47/backend state rules for an already successful payment.

---

## 4. API Integration

Use the centralized Axios instance and TanStack Query conventions established in T-06/T-07.

Presentation components must not issue HTTP requests.

Feature API functions are owned by `src/api/payment.api.js`.

Hooks are owned by `src/hooks/usePayment.js` or an equivalent feature hook.

### 4.1 Initiate Payment

The exact approved endpoint is:

`POST /api/checkouts/:checkoutId/payment`

**Path parameters**

| Field | Type | Required | Description |
|---|---|---|---|
| checkoutId | Integer | Yes | Checkout ID from route state or checkout flow. |

**Request body:** None.

**Header**

| Header | Type | Required | Description |
|---|---|---|---|
| Idempotency-Key | String | Yes | Client-generated unique key per payment initiation (T-46). |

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

The frontend must not send a payment amount or provider transaction result.

---

### 4.2 Get Checkout

Use the approved checkout retrieval endpoint and response established in T-40/T-44.

The frontend must not calculate the amount solely from cart values after checkout creation.

---

### 4.3 Get Payment Status

**Endpoint:** `GET /api/payments/:paymentId`

**Path parameters**

| Field | Type | Required | Description |
|---|---|---|---|
| paymentId | Integer | Yes | Payment ID returned from initiation. |

**Request body:** None.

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

The frontend must use only the backend response fields:

- payment ID;
- checkout ID;
- status;
- verified flag;
- original amount;
- currency;
- confirmed time;
- error-safe message.

---

## 5. Frontend Structure

```text
frontend/
└── src/
    ├── api/
    │   └── payment.api.js
    ├── hooks/
    │   └── usePayment.js
    └── features/
        └── payment/
            ├── components/
            │   ├── PaymentSummary.jsx
            │   ├── PaymentStatus.jsx
            │   ├── PaymentLaunch.jsx
            │   └── PaymentResult.jsx
            └── pages/
                └── TelebirrPaymentPage.jsx
```

Structure may differ if it matches the existing feature-folder convention.

### File Responsibilities

| File | Responsibility |
|---|---|
| `payment.api.js` | HTTP endpoint functions for checkout and payment status |
| `usePayment.js` | Server-state, mutation and polling lifecycle |
| `PaymentSummary.jsx` | Checkout amount and payment summary |
| `PaymentLaunch.jsx` | Initiation control and provider launch |
| `PaymentStatus.jsx` | Initiated/pending/loading UI |
| `PaymentResult.jsx` | Verified success/failure/expiry UI |
| `TelebirrPaymentPage.jsx` | Route composition and page state |

---

## 6. UI and UX Requirements

- Responsive on desktop, tablet and mobile.
- Use T-07 loading, error, alert, button and layout conventions.
- Use clear ETB amount formatting.
- Disable initiation while loading or while provider launch is active.
- Prevent repeated button activation.
- Provide accessible status announcements.
- Keep provider launch in the same browser flow or approved provider mechanism.
- Show provider statuses as backend state labels translated into safe customer copy.
- Do not present provider redirects or callbacks as a success screen.
- Provide navigation back to cart, checkout or orders.

---

## 7. Security Requirements

- Backend authorization remains authoritative.
- Frontend route guards are not authorization.
- Never accept or send a client-supplied payment amount.
- Never accept browser redirect parameters as proof.
- Never expose provider credentials or callbacks.
- Never store provider secrets or reset tokens in localStorage.
- Access tokens remain in memory and refresh cookies remain httpOnly according to T-15/T-16.
- Log no payment credentials or verification payloads.
- No privileged role can be selected or changed on this page.
- Use only T-06's shared Axios instance.

---

## 8. Error Handling

Expected errors:

| Status | Customer-safe behavior |
|---|---|
| 400 | Show invalid payment initiation or missing checkout details |
| 401 | Send to login using the existing auth behavior |
| 403 | Show unavailable payment or unauthorized checkout |
| 404 | Show checkout/payment not found |
| 409 | Reconcile existing payment and avoid duplicate initiation |
| 422 | Show checkout or reservation no longer payable |
| 502 | Show Telebirr temporary unavailable and permit retry |
| 500 | Show generic server error |

Conflict responses must re-fetch or return the existing payment instead of immediately starting another payment.

---

## 9. Dependencies

| Task | Relationship |
|---|---|
| T-06 | Frontend foundation, routing and shared Axios |
| T-07 | Shared UI, loading and error conventions |
| T-16 | Authentication state and customer route guard |
| T-44 | Checkout page and checkout navigation |
| T-45 | Initiation and verified status APIs |
| T-46 | Idempotency behavior |
| T-47 | Payment state values and transition outcomes |
| T-40/T-41 | Checkout amount and immutable snapshot |
| T-28 | Reservation expiry and payment availability |

---

## 10. Acceptance Criteria

- [ ] `/checkout/payment` is restricted to the authenticated customer.
- [ ] The checkout summary is loaded by checkout ID.
- [ ] Checkout and payment amounts come from backend records.
- [ ] Payment initiation uses the approved T-45 endpoint.
- [ ] Submission disables immediately and cannot duplicate through UI state.
- [ ] Provider launch contains no frontend secrets.
- [ ] Provider redirect parameters are ignored for confirmation.
- [ ] Backend status is polled only for unresolved states.
- [ ] Verified success is displayed only for `successful` plus `verified: true`.
- [ ] Failed and expired states provide safe next actions.
- [ ] Existing-payment conflict does not initiate duplicates.
- [ ] Loading, success and error states are accessible.
- [ ] No client-supplied amount or status can alter payment.
- [ ] Unit/component tests cover initiation, polling and terminal states.
- [ ] Production build succeeds.

---

## 11. Testing Requirements

Test:

- missing checkout ID;
- unauthorized or unrelated checkout;
- successful checkout summary load;
- payment initiation success;
- duplicate submit prevention;
- backend conflict with existing payment;
- provider launch payload handling;
- browser redirect with no verification;
- polling initiated/pending states;
- polling stops on successful state;
- polling stops on failed/expired states;
- provider-verified success only;
- underpayment or invalid terminal status;
- network failure and retry;
- no payment amount is submitted by the frontend;
- no provider secret is rendered or logged;
- responsive and accessible rendering.

---

## 12. Out of Scope

- Provider credentials or backend adapter configuration (T-45).
- Payment state machine implementation (T-47).
- Generic idempotency storage (T-46).
- Refund and excess-payment UI.
- Escrow or seller payout UI.
- Order fulfillment or delivery screens.
- Backend authorization decisions.

---

## 13. Completion Status

**Planning Status:** Proposed planning specification.
**Implementation Status:** Not implemented.
**Testing Status:** Not run.
**Dependency Status:** Blocked until T-06, T-07, T-16, T-44, T-45, T-46 and T-47 are test-ready.
