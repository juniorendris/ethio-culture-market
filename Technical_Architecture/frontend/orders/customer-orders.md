# Task: Customer Order History

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 8 — Order Management and Delivery  
**Task ID:** T-55  
**Task Name:** Customer Order History  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/orders/customer-orders.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-55` |
| Task Name | Customer Order History |
| Milestone | 8 — Order Management and Delivery |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/orders/` |
| Routes | `/account/orders`, `/account/orders/:orderId` |
| Backend API | `T-49` (`GET /api/orders`, `GET /api/orders/:orderId`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, and `T-49` are implemented and test-ready |

---

## 2. Objective

Build the authenticated Customer order-history pages at **`/account/orders`** and **`/account/orders/:orderId`**.

The interface must:

- list the authenticated customer's orders with server-side pagination and status filtering;
- display parent-checkout context and sibling seller-specific child orders on the detail view;
- display **immutable purchase-time line-item and delivery-address snapshots** exactly as returned by `T-49`;
- link to shipment tracking (`/account/orders/:orderId/tracking`, `T-57`), appeals (`/account/orders/:orderId/appeal`, `T-64`), and reviews (`/account/orders/:orderId/review`, `T-75`);
- never calculate totals from live catalog prices, never send a `customerId`, and never treat frontend route guards as authorization.

---

## 3. Frontend Routes

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/account/orders` | `CustomerOrdersPage.jsx` | Authenticated `customer` | Paginated order list with status filter |
| `/account/orders/:orderId` | `CustomerOrderDetailPage.jsx` | Authenticated `customer` | Parent checkout, sibling child orders, immutable item & address snapshots |

Unauthenticated visitors redirect to `/login` preserving the return-to path (`T-16`). Non-`customer` accounts see the `T-07` unauthorized state and are redirected safely.

---

## 4. Page Behavior

### 4.1 Order List Page (`/account/orders`)

1. Read `page` (default `1`), `limit` (default `20`, max `100`), and optional `status` from URL query parameters so filters/pages are shareable and survive refresh.
2. Fetch `GET /api/orders?page=...&limit=...&status=...` via TanStack Query (`useCustomerOrders`).
3. Render status filter chips/select restricted to the exact `T-49` enum:
   `All`, `pending_payment`, `confirmed`, `processing`, `dispatched`, `delivered`, `cancelled`, `disputed`, `completed`.
4. Reset `page` to `1` whenever `status` changes.
5. For each order card/row, display:
   - `orderNumber` and `placedAt` (formatted locally);
   - `seller.storeName` *(projected from `seller_profiles.shop_name`)*;
   - `status` badge and read-only `paymentStatus` label;
   - `subtotal`, `deliveryTotal`, and `totalAmount` formatted in `ETB` (`currency`);
   - link to `/account/orders/:orderId`.
6. Render pagination controls from `pagination.page`, `pagination.total`, and `pagination.totalPages`.
7. Handle states using `T-07` shared components:
   - **Loading:** skeleton rows/cards.
   - **Empty (no orders / filter yields none):** clear empty state with CTA to `/products` (or "Clear filter" button when filtered).
   - **Error:** safe retryable error state.

### 4.2 Order Detail Page (`/account/orders/:orderId`)

1. Validate `orderId` is a positive integer; if malformed, display the `T-07` not-found state without issuing an API call.
2. Fetch `GET /api/orders/:orderId` via TanStack Query (`useCustomerOrderDetail`).
3. Display sections:
   - **Order Header:** `orderNumber`, `status` badge, `paymentStatus`, `placedAt`, `confirmedAt` (when present), `seller.storeName`, and "Back to Orders" link (`/account/orders`).
   - **Parent Checkout & Sibling Child Orders:** show `checkout.checkoutId`, `checkout.status`, `checkout.totalAmount` (`ETB`), and the full `childOrders` list. Clearly highlight the currently viewed `orderId` and let the customer click any sibling child order to navigate to `/account/orders/:siblingOrderId`.
   - **Immutable Line Items (`orderItems`):** render each item from snapshot fields only (`productName`, `variantDetails.name`, `variantDetails.sku`, `quantity`, `unitPrice`, `discountedMerchandiseAmount`, `calculatedDeliveryFee`, `lineSubtotal`, `currency`). Do **not** fetch live product records to overwrite snapshot names or prices.
   - **Order Totals:** display `order.subtotal`, `order.deliveryTotal`, and `order.totalAmount` directly from the backend response (no client-side recalculation or commission display).
   - **Delivery Address Snapshot (`deliveryAddress`):** display `recipientName`, `recipientPhone`, `region`, `city`, `subCityOrZone`, `woreda`, `houseNumber`.
   - **Contextual Actions:**
     - **Track Delivery** → `/account/orders/:orderId/tracking` (`T-57`).
     - **Pay Now** (only when `order.status === 'pending_payment'` and `checkout.status === 'pending_payment'`) → `/checkout/payment` (`T-48`) passing `checkoutId`.
     - **Submit / View Appeal** → `/account/orders/:orderId/appeal` (`T-64`) *(eligibility and 24-hour deadline are enforced strictly by `T-59` on the backend)*.
     - **Write Review** (when `order.status === 'delivered'` or `'completed'`) → `/account/orders/:orderId/review` (`T-75`) *(eligibility enforced strictly by `T-73` on the backend)*.
4. Never display commission rates/amounts, escrow balances, payout statuses, or raw payment/provider payloads.

---

## 5. API Integration

Use the shared Axios instance (`T-06`), `T-16` auth state, and TanStack Query conventions. Presentation components must **not** call Axios directly.

### 5.1 List Customer Orders (`T-49`)

- **Request:** `GET /api/orders?page=1&limit=20&status=confirmed` *(omit `status` when "All" is selected)*
- **Response (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "orders": [
      {
        "orderId": 12,
        "orderNumber": "ORD-20260103-000012",
        "checkoutId": 41,
        "seller": {
          "sellerId": 10,
          "storeName": "Abebe Crafts"
        },
        "status": "confirmed",
        "paymentStatus": "successful",
        "subtotal": "2200.00",
        "deliveryTotal": "200.00",
        "totalAmount": "2400.00",
        "currency": "ETB",
        "placedAt": "2026-01-03T00:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

### 5.2 Get Order Detail (`T-49`)

- **Request:** `GET /api/orders/:orderId`
- **Response (`200 OK`):**

```json
{
  "success": true,
  "data": {
    "checkout": {
      "checkoutId": 41,
      "status": "paid",
      "totalAmount": "2400.00",
      "currency": "ETB"
    },
    "order": {
      "orderId": 12,
      "orderNumber": "ORD-20260103-000012",
      "seller": {
        "sellerId": 10,
        "storeName": "Abebe Crafts"
      },
      "status": "confirmed",
      "paymentStatus": "successful",
      "subtotal": "2200.00",
      "deliveryTotal": "200.00",
      "totalAmount": "2400.00",
      "currency": "ETB",
      "placedAt": "2026-01-03T00:00:00Z",
      "confirmedAt": "2026-01-03T00:05:12Z"
    },
    "childOrders": [
      {
        "orderId": 12,
        "orderNumber": "ORD-20260103-000012",
        "seller": {
          "sellerId": 10,
          "storeName": "Abebe Crafts"
        },
        "status": "confirmed",
        "totalAmount": "2400.00",
        "currency": "ETB"
      }
    ],
    "orderItems": [
      {
        "orderItemId": 55,
        "productName": "Handwoven Basket",
        "variantDetails": {
          "sku": "HWB-001",
          "name": "Medium"
        },
        "quantity": 2,
        "unitPrice": "1100.00",
        "discountedMerchandiseAmount": "2200.00",
        "calculatedDeliveryFee": "200.00",
        "lineSubtotal": "2200.00",
        "currency": "ETB"
      }
    ],
    "deliveryAddress": {
      "recipientName": "Abebe Kebede",
      "recipientPhone": "+251912345678",
      "region": "Addis Ababa",
      "city": "Addis Ababa",
      "subCityOrZone": "Bole",
      "woreda": "03",
      "houseNumber": "123"
    }
  }
}
```

### 5.3 Error Handling

| HTTP Status | Customer-Safe UI Behavior |
|---|---|
| `400 Bad Request` | Reset invalid filter/pagination params and show safe validation alert |
| `401 Unauthorized` | Redirect to `/login` with return-to path (`T-16`) |
| `403 Forbidden` | Show access-denied message with link back to `/account/orders` (never reveal whether order exists) |
| `404 Not Found` | Show `T-07` order-not-found state with link back to `/account/orders` |
| `500 Internal Server Error` | Show generic retryable error state (never display raw backend errors) |

---

## 6. Frontend File Structure

Matches `T-06`/`T-44`/`T-48` conventions:

```text
frontend/
└── src/
    ├── api/
    │   └── customerOrders.api.js
    ├── hooks/
    │   └── useCustomerOrders.js
    └── features/
        └── orders/
            ├── components/
            │   ├── OrderStatusBadge.jsx
            │   ├── OrderStatusFilter.jsx
            │   ├── OrderCard.jsx
            │   ├── OrderPagination.jsx
            │   ├── SiblingOrdersList.jsx
            │   ├── OrderItemsTable.jsx
            │   └── DeliveryAddressSnapshot.jsx
            └── pages/
                ├── CustomerOrdersPage.jsx
                └── CustomerOrderDetailPage.jsx
```

| File | Responsibility |
|---|---|
| `customerOrders.api.js` | Axios calls to `GET /api/orders` and `GET /api/orders/:orderId` |
| `useCustomerOrders.js` | TanStack Query hooks (`useCustomerOrders`, `useCustomerOrderDetail`) |
| `OrderStatusBadge.jsx` | Accessible, readable status badges for order/payment states |
| `OrderStatusFilter.jsx` | Status filter control matching `T-49` enum |
| `OrderCard.jsx` | Responsive summary card/row for `/account/orders` |
| `OrderPagination.jsx` | Accessible pagination controls synced to URL search params |
| `SiblingOrdersList.jsx` | Parent checkout summary + clickable sibling seller child orders |
| `OrderItemsTable.jsx` | Immutable line-item snapshot table (responsive card fallback on mobile) |
| `DeliveryAddressSnapshot.jsx` | Read-only delivery address snapshot |
| `CustomerOrdersPage.jsx` | List page composition, URL params, loading/empty/error states |
| `CustomerOrderDetailPage.jsx` | Detail page composition, contextual links (`T-48`, `T-57`, `T-64`, `T-75`) |

---

## 7. UI/UX and Accessibility Requirements

- Responsive across desktop, tablet, and mobile viewports (table converts cleanly to stacked cards on mobile).
- Clear `ETB` formatting without rounding/mutating backend decimal strings unexpectedly.
- Keyboard-accessible filter chips, pagination controls, and sibling-order links with visible focus rings (`T-07`).
- Status badges use both text labels and contrast-safe colors (never color alone).
- Loading skeletons and `aria-live` status feedback for empty/error transitions.
- Explicit read-only presentation — no edit or cancel controls unless a separately approved contract adds them.

---

## 8. Security Requirements

- Never send `customerId`, `sellerId`, or status-mutation payloads from this feature.
- Frontend route guards (`T-16`) are UX only; `T-49` enforces ownership on the backend.
- Render all snapshot strings (`productName`, `storeName`, `recipientName`, address lines) as escaped React text — never `dangerouslySetInnerHTML`.
- Never fetch or store commission, escrow, payout, or raw provider fields.
- Keep tokens in memory / httpOnly refresh cookie per `T-16` (no sensitive order/auth data persisted in `localStorage`).

---

## 9. Testing Requirements

Use Vitest + React Testing Library (per `T-06`/`T-07`):

- Unauthenticated access redirects to `/login` with return-to path.
- Order list loads page 1, default limit 20, renders order cards with `ETB` totals and `storeName`.
- Selecting a status filter calls `GET /api/orders` with `status` and resets `page` to `1`.
- Pagination controls update URL query params and fetch the corresponding page.
- Empty list state (unfiltered and filtered) renders cleanly.
- Detail page renders parent checkout summary, highlights current order in `childOrders`, and navigates between sibling seller orders.
- Detail page displays immutable snapshot names/prices without calling product catalog APIs.
- No commission, escrow, or payout fields are rendered.
- `403` and `404` responses render safe non-leaking messages with link back to `/account/orders`.
- Malformed `:orderId` param shows not-found without calling Axios.
- `Pay Now` link appears only for `pending_payment` orders; `Track Delivery` links to `/account/orders/:orderId/tracking`.
- Production build (`vite build`) succeeds cleanly.

---

## 10. Acceptance Criteria

- [ ] `/account/orders` renders paginated customer orders with URL-synced status filter.
- [ ] `/account/orders/:orderId` renders parent checkout, sibling child orders, immutable `orderItems`, totals, and `deliveryAddress` snapshot.
- [ ] No live catalog API is called to override snapshot fields.
- [ ] No `customerId` is passed by the frontend; no commission, escrow, or payout data is displayed.
- [ ] Contextual navigation links connect cleanly to `T-48`, `T-57`, `T-64`, and `T-75`.
- [ ] Loading, empty, `400`, `401`, `403`, `404`, and `500` states follow `T-07` conventions.
- [ ] Responsive and keyboard-accessible across desktop, tablet, and mobile.
- [ ] Component/hook tests pass and production build succeeds.

---

## 11. Dependencies

| Task ID | Task Name | Relationship |
|---|---|---|
| `T-06` | Frontend Project Foundation | React/Vite/Tailwind/TanStack Query/Axios/Router |
| `T-07` | Shared Frontend Infrastructure | Layouts, buttons, loaders, error/empty states |
| `T-16` | Authentication State Integration | Protected route & return-to-page login redirect |
| `T-48` | Telebirr Payment Screen | Target for "Pay Now" on `pending_payment` orders |
| `T-49` | Customer Order History (Backend) | Provides `GET /api/orders` and `GET /api/orders/:orderId` |
| `T-57` | Delivery Tracking | Target for `/account/orders/:orderId/tracking` |
| `T-64` | Customer Appeal Page | Target for `/account/orders/:orderId/appeal` |
| `T-75` | Review Submission | Target for `/account/orders/:orderId/review` |

---

## 12. Out of Scope

- Order mutations, cancellation, or seller fulfillment (`T-50`, `T-56`).
- Live shipment timeline, OTP entry, or in-app delivery confirmation UI (`T-57`).
- Appeal submission form and evidence upload (`T-64`).
- Review submission form (`T-75`).
- Payment initiation/polling (`T-48`).
- Backend authorization or database queries (`T-49`).

---

## 13. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-55-customer-orders-frontend

# Make your changes
git add .
git commit -m "[T-55] Build customer order history pages"

git push origin feature/T-55-customer-orders-frontend
```

Create a Pull Request from `feature/T-55-customer-orders-frontend` into `main`.

---

## 14. Completion and Approval

**Task ID:** `T-55`  
**Task Name:** Customer Order History  
**Milestone:** 8 — Order Management and Delivery  
**Version:** 1.0

**Planning Status:** Finalized planning specification — Proposed (`SRS v1.4` / `Scope v1.1` pending final Owner approval).  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until `T-06`, `T-07`, `T-16`, and `T-49` are implemented and test-ready.
