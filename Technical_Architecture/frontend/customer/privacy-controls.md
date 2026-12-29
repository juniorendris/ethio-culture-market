# Task: Privacy and Data Request Interface

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 13 — Security, Audit Logging, and Compliance  
**Task ID:** T-94  
**Task Name:** Privacy and Data Request Interface  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/customer/privacy-controls.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-94` |
| Task Name | Privacy and Data Request Interface |
| Milestone | 13 — Security, Audit Logging, and Compliance |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/account/privacy/` |
| Route | `/account/privacy` |
| Backend APIs | `T-90` (`GET /api/privacy/me/export`, `POST /api/privacy/me/deletion-request`), `T-100` / `T-17` (profile correction links) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-16`, `T-90`, and `T-100` are implemented and test-ready |

---

## 2. Objective

Build the account privacy & personal-data control page at **`/account/privacy`** so authenticated users can:

1. **Profile Correction:** Navigate directly to `/account/profile` (`T-100`) or `/seller/profile` (`T-22`) to update inaccurate personal data.
2. **Personal Data Access / Export:** Trigger `GET /api/privacy/me/export` and download their personal-data JSON archive cleanly without exposing secrets.
3. **Account Deletion Request (`customer` & `seller`):** Submit `POST /api/privacy/me/deletion-request` with current `password` confirmation and optional `reason`, displaying clear `409 Conflict` (`ACTIVE_OBLIGATIONS_EXIST`) guidance if active orders, open appeals, or unsettled escrow balances prevent deletion, and logging out immediately on success (`T-16`). (Hide deletion form for `admin`/`super_admin`/`owner` with notice that privileged accounts use governance offboarding.)

---

## 3. Frontend Route & File Structure

| Route | Component | Access |
|---|---|---|
| `/account/privacy` | `PrivacyControlsPage.jsx` | Authenticated user (`401 → /login`) |

```text
frontend/src/
├── api/privacy.api.js
├── hooks/usePrivacy.js
└── features/account/privacy/
    ├── components/{DataExportCard.jsx, AccountDeletionModal.jsx}
    └── pages/PrivacyControlsPage.jsx
```

---

## 4. Testing, Acceptance Criteria & Completion

- [ ] Supports personal data export download (`GET /api/privacy/me/export`).
- [ ] Links to profile correction (`/account/profile` or `/seller/profile`).
- [ ] Deletion modal requires current password, handles `409 ACTIVE_OBLIGATIONS_EXIST` cleanly, and logs out on `200 OK`.
- [ ] Hides self-deletion for `admin`/`super_admin`/`owner`.
- [ ] Vitest + RTL tests pass; accessible (`T-101`).

**Task ID:** `T-94` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
