# Task: Personal Data Protection

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 13 — Security, Audit Logging, and Compliance  
**Task ID:** T-90  
**Task Name:** Personal Data Protection  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/infrastructure/compliance/data-protection.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-90` |
| Task Name | Personal Data Protection |
| Milestone | 13 — Security, Audit Logging, and Compliance |
| Layer | Infrastructure / Backend Privacy & Data-Request APIs |
| Folder | `backend/src/features/privacy/` |
| Primary Tables | `users`, `customer_profiles`, `customer_addresses`, `seller_profiles`, `sessions`, `audit_logs`, `notifications` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-10`, `T-13`, `T-70`, and `T-89` are implemented and test-ready |
| Schema Dependency | Uses `users` (`account_status = 'deactivated'`), `sessions`, and `audit_logs`; **Schema Gap** for persistent `privacy_requests` tracking table flagged in §3 |

---

## 2. Objective

Implement **personal data protection and privacy controls** (`NFR-10`):

1. **Least-privilege API projections:** Ensure public/counterparty endpoints never leak email, phone, address, or verification documents (`T-27`, `T-67`, `T-73`).
2. **Authorized personal-data access (`GET /api/privacy/me/export`):** Allow an authenticated user to export a structured JSON copy of their own personal data (profile, addresses, order summaries, reviews, notifications) without exposing `password_hash`, `token_version`, or internal staff notes.
3. **Profile correction:** Coordinate with `T-100` (`PATCH /api/account/profile`) and `T-17` (`PATCH /api/seller/profile`) so users can correct inaccurate personal data, with email/phone changes requiring re-verification (`T-11`).
4. **Account deletion / anonymization request (`POST /api/privacy/me/deletion-request`):** Allow `customer` (and `seller` once zero active orders/open appeals/unsettled escrow remain) to request account deletion:
   - Blocks immediate deletion if active orders, open appeals, or unsettled `held`/`eligible` escrow balances exist (`409 Conflict`).
   - Deactivates login (`account_status = 'deactivated'`), increments `token_version`, revokes `sessions`, and anonymizes mutable personal fields on `users` (`full_name = 'Deleted User'`, `email = NULL`, `phone = NULL`) while **preserving immutable financial, order-snapshot, and audit integrity** (`orders`, `order_delivery_addresses`, `escrow_transactions`, `audit_logs`).

---

## 3. Schema Gap

| # | Topic | Source Gap | Handling in `T-90` |
|---|---|---|---|
| 3.1 | **Persistent `data_privacy_requests` table** | `db_ design.md` v1.4 has no dedicated `privacy_requests` table for tracking export/deletion request history and SLA timestamps. | Log export and deletion requests in `audit_logs` (`action = 'privacy.data_exported'` / `'privacy.deletion_requested'`). If formal multi-step Admin-reviewed deletion queues are required, add `data_privacy_requests` via an approved ERD/`T-02` migration. |

---

## 4. API Endpoints

| # | Method | Path | Access | Allowed Roles |
|---|---|---|---|---|
| 4.1 | `GET` | `/api/privacy/me/export` | Authenticated | `customer`, `seller`, `admin`, `super_admin`, `owner` (own data only) |
| 4.2 | `POST` | `/api/privacy/me/deletion-request` | Authenticated | `customer`, `seller` (requires current password re-confirmation; privileged roles must use governance offboarding `T-77`–`T-79`) |

---

## 5. Request & Response Contracts

- **`GET /api/privacy/me/export` (`200 OK`):** Returns `{ exportedAt, account: { userId, fullName, email, phone, role, createdAt }, addresses: [...], ordersSummary: [...], reviews: [...] }`. Logs `privacy.data_exported` in `audit_logs`.
- **`POST /api/privacy/me/deletion-request`:**
  - Body: `{ "password": "CurrentPassword123", "reason": "No longer using platform." }`.
  - Verifies password via bcrypt (`401` if wrong).
  - Checks no active `orders` (`pending_payment`, `confirmed`, `processing`, `dispatched`, `disputed`), no open `order_appeals`, and (for sellers) zero `held`/`eligible` escrow balances (`409 Conflict` `ACTIVE_OBLIGATIONS_EXIST` otherwise).
  - Executes atomic deactivation + anonymization of `users` (`full_name`, `email`, `phone`) & `customer_addresses` (preserving `order_delivery_addresses` & `escrow_transactions`), increments `token_version`, revokes `sessions`, and writes `audit_logs` (`privacy.account_deleted`).
  - Response (`200 OK`): `{ "success": true, "message": "Account deactivated and personal data anonymized." }`.

---

## 6. Testing Requirements & Acceptance Criteria

- [ ] `GET /api/privacy/me/export` returns only the caller's own data without `password_hash` or internal notes.
- [ ] `POST /api/privacy/me/deletion-request` verifies password, blocks with `409` when active orders/appeals/escrow exist, and anonymizes PII while preserving immutable financial/audit records.
- [ ] Privileged roles (`admin`, `super_admin`, `owner`) cannot self-delete via `T-90` (`403 Forbidden`).
- [ ] All Vitest and Supertest tests pass.

---

## 7. Dependencies & Out of Scope

**Previous:** `T-01`–`T-04`, `T-10`, `T-13`, `T-70`, `T-89`. **Consumed by:** `T-94` (Privacy UI).  
**Out of scope:** Privacy UI (`T-94`), profile edit endpoints (`T-17`, `T-100`).

---

## 8. Git Workflow & Completion

```bash
git checkout -b feature/T-90-personal-data-protection
```
**Task ID:** `T-90` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
