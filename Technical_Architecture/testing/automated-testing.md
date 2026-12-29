# Task: Automated Backend Testing

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 15 — Testing, Deployment, and Production Handover  
**Task ID:** T-102  
**Task Name:** Automated Backend Testing  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/testing/automated-testing.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-102` |
| Task Name | Automated Backend Testing |
| Milestone | 15 — Testing, Deployment, and Production Handover |
| Layer | Testing / QA (Unit, Integration & HTTP Contract Suites) |
| Folder | `backend/tests/` |
| Tooling | Vitest, Supertest, isolated PostgreSQL test database (`T-01`), deterministic fixtures/factories |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until backend modules (`T-01`–`T-98`) are implemented |

---

## 2. Objective

Execute and enforce the complete **automated backend test suite** (`NFR-13`, `T-01` §4) against an isolated PostgreSQL test database (never staging or production), achieving **>= 80% coverage** across statements, branches, functions, and lines:

1. **Authentication & RBAC Negative Tests (`T-08`–`T-14`, `T-77`–`T-82`, `T-88`):** Verify unauthenticated `401`, cross-tenant/unauthorized-role `403`, immediate `token_version` revocation, `Owner` read-only operational enforcement, and single-active-Owner constraint.
2. **Catalog, Video & Inventory (`T-17`–`T-28`, `T-33`–`T-36`):** Verify unapproved seller publishing blocks, price `> 0`, non-negative stock, and moderation exclusion.
3. **Cart, Multi-Seller Checkout & Concurrency (`T-39`–`T-42`):** Verify atomic multi-seller child-order creation, all-or-nothing stock failure rollback, 15-minute reservation TTL, 3-unpaid-checkout limit, and **concurrent checkout overselling prevention** (`Promise.all`).
4. **Telebirr Payment, Idempotency & Overpayment (`T-45`–`T-47`):** Verify server-side verification, spoofed redirect rejection, duplicate callback/key idempotency, late-payment re-reservation/refund, underpayment rejection, and overpayment preservation in `CUSTOMER_REFUND_PAYABLE`.
5. **Delivery, Appeals, Escrow & Payouts (`T-50`–`T-54`, `T-58`–`T-63`):** Verify manual-only delivery confirmation, 24h appeal window freeze, proportional commission reversal, undelivered-only shipment-fee refunds, balanced double-entry journals, immutability triggers, and duplicate-payout prevention.
6. **Chat Policy, Reviews & Audit (`T-67`–`T-70`, `T-73`–`T-74`, `T-89`–`T-92`):** Verify Ethiopic/zero-width/spaced phone/link blocking, verified-purchaser reviews, and append-only `audit_logs`.

---

## 3. Acceptance Criteria & Completion

- [ ] 100% of Vitest unit and Supertest integration suites pass in CI against an isolated test DB.
- [ ] Code coverage meets or exceeds **80%** (statements, branches, functions, lines).
- [ ] All RBAC negative tests, concurrency overselling tests, Telebirr idempotency/overpayment tests, and escrow/appeal-freeze tests pass without skipped assertions.

**Task ID:** `T-102` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
