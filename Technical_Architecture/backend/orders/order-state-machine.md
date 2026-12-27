# Task: Order State Machine

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 8 — Order Management and Delivery  
**Task ID:** T-51  
**Task Name:** Order State Machine  
**Version:** 1.0  
**Status:** Planning Specification — Proposed  
**Reference:** `/Technical_Architecture/backend/orders/order-state-machine.md`  
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

---

## 1. Objective

Implement the authoritative order state machine for the Ethiopian Cultural Marketplace.

The state machine must:

- define all valid order status transitions;
- define all valid payment status transitions (delegated to T-47);
- define which roles may initiate each transition;
- reject invalid or unauthorized role changes;
- record every state change in `order_status_history`;
- enforce transitions in service code and by transactional database logic;
- remain a shared utility consumed by T-47, T-50, T-53, and other tasks.

---

## 2. Order State Definitions

| State | Meaning |
|---|---|
| `pending_payment` | Order created; awaiting payment verification. |
| `confirmed` | Payment verified; order confirmed. All seller orders of a checkout are confirmed in the same transaction. |
| `processing` | Seller has begun fulfillment. |
| `dispatched` | Shipment(s) dispatched. |
| `delivered` | All shipments customer-confirmed; aggregate delivery timestamp set. |
| `cancelled` | Order cancelled before delivery. |
| `disputed` | Order under dispute/appeal. |
| `completed` | Order fully completed; appeal window elapsed; payout eligible. |

---

## 3. Allowed Order Transitions

| From | To | Initiating Role | Trigger |
|---|---|---|---|
| `pending_payment` | `confirmed` | System (T-45/T-47) | Server-side payment verification succeeds. |
| `pending_payment` | `cancelled` | System / Admin | Payment expired or failed; checkout cancelled. |
| `confirmed` | `processing` | Seller (T-50) | Seller begins fulfillment. |
| `processing` | `dispatched` | Seller (T-50) | Shipment dispatched. |
| `dispatched` | `delivered` | Customer (T-53) | Customer confirms delivery of all shipments. |
| `delivered` | `completed` | System | Appeal window elapsed; no open appeal. |
| `delivered` | `disputed` | Customer / Admin | Appeal opened within appeal window. |
| `disputed` | `completed` | Admin | Appeal resolved in seller's favor. |
| `disputed` | `cancelled` | Admin | Appeal resolved in customer's favor (refund). |

All transitions not listed above are invalid.

Repeatedly applying an already-completed result must be idempotent and must not change `updated_at` or append duplicate transition history.

---

## 4. Role-Based Transition Authorization

| Transition | Allowed Roles |
|---|---|
| `pending_payment` → `confirmed` | System only (via T-45/T-47) |
| `pending_payment` → `cancelled` | System, Admin |
| `confirmed` → `processing` | Owning seller only |
| `processing` → `dispatched` | Owning seller only |
| `dispatched` → `delivered` | Customer (order owner) only |
| `delivered` → `completed` | System only (after appeal window) |
| `delivered` → `disputed` | Customer (order owner), Admin |
| `disputed` → `completed` | Admin only |
| `disputed` → `cancelled` | Admin only |

A transition attempted by an unauthorized role must be rejected with `403`.

---

## 5. Payment State Integration

Order payment status is managed by T-47. The order state machine coordinates with payment state as follows:

1. Order creation sets `payment_status = 'pending'`.
2. Only when T-47 transitions payment to `successful` may the order transition from `pending_payment` to `confirmed`.
3. If payment transitions to `failed` or `expired`, the order may transition to `cancelled`.
4. Payment refund transitions (`partially_refunded`, `refunded`) do not directly change order status unless an appeal resolution requires it.

---

## 6. Delivery State Integration

Order delivery status is managed by T-52/T-53. The order state machine coordinates as follows:

1. An order may have multiple shipments (deliveries).
2. `dispatched` status on the order requires at least one shipment dispatched.
3. `delivered` status on the order requires all shipments customer-confirmed.
4. `delivered_at` on the order is an aggregate timestamp set after all shipments are confirmed.
5. Appeal window expiry is calculated per-shipment from customer-confirmed delivery time.

---

## 7. API Documentation

T-51 is not a standalone HTTP endpoint. It is a shared service/utility consumed by other tasks.

### 7.1 Internal Service Method

**Method:** `validateTransition(entityType, currentStatus, targetStatus, actorRole, actorId, ownerId)`

**Authentication:** N/A (server-side)

**Parameters**

| Parameter | Type | Required | Description |
|---|---|---|---|
| entityType | String | Yes | `order`, `payment`, or `delivery`. |
| currentStatus | String | Yes | Current status value. |
| targetStatus | String | Yes | Requested target status. |
| actorRole | String | Yes | Role of the actor attempting the transition. |
| actorId | Integer | Yes | User ID of the actor. |
| ownerId | Integer | No | Owner of the resource (for ownership checks). |

**Response:** `{ valid: boolean, reason: string }`

### 7.2 Internal Service Method

**Method:** `transitionOrder(orderId, targetStatus, actorId, notes, transactionClient)`

**Authentication:** N/A (server-side)

**Parameters**

| Parameter | Type | Required | Description |
|---|---|---|---|
| orderId | Integer | Yes | Order ID to transition. |
| targetStatus | String | Yes | Target order status. |
| actorId | Integer | Yes | User ID performing the transition. |
| notes | String | No | Transition notes. |
| transactionClient | PoolClient | Yes | Transaction client for atomic update + history. |

**Response:** Updated order object or error.

---

## 8. Backend File Structure

```text
backend/
└── src/
    └── features/
        └── orders/
            ├── services/
            │   └── order-state-machine.service.js
            └── utils/
                └── transition-rules.js
```

### File Responsibilities

| File | Responsibility |
|---|---|
| `order-state-machine.service.js` | Validate transitions, enforce role authorization, execute state changes with history |
| `transition-rules.js` | Define allowed transitions, role permissions, and validation logic |

---

## 9. Implementation Instructions

1. Define the allowed transition map in `transition-rules.js`.
2. Define role-based authorization for each transition.
3. Implement `validateTransition` to check if a transition is allowed for the given role.
4. Implement `transitionOrder` to:
   - Validate the transition using `validateTransition`.
   - Update `orders.order_status` within a transaction.
   - Insert a row into `order_status_history` with actor, old status, new status, and notes.
   - Update relevant timestamps (`confirmed_at`, `delivered_at`, etc.).
5. Reject malformed/unknown status values with `400 Bad Request` and invalid transitions from the current state with `409 Conflict`.
6. Reject unauthorized transitions with `403`.
7. Ensure idempotency: repeated application of the same transition must not create duplicate history entries.
8. Use parameterized SQL for all database operations.
9. Use the shared PostgreSQL connection pool from T-01.

---

## 10. Database Requirements

Use the existing database design defined in T-02. **All table and column definitions below are subject to verification against the T-02 ERD.**

**Existing tables (ERD-aligned):**

- `orders` (order_id, order_status, payment_status, confirmed_at, delivered_at, cancelled_at, cancellation_reason, appeal_window_expires_at, appeal_status, payout_eligibility_status, updated_at).
- `order_status_history` (history_id, order_id, old_status, new_status, changed_by_user_id, notes, created_at).

**Database constraints (ERD-verified):**

- Order status must be one of: `pending_payment`, `confirmed`, `processing`, `dispatched`, `delivered`, `cancelled`, `disputed`, `completed`.
- Payment status must be one of: `pending`, `successful`, `failed`, `expired`, `partially_refunded`, `refunded`.
- Order status history must reference orders.order_id.
- Transition order is enforced in the service layer (ERD rule).

---

## 11. Security Requirements

- Validate the actor's role before allowing any transition.
- Resolve the seller ID from the authenticated principal; never accept from client.
- Enforce ownership checks for seller and customer transitions.
- System transitions (payment verification, expiry) are triggered by server-side processes only.
- Admin transitions require Admin or Super Admin role.
- Use parameterized SQL for all database operations.
- Do not expose internal state machine details in error responses.

---

## 12. Dependencies

**Previous tasks**

| Task ID | Task Name |
|---|---|
| T-01 | Project Backend Foundation |
| T-02 | Database Schema and Migrations |
| T-03 | Database Constraints and Seed Data |
| T-04 | Shared API Infrastructure |
| T-13 | Role and Permission Enforcement |
| T-40 | Multi-Seller Checkout |
| T-41 | Checkout Snapshot Persistence |
| T-42 | Seller Child-Order Creation |
| T-47 | Payment State Management |

**Related tasks**

| Task ID | Task Name | Relationship |
|---|---|---|
| T-45 | Telebirr Adapter | Triggers payment → confirmed transition |
| T-47 | Payment State Management | Coordinates payment state with order state |
| T-50 | Seller Order Fulfillment | Consumes transition validation |
| T-52 | Delivery Management | Coordinates delivery state with order state |
| T-53 | Delivery Confirmation | Triggers dispatched → delivered transition |
| T-58 | Escrow / Payout Eligibility | Depends on completed state |

---

## 13. Testing Requirements

Test:

- valid order transitions for each allowed path;
- invalid transitions from current state rejected with `409 Conflict`; unknown/malformed status values rejected with `400 Bad Request`;
- unauthorized role transitions rejected with `403`;
- idempotent repeated transitions;
- `order_status_history` row created on every transition;
- transaction rollback on transition failure;
- role-based authorization for each transition;
- ownership enforcement for seller and customer transitions;
- system-only transitions not callable by users;
- parameterized SQL behavior;
- sanitized error responses;
- Vitest unit tests for transition rules;
- Supertest integration tests for transition endpoints.

---

## 14. Acceptance Criteria

- [ ] Order state machine defined with all valid transitions.
- [ ] Role-based authorization enforced for each transition.
- [ ] Unknown/malformed status values rejected with `400`; invalid transitions from current state rejected with `409`.
- [ ] Unauthorized transitions rejected with `403`.
- [ ] `order_status_history` recorded on every transition.
- [ ] State transitions executed within a transaction.
- [ ] Idempotent repeated transitions handled.
- [ ] Payment state integration coordinated.
- [ ] Delivery state integration coordinated.
- [ ] SQL parameterized and errors sanitized.
- [ ] Vitest and Supertest tests pass.

---

## 15. Git Workflow

```bash
git checkout main
git pull origin main

git checkout -b feature/T-51-order-state-machine

# Make your changes
git add .
git commit -m "[T-51] Implement order state machine"

git push origin feature/T-51-order-state-machine
```

Create a Pull Request from:

`feature/T-51-order-state-machine`

into `main`.

---

## 16. PR Checklist

```markdown
- [ ] Code compiles with no errors.
- [ ] Backend starts successfully.
- [ ] All valid transitions defined.
- [ ] Role authorization enforced.
- [ ] Invalid transitions rejected.
- [ ] Unauthorized transitions rejected.
- [ ] order_status_history recorded.
- [ ] Transitions in transaction.
- [ ] Idempotency handled.
- [ ] SQL parameterized.
- [ ] Error responses sanitized.
- [ ] Vitest and Supertest tests pass.
- [ ] All acceptance criteria met.
```

---

## 17. Out of Scope

- Payment state machine definition (T-47).
- Delivery state machine details (T-52).
- Seller order fulfillment API (T-50).
- Customer delivery confirmation (T-53).
- Escrow and payout eligibility (T-58).
- Frontend order status display.

---

## 18. Completion and Approval

**Task ID:** T-51  
**Task Name:** Order State Machine  
**Milestone:** 8 — Order Management and Delivery  
**Version:** 1.0

**Planning Status:** Planning specification.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Dependency Status:** Blocked until T-01, T-02, T-03, T-04, T-13, T-40, T-41, T-42, T-47 are implemented and test-ready.

---

**Important:** T-51 implements the authoritative order state machine. It defines all valid order status transitions, role-based authorization, and coordinates with payment (T-47) and delivery (T-52/T-53) state. It is a shared service consumed by T-45, T-47, T-50, and T-53. All transitions are recorded in `order_status_history` within a transaction.
