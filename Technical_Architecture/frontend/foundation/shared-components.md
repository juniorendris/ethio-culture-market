# Shared Frontend Infrastructure — T-07

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation and Architecture  
**Task ID:** T-07  
**Task Name:** Shared Frontend Infrastructure  
**Version:** 1.0  
**Status:** Finalized Planning Specification — Ready for Implementation After T-06
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Purpose and Authority

T-07 builds the reusable frontend foundation that later public, authentication,
customer, seller, and administrative feature tasks consume. It owns shared
layouts, controls, loading and error states, API error normalization, and
accessible navigation primitives.

The source of truth is the
[Master Task List](../../../MASTER_TASK_LIST.md), this document, and T-06.
T-07 must not implement authentication, dashboards, catalogs, carts,
checkout, payment, or feature-specific business workflows.

## 2. Ownership and Scope

T-07 owns:

- Shared page and application layouts.
- Reusable buttons, inputs, form controls, labels, and form feedback.
- Loading, empty, not-found, network-error, and server-error states.
- Consistent normalization and display of T-04 JSON API errors.
- Shared navigation and responsive header/sidebar primitives.
- Accessible focus, keyboard, labeling, and status-feedback conventions.
- Shared hooks that only provide clear cross-feature UI or API utility reuse.
- Shared frontend unit and component tests.

T-07 does not own:

- Authentication state or login behavior.
- Route authorization decisions.
- Feature business rules or feature-specific API endpoints.
- Axios or TanStack Query instance creation, which belongs to T-06.
- Backend validation or authorization.
- Complete public, role-dashboard, or marketplace page implementations.

## 3. Dependencies

- T-06 must provide React, Vite, Tailwind CSS, React Router, the shared Axios
  instance in `src/libs/axios.js`, the shared QueryClient in
  `src/libs/queryClient.js`, providers, feature folders, and environment setup.
- T-04 defines the backend JSON success, validation, and error contracts.
- T-05 defines environment-specific frontend deployment configuration.
- T-08+ may consume T-07 components and layouts but must keep feature logic
  inside feature directories.

T-07 must not add a second Axios instance or second TanStack Query client.

## 4. Folder and Component Responsibilities

Place reusable implementation in:

```text
src/
├── components/
│   ├── common/
│   ├── layout/
│   └── ui/
├── layouts/
├── hooks/
├── api/
└── pages/
```

Use these responsibilities:

| Area | Responsibility |
|---|---|
| `components/common/` | Reusable application primitives used across features |
| `components/layout/` | Header, navigation, sidebar, container, and footer primitives |
| `components/ui/` | Buttons, inputs, dialogs, alerts, badges, and form controls |
| `layouts/` | Public and application-layout compositions |
| `hooks/` | Reusable UI or API hooks with clear cross-feature reuse |
| `api/` | Feature API functions only; not HTTP logic in components |
| `pages/` | Route-level compositions that assemble feature components |

Do not move feature-specific business components into shared folders merely
because a later feature may resemble them. Shared code must serve multiple
features or provide a stable application-level contract.

## 5. Shared Layouts

Provide reusable layout primitives, not role-specific dashboards:

- Root application layout.
- Public layout with header, main content, and footer regions.
- Application layout with navigation, main content, and optional sidebar.
- Responsive page container.
- Mobile and desktop navigation containers.
- Route-level not-found page shell.

Layout requirements:

- Use semantic HTML landmarks: header, nav, main, aside where appropriate,
  footer, and section.
- Mobile, tablet, and desktop layouts must not overflow horizontally.
- Navigation must remain usable at touch and keyboard sizes.
- Layout components must accept composition rather than hardcoding feature data.
- Layout code must not make authorization decisions.

## 6. Shared UI Controls

Build reusable controls with consistent props and accessible markup.

### 6.1 Button

Provide:

- Visual variants needed for primary, secondary, danger, and neutral actions.
- Normal, disabled, and loading states.
- A `type` default appropriate to the context.
- Disabled behavior while an action is loading.
- Visible keyboard focus.
- Text or an accessible label that describes the action.

Do not implement feature submission behavior in the shared button.

### 6.2 Form Input

Provide inputs for the common field patterns that later authentication and
customer forms need:

- Text
- Email
- Telephone
- Password
- Textarea
- Select
- Checkbox

Each input must support:

- Associated `<label>`.
- Field identifier and name.
- `aria-invalid` and an accessible error description.
- Disabled, read-only, and required states where appropriate.
- Stable controlled/uncontrolled behavior.
- A consistent field wrapper and help/error text.

Do not duplicate backend validation rules in shared controls. Controls format
and present validation feedback supplied by feature validation code.

## 7. Feedback States

Implement reusable state components:

- `LoadingState`
- `EmptyState`
- `ErrorState`
- `NetworkErrorState`
- `NotFoundState`

Requirements:

- Loading feedback must be perceivable and not trap keyboard focus.
- Status-only icons must include text or accessible labels.
- Empty states must explain the state and may provide an optional action.
- Error states must show a safe public message, never internal implementation
  details.
- Retry actions must be explicit and feature-owned.
- Loading, empty, and error states must not be duplicated per feature.

For asynchronous mutations, disable repeated submission while the action is
pending and surface success or failure with accessible status text.

## 8. API Error Handling

API handling must follow the T-04 JSON contract:

```json
{
  "success": false,
  "message": "Human-readable safe message."
}
```

Validation responses may include a field-scoped `errors` array.

Implement or provide:

- A safe Axios interceptor or hook-level response parser.
- `400`, `401`, `403`, `404`, `413`, `429`, `500`, and `503` handling conventions.
- A public validation-error adapter for field names and messages.
- Consistent safe messages for network failures and unexpected responses.
- No rendering of SQL, stack traces, provider payloads, credentials, or
  response internals.

The centralized Axios instance remains in T-06's `src/libs/axios.js`. T-07 may
add an error utility or interceptor but must not configure a second Axios
instance.

### Status handling

| Status | Frontend behavior |
|---|---|
| `400` | Display field or request validation feedback |
| `401` | Surface session-required feedback; redirect or auth integration belongs to later auth tasks |
| `403` | Display permission-denied feedback |
| `404` | Render resource or route not-found behavior |
| `413` | Display a safe payload-size message |
| `429` | Display retry guidance, preserving the backend's retry timing if supplied |
| `500` | Display generic unexpected-error feedback |
| `503` | Display unavailable/dependency-error feedback |

Do not treat frontend error rendering as authorization. The backend independently
enforces protected operations.

## 9. Navigation and Accessibility

Navigation components must:

- Use semantic links and the active-route state supported by React Router.
- Support keyboard operation and visible focus.
- Provide clear mobile open/close labels.
- Preserve keyboard focus appropriately when menus close.
- Include descriptive labels for icon-only controls.
- Prevent open mobile menus from hiding the document's main content.
- Support skip-to-content navigation.

The shared infrastructure must provide:

- Accessible route navigation.
- A document title or route-page heading convention.
- Optional announcement/live regions for loading and mutation results.
- A consistent 404 route shell.

All images and icons used by shared components must have appropriate alternative
text or an explicitly decorative role.

### WCAG behavior

The implementation should preserve:

- Keyboard operability.
- Visible focus indicators.
- Sufficient text contrast.
- Reduced-motion support for transitions.
- Touch targets suitable for mobile devices.
- No accessibility information conveyed by color alone.

## 10. Hooks

Create shared hooks only for clear reuse.

Examples:

- A hook that normalizes a TanStack Query loading/error/empty state.
- A hook for safe responsive navigation state.
- A hook for accessible dialog or disclosure state.
- An API-adapter hook only if multiple features genuinely share behavior.

Do not create:

- A generic hook around every component.
- Duplicate authentication hooks before authentication behavior is approved.
- Hooks that hide feature business logic or duplicate API-specific workflows.

Server-state hooks must use the shared TanStack Query client and call functions
in `src/api/`; presentation components must not call API functions directly.

## 11. Environment and Security

- Read the API base URL from `VITE_API_BASE_URL`.
- `.env.example` must document browser-safe frontend variables.
- Do not commit secrets or environment-specific `.env` files.
- Only browser-safe values may use the `VITE_` prefix.
- Never place backend database credentials, JWT secrets, provider secrets,
  private API keys, or refresh-token values in frontend environment variables.
- Keep access tokens in the authentication implementation's approved storage;
  T-07 must not select or persist authentication secrets.

## 12. Testing Requirements

Use the T-06 testing setup and isolated frontend test tooling if it is selected.
Tests must not require live production or staging services.

Cover:

- Shared button states and form labels.
- Input error associations and required/disabled states.
- Loading, empty, error, network, and not-found states.
- API status normalization and sensitive-information filtering.
- Keyboard navigation and mobile menu behavior.
- Skip-to-content behavior.
- Shared layout responsiveness.
- React Router not-found shell.
- Query state integration without duplicating query-client setup.
- Component accessibility checks where tooling is available.

No live backend is required for T-07 unit/component tests.

## 13. Acceptance Criteria

T-07 is complete when:

- [ ] Shared public and application layout primitives are available.
- [ ] Reusable button and form controls are implemented accessibly.
- [ ] Loading, empty, and error state components are implemented.
- [ ] T-04-compatible API error normalization is implemented safely.
- [ ] HTTP status conventions are handled consistently.
- [ ] Responsive navigation and skip-to-content behavior work.
- [ ] Not-found route behavior is available.
- [ ] Shared hooks are limited to clear reusable behavior.
- [ ] T-06's Axios and QueryClient instances remain the only library instances.
- [ ] Feature HTTP logic remains in `src/api/` and server state remains in hooks.
- [ ] Secrets and internal errors are not rendered or logged.
- [ ] Components have keyboard and screen-reader-compatible markup.
- [ ] Frontend tests pass and the production build succeeds.
- [ ] README documents shared component and API-error conventions.
- [ ] No authentication, dashboard, catalog, cart, checkout, or payment workflow
  has been implemented.

## 14. Completion Status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-06 frontend foundation is implemented
and test-ready.
