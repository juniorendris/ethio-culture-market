# T-07 — Frontend Foundation

**Milestone:** 1 — Project Foundation and Authentication  
**Status:** Planned — Design Proposal  
**Task ID:** T-07

## 1. Objective

Set up the frontend application structure and establish the shared tools and conventions that future frontend tasks will use.

The frontend must be responsive, maintainable, and ready to connect to the backend API.

## 2. Proposed Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend user interface |
| Vite | Development server and build tool |
| Tailwind CSS | Styling and responsive design |
| TanStack Query | Server-state management, caching, and API request lifecycle |
| Axios | HTTP communication with the backend |
| React Hooks | Component state and reusable application logic |
| React Router | Frontend page navigation |

**Styling decision:** Use Tailwind CSS utility classes instead of writing traditional CSS for individual components.

## 3. Project Structure

Proposed frontend structure:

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
│   │   └── admin/
│   ├── hooks/
│   ├── layouts/
│   ├── pages/
│   ├── routes/
│   ├── services/
│   │   ├── api/
│   │   └── queries/
│   ├── providers/
│   ├── utils/
│   ├── App.jsx
│   └── main.jsx
├── .env
├── .env.example
├── .gitignore
├── index.html
├── package.json
└── README.md
```

## 4. Responsibilities

### 4.1 Components

Create reusable interface components, such as buttons, inputs, loading indicators, navigation bars, and page layouts.

### 4.2 Features

Organize frontend functionality by business feature. Authentication, customer, seller, and administrator functionality should remain separated.

### 4.3 Hooks

Create a shared location for reusable React Hooks.

Examples:
- Authentication hooks.
- User-related hooks.
- Reusable UI state hooks.
- Feature-specific hooks.

Hooks should keep reusable logic separate from presentation components.

### 4.4 Axios API Client

Create a centralized Axios instance.

Responsibilities:
- Read the backend API URL from environment configuration.
- Set common request headers.
- Handle authentication headers when required.
- Handle common HTTP errors.
- Keep API requests out of individual presentation components.

### 4.5 TanStack Query

Configure a shared Query Client.

Responsibilities:
- Fetch and cache backend data.
- Manage loading and error states.
- Refetch data when appropriate.
- Invalidate or update cached data after successful mutations.

TanStack Query will manage server data, while React Hooks such as `useState` and `useEffect` will handle appropriate local component behavior.

### 4.6 Routing

Set up React Router for frontend navigation.

Organize routes so customer, seller, and administrator pages can be added as their respective tasks are completed.

Authentication and role-based route protection will be integrated in the authentication-related frontend tasks.

### 4.7 Tailwind CSS

Configure Tailwind CSS for the application.

Responsibilities:
- Responsive layouts.
- Consistent spacing and typography.
- Reusable styling conventions.
- Mobile, tablet, and desktop support.

Avoid relying on traditional standalone CSS files for component styling.

## 5. Environment Configuration

Create `.env` and `.env.example`.

Example:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

The actual environment file must not be committed if it contains environment-specific values.

## 6. Deliverables

- [ ] React and Vite frontend project.
- [ ] Tailwind CSS configuration.
- [ ] TanStack Query configuration.
- [ ] Centralized Axios client.
- [ ] Shared React Hooks directory.
- [ ] React Router setup.
- [ ] Feature-based frontend structure.
- [ ] Shared providers.
- [ ] Environment configuration.
- [ ] Frontend README documentation.

## 7. Acceptance Criteria

T-07 is complete when:

- [ ] The frontend starts successfully.
- [ ] Tailwind CSS works.
- [ ] TanStack Query is configured.
- [ ] Axios can communicate with the backend API.
- [ ] React Hooks can be organized and reused.
- [ ] React Router navigation works.
- [ ] The proposed folder structure exists.
- [ ] The application displays a basic responsive page.
- [ ] Environment variables are configured correctly.

## 8. Dependencies

- T-01 — Project Backend Foundation.
- T-02 — Customer Registration.
- T-03 — User Login.
- T-04 — Account Verification.
- T-05 — Password Recovery.
- T-06 — Role-Based Access Control.

## 9. Out of Scope

- Customer registration and login UI implementation.
- Seller dashboard implementation.
- Administrator dashboard implementation.
- Product catalog pages.
- Cart and checkout pages.
- Full visual design system.

These belong to their respective frontend tasks.

## 10. Completion Status

**Current status:** Planned — Design Proposal.

No frontend code has been implemented as part of this task document.