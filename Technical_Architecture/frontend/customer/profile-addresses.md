# Task: Customer Profile and Address Interface

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 14 — Frontend Integration and User Experience  
**Task ID:** T-100  
**Task Name:** Customer Profile and Address Interface  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/customer/profile-addresses.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-100` |
| Task Name | Customer Profile and Address Interface |
| Milestone | 14 — Frontend Integration and User Experience |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/customer/account/` |
| Routes | `/account/profile`, `/account/addresses` |
| Backend APIs | Customer profile & address CRUD endpoints (`GET/PATCH /api/account/profile`, `GET/POST/PATCH/DELETE /api/account/addresses*`, `T-11` re-verification on contact change) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-11`, `T-16`, and backend customer profile/address endpoints are implemented and test-ready |

---

## 2. Objective

Build the authenticated **Customer** profile and saved delivery-address management pages at **`/account/profile`** and **`/account/addresses`**:

1. **`/account/profile`:**
   - Display `fullName`, `email` (with `emailVerified` badge), `phone` (with `phoneVerified` badge), and optional `profileImage` (`T-91`). (Do **not** collect date of birth, per ERD §4.6.1.)
   - Allow updating `fullName`, `profileImage`, and contact details (triggering `T-11` re-verification if email/phone changes), plus link to `/account/privacy` (`T-94`) and `/account/orders` (`T-55`).
2. **`/account/addresses`:**
   - List all saved `customer_addresses` (`addressLabel`, `recipientName`, `recipientPhone`, `region`, `city`, `subCityOrZone`, `woreda`, `kebele`, `streetOrArea`, `houseNumber`, `additionalDetails`, `isDefault`).
   - Support adding, editing, setting a single default address (`isDefault`), and deleting saved addresses safely without affecting historical `order_delivery_addresses` snapshots (`FR-23`).

---

## 3. Frontend Routes, File Structure & Testing

| Route | Component | Access |
|---|---|---|
| `/account/profile` | `CustomerProfilePage.jsx` | Authenticated `customer` (`401 → /login`, others → `403`) |
| `/account/addresses` | `CustomerAddressesPage.jsx` | Authenticated `customer` (`401 → /login`, others → `403`) |

```text
frontend/src/
├── api/customerAccount.api.js
├── hooks/useCustomerAccount.js
└── features/customer/account/
    ├── components/{ProfileForm.jsx, AddressCard.jsx, AddressFormModal.jsx}
    └── pages/{CustomerProfilePage.jsx, CustomerAddressesPage.jsx}
```

**Tests (Vitest + RTL):** Profile load/update, add/edit/delete/set-default address, validation errors (`recipientName`, `recipientPhone`, `region`, `city`), `401`/`403` handling, responsive & accessible forms (`T-101`).

---

## 4. Acceptance Criteria & Completion

- [ ] `/account/profile` and `/account/addresses` enforce authenticated `customer` role (`T-16`).
- [ ] Supports profile updates (without collecting DOB) and full saved-address CRUD with single-default selection.
- [ ] Deleting an address never alters historical order snapshots.
- [ ] Vitest + RTL tests pass.

**Task ID:** `T-100` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
