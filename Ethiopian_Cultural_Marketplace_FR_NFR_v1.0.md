# Ethiopian Cultural Marketplace
# Functional Requirements (FR) and Non-Functional Requirements (NFR)

**Document Version:** 1.1 – Draft  
**Project:** Ethiopian Cultural Marketplace  
**Status:** Initial requirements draft – pending review and approval

---

# Part 1: Functional Requirements (FR)

## 1. Introduction

This document defines the functional requirements of the Ethiopian Cultural Marketplace. It describes the features and operations the system must provide to customers, sellers, administrators, super administrators, and the marketplace owner.

The system is a responsive, multi-vendor web marketplace for discovering and purchasing Ethiopian cultural products.

## 2. User Roles

The system will support the following user roles:

1. **Customer:** Browses products, places orders, and manages their account.
2. **Individual Seller:** Registers as a seller and manages their own products and orders.
3. **Business Seller:** Registers as a business seller and manages its products and orders.
4. **Administrator (Admin):** Manages marketplace users, sellers, products, categories, orders, and reviews according to assigned permissions.
5. **Super Administrator (Super Admin):** Oversees marketplace administration, manages administrator accounts, and controls authorized high-level platform operations.
6. **Marketplace Owner (Owner):** Holds the highest authority over the platform and manages Super Admin appointment, removal, suspension, and restoration.

**Owner Account Rule:** The marketplace shall have exactly one Owner account.

## 3. Functional Requirements

### FR-01: User Registration

- The system shall allow customers to create accounts.
- The system shall allow sellers to register.
- The system shall collect the required registration information.
- The system shall securely store user passwords.
- The system shall assign appropriate user roles.
- The system shall prevent public registration as Admin, Super Admin, or Owner.
- Administrative roles shall only be assigned through authorized administrative procedures.

### FR-02: User Login and Authentication

- The system shall allow registered users to log in.
- The system shall support login using the registered email address or phone number, according to the account setup.
- The system shall validate login credentials.
- The system shall allow users to log out.
- The system shall protect authenticated features from unauthorized access.
- The system shall enforce authentication for privileged administrative operations.

### FR-03: Account Verification

- The system shall support customer contact verification.
- The system shall support verification through the selected email or phone method.
- The system shall provide a verification process using a one-time verification code.
- The system shall support appropriate verification procedures for seller accounts.
- The system shall support secure verification for privileged account recovery.

### FR-04: Password Recovery

- The system shall allow users to request password recovery.
- The system shall support verification before allowing a password reset.
- The system shall allow users to create a new password after successful verification.
- The system shall support secure password recovery for Admin and Super Admin accounts.
- The system shall provide a secure recovery process for the Owner account.
- The system shall prevent unauthorized users from resetting another user's password.

### FR-05: Role-Based Access Control

- The system shall restrict features according to user roles.
- Customers shall access customer features.
- Sellers shall manage their own seller resources.
- Administrators shall access authorized administrative features.
- Super Admins shall access authorized high-level administrative features.
- The Owner shall have the highest platform administration authority.
- The system shall prevent unauthorized access to protected operations.
- The system shall enforce permissions on the backend, not only through frontend navigation or protected pages.

### FR-06: Product Browsing

- The system shall display available marketplace products.
- The system shall organize products by category.
- The system shall display product details.
- The system shall display product images, prices, and availability information.

### FR-07: Product Search and Filtering

- The system shall allow customers to search for products.
- The system shall allow customers to filter products by category.
- The system shall support filtering by price.
- The system shall allow customers to identify product availability.

### FR-08: Product Details

- The system shall display detailed information about each product.
- Product information shall include its name, description, price, images, seller, and availability.

### FR-09: Shopping Cart

- The system shall allow customers to add products to their shopping cart.
- The system shall allow customers to remove products.
- The system shall allow customers to update product quantities.
- The system shall calculate the cart subtotal.
- The system shall validate product stock before proceeding with an order.

### FR-10: Checkout

- The system shall allow authenticated customers to proceed to checkout.
- The system shall collect the required delivery information.
- The system shall validate the checkout information.
- The system shall support order creation after successful checkout validation.

### FR-11: Order Management

- The system shall create orders for customers.
- The system shall provide order confirmation information.
- Customers shall be able to view their order history.
- Customers shall be able to view order status.
- The system shall maintain order information.

### FR-12: Seller Registration and Profile Management

- The system shall allow sellers to register.
- The system shall allow sellers to manage their seller profiles.
- The system shall distinguish individual sellers from business sellers where required.
- The system shall support seller verification processes.

### FR-13: Product Management by Sellers

- Sellers shall be able to create product listings.
- Sellers shall be able to edit their own product information.
- Sellers shall be able to deactivate their own listings.
- Sellers shall be able to upload product images.
- Sellers shall be able to manage product prices.
- Sellers shall be able to manage available stock.
- Sellers shall not be allowed to manage another seller's products.

### FR-14: Seller Order Management

- Sellers shall be able to view orders containing their products.
- Sellers shall be able to manage their order fulfillment information.
- Sellers shall be able to update order fulfillment status according to permitted transitions.

### FR-15: Customer Reviews and Ratings

- Customers shall be able to review purchased products.
- Customers shall be able to submit product ratings.
- The system shall store submitted reviews and ratings.
- Administrators shall be able to moderate reviews.
- Super Admins shall be able to oversee review moderation according to their permissions.

### FR-16: Administrator Management

Administrators shall be able to:

- Manage customer accounts.
- Manage seller accounts.
- Manage product listings.
- Manage product categories.
- Manage orders.
- Manage reviews.
- Access marketplace administration functions.
- Perform administrative operations according to permissions assigned by the Super Admin.

### FR-17: Category Management

- Administrators shall be able to create product categories.
- Administrators shall be able to update categories.
- Administrators shall be able to manage the categories available for product listings.
- Super Admins shall be able to oversee category administration.

### FR-18: Payment Processing

- The system shall support the agreed payment process.
- The system shall integrate with a selected payment provider when that provider is determined.
- The system shall maintain payment-related information associated with orders.

**Payment provider and exact payment workflows: To Be Confirmed.**

### FR-19: Delivery Management

- The system shall collect delivery information during checkout.
- The system shall support the agreed delivery coordination process.
- The system shall maintain delivery-related information associated with orders.

**Exact delivery provider and workflow: To Be Confirmed.**

### FR-20: Super Administrator Management

- The system shall allow the Owner to appoint a Super Admin.
- The system shall allow the Owner to remove or dismiss a Super Admin.
- The system shall allow the Owner to suspend or restrict a Super Admin account.
- The system shall allow the Owner to restore a suspended or restricted Super Admin account.
- The system shall allow the Super Admin to manage administrator accounts.
- The system shall allow the Super Admin to assign and manage administrative permissions.
- The system shall allow authorized Super Admins to oversee marketplace administration.
- The system shall record Super Admin management activities.

### FR-21: Owner Management and Authority

- The system shall provide a dedicated Owner role.
- The marketplace shall have exactly one Owner account.
- The Owner shall have the highest administrative authority.
- The Owner shall be able to appoint a Super Admin.
- The Owner shall be able to remove, suspend, restrict, or restore a Super Admin.
- The Owner shall be able to review Super Admin activities.
- The Owner shall be able to manage Super Admin access and permissions.
- The Owner shall retain Owner-level access independently of the Super Admin account status.
- Administrators and Super Admins shall not be allowed to create, remove, replace, or modify the Owner account.
- The system shall provide a secure Owner account recovery procedure.

### FR-22: Privileged Account and Activity Management

- The system shall record important administrative actions.
- The system shall record Super Admin appointment and removal.
- The system shall record Super Admin suspension and restoration.
- The system shall record changes to administrative permissions.
- The system shall identify the account responsible for each recorded action.
- The Owner shall be able to review relevant Super Admin activities.
- Authorized users shall be able to review administrative activities according to their permissions.

---

# Part 2: Non-Functional Requirements (NFR)

## 1. Introduction

This section defines the quality attributes and technical constraints that the marketplace must satisfy.

### NFR-01: Security

- The system shall securely store user passwords.
- The system shall use authentication to protect restricted features.
- The system shall enforce role-based access control.
- The system shall protect seller resources from access by unauthorized sellers.
- The system shall protect administrative operations from unauthorized access.
- The system shall validate user input.
- Sensitive configuration values and credentials shall not be committed to source control.
- The system shall protect Owner and Super Admin accounts against unauthorized access.
- Privileged operations shall require appropriate authorization.

### NFR-02: Performance

- The system should provide responsive interactions when users browse products, search, and use marketplace features.
- Database queries and API operations should be designed to avoid unnecessary processing.
- Product images and other media should be handled efficiently.

**Specific response-time and throughput targets: To Be Confirmed.**

### NFR-03: Usability

- The system shall provide a simple and understandable user interface.
- Customers shall be able to navigate product categories and product details easily.
- Sellers shall be able to manage products and orders through an understandable interface.
- Administrators shall be able to access marketplace management functions clearly.
- Super Admins shall have a clear interface for managing administrative operations.
- The Owner shall have a clear interface for managing Super Admin accounts and privileged activities.

### NFR-04: Responsiveness

- The system shall support desktop screens.
- The system shall support tablet screens.
- The system shall support mobile screens.
- The interface shall adapt to different screen sizes.

### NFR-05: Browser Compatibility

- The system shall support the agreed modern desktop and mobile web browsers.

**Exact browser and version support: To Be Confirmed.**

### NFR-06: Reliability and Data Integrity

- The system shall maintain accurate user, product, cart, and order information.
- The system shall validate stock before accepting an order.
- The system shall not allow orders exceeding available stock.
- The system shall preserve the product price recorded at the time of purchase.
- The system shall enforce valid order status transitions.
- The system shall use database constraints and validation to protect data integrity.
- The system shall maintain consistent administrative role and permission information.
- The system shall prevent unauthorized changes to the Owner account.
- The system shall maintain accurate records of privileged account changes.

### NFR-07: Maintainability

- The backend shall use a feature-based architecture.
- The system shall organize functionality into maintainable modules.
- Common functionality shall be reusable where appropriate.
- Configuration shall be managed centrally.
- Development documentation shall be maintained.
- Authentication, authorization, and administrative permission logic shall be organized for maintainability.

### NFR-08: Scalability

- The system architecture should support future growth in customers, sellers, products, and orders.
- The database and application architecture should allow future expansion.
- The system should support adding further marketplace features without requiring a complete redesign.
- The role and permission structure should support future administrative growth without compromising Owner authority.

**Expected user and transaction growth targets: To Be Confirmed.**

### NFR-09: Availability and Backup

- The deployed system should be accessible to users according to the agreed service availability expectations.
- Database backup and recovery procedures shall be considered.
- Hosting and deployment arrangements shall support the agreed operational requirements.
- Owner-level access and recovery procedures should be designed to reduce the risk of permanently losing control of the platform.

**Availability target, backup frequency, and recovery targets: To Be Confirmed.**

### NFR-10: Privacy

- The system shall protect customer and seller account information.
- Users shall only access information they are authorized to view.
- Sensitive information shall not be exposed through unauthorized API responses.
- Administrative activity records shall only be accessible to authorized users.
- Privileged account recovery information shall be protected.

**Detailed privacy, data retention, and legal requirements: To Be Confirmed.**

### NFR-11: Localization and Currency

- The initial system language shall be English.
- The system shall use Ethiopian Birr (ETB) as the default display currency.
- The architecture should allow future support for Amharic.

### NFR-12: Deployment and Environment Configuration

- The system shall support development, staging, and production environments.
- Each environment shall use appropriate configuration and database credentials.
- Production secrets shall be provided through environment variables or an appropriate secrets-management solution.

### NFR-13: Testing

- The system shall include tests for critical functionality.
- Authentication and authorization shall be tested.
- Product management and ownership restrictions shall be tested.
- Cart, checkout, and order workflows shall be tested.
- Critical workflows shall pass before deployment.
- Owner and Super Admin permissions shall be tested.
- Unauthorized administrative role changes shall be tested.
- Privileged account recovery procedures shall be tested.

### NFR-14: Privileged Account Security

- The Owner account shall receive strong security protection.
- Owner-level operations shall require additional authentication where appropriate.
- Super Admin appointment, removal, suspension, and restoration shall be recorded in audit logs.
- Password recovery shall use secure identity verification.
- Privileged account changes shall be traceable to the person who performed them.
- The system shall prevent unauthorized users from acquiring Owner or Super Admin privileges.
- The Owner account shall not be recoverable or replaceable through ordinary Admin or Super Admin operations.

---

# Part 3: Business Rules and Constraints

The following rules are derived from the Project Scope and agreed administrative requirements. They should guide implementation and database design.

1. Customers must be authenticated before placing orders.
2. Only authorized sellers may create product listings.
3. Sellers may manage only their own products.
4. Product prices must be greater than zero.
5. Product stock must not be negative.
6. Customers must not order more than the available stock.
7. Product categories shall be managed by authorized administrators.
8. Administrative functions shall be restricted to authorized administrators.
9. The system shall preserve the purchase-time product price in order records.
10. Order status changes shall follow valid transitions.
11. The initial marketplace shall target Ethiopia.
12. ETB shall be the default display currency.
13. The initial application shall be a responsive web application.
14. The marketplace shall have exactly one Owner account.
15. The Owner shall have the highest platform authority.
16. Only the Owner shall be able to appoint or remove a Super Admin.
17. Only the Owner shall be able to suspend or restore a Super Admin.
18. Super Admins shall not be allowed to modify, remove, or replace the Owner account.
19. Super Admins shall manage administrators according to their assigned authority.
20. Privileged account-management actions shall be recorded in audit logs.
21. Owner account recovery shall require a secure verification process.
22. Owner-level authority shall remain independent of Super Admin account status.

---

# Part 4: Requirements Requiring Confirmation

The current information is sufficient for an initial requirements draft, but the following decisions must be clarified before final database design.

| ID | Question | Why it matters |
|---|---|---|
| Q-01 | Can one customer order contain products from multiple sellers? | Determines order and seller-order relationships. |
| Q-02 | Should each seller receive a separate sub-order from a customer's order? | Determines seller order management. |
| Q-03 | Can customers save multiple delivery addresses? | Determines customer address structure. |
| Q-04 | What should happen if stock becomes unavailable during checkout? | Determines stock validation and order processing. |
| Q-05 | Which payment methods and payment provider will be supported? | Determines payment data and workflows. |
| Q-06 | Who coordinates delivery: the platform, seller, or a delivery partner? | Determines delivery management. |
| Q-07 | Can customers cancel orders, and under what conditions? | Determines cancellation rules and order states. |
| Q-08 | Can customers review only products they have purchased? | Determines review eligibility. |
| Q-09 | Can a seller account be both an individual and a business, or must these be separate account types? | Determines seller account design. |
| Q-10 | What are the expected performance, availability, backup, and recovery targets? | Determines measurable NFR acceptance criteria. |
| Q-11 | How should the Owner account be initially created and securely verified? | Determines initial Owner setup and security. |
| Q-12 | What secure procedure should be used if the Owner permanently loses access to their account? | Determines Owner recovery and succession procedures. |
| Q-13 | Should the Owner be notified whenever a Super Admin is appointed, suspended, removed, or restored? | Determines administrative notification requirements. |
| Q-14 | Should Super Admins be allowed to manage all Admin permissions, or only permissions assigned by the Owner? | Determines the administrative permission hierarchy. |

---

# Part 5: Document Status

This is an updated draft based on the Client Discovery and Project Scope documents, including the agreed single-Owner requirement.

- Requirements already described in the project documents are included.
- Customer, seller, and marketplace administration requirements are documented.
- Owner and Super Admin responsibilities are included.
- Technical quality expectations are documented where supported by the project scope.
- Unspecified requirements and measurable targets are marked for confirmation.
- No final database schema or implementation decisions are made by this document.

**Next step:** Review and approve the FR and NFR, resolve the important open questions, and then proceed to database design.