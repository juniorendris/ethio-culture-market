# Task: Responsive and Accessible Layout Completion

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 14 — Frontend Integration and User Experience  
**Task ID:** T-101  
**Task Name:** Responsive and Accessible Layout Completion  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/testing/responsive-accessibility.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-101` |
| Task Name | Responsive and Accessible Layout Completion |
| Milestone | 14 — Frontend Integration and User Experience |
| Layer | Frontend (Shared Layouts, Tailwind Breakpoints & A11y Standards across all pages) |
| Folder | `frontend/src/shared/` & all `frontend/src/features/*` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-06`, `T-07`, and role feature pages (`T-15`–`T-100`) are implemented |

---

## 2. Objective

Ensure every public, customer, seller, admin, super-admin, and owner page meets consistent **responsive design** (`NFR-04`) and **accessibility** (`NFR-03`) standards:

1. **Responsive Viewports (`desktop`, `tablet`, `mobile`):**
   - Mobile (`360px–639px`): single-column stacked cards, touch-friendly controls (`>= 44×44px`), mobile navigation drawer, no horizontal overflow.
   - Tablet (`640px–1023px`): adaptive 2-column grids and collapsible sidebars.
   - Desktop (`>= 1024px`): full navigation, split-pane chat/review drawers, and structured data tables.
2. **Keyboard Navigation & Focus Management:**
   - Full `Tab` / `Shift+Tab` / `Enter` / `Escape` support across menus, dropdowns, modals, drawers, star ratings, and video feed controls.
   - Visible `:focus-visible` focus rings on all interactive elements; skip-to-main-content link; focus trapping in open modals/drawers.
3. **Semantic HTML & Form Feedback:**
   - Proper landmark roles (`<header>`, `<nav>`, `<main>`, `<footer>`), single `<h1>` per page, sequential headings, `<label htmlFor>` associations, `aria-describedby` for inline errors, `role="alert"` for error banners, and `aria-live="polite"` for async status updates.
   - Sufficient color contrast (`>= 4.5:1` normal text, `>= 3:1` large text/UI controls) across status badges and `Owner` read-only vs. governance banners.

---

## 3. Verification & Acceptance Criteria

- [ ] Zero horizontal scrollbars at `360px`, `768px`, and `1280px` across all routes.
- [ ] All interactive controls are keyboard-reachable with visible focus indicators.
- [ ] Modals/drawers trap focus and close on `Escape`, returning focus to the trigger element.
- [ ] Forms expose programmatic labels, inline validation messages, and `aria-live` announcements.
- [ ] Automated accessibility audit (e.g., `axe-core` / Vitest-axe) passes with zero critical/serious violations across all role pages.

**Task ID:** `T-101` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
