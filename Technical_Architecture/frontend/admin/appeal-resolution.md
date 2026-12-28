# Task: Appeal Resolution Interface

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Task ID:** T-66  
**Task Name:** Appeal Resolution Interface  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/admin/appeal-resolution.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-66` |
| Task Name | Appeal Resolution Interface |
| Milestone | 9 — Appeals, Escrow, and Seller Payouts |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/admin/appeals/` |
| Route | `/admin/appeals` (with optional detail view `/admin/appeals/:appealId` or side drawer) |
| Backend APIs | `T-60` (`GET /api/admin/appeals`, `POST /api/admin/appeals/:appealId/review`, `POST .../request-info`, `POST .../resume-review`, `POST .../evidence`, `POST .../resolve`, `POST .../reject`, `POST .../close`), `T-59` (`GET /api/appeals/:appealId`), `T-58` (`GET /api/escrow/orders/:orderId`), `T-91` (private evidence upload) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, `T-58`, `T-59`, `T-60`, and `T-91` are implemented and test-ready |

---

## 2. Objective

Build the authorized staff **Appeal Resolution Interface** at **`/admin/appeals`** so permitted staff can review customer appeals, inspect evidence, request additional information, attach staff review evidence, and execute **refund**, **partial refund**, **release to seller**, **reject**, or **close** decisions.

The interface must:

- enforce role and permission awareness (`admin` with `manage_appeals`, `super_admin` have write access; `owner` has **strictly read-only** visibility — hide/disable all mutation buttons and show a *"Read-Only Governance View"* badge);
- display a filterable, paginated **Appeal Review Queue** (`GET /api/admin/appeals`);
- display full **Appeal Detail & Evidence Review** (`GET /api/appeals/:appealId`), including targeted shipment/items, `disputedAmount`, `statusHistory[]`, short-lived `signedUrl` evidence previews, and order escrow context (`GET /api/escrow/orders/:orderId`);
- provide safe, validated workflow controls for `Start Review`, `Request Information`, `Resume Review`, `Attach Staff Evidence` (`T-91`), `Resolve` (`refund`, `partial_refund`, `release_to_seller`), `Reject`, and `Close`;
- generate and send a fresh **`Idempotency-Key`** header on `refund` / `partial_refund` resolutions to prevent duplicate refunds on accidental double-clicks or retries;
- **never** allow `replacement` resolution (disabled in `T-60` §3.2) and **never** allow delivery-fee refund selection for shipments already marked `delivered`.

---

## 3. Frontend Route

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/admin/appeals` | `AdminAppealsPage.jsx` | Authenticated `admin` (`manage_appeals`), `super_admin`, read-only `owner` | Filterable appeal queue, evidence review, and appeal resolution workflow |

Unauthenticated visitors redirect to `/admin/login` (`T-15`/`T-16`). `customer`, `seller`, and `admin` without `manage_appeals` see the `T-07` unauthorized state.

---

## 4. Page Behavior

### 4.1 Queue View & Filters (`/admin/appeals`)

1. Sync `page` (`1`), `limit` (`20`, max `100`), `status`, `reason`, `resolutionType`, `orderId`, `sellerId`, `customerId`, `from`, and `to` with URL query parameters.
2. Fetch `GET /api/admin/appeals` via TanStack Query (`useAdminAppealsQueue`).
3. Render desktop table / mobile cards showing:
   - `appealNumber`, `orderId`, `deliveryId`, `appealReason`, `appealStatus` badge, `disputedAmount` (`ETB`), `resolutionType`, `submittedAt`, and **Review** button.
4. Reset `page` to `1` when changing filters.

### 4.2 Appeal Review & Evidence Drawer / Detail View

When an appeal is selected, fetch in parallel:
- `GET /api/appeals/:appealId` (`T-59`) — `items[]`, `evidence[]` (`signedUrl`), `statusHistory[]`, `appealDescription`, `resolutionType`, `resolutionNotes`.
- `GET /api/escrow/orders/:orderId` (`T-58`, when user has `view_escrow` / `super_admin` / `owner`) — `orderSnapshots` (`subtotal`, `commissionTotal`, `deliveryTotal`, `totalAmount`), `derivedBalances` (`sellerHeld`, `sellerEligible`, `sellerPaid`), and `payoutEligibilityStatus`.

### 4.3 Role-Based Action Controls (Hidden/Disabled for Read-Only `owner`)

Show only transitions valid for the current `appealStatus` (matching `T-60` §4):

- **`submitted`:**
  - **Start Review** → `POST /api/admin/appeals/:appealId/review` (`{ notes? }`)
  - **Resolve** / **Reject**
- **`under_review`:**
  - **Request More Info** → `POST /api/admin/appeals/:appealId/request-info` (required `notes`, `5..1000` chars)
  - **Resolve** / **Reject**
- **`awaiting_information`:**
  - **Resume Review** → `POST /api/admin/appeals/:appealId/resume-review` (`{ notes? }`)
  - **Resolve** / **Reject**
- **Open states (`submitted`, `under_review`, `awaiting_information`):**
  - **Attach Staff Evidence** → upload via `T-91` then `POST /api/appeals/:appealId/evidence`.
- **Resolution Modal / Form (`POST /api/admin/appeals/:appealId/resolve`):**
  - `resolutionType` radio group:
    1. **`release_to_seller`** — requires `resolutionNotes` (`10..2000` chars); omits `refundItems`/`refundDeliveries`.
    2. **`partial_refund`** — requires `resolutionNotes`, at least one `refundItems[]` (`orderItemId`, `refundedQuantity >= 0`, `refundedMerchandiseAmount > "0.00"`) or eligible undelivered `refundDeliveries[]`, and auto-attaches a UUID **`Idempotency-Key`** header.
    3. **`refund`** — requires `resolutionNotes`, targeted `refundItems[]` (and eligible undelivered `refundDeliveries[]` if applicable), and **`Idempotency-Key`** header.
    - *(Do not render `replacement` option.)*
    - Show clear notice when `refund` / `partial_refund` is selected: *"Submitting queues the Telebirr refund; seller payout stays suspended until provider confirmation."*
- **Reject Form (`POST /api/admin/appeals/:appealId/reject`):**
  - Requires `resolutionNotes` (`10..2000` chars).
- **`resolved` or `rejected`:**
  - **Close Appeal** → `POST /api/admin/appeals/:appealId/close` (`{ notes? }`). Disabled/warns if linked refund is still `pending`/`processing`.

All mutations disable submit buttons while pending and invalidate `adminAppealsQueue`, `appealDetail`, and `orderEscrow` on success.

---

## 5. API Integration Summary

| Task | Method & Path | Headers / Body | Key Response (`data`) |
|---|---|---|---|
| `T-60` | `GET /api/admin/appeals` | Query: `status?`, `reason?`, `resolutionType?`, `orderId?`, `sellerId?`, `customerId?`, `from?`, `to?`, `page`, `limit` | `items[]`, `pagination` |
| `T-59` | `GET /api/appeals/:appealId` | `:appealId` | `items[]`, `evidence[]` (`signedUrl`), `statusHistory[]`, `resolutionType`, `resolutionNotes` |
| `T-58` | `GET /api/escrow/orders/:orderId` | `:orderId` | `payoutEligibilityStatus`, `orderSnapshots`, `derivedBalances` |
| `T-60` | `POST /api/admin/appeals/:appealId/review` | `{ notes? }` | `appealStatus: "under_review"` |
| `T-60` | `POST /api/admin/appeals/:appealId/request-info` | `{ notes }` (`5..1000` chars) | `appealStatus: "awaiting_information"` |
| `T-60` | `POST /api/admin/appeals/:appealId/resume-review` | `{ notes? }` | `appealStatus: "under_review"` |
| `T-60` | `POST /api/admin/appeals/:appealId/evidence` | `{ evidenceType, evidenceReference?, evidenceDescription? }` | `201`: created evidence |
| `T-60` | `POST /api/admin/appeals/:appealId/resolve` | Header: `Idempotency-Key` (for refunds); Body: `{ resolutionType, resolutionNotes, refundItems?, refundDeliveries? }` | `appealStatus: "resolved"`, `refund?`, `orderPayoutEligibilityStatus` |
| `T-60` | `POST /api/admin/appeals/:appealId/reject` | `{ resolutionNotes }` (`10..2000` chars) | `appealStatus: "rejected"` |
| `T-60` | `POST /api/admin/appeals/:appealId/close` | `{ notes? }` | `appealStatus: "closed"` |

---

## 6. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── adminAppeals.api.js
    ├── hooks/
    │   └── useAdminAppeals.js
    └── features/
        └── admin/
            └── appeals/
                ├── components/
                │   ├── AppealsFilterBar.jsx
                │   ├── AppealsQueueTable.jsx
                │   ├── AppealReviewDrawer.jsx
                │   ├── AppealDecisionModal.jsx
                │   └── StaffEvidenceForm.jsx
                └── pages/
                    └── AdminAppealsPage.jsx
```

---

## 7. Testing Requirements

Use **Vitest** and **React Testing Library**:

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Queue renders & filters by `status`, `reason`, `from`/`to` | Calls `GET /api/admin/appeals` with params; resets `page` to `1`. |
| 2 | `owner` visits `/admin/appeals` | Renders read-only queue and detail view; **zero** mutation buttons rendered. |
| 3 | `customer`, `seller`, or `admin` without `manage_appeals` | Renders `403` unauthorized state. |
| 4 | Start review → request info → resume review | Calls respective endpoints and updates status badge + timeline. |
| 5 | Resolve with `partial_refund` | Sends `Idempotency-Key` header + `refundItems[]`; displays `refundStatus: "pending"` and `orderPayoutEligibilityStatus: "suspended"`. |
| 6 | Resolve with `release_to_seller` or `reject` | Sends `resolutionNotes`; updates appeal status. |
| 7 | Close appeal with `pending` refund (`409 Conflict`) | Displays conflict banner cleanly without crashing. |
| 8 | Responsive & keyboard accessibility (`T-101`) | Accessible modals/drawers, labels, focus management, mobile cards. |

---

## 8. Acceptance Criteria

- [ ] `/admin/appeals` enforces `manage_appeals` / `super_admin` / read-only `owner` (`T-16`).
- [ ] `owner` has strictly read-only UI (no mutation controls).
- [ ] Supports queue filtering, pagination, evidence inspection (`signedUrl`), and staff evidence upload (`T-91`).
- [ ] Supports `review`, `request-info`, `resume-review`, `resolve` (`refund`, `partial_refund`, `release_to_seller`), `reject`, and `close`.
- [ ] Sends unique `Idempotency-Key` on refund resolutions and blocks `replacement`.
- [ ] All Vitest and React Testing Library tests in §7 pass.

---

## 9. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-16`, `T-58`, `T-59`, `T-60`, `T-91`.  
**Related tasks:** `T-64` (Customer Appeal Page), `T-83` (Admin Dashboard), `T-84` (Super Admin Dashboard), `T-85` (Owner Dashboard), `T-101`.

---

## 10. Out of Scope

- Customer appeal submission (`T-64`).
- Seller payout dashboard (`T-65`).
- Manual payout verification or excess-payment refund review (`T-62`).

---

## 11. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-66-appeal-resolution-interface

# Implement and test changes

git add .
git commit -m "[T-66] Implement admin appeal resolution interface"
git push origin feature/T-66-appeal-resolution-interface
```

---

## 12. Completion and Approval

**Task ID:** `T-66`  
**Task Name:** Appeal Resolution Interface  
**Milestone:** 9 — Appeals, Escrow, and Seller Payouts  
**Version:** 1.0

- **Planning Status:** Finalized planning specification — Proposed.
- **Implementation Status:** Not started.
- **Testing Status:** Not started.
- **Dependency Status:** Blocked until `T-06`, `T-07`, `T-16`, `T-58`, `T-59`, `T-60`, and `T-91` are implemented and test-ready.
