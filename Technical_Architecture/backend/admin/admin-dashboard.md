# Task: Admin Dashboard API

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 14 — Frontend Integration and User Experience  
**Task ID:** T-97  
**Task Name:** Admin Dashboard API  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/admin/admin-dashboard.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-97` |
| Task Name | Admin Dashboard API |
| Milestone | 14 — Frontend Integration and User Experience |
| Layer | Backend (Permission-Gated Admin Operational Overview API) |
| Folder | `backend/src/features/admin/` |
| Primary Read Tables | `users`, `seller_verification_records`, `products`, `product_videos`, `orders`, `order_appeals`, `chat_violation_events`, `product_reviews` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-19`, `T-25`, `T-35`, `T-60`, `T-69`, `T-74`, and `T-81` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4; read-only) |

---

## 2. Objective

Provide permission-gated operational detail feeds (`GET /api/admin/dashboard/overview`) complementing `T-81` (`GET /api/admin/dashboard`), returning recent actionable items (users, seller applications, catalog/videos, orders, appeals, chat violation alerts) **strictly filtered by the Admin's active `user_permissions`**.

**Hard prohibitions:**

- **Never** return operational data for a module the caller lacks permission for (`T-13`, `T-80`).
- **Never** expose `Admin` management, `Super Admin` management, or `Owner` succession data.
- **Never** allow `customer` or `seller` access (`403 Forbidden`).

---

## 3. API Endpoint & Contract

**Endpoint:** `GET /api/admin/dashboard/overview`  
**Access:** `admin` (permission-filtered), `super_admin`, read-only `owner` (`customer`/`seller` → `403`).  
**Query parameters:** `limitPerSection` (integer `1..20`, default `5`).

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "permissions": ["manage_appeals", "view_chat_reports"],
    "recentAppeals": [
      { "appealId": 14, "appealNumber": "APL-2026-000014", "appealStatus": "submitted", "disputedAmount": "1000.00", "submittedAt": "2026-01-04T15:20:00Z" }
    ],
    "recentChatViolations": [
      { "violationId": 42, "violationType": "phone_number", "severity": "high", "violationStatus": "open", "createdAt": "2026-01-08T10:15:00Z" }
    ]
  }
}
```
(Sections included only when caller holds `manage_customers`, `manage_sellers`, `approve_products`, `moderate_product_videos`, `manage_orders`, `manage_appeals`, `view_chat_reports`/`moderate_chat`, or `moderate_reviews`.)

---

## 4. Backend File Structure, Testing & Acceptance Criteria

- Files: `backend/src/features/admin/{controllers/adminDashboard.controller.js, routes/adminDashboard.routes.js, services/adminDashboard.service.js, models/adminDashboard.model.js}`.
- **Acceptance criteria:** Strictly filters sections by active permissions; `customer`/`seller` denied `403`; parameterized SQL; Vitest + Supertest tests pass.

**Task ID:** `T-97` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
