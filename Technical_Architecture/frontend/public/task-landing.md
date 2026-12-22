# T-29 — Public Landing Page

**Project:** Ethiopian Cultural Marketplace  
**Task ID:** T-29  
**Task Name:** Public Landing Page  
**Milestone:** 4 — Product Catalog and Category Management  
**Version:** 1.2  
**Status:** Planned — Design Proposal  
**Priority:** High  
**Reference:** `/frontend/public/task-landing.md`

## 1. Objective

Create the public landing page for the Ethiopian Cultural Marketplace.

The landing page introduces the marketplace, showcases Ethiopian cultural products, highlights product categories, and allows visitors to explore the marketplace without creating an account or logging in.

The marketplace must support public product discovery. Registration or login is required only when a visitor attempts an action that requires an authenticated customer account.

## 2. Public Access Policy

The marketplace must allow visitors to browse without authentication.

### 2.1 Actions Available Without Registration or Login

Visitors must be able to:

- Open the marketplace landing page.
- Browse all publicly available products.
- View product details.
- View product images.
- Search for products.
- Browse product categories.
- Filter and sort products.
- View publicly available seller information.
- View product prices and availability.
- Navigate between public marketplace pages.

These actions must not require registration or login.

### 2.2 Actions Requiring Registration or Login

A visitor must register or log in as a Customer before performing customer account-dependent actions, including:

- Adding products to the shopping cart.
- Accessing and managing a personal shopping cart.
- Proceeding to checkout.
- Placing an order.
- Viewing personal order history.
- Managing saved addresses.
- Submitting product reviews when purchase eligibility is satisfied.

When an unauthenticated visitor attempts one of these actions, the frontend must redirect them to login or display an authentication prompt.

After successful authentication, the application should return the customer to the relevant page or action when possible.

### 2.3 Authentication Rules

- Public browsing must never require authentication.
- Product details must remain publicly accessible.
- Adding a product to the cart requires an authenticated Customer.
- Checkout requires an authenticated Customer.
- The backend must enforce authentication and authorization for protected operations.
- Frontend restrictions must not replace backend security.
- Sellers and privileged users must not receive Customer purchasing permissions simply because they are authenticated.

## 3. Landing Page Goals

The landing page must:

- Introduce the Ethiopian Cultural Marketplace.
- Highlight Ethiopian cultural products.
- Display featured product categories.
- Provide direct access to public product browsing.
- Allow visitors to search for products.
- Encourage visitors to explore products before registering.
- Provide customer registration and login access.
- Provide seller registration access.
- Communicate the marketplace's purpose and cultural identity.

## 4. Page Structure

### 4.1 Header and Navigation

Create a responsive public navigation header.

Required elements:

- Marketplace logo or name.
- Home link.
- Browse Products link.
- Categories navigation.
- Search access.
- Shopping cart icon or link.
- Login link.
- Customer registration link.
- Seller registration link.

Requirements:

- Navigation must be accessible without authentication.
- Product browsing and category links must remain public.
- The shopping cart action must check whether the visitor is authenticated.
- If an unauthenticated visitor selects the cart, redirect them to login or show an authentication prompt.
- Mobile navigation must work on small screens.
- After login, display appropriate customer navigation when applicable.

### 4.2 Hero Section

Create a prominent hero section introducing the marketplace.

Suggested headline:

**"Discover the Beauty of Ethiopian Culture"**

Suggested description:

"Explore Ethiopian cultural products, discover talented local sellers, and find unique items that celebrate Ethiopia's heritage and craftsmanship."

Required elements:

- Clear marketplace headline.
- Short description.
- Relevant Ethiopian cultural product imagery.
- Browse Products button.
- Explore Categories button.

Requirements:

- The Browse Products button must work without login.
- The Explore Categories button must work without login.
- The section must be responsive.
- Use readable text and appropriate imagery.

### 4.3 Featured Categories

Display featured marketplace categories.

Potential examples:

- Traditional Clothing.
- Handcrafted Products.
- Jewelry and Accessories.
- Home Decorations.
- Traditional Instruments.

Requirements:

- Display category name and image when available.
- Each category must be clickable.
- Clicking a category opens the relevant public product listing.
- No login is required to browse categories.
- Retrieve actual categories from the backend.
- Handle loading, empty, and error states.

The examples above are suggestions, not predefined database records.

### 4.4 Featured Products

Display selected publicly available marketplace products when supported by the backend.

Each product card may display:

- Product image.
- Product name.
- Price in ETB.
- Availability.
- Seller name when appropriate.
- View Details action.
- Add to Cart action.

Requirements:

- Only publicly approved products may be displayed.
- Product details must be accessible without login.
- Add to Cart must require Customer authentication.
- If the visitor is not authenticated, show a login prompt or redirect to login.
- Product information must come from the backend.
- Unavailable or unpublished products must not be presented as available for purchase.

### 4.5 Marketplace Introduction

Create a section explaining the marketplace's purpose.

Suggested themes:

- Discover Ethiopian cultural products.
- Explore products from different sellers.
- Support local sellers and craftsmanship.
- Find products that celebrate Ethiopian heritage.

Keep the content concise and informative.

### 4.6 Seller Invitation Section

Create a section encouraging sellers to join the marketplace.

Suggested headline:

**"Bring Your Products to the Marketplace"**

Suggested description:

"Join the Ethiopian Cultural Marketplace and introduce your products to customers looking to discover Ethiopian culture."

Provide a Seller Registration button linking to T-21 (Seller Registration Interface; `/register/seller`).

### 4.7 Footer

Create a reusable public footer containing:

- Marketplace name and description.
- Home.
- Browse Products.
- Categories.
- Login.
- Customer Registration.
- Seller Registration.
- Contact information when available.
- Privacy Policy when available.
- Terms and Conditions when available.

All public navigation links must work without authentication.

Do not invent contact information or unapproved legal content.

## 5. Public Marketplace Navigation

| Page or Feature | Suggested Route | Authentication |
|---|---|---|
| Landing Page | `/` | Not required |
| Browse Products | `/products` | Not required |
| Product Details | `/products/:productId` | Not required |
| Categories | `/categories` | Not required |
| Category Products | `/categories/:categoryId` | Not required |
| Product Search | `/search` | Not required |
| Shopping Cart | `/cart` | Customer login required |
| Checkout | `/checkout` | Customer login required |
| Customer Registration | `/register/customer` | Not required |
| Seller Registration | `/register/seller` | Not required |
| Login | `/login` | Not required |
| Privileged Login | `/admin/login` | Not required |

Actual routes must follow the project's frontend routing conventions.

## 6. Product Search

Provide a search interface that allows visitors to search marketplace products.

Requirements:

- Accept product keywords.
- Submit searches without login.
- Navigate to public search results.
- Support mobile-friendly search.
- Handle empty search input.
- Display appropriate search results when the product catalog feature is available.

## 7. Add-to-Cart Authentication Behavior

When a visitor selects Add to Cart:

1. Check whether the visitor has an authenticated Customer session.
2. If authenticated as a Customer, submit the cart operation to the backend.
3. If unauthenticated, redirect to login or display an authentication prompt.
4. After successful login, return the visitor to the product or continue the intended action when supported.
5. If authenticated with a non-Customer role, do not grant Customer cart permissions.

The backend must independently enforce these restrictions.

## 8. Frontend Structure

Use the T-06 frontend project foundation.

Suggested structure:

```text
frontend/
└── src/
    ├── features/
    │   └── public/
    │       ├── components/
    │       │   ├── PublicHeader.jsx
    │       │   ├── PublicFooter.jsx
    │       │   ├── HeroSection.jsx
    │       │   ├── FeaturedCategories.jsx
    │       │   ├── FeaturedProducts.jsx
    │       │   ├── MarketplaceIntroduction.jsx
    │       │   └── SellerInvitation.jsx
    │       ├── pages/
    │       │   └── LandingPage.jsx
    │       ├── services/
    │       │   └── publicService.js
    │       └── hooks/
    │           ├── useFeaturedCategories.js
    │           └── useFeaturedProducts.js
    ├── layouts/
    │   └── PublicLayout.jsx
    └── routes/
        └── publicRoutes.jsx
```

Adjust the structure as necessary to follow T-06 conventions.

## 9. API Integration

Use the centralized Axios client and TanStack Query configuration from T-06.

Potential API data:

- Public product categories.
- Public product listings.
- Featured products, if supported.
- Public seller information, if available.

Requirements:

- Retrieve marketplace data from backend APIs.
- Use only publicly accessible endpoints for anonymous visitors.
- Handle loading, success, empty, and error states.
- Cache suitable public data using TanStack Query.
- Do not hardcode database records.
- Follow actual backend endpoint definitions.

The frontend must not assume that an API supports featured products or featured categories unless that functionality exists.

## 10. UI and Responsive Design

The landing page must:

- Use Tailwind CSS.
- Support mobile, tablet, and desktop.
- Use consistent spacing and typography.
- Include responsive navigation.
- Use appropriate product and category images.
- Provide visible hover and focus states.
- Support keyboard navigation.
- Use descriptive image alternative text.
- Avoid horizontal overflow.
- Maintain a clear Ethiopian cultural identity and modern marketplace appearance.

## 11. Performance and Accessibility

### Performance

- Optimize product and category images.
- Lazy-load images outside the initial viewport.
- Avoid unnecessary API requests.
- Use TanStack Query caching.
- Load only the data required for the landing page.

### Accessibility

- Use semantic HTML.
- Provide accessible navigation labels.
- Provide alternative text for meaningful images.
- Maintain sufficient text contrast.
- Support keyboard navigation.
- Make interactive elements usable on touch devices.

## 12. Security Requirements

- Public product browsing must not require authentication.
- Only approved public marketplace data may be displayed.
- Private customer and seller information must not be exposed.
- Add-to-cart and checkout operations must require Customer authentication.
- Backend authorization must protect all account-dependent actions.
- Do not trust frontend-only authentication checks.
- Do not expose backend credentials or secrets.

## 13. Deliverables

- [ ] Public landing page.
- [ ] Responsive public header.
- [ ] Responsive navigation menu.
- [ ] Hero section.
- [ ] Featured categories section.
- [ ] Featured products section when supported.
- [ ] Marketplace introduction section.
- [ ] Seller invitation section.
- [ ] Responsive public footer.
- [ ] Public product search interface.
- [ ] Public category navigation.
- [ ] Product detail navigation.
- [ ] Add-to-cart authentication handling.
- [ ] Public API integration.
- [ ] Loading, empty, and error states.
- [ ] Responsive layouts.
- [ ] Accessibility improvements.
- [ ] Landing page route configuration.
- [ ] Frontend documentation.

## 14. Acceptance Criteria

T-29 is complete when:

- [ ] Visitors can access the landing page without login.
- [ ] Visitors can browse products without login.
- [ ] Visitors can view product details without login.
- [ ] Visitors can search products without login.
- [ ] Visitors can browse categories without login.
- [ ] Visitors can view public product prices and availability.
- [ ] Featured categories are retrieved from available backend data.
- [ ] Featured products display only approved public products.
- [ ] Add-to-cart requires an authenticated Customer.
- [ ] Unauthenticated visitors are redirected to login or shown an authentication prompt when adding to cart.
- [ ] Non-Customer roles cannot use Customer cart operations.
- [ ] Checkout requires an authenticated Customer.
- [ ] Customer registration and login links work.
- [ ] Seller registration links work.
- [ ] The page is responsive.
- [ ] Loading, empty, and error states work.
- [ ] The backend independently enforces protected operations.

## 15. Dependencies

### Primary Dependency

- T-06 — Frontend Project Foundation.

### Related Tasks

- T-15 — Public and Authentication Pages.
- T-30 — Public Product Catalog (search, filters, pagination).
- T-31 — Product Detail Page.
- T-43 — Shopping Cart Page.
- T-44 — Checkout Process.
- T-26 — Public Product Search (backend search/list).
- T-27 — Product Detail API.
- T-23 — Category Management (backend).

These tasks can be integrated as their respective functionality becomes available.

## 16. Out of Scope

- Customer registration and login implementation.
- Seller registration and login implementation.
- Backend authentication.
- Backend authorization.
- Complete product catalog implementation.
- Complete product details implementation.
- Shopping cart business logic.
- Checkout and payment processing.
- Order management.
- Seller dashboard.
- Admin dashboard.
- Super Admin dashboard.
- Owner governance dashboard.

These belong to their respective tasks.

## 17. Completion Status

**Current Status:** Planned — Design Proposal  
**Implementation Status:** Not Started  
**Priority:** High  
**Approval:** Pending Review and Approval.

T-29 establishes the public landing page and public product discovery experience for the Ethiopian Cultural Marketplace. Product browsing and product details must remain available without authentication, while customer account-dependent actions such as adding to cart and checkout require Customer registration or login.