# Task: Public Landing Page

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-29  
**Task Name:** Public Landing Page  
**Version:** 1.0  
**Status:** Planning Specification — Ready for Implementation After T-06/T-07/T-26/T-27  
**Reference:** `/Technical_Architecture/frontend/public/task-landing.md` (existing)  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the public landing page (`/`) for the Ethiopian Cultural Marketplace.

The page provides responsive navigation, a marketplace introduction, public categories, featured approved products, and access to seller registration. It serves as the entry point for unauthenticated visitors.

---

## 1.1 Approved T-29 Decisions

### Data Sources

- Public categories from T-23 (`GET /api/categories`).
- Featured/approved products from T-26 (`GET /api/products`, sort by newest/featured).
- Seller registration link to `/register/seller`.
- Customer registration/login links to `/register/customer` and `/login`.

### Responsive Behavior

The landing page must be usable on desktop, tablet, and mobile. Navigation collapses to a mobile menu on smaller screens.

### No Authentication Required

The landing page is public. No login is required. Authentication-aware navigation is added when a user is authenticated (via T-16).

### Static + Dynamic

The page includes a static intro section plus dynamic category and product sections loaded via API. Loading, empty, and error states are displayed when data is unavailable.

---

## 2. Frontend Structure

Use the T-06/T-07 frontend architecture.

```text
frontend/
└── src/
    ├── libs/
    │   └── axios.js
    ├── api/
    │   └── public.api.js
    ├── hooks/
    │   └── useLanding.js
    └── features/
        └── public/
            ├── components/
            │   ├── Navbar.jsx
            │   ├── HeroSection.jsx
            │   ├── CategoryGrid.jsx
            │   ├── FeaturedProducts.jsx
            │   └── Footer.jsx
            └── pages/
                └── LandingPage.jsx
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| public.api.js | Public API calls (categories, featured products) |
| useLanding.js | TanStack Query hooks for landing data |
| Navbar.jsx | Responsive navigation |
| HeroSection.jsx | Marketplace introduction |
| CategoryGrid.jsx | Public category display |
| FeaturedProducts.jsx | Featured approved products |
| Footer.jsx | Site footer |
| LandingPage.jsx | Compose landing page sections |

---

## 3. Implementation Instructions

### Step 1: Public API

Implement calls in `public.api.js`:

- `fetchCategories()` — calls `GET /api/categories` (T-23).
- `fetchFeaturedProducts(page, limit)` — calls `GET /api/products` (T-26) filtered to approved products.

Use the shared Axios instance from T-06.

### Step 2: Hooks

Implement `useLanding.js` with TanStack Query:

- `useCategories()` — cache and query categories.
- `useFeaturedProducts()` — cache and query featured products.

### Step 3: Components

Build:

- **Navbar**: links for Home, Categories, Products, Videos; auth-aware (Login/Register when logged out, Dashboard links when logged in).
- **HeroSection**: marketplace intro, value proposition, CTA buttons.
- **CategoryGrid**: responsive grid of categories from `useCategories`.
- **FeaturedProducts**: responsive grid of featured products from `useFeaturedProducts`.
- **Footer**: links and info.

### Step 4: Landing Page

Compose sections in `LandingPage.jsx`. Handle loading (skeleton/indicator), empty states (no categories/products), and error states (fetch failures).

---

## 4. UI and UX Requirements

- Responsive desktop, tablet, and mobile.
- Clear headings and call-to-action buttons.
- Loading indicators and empty/error states.
- Accessible navigation and semantic structure.
- Links to seller registration and login.

---

## 5. Acceptance Criteria

- [ ] Landing page is implemented at `/`.
- [ ] Responsive navigation works across screen sizes.
- [ ] Marketplace introduction is present.
- [ ] Public categories are displayed.
- [ ] Featured approved products are displayed.
- [ ] Seller registration link is present.
- [ ] Login/registration links are present.
- [ ] Loading, empty, and error states are handled.
- [ ] Data is fetched via the shared Axios instance.
- [ ] TanStack Query is used for server-state caching.
- [ ] No authentication is required to view the page.
- [ ] Accessibility and semantic structure are met.

---

## 6. Dependencies

| Task | Dependency |
|---|---|
| T-06 | Frontend foundation, Axios, TanStack Query |
| T-07 | Shared layouts and components |
| T-23 | Public category API |
| T-26 | Public product search API |
| T-16 | Auth-aware navigation (optional enhancement) |

---

## 7. Out of Scope

- Backend APIs for categories/products.
- Full product catalog page (T-30).
- Product detail page (T-31).
- Auth pages (T-15).
- Videos page (T-37).
- Dashboard pages.

---

## 8. Completion and Approval

**Task ID:** T-29  
**Task Name:** Public Landing Page  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.0  

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-06, T-07, T-23, and T-26 are implemented and test-ready.

---

**Important:** T-29 implements the public landing page. It is public, responsive, and provides the main entry point with categories, featured products, and registration access.
