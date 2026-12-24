# Task: Seller Child-Order Creation

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 6 — Shopping Cart and Multi-Vendor Checkout  
**Task ID:** T-42  
**Task Name:** Seller Child-Order Creation  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/backend/orders/seller-child-orders.md` (proposed)  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Atomically create one seller-specific order per seller under the parent customer checkout, with one or more planned shipments per order. Reject the complete checkout if any stock check fails.

This task consumes the outputs of T-40 (checkout, orders, planned shipments) and T-41 (immutable snapshots) within the same transaction.

---

## 2. API Documentation

No standalone HTTP endpoint. T-42 is an internal step invoked within the T-40 checkout transaction.

---

## 3. Backend File Structure

```text
backend/
└── src/
    └── modules/
        └── orders/
            ├── services/
            │   └── sellerChildOrder.service.js
            └── models/
                └── sellerChildOrder.model.js
```

---

## 4. Implementation Instructions

1. Receive the parent checkout ID and order groups from T-40.
2. For each seller, create one child order linked to the parent checkout.
3. Create one or more planned shipments per child order.
4. Link order items and shipment items created by T-41.
5. All operations within the T-40 transaction; rollback on any failure.

---

## 5. Dependencies

Previous: T-01, T-02, T-03, T-04, T-13, T-40, T-41.  
Future: T-49, T-50, T-52.

---

## 6. Out of Scope

- Checkout orchestration (T-40).
- Snapshot persistence (T-41).
- Delivery execution (T-52).

---

## 7. Completion and Approval

**Task ID:** T-42  
**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Dependency Status:** Blocked until T-40 and T-41 are implemented and test-ready.
