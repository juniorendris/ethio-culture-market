# Project Backend Foundation

**Project:** Ethiopian Cultural Marketplace  
**Milestone:** 1 — Project Foundation & Authentication  
**Task ID:** T-01  
**Task Name:** Project Backend Foundation  
**Version:** 1.1  
**Status:** Planned — Design Agreed, Pending Implementation

---

## 1. Objective

Establish the backend foundation for the Ethiopian Cultural Marketplace.

The backend foundation will provide the application structure, centralized configuration, environment management, PostgreSQL database connectivity, centralized error handling, and documentation required to support future marketplace features.

The architecture will be designed to support future authentication, customer, seller, administrator, and marketplace functionality.

## 2. Technology Stack — Agreed Decisions

| Technology | Selected Option | Purpose |
|---|---|---|
| Runtime | Node.js | Run backend JavaScript |
| Framework | Express.js | Handle HTTP requests and responses |
| Architecture | Feature-based (modular) | Organize backend functionality |
| Database | PostgreSQL | Store application data |
| Database driver | `pg` (node-postgres) | Connect Node.js to PostgreSQL |
| Configuration loader | `dotenv` | Load environment variables |
| Module system | CommonJS | Organize JavaScript modules |

## 3. Scope of Work and Design Decisions

### 3.1 Backend Application Foundation

**Agreed architecture:** Feature-based architecture (modular).

Each functional area will have its own module, keeping related responsibilities organized together.

**Updated planned folder structure:**

```text
backend/
├── src/
│   ├── config/
│   │   ├── environment.js
│   │   └── index.js
│   ├── database/
│   │   └── connection.js
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── controllers/
│   │   │   ├── routes/
│   │   │   ├── services/
│   │   │   ├── validators/
│   │   │   └── models/
│   │   ├── user/
│   │   │   ├── controllers/
│   │   │   ├── routes/
│   │   │   ├── services/
│   │   │   ├── validators/
│   │   │   └── models/
│   │   ├── customer/
│   │   │   ├── controllers/
│   │   │   ├── routes/
│   │   │   ├── services/
│   │   │   ├── validators/
│   │   │   └── models/
│   │   ├── seller/
│   │   │   ├── controllers/
│   │   │   ├── routes/
│   │   │   ├── services/
│   │   │   ├── validators/
│   │   │   └── models/
│   │   ├── admin/
│   │   │   ├── controllers/
│   │   │   ├── routes/
│   │   │   ├── services/
│   │   │   ├── validators/
│   │   │   └── models/
│   │   └── health/
│   │       ├── controllers/
│   │       ├── routes/
│   │       ├── services/
│   │       └── models/
│   ├── middleware/
│   │   ├── error.middleware.js
│   │   └── not-found.middleware.js
│   ├── utils/
│   ├── app.js
│   └── server.js
├── tests/
├── .env
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

**Architecture decisions:**

- Use feature-based architecture instead of layer-based architecture.
- Each feature module will organize its related functionality.
- Use `controllers/` for handling HTTP requests and responses.
- Use `routes/` for defining API endpoints.
- Use `services/` for business logic.
- Use `validators/` for validating incoming data.
- Use `models/` for organizing data models and database-related operations.
- Shared user information will belong to the `user` module.
- Customer-specific information will belong to the `customer` module.
- Seller-specific information will belong to the `seller` module.
- Authentication functionality will belong to the `auth` module.
- A separate `admin` module will support future administration features.
- A `health` module will support application and database health checks.
- Shared infrastructure, such as configuration, database connectivity, and middleware, will remain outside the feature modules.

**Note:** The `health` module does not initially require a `validators/` folder because its planned health-check endpoints do not need the same request validation as other feature modules. Its `models/` folder is included for structural consistency and future needs.

These are planned modules. Their actual business functionality will be implemented in later tasks.

### 3.2 Configuration Management

**Agreed decisions:**

- Use `dotenv` to load environment variables.
- Use centralized configuration management.
- Separate environment loading and validation from the organized application configuration.
- Keep configuration separate from application functionality.

**Configuration files and responsibilities:**

| File | Responsibility |
|---|---|
| `.env` | Store actual local development environment variables |
| `.env.example` | Provide a template of required environment variables without real secrets |
| `environment.js` | Load and validate environment variables |
| `config/index.js` | Centralize and organize application configuration |
| `.gitignore` | Prevent local environment files and other sensitive files from being committed |

**Configuration will support:**

- Application settings.
- Database connection settings.
- Future external service settings.
- Sensitive credentials and secret values.

**Security decisions:**

- Actual secrets must not be committed to GitHub.
- The `.env` file must be excluded through `.gitignore`.
- The `.env.example` file may be committed, but it must contain only example values or placeholders.
- Missing or invalid required environment variables should be detected during application startup.
- Sensitive configuration values must not be exposed in public API responses or logs.

### 3.3 Environment Management

**Agreed environments:**

| Environment | Purpose |
|---|---|
| Development | Build and test application features |
| Staging | Verify features before production release |
| Production | Run the live marketplace |

**Design decisions:**

- Use `NODE_ENV` to identify the active environment.
- Maintain separate environment-specific settings.
- Use separate database credentials and databases for each environment.
- Never use production database credentials during development or staging.
- Keep production secrets in deployment environment variables or a suitable secret manager.
- Document all required environment variables.
- Ensure that environment-specific configuration is loaded consistently.

**Important clarification:** The `.env` file is primarily intended for local development. Staging and production should use their own deployment environment settings or secret management arrangements rather than relying on committed secret files.

### 3.4 Database Connectivity

**Agreed database:** PostgreSQL.

**Agreed database driver:** `pg` (node-postgres).

**Agreed connection approach:** Connection Pool.

**Planned database connection file:**

```text
src/
└── database/
    └── connection.js
```

**Responsibilities:**

- Establish PostgreSQL connectivity.
- Use centralized configuration.
- Create and manage a shared connection pool.
- Provide a consistent database access approach.
- Support database health checks.
- Handle database connection and pool errors appropriately.
- Support graceful database connection shutdown when the application stops.

**Database connection decisions:**

- Create one shared connection pool for the application.
- All future feature modules must use the shared database connection.
- Feature modules must not create independent connection pools.
- Database connection settings must come from centralized configuration.
- The application must not report database health as successful when the database connection is unavailable.

### 3.5 Centralized Error Handling

**Agreed approach:** Express.js centralized error-handling middleware.

**Planned middleware:**

| File | Responsibility |
|---|---|
| `error.middleware.js` | Handle application errors centrally |
| `not-found.middleware.js` | Handle requests to nonexistent routes |

**Design decisions:**

- Use consistent JSON error responses.
- Return appropriate HTTP status codes.
- Distinguish expected operational errors from unexpected programming errors.
- Log relevant technical errors for troubleshooting.
- Prevent sensitive internal information from appearing in public responses.
- Handle unexpected application failures appropriately.
- Ensure that errors from application routes and middleware reach the centralized error handler.
- Avoid exposing database credentials, internal file paths, stack traces, or other sensitive technical information to users.

### 3.6 Documentation

**Agreed main documentation:** `README.md`.

The README will explain:

1. Project overview.
2. Technology stack.
3. Backend folder structure.
4. Installation requirements.
5. Environment configuration.
6. Required environment variables.
7. PostgreSQL setup and connectivity.
8. How to run the backend.
9. Error-handling approach.
10. Basic development and environment setup instructions.

Additional architecture and database documentation can be introduced when needed.

## 4. Expected Deliverables

| No. | Deliverable | Planned Solution |
|---|---|---|
| 1 | Organized backend foundation | Feature-based modular architecture |
| 2 | Consistent feature module structure | Controllers, routes, services, validators, and models |
| 3 | Centralized configuration | `dotenv`, `environment.js`, and `config/index.js` |
| 4 | Separate environment configurations | Development, staging, and production |
| 5 | Working database connectivity | PostgreSQL, `pg`, and connection pool |
| 6 | Centralized error handling | Express error middleware |
| 7 | Backend documentation | `README.md` |

## 5. Acceptance Criteria

- [ ] Backend application foundation is established.
- [ ] Feature-based backend structure is established.
- [ ] Every feature module has an organized folder structure.
- [ ] Every feature module includes a `models/` folder.
- [ ] Configuration is managed centrally.
- [ ] Environment variables are loaded and validated.
- [ ] Sensitive configuration values are protected.
- [ ] Development, staging, and production environments are separated.
- [ ] Separate database credentials and databases are configured for each environment.
- [ ] Database connectivity is established and verified.
- [ ] A shared database connection pool is available to feature modules.
- [ ] Database connection and pool failures are handled appropriately.
- [ ] Database health checks are supported.
- [ ] Graceful database connection shutdown is supported.
- [ ] Centralized error handling is established.
- [ ] Consistent JSON error responses are provided.
- [ ] Appropriate HTTP status codes are returned.
- [ ] Sensitive internal error information is not exposed.
- [ ] Backend documentation is provided.
- [ ] Foundation is ready for authentication tasks in Milestone 1.

## 6. Dependencies

**Previous tasks:** None.

**Tasks depending on T-01:**

| Task ID | Task Name |
|---|---|
| T-02 | Customer Registration |
| T-03 | User Login |
| T-04 | Account Verification |
| T-05 | Password Recovery |
| T-06 | Role-Based Access Control |

These tasks depend on the backend foundation being implemented and verified.

## 7. Out of Scope

The following are not included in T-01:

- Customer registration.
- User login.
- Email or phone verification.
- Password recovery.
- Role and permission implementation.
- Product catalog functionality.
- Seller dashboard functionality.
- Full implementation of customer, seller, and administrator business features.
- Payment provider integration.
- Marketplace order processing.

These features will be addressed in their respective tasks.

## 8. Completion and Approval

**Task ID:** T-01  
**Task Name:** Project Backend Foundation  
**Milestone:** 1 — Project Foundation & Authentication  
**Version:** 1.1

**Planning Status:** Design agreed.  
**Implementation Status:** Not started.  
**Testing Status:** Not started.  
**Review Status:** Pending.  
**Completion Status:** Pending implementation, testing, review, and approval.

---

## 9. Project Decision Record

The following technical decisions have been agreed upon:

1. Feature-based backend architecture.
2. Node.js and Express.js.
3. PostgreSQL database.
4. `pg` database driver with connection pooling.
5. `dotenv` for environment configuration.
6. Separate environment loading and centralized configuration using `environment.js` and `config/index.js`.
7. Three separate environments: development, staging, and production.
8. Centralized database connection with a shared connection pool.
9. Centralized error-handling middleware.
10. `README.md` documentation.
11. Every feature module includes a `models/` folder.
12. Feature modules organize controllers, routes, services, validators, and models according to their responsibilities.

**Important:** This document represents the agreed planning and design for T-01. It does not mean the task is completed. Implementation, testing, review, and acceptance are still pending.