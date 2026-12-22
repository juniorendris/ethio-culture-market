# Privileged Authentication Security — T-14

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 2 — Authentication and User Management  
**Task ID:** T-14  
**Task Name:** Privileged Authentication Security  
**Version:** 1.0  
**Status:** Finalized Planning Specification — Ready for Implementation After T-10/T-13
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Purpose

T-14 adds authentication controls for `admin`, `super_admin`, and `owner`
accounts. It separates privileged login from ordinary customer/seller login,
handles inactive privileged accounts safely, and requires re-authentication
for sensitive Owner and Super Admin operations.

T-14 does not replace T-10 login or T-13 authorization. It adds stricter login
and session protections around privileged accounts.

## 2. Scope

T-14 owns:

- A separate privileged login route.
- Privileged role and account-status checks.
- Stricter privileged login rate limits.
- Session protection for privileged users.
- Step-up or re-authentication for sensitive Owner and Super Admin actions.
- Short-lived privileged step-up evidence.
- Revocation of privileged sessions after sensitive account changes.
- Safe privileged-login and re-authentication error responses.
- Testing for privileged authentication and negative role cases.

T-14 does not own:

- Ordinary customer/seller login.
- Public account registration.
- Creation or provisioning of privileged accounts.
- Owner appointment, recovery, succession, or Super Admin account governance.
- Password recovery.
- Role or permission assignment.
- MFA provider selection.
- A new JWT, session, or database pool implementation.

## 3. Approved Security Principles

- Privileged login must reject roles other than `admin`, `super_admin`, and
  `owner`.
- The user's role and account status must come from PostgreSQL.
- The JWT role claim must not override the database role.
- Privileged and ordinary login must not share privilege escalation behavior.
- `suspended`, `restricted`, and inactive privileged accounts must not receive
  privileged access.
- Sensitive Owner and Super Admin actions require re-authentication even if
  the user already has a valid access token.
- Frontend hiding or route guards do not satisfy re-authentication.
- All privileged decisions and session failures must use T-13 backend checks.
- No public endpoint may provision or promote privileged accounts.
- No role grant or permission matrix may be invented in T-14.

## 4. Privileged Login

Use a separate backend route from ordinary user login:

```text
POST /api/auth/login/privileged
```

This proposed exact path must be added consistently to the implementation API
contract and frontend route documentation after implementation review.

Request fields must remain compatible with T-10:

```json
{
  "emailOrPhone": "privileged@example.com",
  "password": "SecurePassword123"
}
```

Rules:

- Validate the request using T-04 conventions.
- Apply the privileged login limit before authentication work.
- Reject unknown accounts and incorrect passwords with the T-10 generic
  credential message.
- Retrieve the current database role and account status.
- Reject `customer` and `seller` accounts.
- Reject `pending_verification`, `suspended`, `restricted`, and all other
  inactive statuses as defined by T-02/T-03.
- Issue the normal T-10 JWT only after all privileged eligibility checks pass.
- A privileged login must include or derive the current database role and
  `token_version` claim.
- Issue the same SHA-256-hashed, rotating refresh-token session representation
  established by T-10.
- Never expose passwords, password hashes, provider secrets, OTPs, or tokens
  other than the approved access-token response.

## 5. Privileged Rate Limits

T-01's approved login limits remain:

| Principal | Limit |
|---|---|
| Regular user | 10 attempts per minute |
| `admin` | 5 attempts per minute |
| `super_admin` | 5 attempts per minute |

T-14 must enforce the stricter limits on privileged login:

- `admin` uses the Admin limit.
- `super_admin` and `owner` use the Super Admin limit unless a later approved
  Owner-specific limit is added.
- Invalid or unknown-role submissions count according to the endpoint's
  documented middleware order.
- Login limits use account identifier plus verified client IP.
- General API limits remain separate and must not replace stricter login limits.
- Unknown forwarding headers must not bypass trusted proxy client-IP resolution.

## 6. Inactive Account Handling

On every privileged login and protected privileged request:

- Read the current account status from PostgreSQL.
- Reject suspended, restricted, pending, or otherwise inactive accounts.
- Return `403 Forbidden` for an account that exists but is not privileged-
  eligible.
- Return the T-10 generic `401` for unknown or invalid credentials.
- Revoke or reject active refresh/access sessions after status or role changes
  according to T-10/T-13 session semantics.

Do not disclose whether an account exists, whether it is privileged, or why a
privileged account is inactive beyond the approved generic response.

## 7. Step-Up Re-Authentication

Sensitive Owner and Super Admin operations must require recent re-authentication.
T-14 should use password re-authentication initially. MFA integration remains
deferred until an approved provider and protocol are selected.

Step-up re-authentication may be implemented as:

- A short-lived, purpose-bound server-side challenge record.
- A signed, short-lived step-up token containing only the user ID, purpose,
  issuance time, expiry, and session identifier.
- No plaintext password or provider secret in PostgreSQL or logs.
- Immediate invalidation after successful use.

The exact storage representation must follow T-02/T-03-approved structures.
Do not add secrets or privileged credentials to `system_settings`.

Step-up evidence must:

- Be accepted only for the authenticated principal that created it.
- Be accepted only for the approved purpose and short expiry window.
- Be invalidated after use or after the privileged session is revoked.
- Be rejected if the account status or role changed.
- Never authorize actions outside T-13 and the specific protected workflow.
- Be rejected for ordinary customer/seller roles.

Until a separate step-up endpoint is approved, T-14 must not pretend that a
normal access token constitutes re-authentication.

## 8. Sensitive Operations

At minimum, each implementation must consider step-up protection for:

- Owner governance and succession operations.
- Super Admin account management.
- Admin permission changes.
- Emergency Owner Admin overrides.
- Privilege role or permission changes.
- Sensitive setting changes if delegated as privileged.
- Privileged session revocation or account suspension/restoration.

Do not mark every Owner or Super Admin read operation as step-up-required.
Read-only access may use the normal T-13 authorization result.

## 9. Session Protection

T-14 must reuse T-10 sessions and `users.token_version`.

Requirements:

- Invalid refresh-token reuse revokes the session family.
- Privileged role changes increment or otherwise invalidate authorization
  immediately according to T-10/T-13.
- Account suspension or restriction prevents continued protected operation.
- Password reset and privileged recovery invalidate supported sessions.
- Logout revokes the authenticated session.
- Refresh tokens remain opaque and store only SHA-256 hashes.
- Access-token lifetime remains 15 minutes as approved in T-10.
- Step-up evidence must expire sooner than the access token and be purpose-bound.

## 10. HTTP Contracts

Use T-04 JSON and status conventions:

| Status | Use |
|---|---|
| `200` | Privileged login or re-authentication succeeded |
| `400` | Missing or invalid privileged login/re-authentication input |
| `401` | Invalid credentials or invalid/expired step-up evidence |
| `403` | Role, account status, or sensitive-operation authorization failed |
| `429` | Privileged login/re-authentication limit exceeded |
| `500` | Unexpected server-side failure |
| `503` | Required delivery/dependency unavailable if an approved challenge delivery is used |

Unknown privileged accounts and invalid passwords must not reveal account
existence or role.

## 11. API Flow

```text
Privileged login request
        ↓
Validation and privileged rate limit
        ↓
Lookup account by normalized email or phone
        ↓
Verify password
        ↓
Read database role and account status
        ↓
Reject non-privileged/inactive account
        ↓
Create T-10 access/refresh session
        ↓
Return safe privileged login result
```

```text
Sensitive privileged action
        ↓
T-13 authentication and role/permission check
        ↓
Require valid purpose-bound step-up evidence
        ↓
Verify evidence/session/account status
        ↓
Execute operation in protected transaction
        ↓
Consume step-up evidence and audit result
```

## 12. Testing

Use Vitest, Supertest, and the isolated PostgreSQL test database.

Required tests:

- Customer and seller roles cannot use privileged login.
- Admin, Super Admin, and Owner accepted by the privileged route must match
  the exact database roles.
- Unknown privileged credentials return the generic T-10 login error.
- Pending, suspended, and restricted privileged accounts receive `403`.
- Admin receives 5 attempts per minute.
- Super Admin receives 5 attempts per minute.
- Owner receives the approved Super Admin limit until an Owner-specific limit
  is approved.
- General API limits do not replace privileged limits.
- Forged role claims do not grant privileged access.
- Refresh reuse revokes the privileged session family.
- Logout and account-status changes invalidate privileged sessions.
- Step-up evidence cannot be reused.
- Step-up evidence expires.
- Step-up evidence cannot be used across users or purposes.
- Step-up evidence cannot authorize a role or permission that T-13 rejects.
- Password re-authentication fails safely for incorrect credentials.
- Sensitive operations require re-authentication.
- Read-only Owner operations do not automatically require step-up.
- No plaintext password, token, OTP, or provider secret appears in logs.

No test may connect to staging or production.

## 13. Acceptance Criteria

T-14 is complete when:

- [ ] Separate privileged login is implemented.
- [ ] Only `admin`, `super_admin`, and `owner` database roles may log in.
- [ ] Privileged login uses T-10 session and refresh-token behavior.
- [ ] Privileged login uses the approved stricter rate limits.
- [ ] Privileged account status is authoritative from PostgreSQL.
- [ ] Invalid and unknown privileged credentials are disclosed only safely.
- [ ] Step-up re-authentication protects sensitive operations.
- [ ] Step-up evidence is short-lived, purpose-bound, and one-time-use.
- [ ] Step-up evidence cannot be replayed across users or purposes.
- [ ] Session, role, and account-status revocation remains effective.
- [ ] T-13 authorization remains the final authority.
- [ ] MFA or provider requirements are not invented.
- [ ] Owner recovery and succession remain outside T-14.
- [ ] T-04/T-10/T-13 response and session conventions are preserved.
- [ ] Vitest and Supertest tests pass.
- [ ] Minimum 80% statement, branch, function, and line coverage remains met.

## 14. Dependencies

| Task | Relationship |
|---|---|
| T-01 | API/worker foundation, configuration, pool, and tests |
| T-02 | Users, sessions, and ERD-approved security structures |
| T-03 | Role seeds, constraints, and append-only/immutable protections |
| T-04 | Validation, JSON errors, status, and logging conventions |
| T-10 | Ordinary login, JWT, session, and refresh-token foundation |
| T-13 | Role and permission enforcement |
| T-77 | Owner recovery and succession remain separate |

T-14 must not proceed until T-10 and T-13 are implemented and test-ready.

## 15. Completion Status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-10 and T-13 are implemented and test-ready.
