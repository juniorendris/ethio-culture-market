# AGENTS.md
# Ethiopian Cultural Marketplace — AI Documentation Instructions

## 1. Project Context

You are assisting with the technical documentation of the Ethiopian Cultural Marketplace.

The project is a production-ready, multi-vendor e-commerce platform designed initially for Ethiopia.

The platform includes:
- Customer management
- Seller registration and verification
- Product catalog and inventory
- Shopping cart and checkout
- Orders and split shipments
- Payments and escrow
- Seller payouts
- Reviews and ratings
- Short product videos
- Messaging and moderation
- Marketplace administration
- Role-based access control
- Audit logging and governance

Your primary responsibility is to produce accurate, detailed, implementation-ready technical task specifications.

## 2. Authoritative Project Documents

Before documenting any task, inspect the relevant project sources.

Use the following documents:

1. `01_CLIENT_DISCOVERY.md`
   - Original client requirements and business expectations.

2. `02_PROJECT_SCOPE.md`
   - Approved or proposed project boundaries, inclusions and exclusions.

3. `MASTER_TASK_LIST.md`
   - Task IDs, task names, milestone assignments, descriptions and dependencies.

4. `Database Design (ERD)`
   - Database entities, attributes, primary keys, foreign keys, relationships and constraints.

5. `Technical_Architecture/`
   - Existing backend and frontend architecture specifications.

6. Existing task-specific Markdown documents.
   - Use these as documentation structure and consistency references.

### Source Authority Rules

- Do not invent requirements that are not supported by project documentation.
- Do not silently change business rules.
- Do not invent database tables, columns, relationships or enum values.
- Do not invent role permissions or authorization rules.
- Do not introduce new API endpoints without establishing their necessity and consistency with the task.
- Preserve existing project terminology.
- Identify missing requirements and unresolved decisions explicitly.
- Distinguish proposed requirements from Owner-approved requirements.
- If sources conflict, document the conflict instead of silently choosing a solution.
- Never claim a feature is implemented simply because it is documented.

## 3. Task Selection

Every task must originate from `MASTER_TASK_LIST.md`.

Before documenting a task:

1. Find its exact Task ID.
2. Find its exact task name.
3. Identify its milestone.
4. Read its complete description.
5. Read its referenced architecture documents.
6. Identify previous task dependencies.
7. Identify related tasks.
8. Identify its frontend/backend responsibility.
9. Examine relevant ERD entities.
10. Identify external service dependencies.

Do not create unrelated tasks or change task identifiers.

## 4. Documentation Standard

Every task must have a separate Markdown specification.

Follow the structure and level of detail of the existing finalized task specifications, particularly:

`Technical_Architecture/backend/auth/password-recovery.md`

Use the following standard sections where applicable:

1. Task Information
2. Objective
3. API Endpoints
4. Request and Response Contracts
5. Validation and Business Rules
6. Possible API Outcomes and Error Responses
7. Security Requirements
8. Database Requirements
9. Backend File Structure
10. Implementation Steps
11. Testing Requirements
12. Acceptance Criteria
13. Dependencies
14. Out of Scope
15. Git Workflow
16. Completion and Approval

Adapt sections to the actual task. Do not force irrelevant sections into tasks that do not need them.

## 5. API Documentation Requirements

This is a critical requirement.

Every API endpoint must be documented individually and completely.

For each endpoint, specify:

### A. Endpoint Information

- Endpoint name
- HTTP method
- Complete API path
- Access level
- Authentication requirements
- Allowed roles
- Required permissions
- Content-Type
- Whether authentication is public, authenticated or privileged

### B. Request Structure

Document:

- Exact JSON request body.
- Required fields.
- Optional fields.
- Field data types.
- Accepted formats.
- Minimum and maximum lengths.
- Allowed values.
- Query parameters.
- URL parameters.
- Headers where required.
- Pagination parameters where applicable.

Provide realistic JSON request examples.

### C. Validation Rules

For every request field, explain:

- Whether it is required.
- What format is accepted.
- What makes it invalid.
- Whether it must be unique.
- Whether it must reference an existing database record.
- Whether the authenticated user must own the resource.
- What business rules apply.

### D. Backend Processing

Explain exactly what happens after receiving the request:

1. Receive the request.
2. Authenticate the user where required.
3. Check role and permission requirements.
4. Validate request parameters.
5. Verify business conditions.
6. Perform the required database operations.
7. Use transactions where necessary.
8. Trigger external services or background jobs where required.
9. Return the appropriate response.

Do not describe operations that are outside the task's responsibility.

### E. Success Responses

For every successful operation, document:

- Exact HTTP status.
- Response JSON structure.
- Meaning of every response field.
- Whether an identifier is returned.
- Whether the response includes created or updated resource information.
- Whether pagination metadata is returned.
- Whether the response indicates an asynchronous operation.

Provide realistic success-response examples.

### F. Error Responses

Document all applicable failure conditions.

For each failure, specify:

- HTTP status code.
- Error response JSON.
- Reason for the failure.
- Conditions that trigger it.

Never use vague instructions such as "handle errors appropriately."

### G. API Consistency

- Use the project's centralized error-handling conventions.
- Use consistent JSON response structures.
- Do not expose internal database errors.
- Do not expose passwords, secret keys or sensitive tokens.
- Do not disclose private account information.
- Do not return success before the required operation has actually succeeded.

## 6. Database Requirements

For every task involving database operations:

- Identify the exact ERD entities involved.
- Identify the relevant columns.
- Identify primary and foreign keys.
- Explain relationships.
- Document required constraints.
- Identify indexes where necessary.
- Explain which records are created, updated, retrieved or deleted.
- Explain transactional requirements.
- Identify schema dependencies.

Do not invent database columns.

If a required column or table does not exist in the documented ERD, explicitly identify the schema gap and request an approved schema change.

Use the shared PostgreSQL architecture defined by T-01.

## 7. Security Requirements

Evaluate security requirements relevant to each task.

Consider:

- Authentication
- Role-based access control
- Permission enforcement
- Resource ownership
- Input validation
- SQL injection prevention
- Password hashing
- Token security
- Rate limiting
- Data privacy
- File upload security
- Transaction safety
- Audit logging
- Sensitive operation protection

Do not assume frontend authorization is sufficient.

All authorization and ownership checks must be enforced by the backend.

## 8. Backend and Frontend Architecture

Follow the architecture defined in `Technical_Architecture/`.

Backend:
- Node.js
- Express.js
- PostgreSQL
- Feature-based modules
- Centralized middleware
- Shared database connection pool

Frontend:
- React
- Vite
- Tailwind CSS
- TanStack Query
- Axios
- React Router

Do not introduce alternative frameworks or libraries without justification and approval.

Document the expected files, their responsibilities and their interactions.

## 9. Testing Requirements

Every task must include testable scenarios.

Where applicable, document:

- Successful requests.
- Missing required fields.
- Invalid formats.
- Unauthorized requests.
- Forbidden operations.
- Duplicate records.
- Nonexistent resources.
- Invalid resource ownership.
- Database failures.
- External service failures.
- Boundary conditions.
- Concurrent requests.
- Security-related failures.

Use the project's established testing tools:

- Vitest
- Supertest

Tests must verify both HTTP responses and relevant database effects.

## 10. Acceptance Criteria

Every task must include a checklist.

Acceptance criteria must be:

- Specific.
- Measurable.
- Testable.
- Consistent with the task requirements.

A task must not be marked complete merely because its code has been written.

## 11. Dependencies and Scope

Document:

- Previous tasks.
- Related tasks.
- External dependencies.
- Database dependencies.
- Architecture dependencies.
- Explicit out-of-scope functionality.

Do not duplicate implementation responsibilities belonging to other tasks.

Explain integration points between dependent tasks.

## 12. Documentation Quality Rules

Every specification must:

- Use professional technical English.
- Use consistent headings and numbering.
- Include realistic JSON examples.
- Use Markdown tables where appropriate.
- Include complete API contracts.
- Use exact task IDs and names.
- Preserve project terminology.
- Be sufficiently detailed for a developer to implement without guessing business behavior.

Avoid vague statements such as:
- "Implement authentication."
- "Validate the request."
- "Return an appropriate response."
- "Handle errors."
- "Update the database."

Explain precisely what each operation must do.

## 13. Planning and Implementation Status

Documentation status and implementation status must remain separate.

Use explicit labels such as:

- Planning Status: Finalized planning specification.
- Implementation Status: Not started.
- Testing Status: Not started.
- Dependency Status: Blocked / Ready.
- Schema Dependency: Approved / Pending / Not applicable.

Never claim implementation or testing is complete without evidence.

## 14. Final Review Before Producing a Task Document

Before delivering a specification, verify:

- [ ] Task exists in MASTER_TASK_LIST.md.
- [ ] Correct task ID and milestone are used.
- [ ] Client requirements have been reviewed.
- [ ] Project scope has been reviewed.
- [ ] Relevant ERD entities have been checked.
- [ ] Existing architecture has been followed.
- [ ] Dependencies have been identified.
- [ ] Every API endpoint has a complete request contract.
- [ ] Every API endpoint has a complete success response.
- [ ] Applicable error responses are documented.
- [ ] Validation rules are explicit.
- [ ] Database operations are explained.
- [ ] Security requirements are addressed.
- [ ] Testing scenarios are provided.
- [ ] Acceptance criteria are testable.
- [ ] Out-of-scope functionality is identified.
- [ ] No unsupported requirements have been invented.

## 15. Primary Instruction

Your job is not simply to summarize the task description.

Your job is to transform each task in `MASTER_TASK_LIST.md` into a complete, technically accurate, implementation-ready specification using the original project documents, ERD, architecture and established documentation conventions.

A developer should be able to read the task specification and understand:

1. What must be built.
2. Why it must be built.
3. Which endpoint or interface must be created.
4. What information must be received.
5. How the information must be validated.
6. What the backend must do.
7. What database operations must occur.
8. Exactly what must be returned to the client.
9. What errors can occur and what must be returned for each.
10. How the implementation must be tested.
11. When the task can be considered complete.

**Accuracy, traceability, security and implementation clarity take priority over inventing missing details or producing documentation quickly.**