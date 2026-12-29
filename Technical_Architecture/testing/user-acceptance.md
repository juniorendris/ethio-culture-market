# Task: User Acceptance Testing

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 15 — Testing, Deployment, and Production Handover  
**Task ID:** T-108  
**Task Name:** User Acceptance Testing  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/testing/user-acceptance.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-108` |
| Task Name | User Acceptance Testing |
| Milestone | 15 — Testing, Deployment, and Production Handover |
| Layer | End-to-End QA & Stakeholder Sign-Off (on `staging`) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-102`–`T-107` are complete |

---

## 2. Objective

Execute end-to-end **User Acceptance Testing (UAT)** on `staging` across all **five actor workflows** against every approved acceptance criterion in `SRS v1.4` and `02_PROJECT_SCOPE.md` §9:

1. **Customer:** Registration/login/verification → product search & short-video discovery → moderated chat (including blocked phone/link warning) → multi-seller cart & atomic checkout → Telebirr verified payment (plus overpayment request) → shipment tracking & manual OTP/in-app delivery confirmation → 24h appeal submission & evidence → purchase-verified review → privacy export/deletion.
2. **Seller:** Registration & verification dossier → approval gating → product/variant/video creation → order fulfillment & shipments → appeal hold visibility → payout dashboard (`held` → `eligible` → manual `paid`).
3. **Admin:** Permission-gated queue access → seller/product/video/review moderation → appeal resolution (`refund`, `partial_refund`, `release_to_seller`) → chat violation resolution → manual payout verification & excess-refund review.
4. **Super Admin:** Admin creation/suspension & live permission revocation → operational oversight → audit log viewing → delegated settings only.
5. **Owner:** Read-only operational views → reconciled finance reports → Super Admin lifecycle management → system settings & role delegations → emergency Admin override → designated succession & recovery.

---

## 3. Acceptance Criteria & Completion

- [ ] All 5 actor UAT scenarios pass on `staging` with documented evidence.
- [ ] All unresolved Owner business decisions (tax, discounts, alternate delivery-fee rules, legal escrow approval) are either confirmed or explicitly documented as disabled/deferred.
- [ ] Stakeholder UAT sign-off is recorded prior to `T-109`.

**Task ID:** `T-108` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
