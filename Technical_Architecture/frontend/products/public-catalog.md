# Task: Public Product Catalog

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-30  
**Task Name:** Public Product Catalog  
**Version:** 1.1
**Status:** Revised Planning Specification — Ready for Implementation After T-06/T-07/T-26
**Reference:** `/Technical_Architecture/frontend/products/public-catalog.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the public product catalog page (`/products`) for the Ethiopian Cultural Marketplace.

The page provides search, category and price filters, availability controls, sorting, continuous vertical scrolling (infinite scroll), and loading, empty, and error states for approved products.

---

## 1.1 Approved T-30 Decisions

### Data Source

Public products from T-26 (`GET /api/products` with query parameters). T-26 pagination metadata (`meta`) is used internally to request additional batches, but pagination controls are not exposed to shoppers.

### Filtering and Sorting

The page exposes the same query parameters as T-26: `q`, `categoryId`, `minPrice`, `maxPrice`, `inStock`, `sortBy`, `sortOrder`. The initial batch is requested with a default page/limit; subsequent batches append using the next page. Filter and sort changes should reset the list and update the query.

### Infinite Scroll (Continuous Vertical Scrolling)

Pagination is removed completely. The product list loads the first batch, then automatically loads the next batch when the user approaches the bottom of the current list. No page numbers, Previous/Next buttons, or manual page navigation are shown.

- Display products in a responsive grid.
- Users scroll down naturally to discover more products.
- Automatically load the next batch when the user approaches the bottom of the current product list (e.g., IntersectionObserver sentinel).
- Show a small loading indicator or skeleton cards while more products load.
- Stop loading when all available products have been displayed.
- Display a friendly message at the bottom: "You've reached the end of the products."

### Product Interaction

Selecting a product navigates to its detail page (T-31).

### No Backend Functionality

This task is frontend-only; backend search is implemented in T-26.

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
    │   └── useProducts.js
    └── features/
        └── products/
            ├── components/
            │   ├── ProductFilters.jsx
            │   ├── ProductGrid.jsx
            │   ├── ProductCard.jsx
            │   └── InfiniteScrollSentinel.jsx
            └── pages/
                └── ProductCatalogPage.jsx
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| products.api.js | Public product API calls (T-26) |
| useProducts.js | TanStack Query hooks with query params and infinite scroll |
| ProductFilters.jsx | Search, category, price, and stock filters |
| ProductGrid.jsx | Responsive product listing |
| ProductCard.jsx | Product summary card |
| InfiniteScrollSentinel.jsx | Triggers the next batch when near the bottom |
| ProductCatalogPage.jsx | Compose catalog page with filters, grid, and end-of-list message |

---

## 3. Implementation Instructions

### Step 1: Public API

Implement in `products.api.js`:

- `fetchProducts(params)` — calls `GET /api/products` (T-26).

Use the shared Axios instance from T-06.

### Step 2: Hooks

Implement `useProducts.js` with TanStack Query `useInfiniteQuery`, keyed on query parameters (`q`, `categoryId`, `minPrice`, `maxPrice`, `inStock`, `sortBy`, `sortOrder`). The initial page is the default page/limit; each additional page appends the next batch using the T-26 `meta` cursor. Filter or sort changes reset the list and start from the first batch.

### Step 3: Components

Build:

- **ProductFilters**: search input, category select, min/max price, in-stock toggle, sort selector.
- **ProductGrid**: responsive grid of `ProductCard` components.
- **ProductCard**: product image, name, price, seller, in-stock indicator; link to product detail.
- **InfiniteScrollSentinel**: renders at the end of the grid and loads the next batch when near the bottom. Shows a loading indicator or skeleton cards while fetching, and the "You've reached the end of the products." message when no more pages exist.

### Step 4: Catalog Page

Compose filters, grid, and the infinite-scroll sentinel in `ProductCatalogPage.jsx`. Handle loading (initial and batch), empty (no results), and error states. Show "You've reached the end of the products." when all batches are loaded. Sync query params to the URL when appropriate. No pagination controls are rendered.

---

## 4. UI and UX Requirements

- Responsive desktop, tablet, and mobile.
- Clear filters and labels.
- Loading indicators and empty/error states.
- Accessible controls and semantic structure.
- Product cards link to product detail (T-31).
- No pagination controls are exposed; the list uses infinite scroll.

---

## 5. Acceptance Criteria

- [ ] Public catalog page is implemented at `/products`.
- [ ] Search, category, price range, and stock filters work.
- [ ] Sorting works (price, name, createdAt; asc/desc).
- [ ] Infinite scroll loads the next batch automatically when approaching the bottom.
- [ ] No pagination controls are displayed (no page numbers, Previous/Next).
- [ ] Loading indicator or skeleton cards show while a batch loads.
- [ ] Loading stops when all products are displayed.
- [ ] "You've reached the end of the products." message appears at the bottom.
- [ ] Loading, empty, and error states are handled.
- [ ] Product cards link to product detail (T-31).
- [ ] Data is fetched via the shared Axios instance and T-26.
- [ ] TanStack Query is used for server-state caching.
- [ ] Responsive layouts are met.
- [ ] Accessible controls and semantic structure are met.
- [ ] No backend functionality is implemented as part of this task.

---

## 6. Dependencies

| Task | Dependency |
|---|---|
| T-06 | Frontend foundation, Axios, TanStack Query |
| T-07 | Shared layouts and components |
| T-23 | Public category API (for category filter) |
| T-26 | Public product search API |

---

## 7. Out of Scope

- Backend search implementation (T-26).
- Product detail page (T-31).
- Seller product management (T-24).
- Product approval workflow (T-25).
- Landing page (T-29).
- Videos page (T-37).

---

## 8. Completion and Approval

**Task ID:** T-30  
**Task Name:** Public Product Catalog  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.1  

**Planning Status:** Revised planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-06, T-07, T-23, and T-26 are implemented and test-ready.

---

**Important:** T-30 implements the public product catalog page with continuous vertical scrolling (infinite scroll). It uses T-26 pagination metadata internally to request batches but exposes no pagination controls. It relies on T-26 for data and provides search/filter/sort/infinite-scroll UI with loading, empty, and error states.
