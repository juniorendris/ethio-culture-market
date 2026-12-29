# Task: Owner Recovery and Succession Interface

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 12 — Admin, Super Admin, and Owner Governance  
**Task ID:** T-87  
**Task Name:** Owner Recovery and Succession Interface  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/frontend/platform-owner/owner-recovery.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-87` |
| Task Name | Owner Recovery and Succession Interface |
| Milestone | 12 — Admin, Super Admin, and Owner Governance |
| Layer | Frontend (React / Vite / Tailwind / TanStack Query / Axios / React Router) |
| Folder | `frontend/src/features/owner/recovery/` |
| Routes | `/owner/succession`, `/owner/recovery` |
| Backend APIs | `T-77` (`GET /api/owner/governance/status`, `POST /api/owner/succession/designate`, `POST .../verify`, `POST .../revoke`, `POST .../transfer`, `GET /api/owner/recovery`, `POST /api/owner/recovery/initiate`, `POST .../complete`), `T-14` (step-up auth) |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, `T-14`, `T-15`, `T-16`, and `T-77` are implemented and test-ready |

---

## 2. Objective

Build the protected Owner handover and formal recovery interfaces at **`/owner/succession`** and **`/owner/recovery`**:

1. **`/owner/succession` (Designated Succession & Handover):**
   - Display current active `Owner` status, designated successor (`owner_successors`: `pending_verification`, `verified`, `revoked`), and timestamps (`T-77`).
   - Allow the active `Owner` (with `T-14` step-up authentication) to designate a successor (`POST .../designate`), revoke a pending/verified successor (`POST .../revoke`), and execute an atomic ownership transfer (`POST .../transfer` requiring explicit `"TRANSFER_OWNERSHIP"` confirmation phrase + step-up).
   - Allow a designated successor to verify acceptance (`POST .../verify`) when authenticated as that successor.
2. **`/owner/recovery` (Formal Owner Recovery):**
   - Display formal recovery events (`owner_recovery_events`) and clear guidance explaining that ordinary email/phone OTP resets (`T-12`) cannot recover the Owner account.
   - Support initiating and completing verified formal recovery (`designated_successor` or `formal_identity_recovery`) through `T-77` endpoints without exposing plaintext credentials or secrets.

---

## 3. Frontend Routes

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/owner/succession` | `OwnerSuccessionPage.jsx` | Active `owner` (or designated successor for verify) | Designate, verify, revoke, and execute atomic ownership transfer |
| `/owner/recovery` | `OwnerRecoveryPage.jsx` | Active `owner` or verified recovery flow | Formal Owner recovery initiation, verification status, and completion |

---

## 4. Page Behavior & Safety Controls

- **Step-Up Authentication (`T-14`):** All succession writes require active step-up verification.
- **Ownership Transfer Guard:** Require typing `"TRANSFER_OWNERSHIP"` and acknowledging that the current Owner's active session will be revoked immediately upon atomic swap.
- **Zero Secret Exposure:** Never render or store plaintext OTPs, recovery secrets, or password hashes.

---

## 5. Frontend File Structure

```text
frontend/
└── src/
    ├── api/
    │   └── ownerRecovery.api.js
    ├── hooks/
    │   └── useOwnerRecovery.js
    └── features/
        └── owner/
            └── recovery/
                ├── components/
                │   ├── SuccessorStatusCard.jsx
                │   ├── DesignateSuccessorForm.jsx
                │   ├── TransferOwnershipModal.jsx
                │   └── RecoveryEventsTable.jsx
                └── pages/
                    ├── OwnerSuccessionPage.jsx
                    └── OwnerRecoveryPage.jsx
```

---

## 6. Testing Requirements

| # | Test Scenario | Expected Result |
|---|---|---|
| 1 | Active `owner` designates & revokes successor on `/owner/succession` | Calls `T-77` endpoints with step-up auth; updates `SuccessorStatusCard`. |
| 2 | Ownership transfer requires `"TRANSFER_OWNERSHIP"` confirmation | Submit disabled until exact phrase entered; calls `POST .../transfer`. |
| 3 | `super_admin` (non-successor), `admin`, `seller`, `customer` visits `/owner/succession` | `403` unauthorized state. |
| 4 | `/owner/recovery` renders recovery events & formal initiation flow | Calls `GET /api/owner/recovery` and `POST .../initiate` without exposing secrets. |
| 5 | Responsive & keyboard accessibility (`T-101`) | Accessible forms, modal focus trap, mobile layout. |

---

## 7. Acceptance Criteria

- [ ] `/owner/succession` supports designate, verify, revoke, and confirmed atomic transfer via `T-77` with `T-14` step-up auth.
- [ ] `/owner/recovery` supports formal recovery status viewing, initiation, and completion without ordinary OTP bypass.
- [ ] Unauthorized roles receive `403` state.
- [ ] All Vitest and React Testing Library tests in §6 pass.

---

## 8. Dependencies

**Previous tasks:** `T-06`, `T-07`, `T-14`, `T-15`, `T-16`, `T-77`.  
**Related tasks:** `T-85` (Owner Dashboard), `T-101`.

---

## 9. Out of Scope

- Super Admin CRUD (`T-86`), System Settings (`T-95`), ordinary password recovery (`T-15`).

---

## 10. Git Workflow

```bash
git checkout main
git pull origin main
git checkout -b feature/T-87-owner-recovery-succession-ui

git add .
git commit -m "[T-87] Implement owner recovery and succession interfaces"
git push origin feature/T-87-owner-recovery-succession-ui
```

---

## 11. Completion and Approval

**Task ID:** `T-87` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
