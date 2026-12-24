# Task: Seller Product Management (Frontend)

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-32  
**Task Name:** Seller Product Management (Frontend)  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-06/T-07/T-24  
**Reference:** `/frontend/seller/product-management.md` (proposed)  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the seller product management page (`/seller/products`) for the Ethiopian Cultural Marketplace.

The page lets a seller create, edit, and deactivate their own products, manage images, variants, pricing, and inventory, with backend validation feedback.

---

## 1.1 Approved T-32 Decisions

### Data Source

Seller products from T-24 (`GET/POST/PUT/DELETE /api/seller/products`, stock via `PATCH /api/seller/products/:productId/stock`).

### Actions

Create, edit, deactivate (set status inactive/removed), image selection/URLs, variants, price, and inventory adjustments.

### Validation Feedback

Form validation complements backend validation; server errors (400/409/403/404) are displayed clearly. Images use URLs from secure storage (T-91); T-32 records image URLs and ordering only.

### Authentication/Role

Seller role required (T-13). Sellers manage only their own products. Cross-seller access is rejected with 403.

### Approval Workflow

New products may start as `draft`/pending review (T-25). T-32 does not approve; it manages seller-side listing state. Active publishing requires approved seller (T-18/T-19/T-20).

---

## 2. Frontend Structure

Use the T-06/T-07 frontend architecture.

```text
frontend/
└── src/
    ├── libs/
    │   └── axios.js
    ├── api/
    │   └── sellerProducts.api.js
    ├── hooks/
    │   └── useSellerProducts.js
    └── features/
        └── seller/
            └── products/
                ├── components/
                │   ├── ProductList.jsx
                │   ├── ProductForm.jsx
                │   ├── VariantEditor.jsx
                │   ├── ImageManager.jsx
                │   └── InventoryAdjuster.jsx
                └── pages/
                    └── SellerProductManagementPage.jsx
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| sellerProducts.api.js | Seller product API calls (T-24) |
| useSellerProducts.js | TanStack Query hooks for list/create/update |
| ProductList.jsx | Seller's products list with status |
| ProductForm.jsx | Create/edit form (name, price, category, status) |
| VariantEditor.jsx | Variant SKU/price/stock editing |
| ImageManager.jsx | Image URLs/ordering/primary |
| InventoryAdjuster.jsx | Stock adjustment with reason/ceiling |
| SellerProductManagementPage.jsx | Compose page, handle create/edit/deactivate |

---

## 3. Implementation Instructions

### Step 1: Public API

Implement in `sellerProducts.api.js`:

- `fetchSellerProducts()` — `GET /api/seller/products` (T-24).
- `createSellerProduct(payload)` — `POST /api/seller/products` (T-24).
- `updateSellerProduct(productId, payload)` — `PUT /api/seller/products/:productId` (T-24).
- `removeSellerProduct(productId)` — `DELETE /api/seller/products/:productId` (T-24).
- `adjustStock(productId, payload)` — `PATCH /api/seller/products/:productId/stock` (T-24).

Use the shared Axios instance from T-06.

### Step 2: Hooks

Implement `useSellerProducts.js` with TanStack Query for list and mutations (create/update/remove/stock), invalidating list on success.

### Step 3: Components

Build:

- **ProductList**: table/grid of the seller's products with status, price, stock, actions (edit/deactivate).
- **ProductForm**: fields from T-24 (category, name, base price, deliveryFeeType/Fee, variants, images); client validation + server error display.
- **VariantEditor**: manage variants (SKU, name, price > 0, stock >= 0).
- **ImageManager**: add/remove/reorder images, set primary (URLs).
- **InventoryAdjuster**: stock adjustment with reason and ceiling; shows resulting available stock.

### Step 4: Seller Product Management Page

Compose the page in `SellerProductManagementPage.jsx`. Handle loading, empty (no products), error, and per-action server validation feedback. Route create/edit to the form; deactivate to remove/update status.

---

## 4. UI and UX Requirements

- Responsive desktop, tablet, and mobile.
- Clear forms, labels, validation messages, and server error feedback.
- Loading indicators and empty/error states.
- Accessible controls and semantic structure.
- Confirmation for deactivate/remove actions.

---

## 5. Acceptance Criteria

- [ ] Seller product management page is implemented at `/seller/products`.
- [ ] Seller can view their own products.
- [ ] Seller can create a product (category, name, base price, delivery settings, variants, images).
- [ ] Seller can edit a product.
- [ ] Seller can deactivate/remove a product.
- [ ] Variant editing works (SKU unique, price > 0, stock >= 0).
- [ ] Image management works (URLs, ordering, primary).
- [ ] Inventory adjustment works with reason and ceiling; prevents negative stock.
- [ ] Backend validation feedback is displayed (400/409/403/404).
- [ ] Loading, empty, and error states are handled.
- [ ] Seller isolation is enforced (only own products).
- [ ] Responsive layouts are met.
- [ ] Accessible controls and semantic structure are met.
- [ ] No backend functionality is implemented as part of this task.

---

## 6. Dependencies

| Task | Dependency |
|---|---|
| T-06 | Frontend foundation, Axios, TanStack Query |
| T-07 | Shared layouts and components |
| T-13 | Role and permission enforcement (seller) |
| T-23 | Category management (category selection) |
| T-24 | Seller product management API |

---

## 7. Out of Scope

- Backend product management (T-24).
- Product approval workflow (T-25).
- Public catalog/detail pages (T-30/T-31).
- Image upload/file storage (T-91) — T-32 records image URLs.
- Order management (T-50/T-56).

---

## 8. Completion and Approval

**Task ID:** T-32  
**Task Name:** Seller Product Management (Frontend)  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-06, T-07, T-13, T-23, and T-24 are implemented and test-ready.

---

**Important:** T-32 implements the seller product management frontend. It relies on T-24 for backend operations and provides create/edit/deactivate, images, variants, pricing, and inventory management with validation feedback. Image file upload/storage is out of scope (T-91).
