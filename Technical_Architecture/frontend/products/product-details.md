# Task: Product Detail Page

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-31  
**Task Name:** Product Detail Page  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-06/T-07/T-27  
**Reference:** `/Technical_Architecture/frontend/products/product-details.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the public product detail page (`/products/:productId`) for the Ethiopian Cultural Marketplace.

The page displays product media, description, pricing (ETB), stock, seller information, reviews/verified ratings, linked videos, and authentication-aware cart actions.

---

## 1.1 Approved T-31 Decisions

### Data Source

Product details from T-27 (`GET /api/products/:productId`).

### Responsive Design

Display media and details in a responsive layout (desktop, tablet, mobile). Gallery/media area adapts to screen size.

### Authentication-Aware Cart

Cart add actions require authentication. Unauthenticated users are directed to login (or prompted) before adding to cart. Backend authorization remains authoritative (T-13).

### Reviews and Ratings

Display verified ratings/review summary from T-27/T-73/T-74. Only approved reviews are shown.

### Linked Videos

Show linked videos if present (T-36/T-37). If none, omit the video section gracefully.

### Loading, Error, Empty States

Handle loading, product-not-found/error, and empty media/review states.

---

## 2. Frontend Structure

Use the T-06/T-07 frontend architecture.

```text
frontend/
└── src/
    ├── libs/
    │   └── axios.js
    ├── api/
    │   └── products.api.js
    ├── hooks/
    │   └── useProduct.js
    └── features/
        └── products/
            ├── components/
            │   ├── ProductGallery.jsx
            │   ├── ProductInfo.jsx
            │   ├── VariantSelector.jsx
            │   ├── AddToCartButton.jsx
            │   ├── ReviewsSection.jsx
            │   └── LinkedVideos.jsx
            └── pages/
                └── ProductDetailPage.jsx
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| products.api.js | Public product API calls (T-27) |
| useProduct.js | TanStack Query hook for product details |
| ProductGallery.jsx | Media/gallery display |
| ProductInfo.jsx | Name, description, price, stock, seller |
| VariantSelector.jsx | Variant selection |
| AddToCartButton.jsx | Authentication-aware add-to-cart action |
| ReviewsSection.jsx | Review summary and list |
| LinkedVideos.jsx | Linked short videos |
| ProductDetailPage.jsx | Compose product detail page |

---

## 3. Implementation Instructions

### Step 1: Public API

Implement in `products.api.js`:

- `fetchProduct(productId)` — calls `GET /api/products/:productId` (T-27).

Use the shared Axios instance from T-06.

### Step 2: Hooks

Implement `useProduct(productId)` with TanStack Query.

### Step 3: Components

Build:

- **ProductGallery**: image/gallery media from T-27.
- **ProductInfo**: name, description, base price, currency, delivery settings, stock, seller attribution, category.
- **VariantSelector**: variant selection (SKU, price, stock).
- **AddToCartButton**: add to cart; requires authentication; unauthenticated users prompted to login.
- **ReviewsSection**: average rating, review count, approved review list.
- **LinkedVideos**: short videos linked to the product.

### Step 4: Product Detail Page

Compose sections in `ProductDetailPage.jsx`. Handle loading, product not found/error, empty reviews/media, and linked videos. Sync product ID from route param.

---

## 4. UI and UX Requirements

- Responsive desktop, tablet, and mobile.
- Clear pricing (ETB) and stock indicators.
- Accessible gallery, controls, and semantic structure.
- Cart action authentication-aware.
- Loading indicators and empty/error states.

---

## 5. Acceptance Criteria

- [ ] Product detail page is implemented at `/products/:productId`.
- [ ] Product data loads via T-27.
- [ ] Media/gallery is displayed.
- [ ] Description, price (ETB), stock, seller, and category are shown.
- [ ] Variant selection is supported.
- [ ] Add-to-cart is authentication-aware (prompt login if unauthenticated).
- [ ] Reviews/verified ratings are displayed.
- [ ] Linked videos are displayed if present (otherwise omitted).
- [ ] Loading, not-found/error, and empty states are handled.
- [ ] Responsive layouts are met.
- [ ] Accessible controls and semantic structure are met.
- [ ] No backend functionality is implemented as part of this task.

---

## 6. Dependencies

| Task | Dependency |
|---|---|
| T-06 | Frontend foundation, Axios, TanStack Query |
| T-07 | Shared layouts and components |
| T-24 | Seller product management (data context) |
| T-25 | Product approval workflow (approved products) |
| T-27 | Product detail API (`GET /api/products/:id`) |
| T-73 | Verified review submission (reviews) |
| T-74 | Review moderation (approved reviews) |
| T-36 | Public video feed (linked videos) |

---

## 7. Out of Scope

- Backend product detail API (T-27).
- Product management (T-24).
- Product approval workflow (T-25).
- Public catalog page (T-30).
- Shopping cart/checkout implementation (T-39/T-40/T-43/T-44).
- Video upload/processing (T-33/T-34).
- Review submission/moderation (T-73/T-74) — display only.

---

## 8. Completion and Approval

**Task ID:** T-31  
**Task Name:** Product Detail Page  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-06, T-07, T-24, T-25, T-27 are implemented and test-ready.

---

**Important:** T-31 implements the public product detail page. It relies on T-27 for data and provides responsive media, details, variant selection, authentication-aware cart, reviews, and linked videos with loading/error states.
