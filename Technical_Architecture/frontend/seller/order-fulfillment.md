# Task: Seller Fulfillment Interface

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 8 — Order Management and Delivery  
**Task ID:** T-56  
**Task Name:** Seller Fulfillment Interface  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/seller/order-fulfillment.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-56` |
| Task Name | Seller Fulfillment Interface |
| Milestone | 8 — Order Management and Delivery |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/seller/orders/` |
| Routes | `/seller/orders`, `/seller/orders/:orderId` |
| Backend APIs | `T-50` (`/api/seller/orders*`), `T-52` (`/api/orders/:orderId/deliveries`, `/api/deliveries*`, `/api/courier-providers`), `T-53` (`GET /api/deliveries/:deliveryId/confirmation`), `T-54` (`POST /api/deliveries/:deliveryId/sync`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, `T-50`, `T-52`, `T-53`, and `T-54` are implemented and test-ready |

---

## 2. Objective

Build the authenticated **Seller** order fulfillment interface at **`/seller/orders`** (with detail view `/seller/orders/:orderId`) so sellers can view their own orders, manage shipment details/statuses, trigger partner-courier sync, and transition owned orders through approved fulfillment states — strictly isolated from other sellers and without any ability to mark a shipment `delivered`.

---

## 3. Frontend Routes

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/seller/orders` | `SellerOrdersPage.jsx` | Authenticated `seller` | Paginated seller orders list with status filter |
| `/seller/orders/:orderId` | `SellerOrderDetailPage.jsx` | Authenticated `seller` | Order snapshots, fulfillment controls, shipments, courier sync, history, confirmation status |

Unauthenticated visitors redirect to `/login` preserving return-to path (`T-16`). Non-`seller` roles receive the `T-07` unauthorized state.

---

## 4. Page Behavior

### 4.1 Orders List (`/seller/orders`)

1. Sync `page` (default `1`), `limit` (default `20`, max `100`), and optional `status` with URL query parameters.
2. Fetch `GET /api/seller/orders` via TanStack Query (`useSellerOrders`).
3. Status filter values (exact `T-50` enum):
   `All`, `pending_payment`, `confirmed`, `processing`, `dispatched`, `delivered`, `cancelled`, `disputed`, `completed`.
4. Reset `page` to `1` when changing `status`.
5. Render desktop table / mobile stacked cards showing `orderNumber`, `placedAt`, `status` badge, read-only `paymentStatus`, `subtotal`, `deliveryTotal`, `totalAmount` (`ETB`), and **Manage** link to `/seller/orders/:orderId`.
6. Use `T-07` loading skeletons, empty state (unfiltered & filtered), and retryable error state.

### 4.2 Order Detail & Fulfillment View (`/seller/orders/:orderId`)

1. Validate `orderId` is a positive integer before calling Axios.
2. Fetch in parallel via TanStack Query:
   - `GET /api/seller/orders/:orderId` (`T-50`)
   - `GET /api/orders/:orderId/deliveries` (`T-52`)
3. Render sections:
   - **Order Header:** `orderNumber`, `status` badge, read-only `paymentStatus`, `placedAt`, `confirmedAt`, backend `subtotal`, `deliveryTotal`, and `totalAmount` (`ETB`).
   - **Order Fulfillment Controls (`T-50`):**
     - **Start Processing** (`confirmed` → `processing`) with optional `notes` (max 2000 chars).
     - **Mark Order Dispatched** (`processing` → `dispatched`) with optional `notes` (max 2000 chars) — **disabled with helper text until at least one shipment in `deliveries` has `deliveryStatus === "dispatched"`**.
     - **Do NOT render** a "Mark Delivered" button or cancellation button.
     - Disable submit while mutation is pending; invalidate `sellerOrders`, `sellerOrderDetail`, and `orderDeliveries` queries on success.
   - **Immutable Line Items (`orderItems`):** `productName`, `variantDetails.name`, `variantDetails.sku`, `quantity`, `unitPrice`, `discountedMerchandiseAmount`, `calculatedDeliveryFee`, `lineSubtotal`, `currency`.
   - **Delivery Address Snapshot (`deliveryAddress`):** `recipientName`, `recipientPhone`, `region`, `city`, `subCityOrZone`, `woreda`, `houseNumber`.
   - **Shipments Panel (1 or more shipments per order):**
     - Read-only locked snapshot: `deliveryFee` (`ETB`), `deliveryFeeType` (`free` / `fixed`), `deliveryFeeRuleVersionId`, assigned `items` (`orderItemId`, `quantity`).
     - **Shipment Metadata Form (`PATCH /api/deliveries/:deliveryId`):**
       - Editable only when `deliveryModel !== "platform_coordinated"` and `deliveryStatus` is not `delivered`, `returned`, or `cancelled`.
       - Fields: `deliveryModel`, `deliveryMethod`, `courierProviderId` (loaded from `GET /api/courier-providers?status=active`, required when `partner_courier`), `transportProvider` (max 150), `trackingReference` (max 150), `deliveryNotes` (max 2000).
       - Send only mutable fields; never send fee, currency, `items`, or `sellerId`.
     - **Shipment Status Control (`PATCH /api/deliveries/:deliveryId/status`):**
       - Allowed choices exclude `delivered`: `preparing`, `awaiting_pickup`, `picked_up`, `dispatched`, `in_transit`, `failed`, `returned`, `cancelled`.
       - Disable `dispatched` when `order.paymentStatus !== "successful"` with clear helper message.
       - Optional `notes` (max 2000 chars).
     - **Sync Courier Status Button (`POST /api/deliveries/:deliveryId/sync`):**
       - Visible only when `deliveryModel === "partner_courier"`, `trackingReference` is non-empty, and shipment is not terminal.
       - Displays queued toast/banner on `202 Accepted` and refreshes shipment/history queries.
     - **Status Timeline (`GET /api/deliveries/:deliveryId/history`):** append-only chronological timeline (`previousStatus → newStatus`, `notes`, `createdAt`, actor label — "System / Courier" when `changedByUserId === null`).
     - **Customer Confirmation Read-Only Card (`GET /api/deliveries/:deliveryId/confirmation`):** `confirmed` (`Yes`/`Pending`), `deliveryConfirmationMethod` (`otp`/`in_app`), `deliveredAt`, `appealWindowHours`, `appealWindowExpiresAt`.

---

## 5. API Integration Summary

All calls use the `T-06` shared Axios instance and TanStack Query hooks. Presentation components never call Axios directly.

| Task | Method & Path | Request Payload / Params | Key Response Fields (`data`) |
|---|---|---|---|
| `T-50` | `GET /api/seller/orders` | `?page&limit&status` | `orders[]`, `pagination` |
| `T-50` | `GET /api/seller/orders/:orderId` | `:orderId` | `order`, `orderItems[]`, `deliveryAddress` |
| `T-50` | `PATCH /api/seller/orders/:orderId/fulfillment` | `{ orderStatus, notes? }` | `order` |
| `T-52` | `GET /api/orders/:orderId/deliveries` | `:orderId` | `orderId`, `deliveries[]` (incl. `items[]`) |
| `T-52` | `PATCH /api/deliveries/:deliveryId` | `{ deliveryModel?, deliveryMethod?, courierProviderId?, transportProvider?, trackingReference?, deliveryNotes? }` | `delivery` |
| `T-52` | `PATCH /api/deliveries/:deliveryId/status` | `{ deliveryStatus, notes? }` *(never `delivered`)* | `delivery` (`previousStatus`, `deliveryStatus`, `dispatchedAt`) |
| `T-52` | `GET /api/deliveries/:deliveryId/history` | `:deliveryId` | `deliveryId`, `history[]` |
| `T-52` | `GET /api/courier-providers` | `?status=active` | `courierProviders[]` *(no phone/email)* |
| `T-54` | `POST /api/deliveries/:deliveryId/sync` | `:deliveryId` (no body) | `202`: `deliveryId`, `courierProviderId`, `trackingReference`, `deliveryStatus` |
| `T-53` | `GET /api/deliveries/:deliveryId/confirmation` | `:deliveryId` | `confirmed`, `deliveryConfirmationMethod`, `deliveredAt`, `appealWindowHours`, `appealWindowExpiresAt` |

### Error Handling

| HTTP Status | Safe UI Behavior |
|---|---|
| `400 Bad Request` | Inline validation errors on the affected form/control |
| `401 Unauthorized` | Redirect to `/login` with return-to path (`T-16`) |
| `403 Forbidden` | Access-denied banner (cross-seller, `platform_coordinated` edit, or forbidden action) |
| `404 Not Found` | `T-07` not-found state with back link to `/seller/orders` |
| `409 Conflict` | Clear conflict banner (invalid transition, unpaid dispatch, terminal shipment, or no dispatched shipment yet) and refetch latest state |
| `429 Too Many Requests` | Rate-limit feedback banner ("Please wait and try again.") |
| `500 Internal Server Error` | Generic retryable error state (never expose raw server errors) |

---

## 6. Frontend File Structure

Matches `T-32` (`frontend/src/features/seller/products/`):

```text
frontend/
└── src/
    ├── api/
    │   ├── sellerOrders.api.js
    │   └── deliveries.api.js
    ├── hooks/
    │   ├── useSellerOrders.js
    │   └── useDeliveries.js
    └── features/
        └── seller/
            └── orders/
                ├── components/
                │   ├── SellerOrderStatusBadge.jsx
                │   ├── SellerOrderFilters.jsx
                │   ├── SellerOrderTable.jsx
                │   ├── OrderFulfillmentActions.jsx
                │   ├── OrderItemsSnapshot.jsx
                │   ├── DeliveryAddressCard.jsx
                │   ├── ShipmentCard.jsx
                │   ├── ShipmentMetadataForm.jsx
                │   ├── ShipmentStatusControl.jsx
                │   ├── ShipmentTimeline.jsx
                │   └── ConfirmationStatusCard.jsx
                └── pages/
                    ├── SellerOrdersPage.jsx
                    └── SellerOrderDetailPage.jsx
```

| File | Responsibility |
|---|---|
| `sellerOrders.api.js` | `T-50` API calls |
| `deliveries.api.js` | `T-52`, `T-53` (read), and `T-54` (sync) API calls |
| `useSellerOrders.js` | TanStack Query hooks + fulfillment mutation invalidation |
| `useDeliveries.js` | Shipment, courier provider, history, confirmation, and sync hooks |
| `OrderFulfillmentActions.jsx` | `processing` / `dispatched` controls with shipment precondition guard |
| `ShipmentCard.jsx` | Composes locked fee/items snapshot, metadata form, status control, sync button, timeline, confirmation card |
| `SellerOrdersPage.jsx` | `/seller/orders` list, URL-synced filters & pagination |
| `SellerOrderDetailPage.jsx` | `/seller/orders/:orderId` fulfillment workspace |

---

## 7. Security & Hard Constraints

- Never send `sellerId` or `customerId` in any request.
- Never submit `deliveryFee`, `deliveryFeeType`, `deliveryFeeRuleVersionId`, `currency`, `items`, `deliveredAt`, `appealWindowExpiresAt`, or `deliveryStatus: "delivered"`.
- Never render a "Mark Delivered" button, OTP input, OTP code/hash, escrow balance, payout eligibility, commission rate/amount, courier `contact_phone`/`contact_email`, or sibling orders belonging to other sellers.
- Frontend guards (`T-16`) are UX only; backend RBAC (`T-13`/`T-50`/`T-52`) is authoritative.
- Escape all user/snapshot text (no `dangerouslySetInnerHTML`); do not persist sensitive order/customer PII in `localStorage`.

---

## 8. UI/UX and Accessibility

- Responsive desktop table, tablet grid, and mobile stacked cards.
- Keyboard-accessible controls, visible focus states (`T-07`), labels tied to inputs, and `aria-live` announcements for mutation success/errors.
- Status badges combine text + contrast-safe color (never color alone).
- Disable buttons during active mutations to prevent duplicate requests.

---

## 9. Testing Requirements

Use Vitest + React Testing Library (`T-06`/`T-07`):

- Unauthenticated users redirect to `/login`; non-`seller` roles see unauthorized state.
- `/seller/orders` loads paginated list, filters by `status`, resets `page` to `1`, and syncs URL params.
- `/seller/orders/:orderId` renders order header, immutable `orderItems`, `deliveryAddress`, and all shipments.
- **"Mark Order Dispatched"** stays disabled until ≥1 shipment has `deliveryStatus === "dispatched"`, then enables and calls `PATCH /api/seller/orders/:orderId/fulfillment`.
- **"Mark Delivered"** never appears anywhere in the UI; `"delivered"` is absent from the shipment status selector.
- Shipment metadata form loads active courier providers only when needed, requires `courierProviderId` for `partner_courier`, and disables edits on `platform_coordinated` or terminal shipments.
- Dispatching a shipment on an unpaid order (`paymentStatus !== "successful"`) is disabled/blocked with clear copy.
- **"Sync Courier Status"** appears only for eligible `partner_courier` shipments with a tracking ref and shows queued feedback on `202`.
- Timeline displays `changedByUserId === null` safely as system/courier update.
- Confirmation card displays read-only customer confirmation data without OTP values.
- `400`/`401`/`403`/`404`/`409`/`429`/`500` render safe messages; `409` refetches fresh state.
- Production build (`vite build`) succeeds cleanly.

---

## 10. Acceptance Criteria

- [ ] `/seller/orders` and `/seller/orders/:orderId` implemented under `frontend/src/features/seller/orders/`.
- [ ] All `T-50`, `T-52`, `T-53` (read), and `T-54` (sync) APIs integrated via shared Axios + TanStack Query.
- [ ] Order dispatch control is guarded by ≥1 `dispatched` shipment in `deliveries`.
- [ ] No "Mark Delivered" action, OTP input, or immutable field editor exists.
- [ ] No `sellerId`, commission, escrow, payout, courier contact info, or cross-seller data is sent or displayed.
- [ ] Loading, empty, conflict, and error states match `T-07` conventions.
- [ ] Responsive and accessible across desktop, tablet, and mobile.
- [ ] Component/hook tests pass and production build succeeds.

---

## 11. Dependencies

| Task ID | Task Name | Relationship |
|---|---|---|
| `T-06` | Frontend Project Foundation | React/Vite/Tailwind/TanStack Query/Axios/Router |
| `T-07` | Shared Frontend Infrastructure | Shared layout, loaders, badges, empty/error states |
| `T-16` | Authentication State Integration | Protected seller route & redirect |
| `T-50` | Seller Order Fulfillment | List, detail, and order fulfillment status API |
| `T-52` | Delivery Management | Shipment list/update/status/history & courier list APIs |
| `T-53` | Delivery Confirmation | Read-only confirmation status API |
| `T-54` | Courier Adapter | Manual sync trigger (`202 Accepted`) |

---

## 12. Out of Scope

- Customer order history (`T-55`) and customer tracking/confirmation UI (`T-57`).
- Marking shipments `delivered`, OTP issuance/entry, or auto-confirmation (`T-53`/`T-57`).
- Editing shipment fees, items, or order totals.
- Appeals, refunds, or payouts (`T-64`–`T-66`).
- Admin courier provider CRUD.
- Backend authorization or database logic.

---

## 13. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-56-seller-fulfillment-ui

# Make your changes
git add .
git commit -m "[T-56] Build seller fulfillment interface"

git push origin feature/T-56-seller-fulfillment-ui
```

Create a Pull Request from `feature/T-56-seller-fulfillment-ui` into `main`.

---

## 14. Completion and Approval

**Task ID:** `T-56`  
**Task Name:** Seller Fulfillment Interface  
**Milestone:** 8 — Order Management and Delivery  
**Version:** 1.0

**Planning Status:** Finalized planning specification — Proposed (`SRS v1.4` / `Scope v1.1` pending final Owner approval).  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until `T-06`, `T-07`, `T-16`, `T-50`, `T-52`, `T-53`, and `T-54` are implemented and test-ready.
