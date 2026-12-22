# Public and Authentication Pages — T-15

**Task Name:** Public and Authentication Pages  
**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 2 — Authentication and User Management  
**Task ID:** T-15  
**Version:** 1.3  
**Status:** Finalized Planning Specification — Ready for Implementation After T-06/T-07 and Backend Authentication Tasks  
**Reference:** `/Technical_Architecture/frontend/auth/task-auth.md`
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Description

Create the frontend authentication interfaces for Customer and Seller registration, login, account verification, and password recovery.

Provide appropriate login access for Admins, Super Admins, and the Owner through a privileged login interface.

All authentication interfaces must follow the backend authentication, verification, password recovery, and role-based access-control rules defined in the project requirements.

## 2. Objectives

- Provide clear and responsive authentication interfaces.
- Allow customers to register and log in.
- Allow sellers to register and log in.
- Provide account verification interfaces.
- Provide secure password recovery and reset interfaces.
- Provide login access for Admins, Super Admins, and the Owner.
- Display appropriate validation messages and authentication errors.
- Connect frontend forms to the backend authentication APIs.
- Protect privileged access through backend authorization.

## 3. Authentication Pages

### 3.1 Customer Registration

Create a registration page for customers.

**Required fields:**
- First name
- Last name
- Email address (optional if phone number is provided)
- Phone number (optional if email address is provided)
- Password
- Confirm password

**Requirements:**
- Require at least one contact method: email or phone.
- Validate required fields and input formats.
- Confirm that the password and confirmation match.
- Display backend validation and duplicate-account errors.
- Submit registration data to the customer registration API.
- Do not allow users to select privileged roles during public registration.

### 3.2 Seller Registration

Create a registration page for sellers.

**Required fields:**
- First name
- Last name
- Email address (optional if phone number is provided)
- Phone number (optional if email address is provided)
- Password
- Confirm password
- Seller type: Individual or Business
- Store or business name, where applicable

**Requirements:**
- Require at least one contact method: email or phone.
- Validate all required fields.
- Display appropriate validation and registration errors.
- Submit seller registration data to the seller registration API.
- Hand off to T-21 for the seller-specific registration form and to T-18/T-22 for post-registration document upload, dossier submission, and verification status. Do not collect verification documents in this parent page spec.
- Do not allow public registration as Admin, Super Admin, or Owner.

### 3.3 Login Page

Create a login page for customers and sellers.

**Fields:**
- Email address or phone number
- Password

**Requirements:**
- Allow login using either email or phone number.
- Validate required fields.
- Display a generic authentication error for invalid credentials.
- Display appropriate messages for unverified or inactive accounts.
- Retrieve the authenticated user's role and account information from the backend response.
- Redirect users according to their authenticated role and application permissions.
- Provide links to registration and password recovery.

The frontend must not independently determine or assign a user's role.

### 3.4 Privileged Login Page

Create a separate login interface for privileged users.

**Supported roles:**
- Admin
- Super Admin
- Owner

**Requirements:**
- Provide a dedicated privileged login route, such as `/admin/login`.
- Accept the login credentials supported by the backend.
- Authenticate users through the backend login API.
- Redirect users according to their actual backend-assigned role and permissions.
- Display appropriate authentication and account-status errors.
- Do not provide public registration for privileged accounts.
- Do not allow users to select or change their privileged role through the login form.

Admin accounts must be provisioned by authorized Super Admins. Super Admin accounts must be managed by the Owner. Owner appointment and recovery must follow the project's separate governance and recovery requirements.

### 3.5 Account Verification Page

Create an account verification interface.

**Requirements:**
- Provide an interface for entering the verification code.
- Support the verification method provided by the backend, such as email or phone.
- Provide a resend-code action when supported.
- Display code expiration, invalid-code, and verification errors.
- Display a success message after successful verification.
- Allow users to continue to login or the appropriate next step.

The frontend must follow the backend verification process and must not independently mark an account as verified.

### 3.6 Forgot Password Page

Create a password recovery request page.

**Fields:**
- Email address or phone number

**Requirements:**
- Allow users to submit a recovery request using the supported contact method.
- Display a consistent response that does not reveal whether an account exists.
- Display validation and request errors.
- Provide a clear next step for entering the verification code or continuing the recovery process.

### 3.7 Reset Password Page

Create a password reset interface.

**Fields:**
- New password
- Confirm new password

**Requirements:**
- Accept the valid reset token or recovery session provided by the backend.
- Validate password confirmation.
- Submit the new password through the password reset API.
- Display success and error messages.
- Prevent reuse of expired or already-consumed reset tokens through backend validation.
- Redirect the user to the login page after successful password reset.

**Important:** Owner recovery must not use the ordinary customer or seller password recovery flow. It must follow the separate Owner identity verification, recovery, and succession process defined in the project requirements.

## 4. Frontend Routes

Suggested routes:

| Route | Purpose | Access |
|---|---|---|
| `/register/customer` | Customer registration | Public |
| `/register/seller` | Seller registration | Public |
| `/login` | Customer and Seller login | Public |
| `/admin/login` | Admin, Super Admin, and Owner login | Public |
| `/verify-account` | Account verification | Public or verification-session access |
| `/forgot-password` | Password recovery request | Public |
| `/reset-password` | Password reset | Valid recovery session/token |

Routes are suggestions and should be adjusted to match the existing frontend routing structure.

## 5. Frontend Structure

Suggested feature-based structure:

```text
frontend/
└── src/
    ├── libs/
    │   ├── axios.js
    │   └── queryClient.js
    ├── api/
    │   └── auth.api.js
    ├── hooks/
    │   └── useAuth.js
    ├── features/
    │   └── auth/                
    │       ├── components/
    │       │   ├── CustomerRegisterForm.jsx
    │       │   ├── SellerRegisterForm.jsx
    │       │   ├── LoginForm.jsx
    │       │   ├── PrivilegedLoginForm.jsx
    │       │   ├── VerificationForm.jsx
    │       │   └── PasswordResetForm.jsx
    │       ├── pages/
    │       │   ├── CustomerRegisterPage.jsx
    │       │   ├── SellerRegisterPage.jsx
    │       │   ├── LoginPage.jsx
    │       │   ├── PrivilegedLoginPage.jsx
    │       │   ├── VerifyAccountPage.jsx
    │       │   ├── ForgotPasswordPage.jsx
    │       │   └── ResetPasswordPage.jsx
    └── ...
```

The structure must follow the T-06 shared architecture:

- `src/libs/axios.js` owns the shared Axios instance.
- `src/api/auth.api.js` owns authentication HTTP endpoint functions and reuses
  the shared Axios instance.
- `src/hooks/useAuth.js` owns reusable authentication server-state behavior
  and calls `src/api/auth.api.js`.
- Feature components and pages remain in `src/features/auth/`.
- Presentation components must not make direct HTTP requests.

## 6. API Integration

Use the centralized Axios instance and API-hook conventions established in
T-06 and T-07.

Connect the interfaces to the backend authentication endpoints implemented in the corresponding backend tasks.

Expected backend operations include:

- Customer registration — T-08
- Seller registration — T-09
- User login — T-10
- Account verification — T-11
- Password recovery and reset — T-12
- Role and permission enforcement — T-13

**Important API rules:**
- Use the actual backend endpoint definitions.
- Do not invent or assume API URLs or response formats.
- Handle loading, success, validation, and server-error states.
- Do not store passwords, OTPs, or reset tokens in application logs.
- Follow the approved session and token strategy: keep the access token in memory only (never localStorage) and let the browser send the httpOnly refresh cookie to the refresh endpoint.
- If HTTP-only cookies are used, do not attempt to read them through JavaScript.
- Never place secret keys or privileged credentials in frontend environment variables.

## 7. UI and UX Requirements

- Use the design system and styling conventions established in T-07.
- Make all authentication pages responsive.
- Provide clear labels and helpful validation messages.
- Provide password visibility controls.
- Disable form submission while a request is processing.
- Show loading indicators during API requests.
- Display accessible success and error feedback.
- Provide navigation links between login, registration, and recovery pages.
- Ensure forms are usable on desktop, tablet, and mobile devices.

## 8. Security Requirements

- Frontend validation must complement, not replace, backend validation.
- Backend authentication and authorization remain authoritative.
- Never allow public registration to create privileged accounts.
- Never trust a role supplied by the client.
- Do not expose passwords, OTPs, reset tokens, or sensitive account information.
- Prevent duplicate form submissions while requests are processing.
- Do not reveal account existence through password recovery responses.
- Do not treat frontend route guards as a replacement for backend RBAC.
- Follow the backend's session expiration and logout behavior.
- Apply additional safeguards to privileged account authentication and recovery.

## 9. Dependencies

| Task | Dependency |
|---|---|
| T-06 | Frontend foundation, routing, environment, and library setup |
| T-07 | Shared layouts, controls, loading/error states, and navigation |
| T-08 | Customer registration API |
| T-09 | Seller registration API |
| T-10 | Login API |
| T-11 | Verification API |
| T-12 | Password recovery and reset APIs |
| T-13 | Role and permission enforcement |
| T-14 | Privileged login and re-authentication |
| T-77 | Owner recovery and succession process |

Frontend page development can begin using approved API contracts and mock responses, but final integration depends on the corresponding backend endpoints.

## 10. Acceptance Criteria

- [ ] Customer registration page is implemented.
- [ ] Seller registration page is implemented.
- [ ] Customer and Seller login page is implemented.
- [ ] Privileged login page supports Admin, Super Admin, and Owner authentication.
- [ ] Public registration cannot create privileged accounts.
- [ ] Account verification interface is implemented.
- [ ] Password recovery request page is implemented.
- [ ] Password reset page is implemented.
- [ ] Forms validate required fields and input formats.
- [ ] Backend validation and authentication errors are displayed correctly.
- [ ] Login redirects users according to backend authentication and role information.
- [ ] Password recovery responses do not reveal whether an account exists.
- [ ] Owner recovery remains separate from ordinary password recovery.
- [ ] Pages are responsive across supported screen sizes.
- [ ] API requests use the centralized frontend API configuration.
- [ ] Loading, success, and error states are handled.
- [ ] No privileged authorization decision relies only on frontend checks.
- [ ] Authentication interfaces are tested.

## 11. Out of Scope

- Backend authentication implementation.
- Backend role and permission enforcement.
- Backend verification-code generation and delivery.
- Backend password hashing and reset-token management.
- Admin, Super Admin, and Owner account provisioning.
- Owner succession and recovery implementation.
- Customer and Seller dashboard development.
- Full account profile management.

These functions are handled by their corresponding backend and frontend tasks.

## 12. Completion Status

**Planning Status:** Finalized planning specification.  
**Implementation Status:** Not implemented.  
**Testing Status:** Not run.  
**Dependency Status:** Blocked until T-06 and T-07 are test-ready and the
corresponding T-08 through T-14 backend contracts are implemented.

## 13. Expected Deliverables

- Customer registration interface.
- Seller registration interface.
- Customer and Seller login interface.
- Privileged login interface.
- Account verification interface.
- Password recovery interface.
- Password reset interface.
- Authentication API service integration.
- Form validation and error handling.
- Responsive authentication layouts.
- Authentication frontend tests.
