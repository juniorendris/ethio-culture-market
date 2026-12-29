# Task: Application Security Hardening

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 13 — Security, Audit Logging, and Compliance  
**Task ID:** T-88  
**Task Name:** Application Security Hardening  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/infrastructure/security/application-security.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-88` |
| Task Name | Application Security Hardening |
| Milestone | 13 — Security, Audit Logging, and Compliance |
| Layer | Infrastructure / Backend Security Middleware & Controls |
| Folder | `backend/src/middleware/` & `backend/src/config/` |
| Primary Tables | `sessions`, `users`, `audit_logs` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`, `T-04`, `T-05`, `T-10`, `T-13`, and `T-14` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4 §4.1, §19.1, §20.2) |

---

## 2. Objective

Harden the Express API and worker runtime across all security layers (`NFR-01`, `NFR-14`):

1. **Password & secret security:** Enforce bcrypt cost `12` (`12..64` Unicode code points, max `72` UTF-8 bytes), reject hardcoded/default secrets at startup (`T-05`), never store secrets in `system_settings` or `audit_logs`, and scrub sensitive keys (`password`, `token`, `otp`, `secret`, `authorization`, `cookie`) from logs.
2. **Account + IP rate limiting:** Enforce tiered rate limiters keyed by **`account identifier + client IP`** for login/OTP/recovery endpoints (protecting shared carrier IPs per `T-01` §2) and by **`authenticated userId || client IP`** for general API, payment, and upload endpoints (`429 Too Many Requests`).
3. **Input validation & HPP protection:** Reject unknown JSON fields (closed schemas), enforce strict request-body size limits (`100 KB` default JSON limit), apply HTTP Parameter Pollution (`hpp`) protection, and enforce parameterized SQL across all models.
4. **Secure headers, CORS & HTTPS:** Configure `helmet` (CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `HSTS` in production), strict explicit CORS origin allowlisting (never `*` with credentials), trusted reverse-proxy configuration (`trust proxy`), and HTTPS enforcement in production.
5. **Revocable session protection:** Enforce short-lived access tokens + rotating refresh tokens (`sessions` table with hashed refresh tokens, `revoked_at` checks, and `users.token_version` validation on every authenticated request) plus CSRF protection for cookie-backed flows.
6. **Privileged re-authentication:** Enforce `T-14` step-up authentication freshness window on sensitive `Owner` and `Super Admin` operations (`T-77`, `T-78`, `T-82`).

---

## 3. Security Controls Matrix

| Control Area | Implementation Requirement |
|---|---|
| **Headers (`helmet`)** | `Content-Security-Policy`, `Strict-Transport-Security` (prod), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, disable `X-Powered-By`. |
| **CORS** | Allowlist strictly from `CORS_ALLOWED_ORIGINS` (`T-05`); `credentials: true` only for exact allowlisted origins. |
| **Body & Param Hygiene** | `express.json({ limit: '100kb' })`, `hpp()`, strict schema validation rejecting unknown keys (`400 Bad Request`). |
| **Rate Limiting** | Tier 1 (Public/General): user ID or IP; Tier 2 (Auth/OTP/Recovery): normalized `emailOrPhone + IP` (stricter separate limits for `/admin/login`); Tier 3 (Payments/Appeals/Chat): user ID + IP. |
| **Session & Token Checks** | Validate JWT signature, expiry, `users.account_status === 'active'`, and `jwt.tokenVersion === users.token_version` on every request; rotate refresh tokens and detect reuse (revoking session family on reuse). |
| **Step-Up Auth (`T-14`)** | Require fresh re-authentication (e.g., `<= 15 min` step-up claim) on `T-77`, `T-78`, and `T-82` Owner mutations. |
| **Log Redaction** | Centralized logger redacts `password`, `newPassword`, `temporaryPassword`, `otp`, `resetToken`, `authorization`, `cookie`, and Telebirr keys. |

---

## 4. Backend File Structure

```text
backend/src/
├── config/
│   └── security.config.js          # Helmet, CORS, rate-limit tiers, body limits
└── middleware/
    ├── securityHeaders.js          # Helmet + HSTS + HTTPS redirect (prod)
    ├── rateLimiter.js              # Account+IP and User+IP limiters (429)
    ├── authenticate.js             # JWT + token_version + account_status check
    ├── requireStepUp.js            # T-14 privileged re-authentication guard
    └── sanitizeLogs.js             # Secret/PII log redaction
```

---

## 5. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Security headers on `GET /health/live` | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, no `X-Powered-By`. |
| 2 | Disallowed `Origin` on CORS preflight | Rejected without `Access-Control-Allow-Origin`. |
| 3 | Oversized JSON body (`> 100kb`) or HPP duplicate query param | `413` / `400` handled safely. |
| 4 | Brute-force login attempts on same `email + IP` | `429 Too Many Requests` without blocking a different user on the same carrier IP. |
| 5 | Request using JWT issued before `users.token_version` increment | `401 Unauthorized` immediately. |
| 6 | Refresh token reuse after rotation | Session revoked (`revoked_at = NOW()`), `401`, and `audit_logs` security alert recorded. |
| 7 | Owner governance write without fresh `T-14` step-up | `401`/`403` rejected. |
| 8 | Error & request logs during failed auth | Zero plaintext passwords, tokens, or OTPs logged. |

---

## 6. Acceptance Criteria

- [ ] `helmet`, strict CORS allowlist, `hpp`, body-size limits, and production HTTPS enforcement are active.
- [ ] Rate limiting uses `account + IP` on auth/recovery and `userId || IP` on general/sensitive APIs.
- [ ] JWT validation enforces `users.token_version` and `account_status === 'active'` on every protected route.
- [ ] Refresh token rotation revokes reused tokens and logs security events.
- [ ] `T-14` step-up authentication gates sensitive Owner/Super Admin operations.
- [ ] Log redaction prevents secrets/passwords/OTPs from appearing in logs.
- [ ] All Vitest and Supertest security tests in §5 pass.

---

## 7. Dependencies

**Previous tasks:** `T-01`, `T-04`, `T-05`, `T-10`, `T-13`, `T-14`.  
**Related tasks:** `T-77`, `T-78`, `T-82`, `T-89`, `T-92`, `T-102`.

---

## 8. Out of Scope

- Audit log capture endpoints (`T-89`), GDPR/privacy export & deletion (`T-90`), private file storage (`T-91`), alerting dashboards (`T-92`).

---

## 9. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-88-application-security-hardening

git add .
git commit -m "[T-88] Harden API security headers, rate limits, sessions, and step-up auth"
git push origin feature/T-88-application-security-hardening
```

---

## 10. Completion and Approval

**Task ID:** `T-88` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
