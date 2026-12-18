# 02 — PROJECT SCOPE

**Project Name:** Ethiopian Cultural Marketplace  
**Document:** Project Scope  
**Version:** 1.0  
**Status:** Draft  
**Prepared By:** Development Team

---

## 1. Project Overview

The Ethiopian Cultural Marketplace is a multi-vendor e-commerce platform designed to connect customers with sellers of Ethiopian cultural products.

The platform will allow sellers to list and manage their products while customers can browse, search, purchase, and review products through a single online marketplace.

The first release will focus on providing the essential marketplace functionality through a responsive web application.

## 2. Project Objectives

The primary objectives are:

1. Create a centralized online marketplace for Ethiopian cultural products.
2. Allow multiple sellers to register and sell their products.
3. Allow customers to discover and purchase products online.
4. Provide sellers with tools to manage products, inventory, and orders.
5. Provide administrators with tools to manage users, sellers, products, and marketplace activities.
6. Provide a simple, secure, and responsive shopping experience.

## 3. Target Users

The platform will support the following user roles:

### 3.1 Customers
- Browse available products.
- Search and filter products.
- View product details and images.
- Add products to a shopping cart.
- Place orders.
- View order history.
- Manage their profiles.
- Submit product reviews.

### 3.2 Sellers
- Register as sellers.
- Manage seller profiles.
- Create and manage product listings.
- Upload product images.
- Manage product prices and stock.
- View incoming orders.
- Update order fulfillment status.

### 3.3 Administrators
- Manage customer accounts.
- Review and manage seller accounts.
- Manage product categories.
- Monitor product listings.
- View and manage orders.
- Moderate product reviews.
- Monitor marketplace activities.

## 4. In-Scope Features

The following functionality is included in the initial release (MVP).

### 4.1 Authentication and Authorization
- Customer registration and login.
- Seller registration and login.
- Secure password handling.
- Role-based access control.
- Logout functionality.
- Protected application routes.

### 4.2 Product Catalog
- Product listing.
- Product details.
- Product categories.
- Product image display.
- Product search.
- Category filtering.
- Price filtering.
- Product availability display.

### 4.3 Shopping Cart
- Add products to cart.
- Remove products from cart.
- Update product quantities.
- Calculate subtotal.
- Validate product availability before checkout.

### 4.4 Checkout and Orders
- Customer checkout.
- Customer delivery information.
- Order creation.
- Order confirmation.
- Order history.
- Order status tracking.

### 4.5 Seller Management
- Seller profile management.
- Product creation.
- Product editing.
- Product deletion or deactivation.
- Inventory management.
- Seller order management.

### 4.6 Administration
- Admin dashboard.
- User management.
- Seller management.
- Product management.
- Category management.
- Order monitoring.
- Review moderation.

### 4.7 Reviews and Ratings
- Customers can review purchased products.
- Customers can submit ratings.
- Administrators can moderate inappropriate reviews.

## 5. Out-of-Scope Features

The following features will not be included in the initial release:

- Native Android application.
- Native iOS application.
- AI-powered product recommendations.
- Advanced personalization.
- International marketplace expansion.
- Multi-currency support.
- Automated warehouse management.
- Advanced seller analytics.
- Loyalty and reward programs.
- Live shopping.
- Real-time delivery vehicle tracking.

These features may be considered in future releases.

## 6. Supported Platforms

The initial release will support:

- Desktop web browsers.
- Tablet browsers.
- Mobile web browsers.

The application must use a responsive interface.

## 7. Business Rules and Constraints

1. A user must authenticate before placing an order.
2. Only authorized sellers can create product listings.
3. Sellers can manage only their own products.
4. Product prices must be greater than zero.
5. Product stock cannot be negative.
6. Customers cannot order quantities greater than available stock.
7. Product categories must be managed by administrators.
8. Only administrators can access administrative functions.
9. Order records must preserve the product price at the time of purchase.
10. Order status changes must follow defined business rules.

## 8. Initial Assumptions

The following assumptions will guide initial planning:

- The marketplace initially targets customers in Ethiopia.
- Ethiopian Birr (ETB) will be the default display currency.
- The platform will operate as a multi-vendor marketplace.
- Each seller will manage their own inventory.
- The first release will be a web application.
- Product delivery will initially be coordinated through the marketplace and its sellers.
- Payment provider selection will be finalized before payment integration.
- The platform will initially support English, with Amharic localization considered in a future release.

These assumptions must be confirmed before implementation.

## 9. External Dependencies

The project may depend on:

- Payment gateway provider.
- Image and file storage provider.
- Email delivery service.
- Hosting and deployment provider.
- Domain name and DNS provider.
- Delivery or logistics partners.

Specific providers will be selected during technical planning.

## 10. Project Deliverables

The expected deliverables are:

1. Responsive customer-facing marketplace.
2. Customer authentication and account management.
3. Seller dashboard.
4. Product catalog and search.
5. Shopping cart and checkout.
6. Order management.
7. Administrative dashboard.
8. Backend API.
9. Database implementation.
10. Automated tests.
11. Deployment configuration.
12. Technical documentation.

## 11. Scope Acceptance Criteria

The initial project scope is considered satisfied when:

- Customers can register and authenticate.
- Sellers can manage their own product listings.
- Customers can browse and search products.
- Customers can add products to their cart.
- Customers can place orders using the agreed checkout process.
- Sellers can manage incoming orders.
- Administrators can manage marketplace activities.
- Access restrictions are enforced.
- Critical application workflows pass testing.
- The application can be deployed to the agreed production environment.

## 12. Future Scope Review

Features excluded from the MVP will be evaluated after the first release based on:

- Customer feedback.
- Seller feedback.
- Business priorities.
- Technical feasibility.
- Operational requirements.

