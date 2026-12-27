# Task: Checkout Process (T-44)

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Task ID:** T-44  
**Task Name:** Checkout Process  
**Version:** 1.0  
**Status:** Finalized Planning Specification — Ready for Implementation After T-06/T-07/T-16/T-40/T-43  
**Reference:** `/Technical_Architecture/frontend/checkout/checkout-process.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Description

Build `/checkout` for address selection or creation, cart review, fulfillment selection, confirmation and atomic-failure feedback.

## 2. Objectives

- Provide a responsive checkout flow.
- Allow address selection or creation.
- Review cart items grouped by seller.
- Confirm checkout and handle atomic failures.
- Redirect to payment on success.

## 3. Page Sections

### 3.1 Address Selection/Creation

- Select existing address from list.
- Or create new address form (fullName, phone, region, city, subCity, woreda, houseNumber, additionalDetails). *(Maps to `customer_addresses.additional_details`; no `landmark` column in ERD.)*
- Validate required fields.

### 3.2 Cart Review

- Show items grouped by seller with quantities and subtotals.
- Show total amount and currency.

### 3.3 Confirmation

- Confirm button calls `POST /api/checkouts`.
- Show loading state; disable double submit.

### 3.4 Failure Handling

- Insufficient stock: show error, link back to cart.
- Too many unpaid checkouts: show message.
- Address errors: inline validation.
- Generic errors: T-07 error state.

### 3.5 Success

- On 201, redirect to payment page (T-48) with checkoutId.

## 4. Frontend Routes

| Route | Purpose | Access |
|---|---|---|
| `/checkout` | Checkout process | Authenticated customer |

## 5. Frontend Structure

```text
frontend/
└── src/
    ├── api/
    │   └── checkout.api.js
    ├── hooks/
    │   └── useCheckout.js
    ├── features/
    │   └── checkout/
    │       ├── components/
    │       │   ├── AddressSelector.jsx
    │       │   ├── AddressForm.jsx
    │       │   ├── CartReview.jsx
    │       │   └── CheckoutConfirm.jsx
    │       └── pages/
    │           └── CheckoutPage.jsx
```

## 6. API Integration

- `POST /api/checkouts` with `{ addressId }` or `{ address }`.
- Use shared Axios instance and T-07 conventions.
- Handle 400/401/403/404/409/500.

## 7. UI/UX

- Responsive layout.
- Loading indicators.
- Accessible forms.
- Disable submit during request.

## 8. Security

- Frontend does not authorize; backend enforces.
- No client-supplied customerId.

## 9. Dependencies

| Task | Relationship |
|---|---|
| T-06 | Frontend foundation |
| T-07 | Shared components |
| T-16 | Auth state |
| T-40 | Checkout API |
| T-43 | Cart page |

## 10. Acceptance Criteria

- [ ] `/checkout` renders for authenticated customer.
- [ ] Address selection/creation works.
- [ ] Cart review shows items and totals.
- [ ] Checkout submission works.
- [ ] Atomic failure feedback shown.
- [ ] Success redirects to payment.
- [ ] Responsive.
- [ ] Production build succeeds.

## 11. Completion Status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Dependency status:** Blocked until T-06, T-07, T-16, T-40, T-43 are ready.
