# Shared API Infrastructure — T-04

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation and Architecture  
**Task ID:** T-04  
**Task Name:** Shared API Infrastructure  
**Version:** 1.0  
**Status:** Finalized Planning Specification — Ready for Implementation After T-01
**Requirements baseline:** Proposed SRS Version 1.4, pending final Owner approval  
**Complementary scope:** Project Scope Version 1.1, pending final Owner approval

## 1. Purpose and Authority

T-04 provides the shared HTTP infrastructure that subsequent backend feature
tasks use. It defines request validation, standardized JSON responses, HTTP
status conventions, parameterized database access, logging, async error
handling, and route-not-found behavior.

The source of truth is the
[Master Task List](../../../MASTER_TASK_LIST.md), this document, and the T-01
backend foundation. T-04 must not implement authentication, authorization,
customer, catalog, checkout, payment, or other marketplace business workflows.

## 2. Ownership and Scope

T-04 owns:

- Centralized Express request-validation utilities and middleware.
- A common application error type and centralized error-response handler.
- Standard HTTP success and error response shapes.
- HTTP status-code conventions.
- Parameterized SQL access conventions using the T-01 shared PostgreSQL pool.
- Request, security-event, and application logging conventions.
- Async route/controller error forwarding.
- A JSON 404 handler for unmatched API routes.
- Shared unit and HTTP integration tests for the infrastructure.

T-04 does not own:

- Authentication or RBAC business logic.
- Feature-specific validation schemas.
- Database migrations or seed execution.
- Feature endpoints, transactions, state machines, or provider integrations.
- Authentication-specific rate limit integration; T-01 supplies reusable
  middleware and T-10+ tasks apply it to the appropriate routes.
- Environment-specific deployment configuration, which remains T-05.

## 3. Dependencies

- T-01 must provide the Express application structure, validated configuration,
  shared PostgreSQL pool, middleware foundation, health routes, and test
  infrastructure.
- T-02 or a reviewed isolated test schema is required for infrastructure tests
  that execute SQL.
- T-05 may refine deployment settings, but must not replace T-04 response or
  middleware contracts.

T-04 must not run migrations or seeds during API startup.

## 4. Request Validation

Every request that accepts client input must validate it before service or
database access. Feature tasks supply schemas or validation functions through
the shared validation utility.

Requirements:

- Validate JSON and URL-encoded bodies, route parameters, and query parameters.
- Reject unknown fields when a feature contract identifies a closed request
  shape. Do not silently accept structurally unexpected input.
- Strip or reject HTTP parameter-pollution values according to the T-01
  parameter-pollution policy.
- Validate types, required fields, string lengths, numeric ranges, allowed
  enumerated values, and format constraints.
- Trim or normalize values only when an approved feature contract requires it.
- Never log passwords, OTPs, reset tokens, access or refresh tokens, cookies,
  payment secrets, or sensitive request bodies.
- Invalid input must produce HTTP `400` and a standard JSON validation error.
- Validation must run before database connection acquisition, password hashing,
  provider calls, or feature-side effects where those operations belong to later
  tasks.

The implementation may choose a compatible validation library or existing
Express middleware pattern. The selected approach must produce stable field
errors and must be covered by tests.

## 5. JSON Response Contract

Use the established project convention:

```json
{
  "success": true,
  "message": "Operation completed successfully.",
  "data": {}
}
```

Error responses use:

```json
{
  "success": false,
  "message": "Human-readable safe message."
}
```

Rules:

- Include `data` only when a successful feature response defines one.
- Error responses must use `success: false` and a safe `message`.
- Validation errors may additionally include a field-scoped `errors` array.
- Do not expose SQL text, constraint names, stack traces, credentials, secrets,
  provider payloads, or internal file paths.
- Feature-specific exact success and error messages remain authoritative in
  their owning task.
- Sensitive duplicate-account or account-existence responses must remain
  generic, as required by the authentication specifications.
- No internal error code is required unless a later contract defines one.

Example validation shape:

```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": [
    {
      "field": "email",
      "message": "A valid email address is required."
    }
  ]
}
```

The exact field structure may be implemented once and reused consistently, but
must be documented and tested.

## 6. HTTP Status Conventions

Use standard status codes consistently:

| Status | Use |
|---|---|
| `200 OK` | Successful read or completed operation |
| `201 Created` | A resource was successfully created |
| `202 Accepted` | Work was accepted for asynchronous processing |
| `204 No Content` | Success without a response body, only when the endpoint contract requires it |
| `400 Bad Request` | Invalid or malformed input |
| `401 Unauthorized` | Authentication is required or the session is invalid |
| `403 Forbidden` | Authenticated caller lacks permission |
| `404 Not Found` | Resource or route does not exist |
| `409 Conflict` | A valid operation conflicts with current state or a unique constraint |
| `413 Payload Too Large` | Request body exceeds the configured ordinary API limit |
| `429 Too Many Requests` | A general or endpoint-specific rate limit was exceeded |
| `500 Internal Server Error` | Unexpected server-side failure |
| `502 Bad Gateway` | A required upstream provider response is invalid or unavailable, if a future contract explicitly requires it |
| `503 Service Unavailable` | A required dependency is unavailable, such as database readiness failure |

Status mappings must remain safe and consistent. Features must not convert
known validation, authentication, or conflict cases into `500`.

## 7. Centralized Error Handling

Implement:

- A typed application error with HTTP status, public message, optional validation
  details, and no sensitive internal fields.
- A centralized Express error middleware registered after all feature routes.
- Async-controller wrappers or equivalent Express 5-compatible forwarding.
- Known operational errors mapped to public HTTP status responses.
- Unexpected errors logged and returned only as a generic `500` message.
- No catch-all success-shaped fallback or silent error response.

The handler must be the final source of HTTP error output. It must not call
`res.send`-style success helpers after a response has begun.

In development, logs may contain a stack trace or internal diagnostic data;
those values must never be returned to API clients or written to a log in
production without access controls and secret filtering.

## 8. Not-Found Handling

All unmatched `/api/*` routes must receive a JSON `404` response:

```json
{
  "success": false,
  "message": "Resource not found."
}
```

The API not-found handler must be registered after valid API routes and before
the centralized error handler. Non-API routes may remain a T-01/T-05
responsibility unless a frontend host route is added.

Health endpoints remain separate and must preserve the T-01 contracts.

## 9. Parameterized Database Access

All feature SQL must use parameterized queries or a repository helper that
generates parameterized statements.

Requirements:

- Feature modules must use the T-01 shared PostgreSQL pool.
- Feature modules must not create additional pools.
- SQL must not interpolate request values, identifiers, search strings, or
  feature data into query text.
- Identifier allowlists are required if dynamic sorting or filtering is
  implemented.
- Database errors must be mapped only by approved typed conditions.
- Constraint violations must not expose constraint names or SQL details.
- Transactions must release clients in success and failure paths.
- T-04 infrastructure must not add an ORM or require application startup to
  create database schemas.

Provide a small shared query/repository wrapper or conventions only if they
prevent duplicate pool access or unsafe SQL. It must not hide transaction
ownership or return internal database errors.

## 10. Logging

Use the T-01 centralized logger and log level.

Requirements:

- Log request lifecycle information at an approved level without secrets or
  sensitive bodies.
- Assign and propagate a request identifier for correlating logs and errors.
- Log unexpected application and database failures with safe diagnostic fields.
- Log security events for authentication and authorization failures when those
  feature middlewares are implemented.
- Never log password fields, password hashes, OTP values, verification codes,
  refresh-token values, access tokens, cookies, provider credentials, or
  database credentials.
- Redact sensitive headers and fields, especially `Authorization`, `Cookie`,
  `Set-Cookie`, and password/token fields.
- A client-generated request identifier must not be trusted unless generated
  or validated as a safe correlation value.

Recommended safe fields include request method, route template, status code,
duration, request identifier, user identifier when already authenticated, and
safe validation categories.

## 11. Middleware and Routing Structure

T-04 should integrate with the T-01 feature-based structure:

```text
src/
  shared/
    middleware/
      validation.middleware.js
      async.middleware.js
      not-found.middleware.js
      error.middleware.js
    errors/
      app.error.js
    logging/
      logger.js
      request-logger.middleware.js
    validation/
      validation.utils.js
  features/
    <feature>/
      <feature>.routes.js
      <feature>.controller.js
      <feature>.validation.js
      <feature>.service.js
```

Keep feature-specific schemas in the feature folder. Shared middleware must
remain framework and feature agnostic.

## 12. Testing Requirements

Use the Vitest, Supertest, PostgreSQL, and coverage setup established by T-01.
Tests must use the isolated test database and must not connect to staging or
production.

### 12.1 Validation tests

- Valid body, parameter, and query values pass.
- Missing and malformed fields return `400`.
- Closed request shapes reject unknown fields.
- Parameter-pollution values follow the approved policy.
- Validation completes before a database or provider side effect.
- Validation error output contains no sensitive values.

### 12.2 Error and status tests

- Known `400`, `401`, `403`, `404`, `409`, `413`, `429`, `500`, and `503`
  mappings return standard JSON shapes.
- Unexpected exceptions return a generic `500` without stack traces or internal
  identifiers.
- The 404 handler rejects unmatched API routes.
- Async exceptions reach the centralized error handler.
- Responses do not expose database credentials or SQL details.

### 12.3 Database access tests

- Shared pool usage is demonstrated by integration tests.
- Query parameters are represented as bound parameters, not interpolated
  request values.
- Transaction clients are released after success and failure.
- Mapped database conflicts do not expose internal constraint details.

### 12.4 Logging tests

- Request identifiers are present in logs and propagated where applicable.
- Passwords, cookies, authorization headers, tokens, OTPs, and secrets are
  absent from logs and responses.
- Unexpected errors are logged with safe diagnostic fields.

### 12.5 Quality tests

- Run T-01 test commands and preserve at least 80% statement, branch, function,
  and line coverage.
- Verify no migration or seed operation runs during API startup.

## 13. Acceptance Criteria

T-04 is complete when:

- [ ] A centralized validation utility and middleware are available to features.
- [ ] JSON success and error response contracts are documented and implemented.
- [ ] HTTP status conventions are consistently applied.
- [ ] Centralized application and unexpected-error handling is implemented.
- [ ] Unmatched API routes return a JSON `404`.
- [ ] Feature database access uses the T-01 shared pool and parameterized SQL.
- [ ] Transaction and query error paths do not leak internal information.
- [ ] A request identifier and safe logging conventions are implemented.
- [ ] Sensitive fields and headers are excluded or redacted from logs.
- [ ] T-01 health endpoints retain their behavior and contracts.
- [ ] No authentication, RBAC, seed, migration, or feature workflow is added.
- [ ] Unit and Supertest coverage passes in the isolated test database.
- [ ] Project coverage remains at or above 80% for statements, branches,
  functions, and lines.

## 14. Completion Status

**Planning status:** Finalized planning specification.  
**Implementation status:** Not implemented.  
**Testing status:** Not run.  
**Dependency status:** Blocked until T-01 is implemented and test-ready. T-02
is required before infrastructure database integration tests can be executed
against a complete schema.
