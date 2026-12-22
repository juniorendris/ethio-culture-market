# Seller Registration Interface — T-21

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 3 — Seller Registration and Verification  
**Task ID:** T-21  
**Task Name:** Seller Registration Interface  
**Version:** 1.0  
**Status:** Finalized planning specification — ready for implementation after T-06/T-07 and the T-09 backend contract; no implementation, no migrations  
**Reference:** `/Technical_Architecture/frontend/seller/seller-registration.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Purpose

T-21 implements the public `/register/seller` frontend interface for individual and business seller registration.

It must:

- Collect the seller registration fields approved by T-09: first name, last name, at least one contact method (email or phone), password, seller type (`individual` or `business`), shop/business name, and optional shop description.
- Validate input on the client as a complement to backend validation.
- Submit the registration to `POST /api/auth/register/seller`.
- Handle success, validation, duplicate, rate-limit, and server-error states.
- Guide the new seller to login and then to the post-registration verification flow.
- Never collect, upload, or preview verification documents in this interface.

T-21 does not implement backend registration, authentication, verification, profile management, or publishing.

---

## 2. Approved decisions and scope boundaries

- T-09 is the backend contract for seller registration. T-21 must use its actual request/response shape.
- T-09 accepts only: `firstName`, `lastName`, `email`, `phone`, `password`, `sellerType`, `shopName`, and optional `shopDescription`.
- `verificationDocuments` is **not** part of T-09 and must not be sent by T-21. Document upload, metadata registration, and dossier submission belong to T-18 after registration.
- T-21 must not collect ID documents, business registration documents, selfies, or any file input for verification.
- The client must not select a role. The backend assigns the `seller` role.
- T-09's current success contract does not return an authentication token. T-21 must not assume a token or auto-login. After successful registration, the seller is directed to login.
- T-21 must not mark a seller as verified, approved, or publishing-eligible. Verification is T-18; the publishing gate is T-20.
- Frontend route guards and validation are UX only. Backend authentication/authorization remain authoritative.

### Out of scope for this task

- Backend registration endpoint implementation (T-09).
- Document upload, upload sessions, dossier submission, or private document access (T-18).
- Seller profile/verification page (T-22) and seller dashboard.
- Login, logout, account verification, and password recovery (T-15/T-16/T-11/T-12).
- Product/video publishing enforcement (T-20) and product/video CRUD (T-24/T-25/T-33–T-35).
- Admin/privileged registration or provisioning.

---

## 3. Actors, routes, and post-registration flow

### 3.1 Actors

- Unauthenticated visitor: can open the public registration form.
- New seller: submits valid registration data; receives an account with `pending_verification` and no dossier.
- Existing authenticated user: T-21 should not create a second account. If an active session exists, follow T-16/T-15 navigation behavior (typically redirect to the appropriate authenticated area) rather than showing a registration form that could confuse the user.

### 3.2 Routes and entry points

- Route: `/register/seller` (public).
- Entry points: public landing page seller-registration link (T-29), login page link (T-15), and direct navigation.
- Success destination: `/login` with a registration-success message/query state, for example `/login?registered=seller`.
- After successful login, T-15/T-16 handle role-based navigation. The seller should be directed to the seller profile/verification area (T-22) and, when appropriate, start the T-18 dossier upload/submission flow.
- T-21 must not redirect directly into a protected seller area based on a frontend assumption before the backend session is established.

### 3.3 Post-registration sequence

1. User submits the form.
2. T-21 sends the T-09 request (without confirmation password, without verification documents, without role).
3. On `201 Created`, show a success message, clear the password/confirm fields, and redirect to `/login?registered=seller`.
4. The seller logs in (T-15) and T-16 establishes the session/role state.
5. The seller opens the profile/verification page (T-22) and starts the T-18 dossier upload/submission flow for the minimal documents: individual → National ID; business → Business registration document.
6. T-19 reviews the dossier; T-20 gates publishing. T-21 does not participate in or shortcut these steps.

---

## 4. Dependencies

| Task | Dependency |
|---|---|
| T-06 | Frontend foundation, routing, environment, and library setup |
| T-07 | Shared layouts, form controls, feedback components, and styling |
| T-09 | Seller registration backend contract (`POST /api/auth/register/seller`) |
| T-10 | Login API/session strategy used after registration |
| T-13 | Backend role/authorization authority (frontend only displays backend role) |
| T-15 | Parent authentication page conventions and routes |
| T-16 | Shared auth state/session/redirect behavior |
| T-18 | Post-registration document upload and dossier submission |
| T-22 | Seller profile and verification page |
| T-04 | Centralized error/status conventions |

T-21 can use approved API contracts and mock responses for UI development, but final integration requires T-09 (and T-10/T-16 for login/session).

---

## 5. UI and UX requirements

- Page title: “Sell on the Ethiopian Cultural Marketplace” or equivalent; short explanation that seller accounts start pending verification.
- Show a clear notice: verification documents are uploaded after registration in the seller verification area. Do not present a file upload here.
- Seller type selector: **Individual** or **Business**, required, no other values.
- Fields:
  - First name (required)
  - Last name (required)
  - Email (optional if phone is provided)
  - Phone (optional if email is provided)
  - Password (required)
  - Confirm password (required, frontend-only; not sent to the backend)
  - Shop or business name (required)
  - Shop description (optional)
- At least one of email/phone must be provided. If one is provided, the other may be empty.
- Display password rules: 12–64 Unicode code points, maximum 72 UTF-8 bytes, no mandatory character classes, spaces/Unicode allowed.
- Show/hide password controls for password and confirmation.
- Use proper labels, `autocomplete` hints (`name`, `email`, `tel`, `new-password`), and accessible error messaging (`aria-describedby`, `aria-invalid`).
- Inline field errors plus a summary for screen readers; do not rely on color alone.
- Disable submit while a request is in flight; show a loading indicator; prevent duplicate submissions.
- On success, show an accessible confirmation and redirect to login with a success message.
- On error, preserve valid non-password input where practical, clear password/confirmation, and show a safe generic or field-specific message.
- Responsive from mobile through desktop; usable with keyboard and screen readers.
- Do not use placeholders as the only labels.
- Do not collect or display sensitive verification documents or payment/tax data.

---

## 6. Frontend structure and integration

Follow the T-06/T-07/T-15 architecture:

```text
frontend/src/
├── api/
│   └── auth.api.js              # add registerSeller()
├── hooks/
│   └── useSellerRegistration.js # form state, mutation, error mapping (if not in form component)
└── features/
    └── auth/
        ├── components/
        │   └── SellerRegisterForm.jsx
        └── pages/
            └── SellerRegisterPage.jsx
```

- `src/libs/axios.js` remains the shared Axios instance owned by T-06.
- `src/api/auth.api.js` owns the `registerSeller` request function and reuses the shared client.
- `useSellerRegistration` (or an equivalent form/hook) owns submission state, validation, and error mapping; presentation components must not call HTTP directly.
- Reuse T-07 form controls, layout, loading/empty/error components, and design-system styling.
- Register the route in the T-15/frontend routing structure; T-21 does not create a second Axios/Query client.
- If T-15 already defines `SellerRegisterForm`/`SellerRegisterPage`, T-21 refines/owns the seller-specific implementation and must not create conflicting duplicate components with different contracts.

---

## 7. API integration

### 7.1 Request

`POST /api/auth/register/seller`  
Public, `Content-Type: application/json`, no authentication.

Send exactly the T-09 fields (plus optional `shopDescription`):

```json
{
  "firstName": "Meron",
  "lastName": "Tekle",
  "email": "meron@example.com",
  "phone": null,
  "password": "SecurePassword123",
  "sellerType": "individual",
  "shopName": "Meron Handmade",
  "shopDescription": "Traditional handmade marketplace items"
}
```

Rules:

- Do **not** send `confirmPassword`; it is a frontend-only field.
- Do **not** send `verificationDocuments`, files, or document metadata.
- Do **not** send `role`, `accountStatus`, `verificationStatus`, `payoutStatus`, permissions, or review fields.
- Trim names/shop name/description before sending; trim email and phone. Do not truncate passwords.
- The backend remains authoritative for normalization, password hashing, duplicates, and authorization.

### 7.2 Success response

`201 Created` (T-09 contract):

```json
{
  "success": true,
  "message": "Seller registered successfully. Verification is pending.",
  "user": {
    "id": 101,
    "firstName": "Meron",
    "lastName": "Tekle",
    "email": "meron@example.com",
    "phone": null,
    "role": "seller",
    "emailVerified": false,
    "phoneVerified": false,
    "sellerType": "individual",
    "shopName": "Meron Handmade"
  }
}
```

- No token, refresh cookie value, password hash, document content, or verification-status field is returned by the current T-09 contract.
- Do not auto-login or store any token from this response. If the backend contract later changes and returns a token/cookie, follow T-10/T-16 and never store tokens in `localStorage`/`sessionStorage`.
- Treat a `201` as account created, not as verification approved or publishing-eligible.

### 7.3 Error responses

Use T-04 conventions. T-09 defines:

| Status | Meaning | Frontend behavior |
|---|---|---|
| `400` | Invalid/incomplete registration | Show field/summary errors; preserve safe input; clear password fields |
| `409` | Existing email or phone | Show the generic T-08 duplicate message; do not reveal which contact matched |
| `429` | Rate limit (if T-04/T-09 returns it) | Show a generic retry-after message; do not retry aggressively |
| `500` | Unexpected server error | Show a generic error; log safely; do not expose details |
| `422` | Not a T-04 status | Never expected; treat as unexpected `500`-style generic error if received |

Examples:

```json
// 400 validation
{
  "success": false,
  "message": "Invalid seller registration information.",
  "errors": [{ "field": "shopName", "message": "Shop name is required." }]
}
```

```json
// 409 duplicate (generic)
{
  "success": false,
  "message": "Registration details already exist."
}
```

Rules:

- Do not display raw backend errors, SQL, constraint names, stack traces, or request payloads.
- Never include passwords, confirmation passwords, OTPs, tokens, or document data in logs or UI error text.
- Network/CORS failures: show a generic connectivity error.
- If the response shape differs from T-09, surface a safe generic error rather than guessing.

---

## 8. Validation rules

Client-side validation complements, and never replaces, backend validation.

- First/last name: required; trim; combined length must fit the backend `full_name` limit of 150 Unicode code points where practical.
- Email: optional if phone is present; when provided, trim, ASCII-only, valid format, at most 255 characters; lowercase before sending (backend also normalizes).
- Phone: optional if email is present; when provided, use approved Ethiopian `09`, `07`, `+2519`, or `+2517` formats; trim; backend normalizes local numbers to `+251`.
- At least one contact method is required.
- Password: required; 12–64 Unicode code points; maximum 72 UTF-8 bytes; no mandatory character classes; do not normalize/truncate; confirm must match.
- `sellerType`: exactly `individual` or `business`.
- `shopName`: required; trim; at most 150 Unicode code points.
- `shopDescription`: optional; string; must not be used for sensitive identity/payment data; keep within a reasonable frontend limit consistent with the backend text field.
- Reject unknown fields before sending; do not add role/status/verification/payout fields.
- Disable submit when required fields are missing, passwords mismatch, or a request is in flight.
- Server field errors should map by the same field names where provided; otherwise show the generic message.

---

## 9. Security and privacy requirements

- Backend authentication/authorization and validation are authoritative; frontend checks are UX only.
- No public registration may create `admin`, `super_admin`, or `owner` accounts; T-21 must not expose role selection.
- Do not store passwords, confirmation passwords, tokens, refresh tokens, OTPs, or reset tokens in `localStorage`, `sessionStorage`, logs, or analytics.
- Follow T-10/T-16: access token in memory only; refresh via the approved httpOnly cookie; JavaScript must not read the refresh cookie.
- Do not collect verification documents in T-21. If a future version adds uploads, they must follow T-18/T-91 (private storage, upload sessions, no public URLs).
- Use HTTPS in any deployed environment; do not put secrets or API keys in frontend environment variables.
- Avoid account enumeration: display the generic duplicate message from T-09/T-08.
- Do not treat frontend route guards as authorization; protected seller areas must be backend-protected.
- Prevent duplicate submissions while a request is pending.
- Follow the approved session expiration/logout behavior; registration itself creates no session in the current T-09 contract.

---

## 10. Tests and acceptance criteria

Use frontend component/unit tests with the project test setup and mocked API responses (for example, MSW or the project's approved mock approach). No staging/production calls.

Required tests:

- Form renders all T-09 fields, seller-type choice, password visibility, and the post-registration verification notice.
- Client validation blocks missing names, missing both contacts, invalid email/phone, short/overlong passwords, mismatched confirmation, invalid seller type, and overlong shop name.
- Submit sends exactly the T-09 payload and omits `confirmPassword`, `verificationDocuments`, files, role, status, and payout fields.
- `201` shows success, clears password fields, and redirects to `/login?registered=seller`; no auto-login and no token storage.
- `400` maps field/summary errors and preserves safe non-password input where practical.
- `409` shows the generic duplicate message without revealing which contact matched.
- `429`/`500`/network failures show safe generic messages and do not retry in a tight loop.
- No password/token/OTP/document data appears in logs or storage.
- No document upload/file input exists in the T-21 form.
- The form works on mobile/tablet/desktop and with keyboard/screen readers.
- No privileged role can be selected or requested; the frontend never assigns roles.
- Existing-session behavior follows T-15/T-16 rather than creating a duplicate account.
- Acceptance:
  - [ ] `/register/seller` is implemented using T-09's contract.
  - [ ] T-09 fields are collected; verification documents are explicitly not collected.
  - [ ] Client validation mirrors the approved rules without replacing backend validation.
  - [ ] Success redirects to login; the seller is not auto-logged-in or marked verified.
  - [ ] Error states are handled safely and accessibly.
  - [ ] No tokens/secrets/passwords are stored or logged.
  - [ ] Responsive/accessibility checks pass.
  - [ ] Frontend tests pass.

---

## 11. Explicit out-of-scope responsibilities

T-21 must not implement:

- Backend registration, password hashing, duplicate checks, or role assignment (T-09).
- Document upload, upload sessions, dossier submission, private URLs, or verification status (T-18).
- Seller profile editing, dashboard, or verification/status page (T-22).
- Login/logout/session/refresh (T-10/T-15/T-16).
- Account verification codes, password recovery/reset (T-11/T-12).
- Product/video publishing or ownership enforcement (T-20 and downstream tasks).
- Admin/privileged registration or provisioning.
- Notifications, audit storage, or monitoring (T-70/T-89/T-92).

---

## 12. Completion status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-06/T-07 are test-ready and the T-09 backend contract is available; T-10/T-16 for post-registration login/session.  
**Database changes:** None created or executed.  
**Migration/status:** No migration or seed has been run. T-21 is frontend-only and must not create verification records or dossiers.