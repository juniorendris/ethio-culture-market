# Authentication State Integration — T-16

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 2 — Authentication and User Management  
**Task ID:** T-16  
**Task Name:** Authentication State Integration  
**Version:** 1.0  
**Status:** Finalized Planning Specification — Ready for Implementation After T-06/T-07/T-15 and Backend Authentication Tasks
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Purpose

T-16 integrates authenticated session state into the React application. It
provides a shared authentication context or store, role and permission state,
protected navigation, session-expiration handling, logout, and return-to-page
behavior.

Frontend authentication state improves navigation and UX only. It is not a
security boundary. Every protected backend request must enforce authentication
and authorization independently.

## 2. Scope

T-16 owns:

- Shared authenticated-user state.
- Access-token storage according to the approved frontend strategy.
- Refresh-session integration.
- Authenticated role and permission display state.
- Protected route wrappers and navigation redirects.
- Session-expiration handling.
- Logout handling.
- Return-to-original-page behavior.
- Loading and error states for authentication bootstrap.
- Safe handling of `401` and `403` API responses.

T-16 does not own:

- Login form implementation.
- Registration, verification, or password recovery forms.
- JWT issuance or refresh-token generation.
- Backend role or permission checks.
- Owner recovery or succession.
- Privileged-action re-authentication UI.
- Direct presentation-component HTTP requests.
- Storing refresh tokens or secrets in frontend JavaScript where the approved
  httpOnly cookie strategy applies.

## 3. T-06/T-07 Architecture

T-16 must use the shared T-06 architecture:

```text
React Page or Component
        ↓
useAuth / authentication hook
        ↓
auth.api.js
        ↓
src/libs/axios.js
        ↓
Backend API
```

Required responsibilities:

- `src/libs/axios.js` owns the shared Axios instance and common access-token
  handling if an in-memory access token is used.
- `src/api/auth.api.js` owns login, refresh, logout, verification-session,
  and authentication-state API functions.
- `src/hooks/useAuth.js` owns reusable authentication state and
  mutation/query behavior.
- React context, local state, or a dedicated provider consumes `useAuth` state
  without creating another Axios or QueryClient instance.
- Protected routes assemble route configuration and components in
  `src/routes/` and use T-07 shared layouts and feedback components.
- Presentation components must not call backend auth endpoints directly.

Do not create a second auth API client, auth service, Axios instance, or
TanStack Query client.

## 4. Approved Session Strategy

The frontend must follow T-10:

- Keep the short-lived access token in memory only.
- Never place the access token, refresh token, password, OTP, or reset token
  in localStorage or sessionStorage.
- Let the browser send the approved httpOnly, Secure, SameSite refresh cookie
  to the refresh endpoint.
- JavaScript must not attempt to read or set the refresh cookie.
- Logout must call the backend logout/session endpoint and clear in-memory
  authentication state.
- Refresh must remain a backend-authenticated session operation and must not
  expose or accept refresh-token values in frontend application state.

The exact cookie name, cookie attributes, and refresh endpoint are backend
contract details and must come from T-10/T-15. T-16 must not invent them.

## 5. Shared Authentication State

The shared state should expose only what the UI needs:

```text
isAuthenticated
isInitializing
user
role
permissions
accountStatus
stepUpStatus
```

Rules:

- The role and account status come from a successful backend response or a
  validated session bootstrap response.
- The frontend must not infer or forge role and permission values.
- Permissions are display/navigation hints only.
- Clear stale authentication state after `401` session failures.
- Use backend `403` responses for protected operations; frontend route checks
  must not convert them into grants.
- Do not store passwords, OTPs, reset tokens, refresh cookies, or password
  hashes in application state or logs.

The exact `permissions` response shape must follow T-13 and T-10. T-16 must
not invent a permission catalog or role-to-permission matrix.

## 6. Initial Session Bootstrap

On application load:

1. Start authentication initialization.
2. Attempt a valid session or refresh operation if the T-10 contract supports
   silent refresh.
3. Restore only the approved access-token and current-user state.
4. Mark initialization complete after success or safe failure.
5. Render a loading state while authentication is unresolved.
6. Route anonymous users to public pages normally.

If no valid session exists:

- Clear in-memory authentication state.
- Do not retain stale role or permission information.
- Do not treat an expected anonymous refresh failure as an application error.
- Use the T-07 consistent unauthenticated/loading/error presentation.

## 7. Protected Navigation

Use React Router route guards for navigation convenience only.

Protected route requirements:

- Anonymous users must be redirected to the configured login route.
- Authenticated users without the required role or permission must be shown a
  safe forbidden or not-found navigation state.
- The frontend must preserve the intended route as a return target.
- After login or session restore, return the user to the original route if it
  remains safe and permitted.
- Do not return to an external URL or a URL supplied by an untrusted parameter.
- Privileged routes must use the configured privileged login route and exact
  backend role names.
- Route guards must not call sensitive API operations or grant permissions.

Role names for route behavior must use the T-13 exact database values:

- `customer`
- `seller`
- `admin`
- `super_admin`
- `owner`

Display labels may be human-readable.

## 8. API Response Handling

The shared Axios instance may use T-16 auth state as an integration hook:

- Attach the in-memory access token to protected requests.
- On `401`, attempt only the approved T-10 refresh flow once.
- Retry the original request only after successful refresh.
- Prevent concurrent refresh calls from creating duplicate refresh operations.
- After refresh failure, clear authentication state and return the user to login
  if the operation requires authentication.
- On `403`, clear or preserve session state according to the T-13 response.
  Do not automatically elevate or refresh permissions.
- T-04 safe JSON errors must be normalized through T-07/T-16 shared utilities.

Do not automatically redirect every `403` to login. A forbidden action may occur
with a valid session.

## 9. Session Expiration

Handle:

- Access-token expiry.
- Refresh-token expiry or reuse.
- Account suspension or role changes.
- Explicit logout.
- Browser restart with no persisted access token.
- Tab visibility or stale state where an authenticated API call discovers
  session invalidity.

After session expiration:

- Clear in-memory credentials and role/permission state.
- Stop pending authenticated refresh attempts.
- Redirect only when the current route requires authentication.
- Preserve a safe original route for later login.
- Render T-07 session-expiration or authentication-required feedback.

Do not log or expose expired-token values.

## 10. Logout

Logout must:

- Call the approved T-10 logout API through `src/api/auth.api.js`.
- Clear in-memory access token and authentication state.
- Clear stale role and permission state.
- Navigate to the configured public login or home route.
- Prevent stale pages or mutations from continuing after logout.
- Revoke the session and refresh-token family as implemented by T-10.
- Treat logout as successful at the UI level even if the backend session is
  already absent, if T-10 defines the response accordingly.

## 11. Return-to-Page Behavior

Return-to-page behavior must:

- Save only same-origin, approved application routes.
- Reject external URLs and open redirects.
- Preserve query parameters only when they belong to the app route.
- Avoid carrying sensitive recovery, OTP, or reset-token values in return URLs.
- Redirect after a successful login to the original route if permitted.
- Fall back to the role-appropriate default page only if no safe target exists.

Role-specific default destinations must use backend role values and must not
be guessed from frontend-only status:

| Role | Example default destination |
|---|---|
| `customer` | `/account` |
| `seller` | `/seller/dashboard` |
| `admin` | `/admin/dashboard` |
| `super_admin` | `/super-admin/dashboard` |
| `owner` | `/owner/dashboard` |

These paths are examples only and must match later approved frontend routes.

## 12. Step-Up Status

T-14 step-up evidence belongs to privileged authentication state:

- Expose only whether a step-up challenge is pending, valid, expired, or used.
- Never expose the step-up token or challenge secret.
- Clear step-up status after session expiration or logout.
- Apply step-up status only to explicit sensitive actions.
- Do not treat normal login as privileged re-authentication.
- Do not implement T-77 Owner recovery in T-16.

## 13. Testing

Use the T-06 frontend test tooling and Vitest/React testing setup if selected.

Required tests:

- Anonymous route redirect and safe return target.
- Customer, seller, admin, super_admin, and owner route behavior.
- External and malformed return URLs are rejected.
- Protected route display does not call unapproved API operations.
- Session bootstrap loading and anonymous state.
- Access-token attachment through the shared Axios instance.
- `401` refresh succeeds and original request retries once.
- Concurrent `401` responses trigger only one refresh.
- Refresh failure clears auth state and redirects safely.
- `403` does not silently grant access or elevate role.
- Logout clears state and navigation.
- Browser refresh does not persist refresh/access secrets incorrectly.
- Step-up status is cleared on logout and session expiry.
- No password, OTP, reset token, refresh cookie, or access token appears in logs.

No test may require a live production or staging backend.

## 14. Acceptance Criteria

T-16 is complete when:

- [ ] A shared authentication state provider/hook is implemented.
- [ ] T-10 access-token and refresh-session strategy is followed.
- [ ] Role and permission data come from backend responses.
- [ ] Protected route wrappers preserve safe return paths.
- [ ] Exact database role names drive role-specific navigation.
- [ ] `401` refresh behavior is deduplicated and safe.
- [ ] `403` behavior remains authorization-denying and non-elevating.
- [ ] Session expiration clears authentication state.
- [ ] Logout revokes the session and clears frontend state.
- [ ] Return URLs are same-origin and safe.
- [ ] Frontend guards are not presented as authorization.
- [ ] T-06 libraries, `src/api/`, and `src/hooks/` remain the only integration
  paths.
- [ ] T-07 loading, error, forbidden, and navigation conventions are used.
- [ ] T-14 step-up state is reflected safely.
- [ ] Authentication integration tests pass.
- [ ] Production build succeeds.

## 15. Dependencies

| Task | Relationship |
|---|---|
| T-06 | Frontend foundation and shared `libs/api/hooks` architecture |
| T-07 | Shared layouts, loading/error states, and navigation |
| T-10 | JWT, sessions, refresh cookies, and logout contracts |
| T-13 | Backend roles and permissions |
| T-14 | Privileged login and step-up state |
| T-15 | Authentication pages and API integration |
| T-77 | Owner recovery remains separate |

T-16 must not implement backend authorization or alter T-10 session semantics.

## 16. Completion Status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-06, T-07, T-10, T-13, T-14, and T-15
are implemented and test-ready.
