# Frontend Project Foundation — T-06

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation and Architecture  
**Task ID:** T-06  
**Task Name:** Frontend Project Foundation  
**Version:** 1.0  
**Status:** Architecture Clarification — Implementation Pending Approval  
**Priority:** High  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Objective

Set up the frontend application structure and establish the shared tools, configurations, and development conventions that future frontend tasks will use.

The frontend must be responsive, maintainable, scalable, and ready to communicate with the backend API.

This task establishes the frontend foundation only. It does not implement the complete customer, seller, or administrative features.

## 2. Proposed Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend user interface |
| Vite | Development server and build tool |
| Tailwind CSS | Utility-first styling and responsive design |
| TanStack Query | Server-state management, caching, and API request lifecycle |
| Axios | HTTP communication with the backend |
| React Hooks | Component state and reusable application logic |
| React Router | Frontend page navigation |

### 2.1 Technology Responsibilities

- React will provide the component-based user interface.
- Vite will provide the frontend development environment and production build process.
- Tailwind CSS will provide responsive styling through utility classes.
- TanStack Query will manage data retrieved from the backend.
- Axios will provide a centralized HTTP client.
- React Hooks will manage local component state and reusable logic.
- React Router will manage frontend navigation.

**Styling decision:** Use Tailwind CSS utility classes as the primary styling approach instead of writing traditional CSS for individual components. Small global CSS files may be used when necessary for application-wide styles, font loading, or Tailwind integration.

Use compatible, stable package versions and document the selected versions in `package.json`.

## 3. Project Structure

Create the following proposed frontend structure:

```text
frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── common/
│   │   ├── layout/
│   │   └── ui/
│   ├── features/
│   │   ├── auth/
│   │   ├── customer/
│   │   ├── seller/
│   │   ├── admin/
│   │   ├── super-admin/
│   │   └── owner/
│   ├── libs/
│   │   ├── axios.js
│   │   └── queryClient.js
│   ├── api/
│   ├── hooks/
│   ├── layouts/
│   ├── pages/
│   ├── routes/
│   ├── providers/
│   ├── utils/
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── .env
├── .env.example
├── .gitignore
├── index.html
├── package.json
└── README.md
```

The structure is a starting convention. Additional files and folders may be introduced as individual frontend features are implemented.

### 3.2 Shared Architecture Clarification

T-06 uses three clearly separated shared directories:

```text
src/
├── libs/
│   ├── axios.js
│   └── queryClient.js
├── api/
└── hooks/
```

**Responsibilities**

- `src/libs/` contains shared external-library configurations and instances.
  Configure Axios and TanStack Query once in this directory.
- `src/api/` contains feature-organized backend communication functions.
  API functions must reuse the shared Axios instance from `src/libs/axios.js`.
- `src/hooks/` contains reusable React Hooks. Server-state hooks must use the
  shared TanStack Query client and call feature API functions. Local UI hooks
  must be created only when they provide clear reuse.

The required call flow is:

```text
React Page or Component
        ↓
React Hook
        ↓
API Function
        ↓
Axios Instance
        ↓
Backend API
```

Presentation components must not contain direct HTTP request logic. Feature
components and business logic remain inside `src/features/` where appropriate.
Do not create duplicate Axios clients or duplicate TanStack Query clients.

This clarification supplements T-06; it does not authorize implementation.
Implementation begins only after explicit approval.

### 3.1 Directory Responsibilities

| Directory | Responsibility |
|---|---|
| `assets/` | Images, fonts, icons, and static frontend assets |
| `components/common/` | Reusable application-wide components |
| `components/layout/` | Shared navigation and layout components |
| `components/ui/` | Reusable interface elements |
| `features/` | Feature-specific components and logic |
| `libs/` | Shared external-library instances and configuration |
| `api/` | Feature-organized backend API communication functions |
| `hooks/` | Shared reusable React Hooks |
| `layouts/` | Page layout components |
| `pages/` | Route-level page components |
| `routes/` | Route definitions and route configuration |
| `providers/` | Application-wide React providers |
| `utils/` | Shared helper functions |

Feature-specific logic should remain within its feature directory whenever possible.

## 4. Responsibilities

### 4.1 Reusable Components

Create a foundation for reusable interface components, such as:

- Buttons.
- Input fields.
- Form controls.
- Loading indicators.
- Error messages.
- Navigation bars.
- Page containers.
- Responsive layouts.

Components should be reusable and should avoid unnecessary duplication.

### 4.2 Feature-Based Organization

Organize application functionality by business feature.

The initial feature directories must support:

- Authentication.
- Customer.
- Seller.
- Admin.
- Super Admin.
- Owner.

Each feature may contain its own components, hooks, API-facing helpers, and page-related logic as development progresses.

Feature separation must not be treated as a security boundary. Backend authorization remains responsible for enforcing permissions.

### 4.3 Shared React Hooks

Create a shared location for reusable React Hooks.

Examples include:

- Authentication-related hooks.
- User-related hooks.
- Reusable UI state hooks.
- Form-related hooks.
- Feature-specific hooks when shared reuse is appropriate.

Hooks should separate reusable application logic from presentation components.

Do not create unnecessary custom hooks for logic that is simpler and clearer inside a component.

### 4.4 Axios API Client

Create a centralized Axios instance.

Required file:

`src/libs/axios.js`

Responsibilities:

- Read the backend API URL from environment configuration.
- Configure the base URL.
- Set common request headers.
- Handle authentication headers when required by the selected authentication strategy.
- Handle common HTTP errors.
- Provide consistent API request behavior.
- Avoid duplicating Axios configuration across features.

API requests should be implemented through service functions rather than being scattered throughout presentation components.

The API client must not expose sensitive backend credentials or secrets.

### 4.5 TanStack Query

Configure a shared TanStack Query `QueryClient`.

The shared configuration belongs in `src/libs/queryClient.js`. The provider
belongs in `src/providers/QueryProvider.jsx` and consumes that shared client.

Responsibilities:

- Fetch and cache backend data.
- Manage loading and error states.
- Refetch data when appropriate.
- Invalidate or update cached data after successful mutations.
- Provide consistent query behavior across features.

TanStack Query will manage server state.

React Hooks such as `useState`, `useReducer`, and `useEffect` will handle appropriate local component behavior.

Avoid using TanStack Query as a replacement for local component state.

### 4.6 React Router

Set up React Router for frontend navigation.

Responsibilities:

- Configure the main application routes.
- Support public and authenticated page structures.
- Provide a foundation for customer, seller, and administrative pages.
- Support separate layouts where required.
- Provide a not-found page.
- Allow authentication and role-based navigation controls to be integrated in subsequent tasks.

Authentication and role-based frontend route guards will be implemented in the relevant frontend authentication tasks.

**Security requirement:** Frontend route guards only control navigation and visibility. They must never be treated as the actual authorization mechanism. The backend must independently verify every protected request.

### 4.7 Tailwind CSS

Configure Tailwind CSS for the application using the setup appropriate to the selected Tailwind version.

Responsibilities:

- Responsive layouts.
- Consistent spacing and typography.
- Reusable styling conventions.
- Mobile, tablet, and desktop support.
- Consistent component styling.

Use Tailwind utility classes as the primary styling method.

Global CSS should be limited to application-wide requirements that are not appropriately handled through utility classes.

### 4.8 Shared Providers

Create a shared provider structure for application-wide configuration.

At minimum, provide:

- TanStack Query provider.
- Any required application-wide context providers.

The main application entry point should initialize the required providers consistently.

Avoid duplicating provider configuration across individual pages.

### 4.9 API Error and Loading Conventions

Establish shared conventions for:

- Loading indicators.
- API error messages.
- Empty data states.
- Failed network requests.
- Unauthorized responses.
- Forbidden responses.

The frontend should handle common API errors consistently.

For example:

- `400` — Invalid request.
- `401` — Authentication required or session invalid.
- `403` — Access denied.
- `404` — Resource not found.
- `500` — Unexpected server error.

The frontend must not display sensitive internal server details to users.

## 5. Environment Configuration

Create `.env` and `.env.example`.

Example:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Requirements:

- The API base URL must be configurable for different environments.
- `.env.example` must document the required frontend environment variables.
- Environment-specific `.env` files must not be committed when they contain private or environment-specific configuration.
- `.gitignore` must exclude applicable local environment files.
- Only values intended for browser access may use the `VITE_` prefix.

**Security requirement:** Vite exposes `VITE_` environment variables to the browser bundle. Never store database credentials, JWT signing secrets, payment provider secrets, private API keys, or other confidential backend values in frontend environment variables.

## 6. Application Entry Point

Configure `main.jsx` to initialize:

- React.
- The root application component.
- React Router.
- Shared application providers.
- Global styling.

The application should load successfully without requiring completed authentication or marketplace feature implementations.

## 7. Deliverables

- [ ] React and Vite frontend project.
- [ ] Tailwind CSS configuration.
- [ ] TanStack Query configuration.
- [ ] Centralized Axios client.
- [ ] Shared React Hooks directory.
- [ ] React Router setup.
- [ ] Feature-based frontend structure.
- [ ] Directories for all five user roles.
- [ ] Shared application providers.
- [ ] Environment configuration.
- [ ] Shared API loading and error conventions.
- [ ] Basic responsive application page.
- [ ] Frontend README documentation.

## 8. Acceptance Criteria

T-06 is complete when:

- [ ] The frontend project installs successfully.
- [ ] The development server starts successfully.
- [ ] The production build completes successfully.
- [ ] Tailwind CSS works correctly.
- [ ] TanStack Query is configured and available through the shared provider.
- [ ] Axios is configured with the environment-based API URL.
- [ ] Axios can successfully communicate with the backend API when the backend is available.
- [ ] React Hooks can be organized and reused.
- [ ] React Router navigation works.
- [ ] The proposed folder structure exists.
- [ ] Feature directories support all five project roles.
- [ ] Shared providers are configured.
- [ ] Environment variables are configured correctly.
- [ ] Sensitive backend credentials are not exposed in frontend code.
- [ ] The application displays a basic responsive page on mobile, tablet, and desktop screen sizes.
- [ ] Frontend setup and development instructions are documented in the README.

## 9. Dependencies

### Primary Dependencies

- **T-01 — Project Backend Foundation:** Establishes the backend API structure and connection details needed for frontend integration.
- **T-04 — Shared API Infrastructure:** Defines the JSON response, validation, and HTTP status conventions used by the frontend API client.
- **T-05 — Environment and Deployment Configuration:** Defines environment-specific API origin and deployment configuration.

### Related Tasks

- T-08 — Customer Registration.
- T-10 — User Login.
- T-11 — Account Verification.
- T-12 — Password Recovery.
- T-13 — Role and Permission Enforcement.

These tasks provide related backend functionality and integration requirements. They do not all need to be completed before the frontend foundation can be created.

## 10. Out of Scope

The following are not implemented in T-06:

- Customer registration and login UI.
- Account verification UI.
- Password recovery UI.
- Seller dashboard implementation.
- Admin dashboard implementation.
- Super Admin dashboard implementation.
- Owner governance dashboard implementation.
- Product catalog pages.
- Product details pages.
- Shopping cart and checkout pages.
- Order management interfaces.
- Payment integration UI.
- Full visual design system.
- Complete authentication state management.
- Complete frontend role-based route protection.

These features belong to their respective frontend implementation tasks.

## 11. Implementation Notes

1. Keep the frontend independent of backend implementation details wherever possible.
2. Centralize API communication.
3. Keep server state and local UI state separate.
4. Use reusable components and feature-based organization.
5. Follow consistent naming conventions.
6. Use responsive design from the beginning.
7. Do not duplicate backend business rules in frontend code as a substitute for backend validation.
8. Do not treat hidden buttons or protected frontend routes as security controls.
9. Keep environment-specific configuration outside committed source files.
10. Document important package versions and setup instructions.

## 12. Completion Status

**Planning Status:** Architecture clarification documented; implementation approval remains pending.

**Priority:** High

**Implementation Status:** Not implemented.

**Testing Status:** Not run.

No frontend code has been implemented as part of this task document.

T-06 establishes the frontend foundation for the Ethiopian Cultural Marketplace
and must remain aligned with proposed SRS Version 1.4 and complementary
Project Scope Version 1.1, both pending final Owner approval, and Database
Design Document Version 1.4 (review draft).