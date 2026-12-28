# Task: Customer Appeal Page

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Task ID:** T-64  
**Task Name:** Customer Appeal Page  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/orders/customer-appeals.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-64` |
| Task Name | Customer Appeal Page |
| Milestone | 9 — Appeals, Escrow, and Seller Payouts |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/appeals/` |
| Route | `/account/orders/:orderId/appeal` |
| Backend APIs | `T-49` (`GET /api/orders/:orderId`), `T-59` (`GET /api/orders/:orderId/appeal-eligibility`, `POST /api/orders/:orderId/appeals`, `GET /api/orders/:orderId/appeals`, `GET /api/appeals/:appealId`, `POST /api/appeals/:appealId/evidence`), `T-91` (private evidence upload) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, `T-49`, `T-59`, and `T-91` are implemented and test-ready |

---

## 2. Objective

Build the authenticated **Customer** appeal-submission and appeal-status page at **`/account/orders/:orderId/appeal`**.

The page must:

- display server-verified appeal eligibility and **24-hour appeal deadline feedback** per confirmed shipment (`appealWindowExpiresAt`, `windowOpen`, `ineligibleReason`);
- allow the owning customer to submit an appeal when eligible: selecting an `appealReason`, linking the affected shipment (`deliveryId`) and/or order item(s) (`orderItemIds`), entering `appealDescription`, optionally specifying `disputedAmount` (capped at the server-computed item/order total), and uploading private supporting evidence via `T-91`;
- display existing/submitted appeal status (`submitted`, `under_review`, `awaiting_information`, `resolved`, `rejected`, `closed`), `appealStatusHistory` timeline, resolution notes/type, and signed-URL evidence previews;
- allow the owning customer to upload additional evidence while the appeal remains open (`submitted`, `under_review`, `awaiting_information`), especially when staff set `awaiting_information`;
- **never** expose seller escrow balances, payout statuses, commission amounts, or raw private storage paths.

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/account/orders/:orderId/appeal` | `CustomerAppealPage.jsx` | Authenticated `customer` (order owner) | Deadline feedback, appeal submission, evidence upload, and appeal status tracking |

Unauthenticated visitors redirect to `/login` preserving the return-to path (`T-16`). Non-`customer` accounts see the `T-07` unauthorized state.

---

## 4. Page Behavior

### 4.1 Initial Load

1. Validate `orderId` is a positive integer before issuing API requests.
2. Fetch in parallel via TanStack Query:
   - `GET /api/orders/:orderId` (`T-49`) — order header (`orderNumber`, `orderStatus`, `paymentStatus`, `totalAmount`, `currency`).
   - `GET /api/orders/:orderId/appeal-eligibility` (`T-59`) — per-shipment eligibility, `deliveredAt`, `appealWindowExpiresAt`, `windowOpen`, `hasOpenAppeal`, `openAppealId`, and eligible items.
   - `GET /api/orders/:orderId/appeals` (`T-59`) — existing appeals for this order.
3. If an existing appeal exists (e.g., `openAppealId` or latest appeal in `appeals[]`), fetch `GET /api/appeals/:appealId` (`T-59`) for full `items`, `evidence` (short-lived `signedUrl`s), and `statusHistory`.

### 4.2 Page Sections

- **Order & Deadline Header:**
  - Back link to `/account/orders/:orderId` (`T-55`) and `/account/orders/:orderId/tracking` (`T-57`).
  - Displays `orderNumber`, `orderStatus`, and clear **24-hour appeal window** status banner:
    - **Eligible (`eligible === true`):** Shows remaining time until `appealWindowExpiresAt` for each open shipment window.
    - **Window Expired (`APPEAL_WINDOW_EXPIRED`):** Explains that the 24-hour post-delivery appeal window has closed; submission form is hidden/disabled.
    - **Not Delivered (`NOT_DELIVERED`):** Explains that the appeal window starts after customer delivery confirmation and links to `/account/orders/:orderId/tracking` (`T-57`).
    - **Open Appeal Exists (`OPEN_APPEAL_EXISTS`):** Scrolls/focuses on the active appeal status card below.
- **Appeal Submission Form (shown only when `eligibility.eligible === true && !eligibility.hasOpenAppeal`):**
  - **Affected Shipment & Items Selector:**
    - Lists eligible shipments (`windowOpen === true`) and their items.
    - Enforces at least one shipment (`deliveryId`) or one order item (`orderItemIds`) selected before submit (matching `T-59` rule).
  - **Reason Selector (`appealReason`):**
    - `item_damaged` (*Damaged item*)
    - `wrong_item` (*Wrong item received*)
    - `incomplete_order` (*Missing / incomplete item*)
    - `delivery_problem` (*Delivery problem*)
    - `item_not_received` (*Item not received*)
    - `other` (*Other issue*)
  - **Description (`appealDescription`):** Required textarea (`10..2000` chars) with live character counter.
  - **Requested Disputed Amount (`disputedAmount`, optional):** Pre-filled/bounded by the selected items' `discountedMerchandiseAmount` total; client validates `>= 0` and `<=` selected cap (server remains authoritative).
  - **Evidence Uploader (`EvidenceUploader`, max `10` items):**
    - Supports `image` (`JPEG`/`PNG`/`WebP`, `<= 10 MB`), `video` (`MP4`, `<= 50 MB`), `document` (`PDF`, `<= 10 MB`), and `text` note (`1..2000` chars).
    - Uploads files through `T-91` private upload endpoint first to obtain `evidenceReference` with upload progress indicator, then submits references in `POST /api/orders/:orderId/appeals`.
    - Never accepts arbitrary external URLs.
  - **Submit Button:** Disabled during pending upload or mutation; on `201 Created`, invalidates `appealEligibility`, `orderAppeals`, `appealDetail`, and `orderDetail` queries and switches to the active appeal view.
- **Appeal Status & Timeline Card (shown when `appeals.length > 0`):**
  - Displays `appealNumber`, `appealStatus` badge (`submitted`, `under_review`, `awaiting_information`, `resolved`, `rejected`, `closed`), `appealReason`, `disputedAmount` (`ETB`), `submittedAt`, and `resolvedAt`.
  - Highlights a prominent callout when `appealStatus === "awaiting_information"` prompting the customer to upload requested evidence.
  - **Resolution Summary (when `resolved` or `rejected` or `closed`):** Displays `resolutionType` (`refund`, `partial_refund`, `release_to_seller`, `rejected`) and `resolutionNotes`.
  - **Status History Timeline (`AppealTimeline`):** Chronological `statusHistory[]` (`previousStatus → newStatus`, timestamp, notes).
  - **Submitted Evidence Gallery:** Renders `image` thumbnails / `video` / `document` download links using short-lived `signedUrl`s from `T-59`/`T-91` (never raw storage paths) plus `text` entries.
- **Add Additional Evidence Panel (shown only when `appealStatus` is `submitted`, `under_review`, or `awaiting_information` and `evidence.length < 10`):**
  - Reuses `EvidenceUploader` to call `POST /api/appeals/:appealId/evidence`; invalidates `appealDetail` on `201 Created`.

### 4.3 States & Prohibitions

- **Loading:** `T-07` skeleton while fetching eligibility/appeal details.
- **Error:** Retryable error banner (`T-07`); sanitized customer-safe messages.
- **Hard UI prohibitions:** Never render commission, escrow balances, payout eligibility, `sellerId`, or internal admin/reviewer PII. Never allow editing or deleting submitted evidence.

---

## 5. API Integration Summary

All calls use the `T-06` shared Axios instance and TanStack Query hooks.

| Task | Method & Path | Request Payload / Params | Key Response Fields (`data`) |
|---|---|---|---|
| `T-49` | `GET /api/orders/:orderId` | `:orderId` | `order`, `orderItems[]` |
| `T-59` | `GET /api/orders/:orderId/appeal-eligibility` | `:orderId` | `eligible`, `reason`, `hasOpenAppeal`, `openAppealId`, `shipments[]` |
| `T-59` | `GET /api/orders/:orderId/appeals` | `:orderId` | `orderId`, `items[]` |
| `T-59` | `GET /api/appeals/:appealId` | `:appealId` | `appealStatus`, `resolutionType`, `resolutionNotes`, `items[]`, `evidence[]` (`signedUrl`), `statusHistory[]` |
| `T-91` | Private upload endpoint (per `T-91`) | `FormData` (file) | `evidenceReference` (private storage key) |
| `T-59` | `POST /api/orders/:orderId/appeals` | `{ appealReason, appealDescription, deliveryId?, orderItemIds?, disputedAmount?, evidence? }` | `201`: created appeal summary |
| `T-59` | `POST /api/appeals/:appealId/evidence` | `{ evidenceType, evidenceReference?, evidenceDescription? }` | `201`: created evidence item |

### Error Handling

| HTTP Status | Customer-Safe UI Behavior |
|---|---|
| `400 Bad Request` | Field-level validation feedback (description length, missing target, file type/size, invalid amount) |
| `401 Unauthorized` | Redirect to `/login` with return-to path (`T-16`) |
| `403 Forbidden` | Access-denied state with back link to `/account/orders` |
| `404 Not Found` | `T-07` not-found state with back link to `/account/orders` |
| `409 Conflict` | Conflict banner (window expired, open appeal already exists, appeal closed) and refetch eligibility/appeal state |
| `429 Too Many Requests` | Rate-limit notice; temporarily disable submit |
| `500` / `503` | Retryable error banner (e.g., evidence storage temporarily unavailable) |

---

## 6. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── customerAppeals.api.js
    ├── hooks/
    │   └── useCustomerAppeals.js
    └── features/
        └── appeals/
            ├── components/
            │   ├── AppealEligibilityBanner.jsx
            │   ├── AppealSubmissionForm.jsx
            │   ├── EvidenceUploader.jsx
            │   ├── AppealStatusCard.jsx
            │   ├── AppealTimeline.jsx
            │   └── AppealEvidenceList.jsx
            └── pages/
                └── CustomerAppealPage.jsx
```

---

## 7. Testing Requirements

Use **Vitest** and **React Testing Library** (mocking API hooks/responses via MSW or Axios mocks):

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Eligible order (`eligible: true`) | Renders deadline countdown, shipment/item selector, reason selector, evidence uploader, and submit button. |
| 2 | Expired window (`APPEAL_WINDOW_EXPIRED`) | Shows expired banner; submission form is hidden. |
| 3 | Unconfirmed order (`NOT_DELIVERED`) | Shows notice linking to `/account/orders/:orderId/tracking`; submission form hidden. |
| 4 | Submit appeal validation (missing target or description `< 10` chars) | Blocks submit and displays accessible inline errors. |
| 5 | Valid submission with `T-91` evidence upload | Calls `T-91` upload then `POST /api/orders/:orderId/appeals`; invalidates queries and displays `submitted` status card. |
| 6 | Appeal in `awaiting_information` state | Displays callout + `Add Additional Evidence` form calling `POST /api/appeals/:appealId/evidence`. |
| 7 | Resolved appeal (`partial_refund` / `release_to_seller`) | Displays `resolutionType`, `resolutionNotes`, `statusHistory`, and signed evidence links; hides add-evidence form. |
| 8 | `401`, `403`, `404`, `409`, `503` responses | Handled cleanly without leaking internal errors. |
| 9 | Security/privacy check | No commission, escrow, payout, or raw private storage keys rendered. |
| 10 | Responsive & keyboard accessibility (`T-101`) | Mobile/tablet/desktop layout usable; labels, focus states, and error alerts accessible. |

---

## 8. Acceptance Criteria

- [ ] `/account/orders/:orderId/appeal` requires authenticated `customer` role (`T-16`).
- [ ] Displays server-verified 24-hour appeal deadline feedback per shipment.
- [ ] Enforces shipment and/or item selection, valid `appealReason`, `10..2000` char description, and `T-91` private evidence upload.
- [ ] Displays existing appeal status, `statusHistory`, resolution outcome, and signed-URL evidence previews.
- [ ] Supports adding evidence while appeal is open (`submitted`, `under_review`, `awaiting_information`).
- [ ] Never exposes commission, escrow, payout, or raw private storage paths.
- [ ] All Vitest and React Testing Library tests in §7 pass.

---

## 9. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-16`, `T-49`, `T-55`, `T-57`, `T-59`, `T-91`.  
**Related tasks:** `T-60` (Appeal Resolution), `T-66` (Admin Appeal Resolution Interface), `T-101` (Responsive/Accessible Layout).

---

## 10. Out of Scope

- Admin/Super Admin appeal review queue and resolution UI (`T-66`).
- Seller payout dashboard (`T-65`).
- Manual delivery confirmation UI (`T-57`).

---

## 11. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-64-customer-appeal-page

# Implement and test changes

git add .
git commit -m "[T-64] Implement customer appeal page"
git push origin feature/T-64-customer-appeal-page
```

---

## 12. Completion and Approval

**Task ID:** `T-64`  
**Task Name:** Customer Appeal Page  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-06`, `T-07`, `T-16`, `T-49`, `T-59`, and `T-91` are implemented and test-ready.
