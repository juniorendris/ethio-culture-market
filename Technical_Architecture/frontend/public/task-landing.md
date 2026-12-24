# Task: Public Landing Page

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 4 — Product Catalog and Category Management  
**Task ID:** T-29  
**Task Name:** Public Landing Page  
**Version:** 1.1  
**Status:** Revised Planning Specification — Ready for Implementation After T-06/T-07/T-23/T-37  
**Reference:** `/Technical_Architecture/frontend/public/task-landing.md` (existing)  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Refine the existing public landing page (`/`) for the Ethiopian Cultural Marketplace to match the final approved UI/UX design.

The page contains exactly five main sections: Navbar, Hero Section, Categories Section, Shorts / Videos Section, and Footer. It serves as the public entry point for unauthenticated visitors with responsive navigation, a marketplace introduction, public categories, short video previews, and clear access to login, registration, chat, and videos.

This is a documentation-only revision. No frontend code or backend functionality is implemented as part of this task.

---

## 1.1 Approved T-29 Decisions

### Data Sources

- Public categories from T-23 (`GET /api/categories`).
- Short video previews from T-37 (`GET /api/videos` or equivalent approved video feed endpoint).
- No product listing or grid on the homepage (removed).
- Seller registration link handled through the registration selection flow (see 1.4).
- Login link to `/login` (T-10).

### Responsive Behavior

The landing page must be usable on desktop, tablet, and mobile. Navigation collapses to a mobile menu on smaller screens. The landing page preserves the existing marketplace design system (colors, typography, branding, images, visual identity) from the existing Google Stitch design.

### No Authentication Required

The landing page is public. No login is required. Chat access requires authentication (see 1.5).

### Five-Section Layout

The homepage must contain exactly these five main sections and no additional homepage sections:

1. Navbar
2. Hero Section
3. Categories Section
4. Shorts / Videos Section
5. Footer

There is no Featured Products section and no product listing/grid on the homepage. Product browsing belongs to the dedicated catalog page (T-30).

### Registration Navigation (Selection Flow)

When a visitor clicks Register, a popup/modal is displayed with two account-type choices: Customer and Seller.

- Customer — opens the existing Customer Registration page (`/register/customer`, T-08).
- Seller — opens the existing Seller Registration page (`/register/seller`, T-09).

The two registration pages remain separate; their forms are not combined. The modal uses the existing marketplace design system.

### Login Navigation

- Login opens `/login` (T-10).
- One shared login page is used for all account types.
- Do not create separate customer/seller login pages.

### Chat Navigation

- Chat opens `/messages`.
- Unauthenticated visitors must be directed to Login before accessing messages.
- After successful authentication, they can continue to Chat.

### Videos Navigation

- Videos / Shorts opens `/videos` (T-37).
- The landing page displays short video previews from sellers.
- A "Watch All Videos" link opens `/videos`.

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
            │   ├── ShortsSection.jsx
            │   ├── RegisterModal.jsx
            │   └── Footer.jsx
            └── pages/
                └── LandingPage.jsx
```

**File responsibilities:**

| File | Responsibility |
|---|---|
| public.api.js | Public API calls (categories, short video previews) |
| useLanding.js | TanStack Query hooks for landing data |
| Navbar.jsx | Responsive navigation (Home, Categories, Videos/Shorts, Chat, Login, Register) |
| HeroSection.jsx | Marketplace introduction with Explore Categories button |
| CategoryGrid.jsx | Public category cards from `useCategories` |
| ShortsSection.jsx | Short video previews with Watch All Videos link |
| RegisterModal.jsx | Account-type selection (Customer / Seller) |
| Footer.jsx | Site footer with navigation and information links |
| LandingPage.jsx | Compose the five sections |

---

## 3. Implementation Instructions

### Step 1: Public API

Implement calls in `public.api.js`:

- `fetchCategories()` — calls `GET /api/categories` (T-23).
- `fetchShortVideos(page, limit)` — calls the approved public short-video feed (T-37) to retrieve video previews.

Use the shared Axios instance from T-06.

### Step 2: Hooks

Implement `useLanding.js` with TanStack Query:

- `useCategories()` — cache and query categories.
- `useShortVideos()` — cache and query short video previews.

### Step 3: Components

Build:

- **Navbar**: links for Home, Categories, Videos/Shorts, Chat, Login, Register. No Products or Become a Seller links. Auth-aware (Login/Register when logged out; Dashboard/Chat when logged in). Register opens the account-type selection modal.
- **HeroSection**: existing Ethiopian marketplace introduction, existing title and cultural visual style, with an Explore Categories button that smoothly scrolls to the Categories section.
- **CategoryGrid**: responsive grid of category cards from `useCategories`. Selecting a category navigates to the relevant product browsing experience (T-30).
- **ShortsSection**: responsive short video previews from `useShortVideos`, with a "Watch All Videos" link to `/videos` (T-37).
- **RegisterModal**: popup/modal with account-type choices Customer and Seller. Customer navigates to `/register/customer`; Seller navigates to `/register/seller`.
- **Footer**: existing marketplace design with navigation and information links.

### Step 4: Landing Page

Compose the five sections in `LandingPage.jsx`. Handle loading (skeleton/indicator), empty states (no categories/videos), and error states (fetch failures). Ensure the register modal closes on selection and does not render a combined registration form.

---

## 4. UI and UX Requirements

- Preserve the existing marketplace design system (layout, colors, typography, branding, images, visual identity) from the existing Google Stitch design.
- Responsive desktop, tablet, and mobile.
- Clear headings and call-to-action buttons.
- Loading indicators and empty/error states for dynamic categories and video previews.
- Accessible navigation and semantic structure.
- Register opens a popup/modal with two account-type choices (Customer / Seller), not a form directly.
- Login opens the shared `/login` page.
- Chat requires authentication; unauthenticated users are directed to Login.
- No product listing/grid on the homepage.
- No Become a Seller button.

---

## 5. Acceptance Criteria

- [ ] Landing page is implemented at `/` with exactly five main sections (Navbar, Hero, Categories, Shorts/Videos, Footer).
- [ ] No Featured Products section and no product listing/grid on the homepage.
- [ ] Navbar includes: Marketplace logo, Home, Categories, Videos/Shorts, Chat, Login, Register.
- [ ] Navbar does not include Products or Become a Seller links.
- [ ] Register opens a popup/modal with Customer and Seller account-type choices.
- [ ] Customer selection navigates to `/register/customer`.
- [ ] Seller selection navigates to `/register/seller`.
- [ ] Registration pages remain separate (no combined form).
- [ ] Login opens the shared `/login` page (T-10).
- [ ] Chat opens `/messages`.
- [ ] Unauthenticated Chat access redirects to Login before reaching messages.
- [ ] Videos/Shorts opens `/videos` (T-37).
- [ ] Shorts section displays short video previews.
- [ ] "Watch All Videos" link opens `/videos`.
- [ ] Hero section preserves the Ethiopian marketplace introduction and existing title/visual style.
- [ ] Hero has an Explore Categories button that smoothly scrolls to the Categories section.
- [ ] Categories load public categories via T-23 (`GET /api/categories`).
- [ ] Category cards are responsive and selecting a category navigates to product browsing (T-30).
- [ ] Footer is consistent with the existing marketplace design with navigation and information links.
- [ ] Shared Axios instance from T-06 is used.
- [ ] TanStack Query is used for category and video data.
- [ ] Loading, empty, and error states are handled.
- [ ] Responsive desktop, tablet, and mobile layouts.
- [ ] Accessible navigation and semantic structure are met.
- [ ] Public landing page access requires no authentication.
- [ ] Existing marketplace design system is preserved (no redesign from scratch).
- [ ] No backend functionality is implemented as part of this design task.

---

## 6. Dependencies

| Task | Dependency |
|---|---|
| T-06 | Frontend foundation, Axios, TanStack Query |
| T-07 | Shared layouts and components |
| T-08 | Customer registration (`/register/customer`) |
| T-09 | Seller registration (`/register/seller`) |
| T-10 | Shared login (`/login`) |
| T-23 | Public category API (`GET /api/categories`) |
| T-30 | Dedicated product catalog (category navigation target) |
| T-37 | Dedicated Videos page (`/videos`) |
| T-16 | Auth-aware navigation (Chat redirect and logged-in state) |

---

## 7. Out of Scope

- Backend APIs for categories or videos.
- Full product catalog page (T-30).
- Product detail page (T-31).
- Auth pages (T-15) — landing page only links to them.
- Dedicated Videos page (T-37) — landing page only links to it.
- Chat page (T-71) — landing page only links to it.
- Dashboard pages.
- Featured Products / product listing on the homepage.

---

## 8. Decisions Requiring Owner Approval

- Confirmation that the public short-video feed endpoint used for landing-page previews is the approved T-37 endpoint.
- Confirmation that selecting a category navigates to the dedicated catalog page (T-30) rather than a category-filtered view, if that differs from the existing design.
- Confirmation that unauthenticated Chat users should be redirected to Login (and optionally a return-to-chat after login) per the final flow.

---

## 9. Completion and Approval

**Task ID:** T-29  
**Task Name:** Public Landing Page  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.1  

**Planning Status:** Revised planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-06, T-07, T-08, T-09, T-10, T-23, T-30, T-37, and T-16 are implemented and test-ready.

---

**Important:** T-29 implements the refined public landing page with exactly five sections. It preserves the existing design system, removes Featured Products and Become a Seller, adds the registration selection flow, and links to Login, Chat, and Videos with the required authentication behavior. This is documentation only.
