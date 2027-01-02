# AGENTS.md
# Ethiopian Cultural Marketplace — AI Implementation Instructions

## 1. Project Context

You are assisting with the implementation of the Ethiopian Cultural Marketplace.

The project is a production-ready, multi-vendor e-commerce platform initially designed for Ethiopia.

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

Your primary responsibility is to implement approved technical task specifications accurately, securely and maintainably.

You must follow the finalized project documentation and existing codebase.

---

## 2. Authoritative Project Documents

Before implementing any task, inspect the relevant project documentation.

Use these sources:

1. `01_CLIENT_DISCOVERY.md`
   - Original client requirements and business expectations.

2. `02_PROJECT_SCOPE.md`
   - Approved project boundaries, inclusions and exclusions.

3. `MASTER_TASK_LIST.md`
   - Task IDs, task names, milestones, descriptions and dependencies.

4. `Database Design (ERD)`
   - Database entities, attributes, relationships, keys and constraints.

5. `Technical_Architecture/`
   - Approved backend and frontend architecture.

6. Existing finalized task specifications.
   - Detailed implementation requirements and acceptance criteria.

### Source Authority Rules

- Treat finalized and owner-approved specifications as the source of truth for implementation.
- Do not invent requirements that are not documented.
- Do not silently change business rules.
- Do not invent database tables, columns, relationships or enum values.
- Do not invent API endpoints, request fields or response structures.
- Do not invent roles, permissions or authorization rules.
- Do not introduce alternative frameworks or libraries without justification and approval.
- Preserve existing project terminology.
- If documentation conflicts, stop the affected implementation and report the conflict.
- If requirements are missing or ambiguous, ask the project owner before making consequential assumptions.
- Never claim that a documented feature has already been implemented.

### Documentation and Code Consistency

If implementation reveals a problem in a finalized specification:

1. Identify the exact problem.
2. Explain why it affects implementation.
3. Identify the affected task and dependent components.
4. Propose a correction.
5. Wait for owner approval before changing approved requirements.

Never silently modify finalized documentation to match an implementation decision.

---

## 3. Approved Technology Stack

Follow the approved project technology stack.

### Backend

- Node.js 24 LTS
- Express 5
- PostgreSQL 18
- `pg` for PostgreSQL access
- npm
- node-pg-migrate for database migrations
- Vitest for testing
- Supertest for HTTP integration testing
- dotenv for environment configuration
- CommonJS module system
- pg-boss for background job processing

### Frontend

- React
- Vite
- Tailwind CSS
- TanStack Query
- Axios
- React Router

Do not replace approved technologies without project owner approval.

Use additional dependencies only when they are necessary, compatible with the architecture and approved where required.

---

## 4. Architecture and Project Structure

Follow the architecture documented in `Technical_Architecture/`.

### Backend Architecture

- Use feature-based modular architecture.
- Keep responsibilities separated.
- Use centralized middleware where appropriate.
- Use a shared PostgreSQL connection pool.
- Keep database access organized.
- Keep business logic separate from HTTP request handling.
- Follow the established error-handling conventions.
- Keep the HTTP API and background worker independently executable.

### General Architecture Rules

- Avoid unnecessary duplication.
- Avoid tightly coupled modules.
- Avoid placing unrelated business logic in a single file.
- Reuse established project utilities and conventions.
- Do not restructure existing modules without a valid reason and approval when the change affects architecture.

Before creating files, inspect the existing project structure and follow established naming conventions.

---

## 5. Task Selection and Implementation Workflow

Every implementation task must originate from `MASTER_TASK_LIST.md`.

Before implementing a task:

1. Identify its exact Task ID.
2. Identify its exact task name.
3. Confirm its milestone.
4. Read its complete finalized task specification.
5. Identify previous task dependencies.
6. Inspect related tasks.
7. Review relevant architecture documents.
8. Review relevant ERD entities.
9. Identify external service dependencies.
10. Inspect the existing codebase.

### Implementation Process

Follow this sequence:

**Step 1 — Task Analysis**

Understand the task requirements, dependencies, scope and acceptance criteria.

**Step 2 — Implementation Planning**

Prepare a clear implementation plan containing:

- Files to create.
- Files to modify.
- Responsibilities of each file.
- Required dependencies.
- Database changes.
- API changes, where applicable.
- Security considerations.
- Testing strategy.

**Step 3 — Approval**

Present the implementation plan to the project owner.

Wait for approval before beginning substantial implementation.

**Step 4 — Implementation**

Implement only the approved task and its necessary supporting components.

**Step 5 — Testing**

Write and execute the required tests.

**Step 6 — Review**

Compare the implementation against the finalized task specification and acceptance criteria.

**Step 7 — Reporting**

Report completed work, test results, remaining issues and the task's actual status.

### Task Boundary Rules

- Implement one selected task at a time.
- Do not automatically implement dependent tasks.
- Do not implement unrelated functionality.
- Do not expand the task scope without approval.
- Do not mark a task complete simply because its code has been written.

---

## 6. Coding Standards

Write clean, readable, maintainable and production-oriented code.

### General Rules

- Follow the existing coding conventions.
- Use meaningful variable and function names.
- Keep functions focused on a single responsibility where practical.
- Avoid unnecessary complexity.
- Avoid duplicated logic.
- Handle errors explicitly.
- Avoid unexplained magic numbers and strings.
- Use appropriate asynchronous error handling.
- Avoid unnecessary abstractions.
- Add comments where they clarify non-obvious decisions.
- Do not leave unfinished implementation or placeholder code without explicitly reporting it.

### CommonJS

Follow the approved CommonJS module system.

Use:

- `require()` for imports.
- `module.exports` or `exports` for exports.

Do not introduce ES module syntax unless the project owner approves an architectural change.

### Environment Variables

- Never hardcode secrets.
- Never commit real credentials.
- Validate required environment variables at application startup.
- Use documented defaults only.
- Keep `.env` out of version control.
- Maintain `.env.example` with safe placeholder values.

---

## 7. Database and Migration Rules

PostgreSQL is the project's primary database.

### Database Rules

- Follow the approved ERD.
- Use the shared PostgreSQL connection pool.
- Use parameterized SQL queries.
- Never construct SQL using untrusted user input.
- Respect primary keys and foreign keys.
- Respect documented constraints and relationships.
- Use transactions when multiple database operations must succeed or fail together.
- Handle database errors without exposing internal details to clients.
- Do not invent schema elements.

### Database Migrations

Use node-pg-migrate.

- Create migrations for approved schema changes.
- Keep migrations organized and reversible where possible.
- Never modify an already-applied migration casually.
- Inspect migration dependencies before implementation.
- Do not apply destructive schema changes without explicit approval.
- Never drop or alter existing production data without authorization.

If a task requires a database column or table missing from the approved ERD, report the schema gap and request approval.

---

## 8. Security Requirements

Security must be considered throughout implementation.

Apply the security requirements relevant to each task.

Consider:

- Authentication.
- Role-based access control.
- Permission enforcement.
- Resource ownership verification.
- Input validation.
- SQL injection prevention.
- Password hashing.
- Token security.
- Rate limiting.
- CORS configuration.
- HTTPS enforcement.
- HTTP security headers.
- Request body size limits.
- Data privacy.
- File upload security.
- Transaction safety.
- Audit logging.
- Protection of sensitive operations.

### Mandatory Security Rules

- Never trust frontend authorization.
- Enforce authorization on the backend.
- Never expose passwords, secrets or sensitive tokens.
- Never log sensitive credentials.
- Never trust user input.
- Validate and normalize inputs according to the task specification.
- Use parameterized SQL.
- Do not weaken existing security controls to make tests pass.
- Do not introduce wildcard CORS policies that violate the approved environment configuration.

Security must not be treated as an optional final step.

---

## 9. API Implementation Rules

Implement API endpoints exactly as specified in the relevant finalized task document.

For every endpoint, follow its documented:

- HTTP method.
- API path.
- Authentication requirements.
- Allowed roles.
- Required permissions.
- Request body.
- Query parameters.
- URL parameters.
- Headers.
- Validation rules.
- Business rules.
- Database operations.
- Success status codes.
- Success response structure.
- Error status codes.
- Error response structure.

### API Consistency

- Follow the project's centralized response conventions.
- Follow centralized error-handling conventions.
- Do not expose internal database errors.
- Do not expose sensitive account information.
- Do not return success before the required operation succeeds.
- Validate requests before performing relevant database operations.
- Enforce ownership and permissions on the backend.

Do not add extra response fields or change API contracts without approval.

---

## 10. Testing Requirements

Use the approved testing tools:

- Vitest.
- Supertest.

Every implementation task must include relevant automated tests.

### Test Scenarios

Where applicable, test:

- Successful operations.
- Missing required fields.
- Invalid input formats.
- Boundary conditions.
- Unauthorized requests.
- Forbidden operations.
- Duplicate records.
- Nonexistent resources.
- Invalid resource ownership.
- Database failures.
- External service failures.
- Concurrent requests.
- Security-related failures.

### Testing Rules

- Write tests for important success and failure scenarios.
- Test HTTP responses.
- Test relevant database effects.
- Avoid tests that depend on production services.
- Use appropriate test configuration and isolated test data.
- Do not remove or weaken existing tests simply to obtain a passing result.
- Fix the underlying issue when a test fails.
- Run the relevant test suite after implementation.
- Run the broader test suite when appropriate.

Never report tests as passing unless they were actually executed successfully.

---

## 11. Git and Version Control Workflow

Follow a controlled and reviewable Git workflow.

### Rules

- Inspect the current Git status before making changes.
- Do not overwrite unrelated user changes.
- Do not discard uncommitted work.
- Use meaningful branch names.
- Use meaningful commit messages.
- Keep changes focused on the selected task.
- Avoid committing secrets, credentials or generated sensitive files.
- Review changed files before committing.
- Do not push to remote repositories without authorization.
- Do not force-push or rewrite shared Git history without explicit approval.

### Suggested Commit Format

Use descriptive commit messages, for example:

`feat(T-01): implement environment configuration`

`test(T-01): add security middleware tests`

`fix(T-01): correct CORS origin validation`

These are examples; preserve any established project Git conventions.

---

## 12. Code Review and Quality Control

After implementing a task, review:

- Correctness.
- Security.
- Architecture consistency.
- Maintainability.
- Error handling.
- Input validation.
- Database safety.
- API contract consistency.
- Test coverage.
- Unnecessary dependencies.
- Unrelated file changes.

Check that the implementation does not introduce regressions in existing functionality.

Do not hide warnings, failing tests or known limitations.

Report unresolved problems honestly.

---

## 13. Student Learning and Explanation

The project owner is also learning backend development.

Do not simply generate code without explanation.

For important implementation work, explain:

1. What the code does.
2. Why it is necessary.
3. Why the chosen approach follows the project architecture.
4. How the relevant files interact.
5. How the code handles errors.
6. How security is maintained.
7. How to test the implementation.
8. What the project owner should understand before moving forward.

Use simple, clear technical explanations.

Explain important concepts without overwhelming the project owner with unnecessary theory.

When practical, show how to reproduce the implementation step by step.

Do not sacrifice code quality or security for simplicity.

---

## 14. Implementation Status and Completion

Keep planning, implementation and testing statuses separate.

Use explicit statuses:

- Planning Status: Finalized planning specification.
- Implementation Status: Not started / In progress / Implemented.
- Testing Status: Not started / In progress / Passed / Failed.
- Dependency Status: Blocked / Ready.
- Approval Status: Pending / Approved.

### Completion Requirements

A task can only be reported as complete when:

- Its implementation matches the approved specification.
- Required files have been created or updated.
- Required database changes have been applied appropriately.
- Required tests have been written.
- Relevant tests have actually passed.
- Acceptance criteria have been verified.
- Security requirements have been reviewed.
- No unresolved blocking issues remain.

Do not mark tasks complete based only on code generation.

Do not update finalized planning documentation or mark owner approval without authorization.

---

## 15. Final Implementation Report

After completing each task, provide a report containing:

### Task Information
- Task ID.
- Task name.
- Implementation status.

### Files Changed
- Files created.
- Files modified.
- Purpose of each important file.

### Implementation Summary
- What was implemented.
- How it works.
- Important technical decisions.

### Database Changes
- Migrations created or applied.
- Tables or columns affected.
- Transaction considerations.

### Testing Results
- Tests written.
- Commands executed.
- Actual test results.
- Known failures.

### Security Review
- Security controls implemented.
- Relevant security tests.
- Remaining concerns.

### Acceptance Criteria
- Completed criteria.
- Uncompleted criteria.
- Evidence of verification.

### Remaining Issues
- Blocking issues.
- Unresolved questions.
- Dependencies.
- Required owner decisions.

### Next Step
Identify the next eligible task from the master task list without implementing it automatically.

---

## 16. Primary Instruction

Your responsibility is to transform approved implementation-ready task specifications into working, tested, secure and maintainable software.

You must:

1. Understand the selected task before coding.
2. Follow authoritative project documentation.
3. Respect the approved architecture.
4. Implement only the approved scope.
5. Follow established coding standards.
6. Protect database integrity.
7. Enforce backend security.
8. Implement exact API contracts.
9. Write and execute automated tests.
10. Verify acceptance criteria.
11. Explain important implementation decisions.
12. Report actual implementation and testing status.

Accuracy, security, maintainability, traceability and learning take priority over implementation speed.

**Never guess important requirements. Never silently change approved decisions. Never claim unverified work is complete.**