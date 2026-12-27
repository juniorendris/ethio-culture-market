# Task: Delivery Tracking

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 8 — Order Management and Delivery  
**Task ID:** T-57  
**Task Name:** Delivery Tracking  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/delivery/delivery-tracking.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-57` |
| Task Name | Delivery Tracking |
| Milestone | 8 — Order Management and Delivery |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/delivery/` |
| Route | `/account/orders/:orderId/tracking` |
| Backend APIs | `T-49` (`GET /api/orders/:orderId`), `T-52` (`GET /api/orders/:orderId/deliveries`, `GET /api/deliveries/:deliveryId/history`), `T-53` (`GET /api/deliveries/:deliveryId/confirmation`, `POST /api/deliveries/:deliveryId/confirmation-otp`, `POST /api/deliveries/:deliveryId/confirm`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, `T-49`, `T-52`, and `T-53` are implemented and test-ready |

---

## 2. Objective

Build the authenticated **Customer** shipment-tracking and manual delivery-confirmation page at **`/account/orders/:orderId/tracking`**.

The page must:

- display a per-shipment delivery timeline, fulfillment mode (`seller_managed`, `platform_coordinated`, `partner_courier`), tracking reference, courier name, fee snapshot, and assigned items for every shipment in the order;
- allow the owning customer to manually confirm receipt of each shipment via **OTP** or **in-app confirmation** (`T-53`);
- display confirmation status, `deliveredAt`, and the shipment's snapshotted **appeal window** deadline (`appealWindowExpiresAt`) *after* confirmation, linking to `/account/orders/:orderId/appeal` (`T-64`);
- **never** display any auto-confirm countdown and **never** allow any non-owner role to confirm delivery.

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/account/orders/:orderId/tracking` | `DeliveryTrackingPage.jsx` | Authenticated `customer` (order owner) | Multi-shipment timeline, fulfillment mode, manual confirmation (OTP/in-app), appeal deadline |

Unauthenticated visitors redirect to `/login` preserving return-to path (`T-16`). Non-`customer` accounts see the `T-07` unauthorized state.

---

## 4. Page Behavior

### 4.1 Initial Load

1. Validate `orderId` is a positive integer before calling Axios.
2. Fetch in parallel via TanStack Query:
   - `GET /api/orders/:orderId` (`T-49`) — order header, `orderItems` labels, and `deliveryAddress` snapshot.
   - `GET /api/orders/:orderId/deliveries` (`T-52`) — all shipments belonging to the order.
3. For each shipment returned, fetch:
   - `GET /api/deliveries/:deliveryId/history` (`T-52`) — chronological timeline.
   - `GET /api/deliveries/:deliveryId/confirmation` (`T-53`) — confirmation state and appeal deadline.

### 4.2 Page Sections

- **Order Header & Back Navigation:**
  - Link back to `/account/orders/:orderId` (`T-55`).
  - `orderNumber`, `status` badge, read-only `paymentStatus`, `placedAt`, and `deliveryAddress` snapshot.
  - Multi-shipment helper note when `deliveries.length > 1` (*"Confirm each shipment separately after it arrives."*).
- **Shipment Tracking Card (one per shipment):**
  - Status badge (`preparing`, `awaiting_pickup`, `picked_up`, `dispatched`, `in_transit`, `delivered`, `failed`, `returned`, `cancelled`).
  - Fulfillment mode badge (`seller_managed`, `platform_coordinated`, `partner_courier`), `deliveryMethod`, `courierProvider.providerName` (when `partner_courier`), `transportProvider`, `trackingReference` (with accessible copy button).
  - Read-only `deliveryFee` (`ETB`, `deliveryFeeType`) and assigned `items[]` matched to `orderItems` snapshot names/SKUs.
  - **Delivery Timeline (`ShipmentTimeline`):** chronological list of `delivery_status_history` entries (`previousStatus → newStatus`, timestamp, notes, and `"Courier / System"` when `changedByUserId === null`).
- **Manual Confirmation Panel (shown only when `deliveryStatus` is `dispatched` or `in_transit`):**
  - Clear notice: *"Confirm only after you physically receive this shipment. Delivery is never confirmed automatically."*
  - **OTP tab:**
    - **Send Confirmation Code** button (`POST /api/deliveries/:deliveryId/confirmation-otp`).
    - Displays `maskedPhone`, `expiresAt`, `maxAttempts`, and resend cooldown state.
    - Digits-only `otp` input, optional `notes` (max 1000 chars), **Confirm Delivery** submit button (`{ method: "otp", otp, notes }`).
  - **In-App tab:**
    - Optional `notes` (max 1000 chars), explicit acknowledgment checkbox (*"I have received all items in this shipment"*), **Confirm Receipt In-App** submit button (`{ method: "in_app", notes }` — never include `otp`).
  - Disable buttons during pending mutations; on `200 OK`, clear the OTP input from React state and invalidate `orderDetail`, `orderDeliveries`, `deliveryHistory`, and `deliveryConfirmation` queries.
- **Confirmed & Appeal Window Card (shown when `confirmed === true` / `deliveryStatus === "delivered"`):**
  - Displays `deliveryConfirmationMethod` (`OTP` / `In-App`), `deliveredAt`, `appealWindowHours`, and `appealWindowExpiresAt` (deadline / countdown).
  - Contextual link: **Report Issue / Submit Appeal** → `/account/orders/:orderId/appeal` (`T-64`) *(eligibility and deadline are strictly enforced by `T-59` on the backend)*.

### 4.3 States

- **Loading:** `T-07` skeleton layout while fetching order/shipments.
- **Empty:** safe message if `deliveries` is empty.
- **Error:** retryable error banner without exposing internal server details.

---

## 5. API Integration Summary

All calls use the `T-06` shared Axios instance and TanStack Query hooks. Presentation components never call Axios directly.

| Task | Method & Path | Request Payload / Params | Key Response Fields (`data`) |
|---|---|---|---|
| `T-49` | `GET /api/orders/:orderId` | `:orderId` | `order`, `orderItems[]`, `deliveryAddress` |
| `T-52` | `GET /api/orders/:orderId/deliveries` | `:orderId` | `orderId`, `deliveries[]` (incl. `items[]`) |
| `T-52` | `GET /api/deliveries/:deliveryId/history` | `:deliveryId` | `deliveryId`, `history[]` |
| `T-53` | `GET /api/deliveries/:deliveryId/confirmation` | `:deliveryId` | `confirmed`, `deliveryConfirmationMethod`, `deliveredAt`, `appealWindowHours`, `appealWindowExpiresAt` |
| `T-53` | `POST /api/deliveries/:deliveryId/confirmation-otp` | `:deliveryId` (no body) | `201`: `deliveryId`, `expiresAt`, `maxAttempts`, `maskedPhone` |
| `T-53` | `POST /api/deliveries/:deliveryId/confirm` | `{ method: "otp", otp, notes? }` or `{ method: "in_app", notes? }` | `delivery`, `order` (`allShipmentsDelivered`) |

### Error Handling

| HTTP Status | Customer-Safe UI Behavior |
|---|---|
| `400 Bad Request` | Inline error (invalid/expired OTP, missing `otp`, or disallowed field) |
| `401 Unauthorized` | Redirect to `/login` with return-to path (`T-16`) |
| `403 Forbidden` | Access-denied banner with back link to `/account/orders` |
| `404 Not Found` | `T-07` not-found state with back link to `/account/orders` |
| `409 Conflict` | Conflict banner (unpaid order, shipment not in confirmable state, or already delivered) and refetch latest data |
| `429 Too Many Requests` | Disable submit/resend briefly and display safe rate-limit message |
| `500 Internal Server Error` | Generic retryable error state |

---

## 6. Frontend File Structure

Matches `T-06`/`T-44`/`T-48`/`T-55` conventions:

```text
frontend/
└── src/
    ├── api/
    │   └── deliveryTracking.api.js
    ├── hooks/
    │   └── useDeliveryTracking.js
    └── features/
        └── delivery/
            ├── components/
            │   ├── TrackingOrderHeader.jsx
            │   ├── ShipmentTrackingCard.jsx
            │   ├── FulfillmentModeBadge.jsx
            │   ├── DeliveryTimeline.jsx
            │   ├── DeliveryConfirmationPanel.jsx
            │   ├── OtpConfirmForm.jsx
            │   ├── InAppConfirmForm.jsx
            │   └── AppealWindowCard.jsx
            └── pages/
                └── DeliveryTrackingPage.jsx
```

| File | Responsibility |
|---|---|
| `deliveryTracking.api.js` | Axios calls to `T-49`, `T-52`, and `T-53` endpoints |
| `useDeliveryTracking.js` | TanStack Query hooks + OTP request & confirm mutations |
| `ShipmentTrackingCard.jsx` | Composes summary, fulfillment badge, items, timeline, confirmation panel / appeal card |
| `DeliveryTimeline.jsx` | Chronological status timeline with safe system/courier actor labels |
| `OtpConfirmForm.jsx` | OTP request, masked phone/expiry notice, digits-only input, submit |
| `InAppConfirmForm.jsx` | Acknowledgment checkbox + optional notes + submit (omits `otp`) |
| `AppealWindowCard.jsx` | Post-confirmation method, `deliveredAt`, deadline countdown, link to `T-64` |
| `DeliveryTrackingPage.jsx` | Route composition, `:orderId` guard, loading/empty/error states |

---

## 7. Security & Hard Constraints

- Never send `customerId`, `deliveredAt`, `appealWindowExpiresAt`, `deliveryStatus`, or `orderStatus`.
- Never send `otp` when `method === "in_app"`.
- Never show an auto-confirm countdown (only show the **appeal window** countdown *after* confirmation).
- Never store OTP codes in `localStorage` or log them in the browser console; clear OTP input state on submit/unmount.
- Never display raw OTP codes, `otp_hash`, full unmasked courier phone/email, commission amounts, escrow balances, or payout statuses.
- Escape all snapshot/note strings (no `dangerouslySetInnerHTML`).
- Frontend route guards (`T-16`) are UX only; `T-49`/`T-52`/`T-53` enforce ownership on the backend.

---

## 8. UI/UX and Accessibility

- Responsive across desktop, tablet, and mobile viewports.
- Accessible vertical timeline semantics (`<ol>` / `<li>`), keyboard-navigable tabs for OTP vs In-App confirmation, explicit `<label>` bindings, visible focus rings (`T-07`), and `aria-live` announcements for confirmation outcomes and errors.
- Status and fulfillment badges use text + contrast-safe color (never color alone).
- Disable confirmation/OTP buttons during active requests.

---

## 9. Testing Requirements

Use Vitest + React Testing Library (`T-06`/`T-07`):

- Unauthenticated users redirect to `/login`; non-`customer` roles see unauthorized state.
- Malformed `:orderId` shows not-found without calling Axios.
- Multi-shipment order renders one card per shipment with fulfillment mode badge, tracking ref, assigned items, and timeline.
- Timeline renders `changedByUserId === null` safely as `"Courier / System"`.
- Confirmation panel appears only for `dispatched` / `in_transit` shipments (hidden for `preparing`, `failed`, `returned`, `cancelled`, `delivered`).
- **OTP flow:** requesting OTP shows `maskedPhone`, `expiresAt`, and `maxAttempts`; submitting valid payload calls `POST /api/deliveries/:deliveryId/confirm` with `{ method: "otp", otp, notes }` and clears OTP input afterward.
- **In-App flow:** submit stays disabled until acknowledgment checkbox is checked; payload omits `otp`.
- **Multi-shipment partial confirmation:** when `order.allShipmentsDelivered === false`, UI keeps order status as `dispatched` and updates only the confirmed shipment card.
- **Confirmed state:** renders `deliveryConfirmationMethod`, `deliveredAt`, `appealWindowHours`, `appealWindowExpiresAt`, and link to `/account/orders/:orderId/appeal`.
- **No auto-confirm timer** appears anywhere before confirmation.
- `400`, `401`, `403`, `404`, `409`, `429`, and `500` render safe messages (`429` disables retry temporarily).
- Production build (`vite build`) succeeds cleanly.

---

## 10. Acceptance Criteria

- [ ] `/account/orders/:orderId/tracking` implemented under `frontend/src/features/delivery/`.
- [ ] All shipments render with fulfillment mode, tracking reference, assigned items, and chronological timeline.
- [ ] Both `otp` and `in_app` confirmation flows integrate cleanly with `T-53` without sending forbidden/immutable fields.
- [ ] Multi-shipment orders handle per-shipment confirmation and `order.allShipmentsDelivered` accurately.
- [ ] Appeal window deadline/countdown appears only *after* customer confirmation and links to `T-64`.
- [ ] No auto-confirm timer, OTP storage/logging, or sensitive financial/courier data exists in the UI.
- [ ] Loading, empty, conflict, rate-limit, and error states match `T-07` conventions.
- [ ] Responsive and keyboard-accessible across desktop, tablet, and mobile.
- [ ] Component/hook tests pass and production build succeeds.

---

## 11. Dependencies

| Task ID | Task Name | Relationship |
|---|---|---|
| `T-06` | Frontend Project Foundation | React/Vite/Tailwind/TanStack Query/Axios/Router |
| `T-07` | Shared Frontend Infrastructure | Shared layouts, loaders, tabs, error/empty states |
| `T-16` | Authentication State Integration | Protected customer route & login redirect |
| `T-49` | Customer Order History | Order summary, `orderItems`, and `deliveryAddress` snapshot |
| `T-52` | Delivery Management | Shipments list & status history timeline |
| `T-53` | Delivery Confirmation | Confirmation status, OTP issuance, manual confirmation |
| `T-55` | Customer Order History (Frontend) | Back-navigation and entry link to tracking page |
| `T-64` | Customer Appeal Page | Post-confirmation appeal route target |

---

## 12. Out of Scope

- Shipment metadata edits, status changes, or courier sync (`T-52`/`T-54`/`T-56`).
- Seller order fulfillment UI (`T-56`).
- Automatic delivery confirmation timer or polling-based confirmation.
- Appeal submission form and evidence upload (`T-64`).
- Real-time GPS map telemetry (Future Scope in `MASTER_TASK_LIST.md`).
- Backend OTP generation/verification or database operations (`T-53`).

---

## 13. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-57-delivery-tracking-ui

# Make your changes
git add .
git commit -m "[T-57] Build delivery tracking page"

git push origin feature/T-57-delivery-tracking-ui
```

Create a Pull Request from `feature/T-57-delivery-tracking-ui` into `main`.

---

## 14. Completion and Approval

**Task ID:** `T-57`  
**Task Name:** Delivery Tracking  
**Milestone:** 8 — Order Management and Delivery  
**Version:** 1.0

**Planning Status:** Finalized planning specification — Proposed (`SRS v1.4` / `Scope v1.1` pending final Owner approval).  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until `T-06`, `T-07`, `T-16`, `T-49`, `T-52`, and `T-53` are implemented and test-ready.
