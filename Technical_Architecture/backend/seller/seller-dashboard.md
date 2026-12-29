# Task: Seller Dashboard API

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 14 — Frontend Integration and User Experience  
**Task ID:** T-96  
**Task Name:** Seller Dashboard API  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/seller/seller-dashboard.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Task Information

| Field | Value |
|---|---|
| Task ID | `T-96` |
| Task Name | Seller Dashboard API |
| Milestone | 14 — Frontend Integration and User Experience |
| Layer | Backend (Owner-Scoped Seller Aggregation API) |
| Folder | `backend/src/features/seller/` |
| Primary Read Tables | `seller_profiles`, `seller_verification_records`, `products`, `product_variants`, `product_videos`, `orders`, `order_appeals`, `chat_conversations`, `chat_participants`, `chat_messages`, `escrow_accounts`, `escrow_transactions`, `seller_payouts` |
| Planning Status | Finalized planning specification — Proposed |
| Implementation Status | Not started |
| Testing Status | Not started |
| Dependency Status | Blocked until `T-01`–`T-04`, `T-13`, `T-17`–`T-20`, `T-24`, `T-28`, `T-33`, `T-50`, `T-58`, `T-59`, `T-62`, and `T-67` are implemented and test-ready |
| Schema Dependency | Approved draft (`db_ design.md` v1.4; read-only) |

---

## 2. Objective

Provide a single, fast, **strictly seller-scoped dashboard aggregation endpoint** (`GET /api/seller/dashboard`) returning the authenticated seller's shop, verification, catalog, video, inventory, order, chat, appeal, and payout/escrow summaries for `T-99` (`/seller/dashboard`).

**Hard prohibitions:**

- **Never** accept `sellerId` from query/path params; resolve `seller_id` strictly from `seller_profiles` for `req.user.userId`.
- **Never** expose other sellers' metrics, platform clearing totals, or customer overpayment liabilities.
- **Never** allow `customer`, `admin`, `super_admin`, or `owner` to call `/api/seller/dashboard` (`403 Forbidden`).

---

## 3. API Endpoint & Contract

**Endpoint:** `GET /api/seller/dashboard`  
**Access:** Authenticated `seller` only.

**Success response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "shop": {
      "sellerId": 12,
      "shopName": "Addis Traditional Wear",
      "sellerType": "business",
      "verificationStatus": "approved",
      "payoutStatus": "active"
    },
    "catalog": { "totalProducts": 18, "approvedProducts": 15, "pendingProducts": 2, "lowStockVariants": 3 },
    "videos": { "totalVideos": 6, "approvedVideos": 5, "pendingVideos": 1 },
    "orders": { "confirmed": 2, "processing": 1, "dispatched": 4, "delivered": 19, "disputed": 1, "completed": 42 },
    "chat": { "unreadMessagesCount": 3, "activeConversations": 5 },
    "appeals": { "openAppealsCount": 1 },
    "payouts": {
      "currency": "ETB",
      "held": "950.00",
      "eligible": "1900.00",
      "pendingOrProcessingPayouts": "0.00",
      "paid": "5400.00"
    }
  }
}
```
(`held`, `eligible`, and `paid` are derived from `T-58` `escrow_transactions` via `getDerivedBalances`.)

---

## 4. Backend File Structure, Testing & Acceptance Criteria

- Files: `backend/src/features/seller/{controllers/sellerDashboard.controller.js, routes/sellerDashboard.routes.js, services/sellerDashboard.service.js, models/sellerDashboard.model.js}`.
- **Acceptance criteria:** Only `seller` can access (`403` others); zero cross-seller data leakage; escrow figures derived from `T-58` ledger; parameterized SQL; Vitest + Supertest tests pass.

**Task ID:** `T-96` | **Version:** 1.0 | **Planning Status:** Finalized planning specification — Proposed | **Implementation Status:** Not started
