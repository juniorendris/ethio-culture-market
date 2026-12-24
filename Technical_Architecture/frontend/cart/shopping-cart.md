# Task: Shopping Cart Page (T-43)

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Task ID:** T-43  
**Task Name:** Shopping Cart Page  
**Version:** 1.0  
**Status:** Finalized Planning Specification — Ready for Implementation After T-06/T-07/T-13/T-39  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Purpose

T-43 builds the `/cart` page for authenticated customers. It displays cart items grouped by seller, supports quantity changes and removals, shows subtotals and stock errors, and navigates to checkout. Frontend only; all cart mutations go through T-39 API.

## 2. Scope

T-43 owns:

- `/cart` route and page layout.
- Seller-grouped item lists.
- Quantity increment/decrement controls with stock validation.
- Item removal.
- Subtotal display (per seller and total).
- Stock error states.
- Empty cart state.
- Authentication-aware navigation (redirect unauthenticated).
- Proceed-to-checkout navigation.

T-43 does not own:

- Cart API logic (T-39).
- Checkout process (T-44).
- Payment (T-45+).

## 3. T-06/T-07 Architecture

```text
React Page/Component
        ↓
useCart hook
        ↓
cart.api.js
        ↓
src/libs/axios.js
        ↓
Backend API (T-39)
```

- `src/api/cart.api.js` owns cart fetch/mutate calls.
- `src/hooks/useCart.js` owns cart query/mutation state.
- Presentation components use T-07 shared components for loading/error/empty states.

## 4. Page Behavior

1. On load, fetch cart via T-39.
2. Show loading state while fetching.
3. Group items by seller.
4. Render item rows: image, name, variant, unit price, quantity control, line subtotal, remove.
5. Show per-seller subtotal and grand total.
6. Show stock error banner per item if insufficient stock.
7. Disable checkout button if any stock error or empty cart.
8. Empty cart shows empty state with link to products.

## 5. Quantity Controls

- Increment: call T-39 update quantity; disable if exceeds available stock.
- Decrement: min 1; at 1, decrement removes item (confirm).
- Optimistic updates optional; reconcile with server response.

## 6. Authentication

- Route protected (T-16). Unauthenticated users redirected to login with return-to `/cart`.

## 7. Error Handling

- 401: clear auth, redirect to login.
- 403: show forbidden state.
- Network/server errors: T-07 error state with retry.

## 8. Testing

- Empty cart renders empty state.
- Items grouped by seller.
- Quantity change calls API and updates totals.
- Remove item updates list.
- Stock error disables checkout.
- Unauthenticated redirect.

## 9. Acceptance Criteria

- [ ] `/cart` renders for authenticated customer.
- [ ] Items grouped by seller.
- [ ] Quantity controls work with stock validation.
- [ ] Removal works.
- [ ] Subtotals and total correct.
- [ ] Stock errors shown and block checkout.
- [ ] Empty state shown.
- [ ] Unauthenticated redirect.
- [ ] Production build succeeds.

## 10. Dependencies

| Task | Relationship |
|---|---|
| T-06 | Frontend foundation |
| T-07 | Shared components |
| T-13 | Backend auth |
| T-16 | Auth state integration |
| T-39 | Shopping cart API |

## 11. Completion Status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Dependency status:** Blocked until T-06, T-07, T-13, T-16, T-39 are ready.
