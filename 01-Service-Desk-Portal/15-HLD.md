# 15 - HLD

## Introduction

HLD stands for High-Level Design. It explains the Service Desk Portal from a system and component perspective without going too deep into class-level implementation. For interviews, HLD is useful when the interviewer asks:

- Explain your project architecture.
- Draw the system design.
- What are the major components?
- How does Angular communicate with backend?
- How is authentication handled?
- How does the database fit?
- How did you improve performance?

The resume mentions Angular 16, ASP.NET Core Web API, .NET 6, EF Core, SQL Server, JWT, RBAC, Clean Architecture, Repository Pattern, Memory Cache, Serilog, Swagger, and performance optimization. This HLD uses only those resume-backed technologies.

## Why HLD Exists

HLD exists to give a clear view of the full application. It helps stakeholders and engineers understand the system before discussing code details.

HLD answers:

- What are the major modules?
- How do users interact with the system?
- What are the backend components?
- How is data stored?
- How is security enforced?
- How does the system handle performance?
- How does production troubleshooting work?

## Business Problem

The Service Desk Portal manages enterprise IT support workflows:

- Employees raise incidents and service requests.
- Support teams assign and resolve tickets.
- Approvers approve or reject workflow-driven requests.
- Managers monitor SLA dashboards.
- Admin or authorized users manage master data.

The system must be secure, responsive, maintainable, and supportable.

## System Context Diagram

```mermaid
flowchart TD
    Employee[Employee] --> UI[Angular 16 Service Desk UI]
    Agent[Support Agent] --> UI
    Lead[Support Lead] --> UI
    Approver[Approver] --> UI
    Manager[Manager] --> UI
    UI --> API[ASP.NET Core Web API]
    API --> Auth[JWT + RBAC]
    API --> App[Application Services]
    App --> Cache[Memory Cache]
    App --> Repo[Repositories]
    Repo --> DB[(SQL Server)]
    API --> Logs[Serilog]
    API --> Swagger[Swagger]
```

## High-Level Component Diagram

```text
+-----------------------+
|      Angular 16 UI    |
| Components | Forms    |
| Guards | Interceptors |
+----------+------------+
           |
           | HTTPS JSON + JWT
           v
+-----------------------+
| ASP.NET Core Web API  |
| Controllers | Swagger |
| Middleware | Auth     |
+----------+------------+
           |
           v
+-----------------------+
| Application Layer     |
| Services | DTOs       |
| Validators | Mapping  |
+----------+------------+
           |
           v
+-----------------------+
| Infrastructure Layer  |
| EF Core Repositories  |
| Memory Cache | Logs   |
+----------+------------+
           |
           v
+-----------------------+
| SQL Server            |
| Tables | Indexes      |
| Views | Procedures    |
+-----------------------+
```

## Major Modules

| Module | Purpose |
|---|---|
| Authentication | Login, JWT generation, refresh token |
| RBAC | Role-based API and UI access |
| Ticket Management | Create, search, view, update tickets |
| Approval Workflow | Approve or reject service requests |
| Assignment | Assign ticket to support team or agent |
| SLA Monitoring | Track breached and near-breach tickets |
| Master Data | Categories, priorities, statuses, support groups |
| Logging | Serilog production diagnostics |
| Exception Handling | Consistent API error responses |

## User Flow

```mermaid
flowchart TD
    A[User logs in] --> B[JWT issued]
    B --> C[Angular stores token]
    C --> D[User opens ticket screen]
    D --> E[Angular calls API with token]
    E --> F[API validates token and role]
    F --> G[Application service executes use case]
    G --> H[Repository reads/writes SQL Server]
    H --> I[API returns response]
    I --> J[Angular updates UI]
```

## Security HLD

```text
Login API
   |
   v
JWT access token + refresh token
   |
   v
Angular interceptor adds Bearer token
   |
   v
ASP.NET Core validates token
   |
   v
RBAC checks role
   |
   v
Ownership checks filter ticket data
```

## Data HLD

The main data entities are:

- Users.
- Roles.
- Tickets.
- Ticket categories.
- Ticket priorities.
- Ticket statuses.
- Support groups.
- Ticket assignments.
- Approval requests.
- Ticket comments.
- Ticket audit logs.
- Refresh tokens.
- SLA policies.

## Database HLD

```mermaid
erDiagram
    Users ||--o{ Tickets : raises
    Users ||--o{ UserRoles : has
    Roles ||--o{ UserRoles : contains
    Tickets ||--o{ TicketComments : has
    Tickets ||--o{ TicketAssignments : has
    Tickets ||--o{ ApprovalRequests : has
    Tickets ||--o{ TicketAuditLogs : has
    TicketCategories ||--o{ Tickets : categorizes
    TicketPriorities ||--o{ Tickets : prioritizes
    TicketStatuses ||--o{ Tickets : tracks
```

## API HLD

| Area | API examples |
|---|---|
| Authentication | `/api/auth/login`, `/api/auth/refresh-token` |
| Tickets | `/api/tickets`, `/api/tickets/{id}` |
| Status | `/api/tickets/{id}/status` |
| Assignment | `/api/tickets/{id}/assign` |
| Comments | `/api/tickets/{id}/comments` |
| Approvals | `/api/approvals/pending`, `/api/approvals/{id}/approve` |
| Master data | `/api/master-data/priorities` |
| Dashboard | `/api/dashboard/sla-summary` |

## Performance HLD

Performance was improved using:

- Server-side pagination.
- Optimized LINQ queries.
- DTO projection.
- SQL Server indexes.
- Memory Cache for master data.
- Smaller API responses.
- Angular lazy loading for tables.

```text
Filter + page request
      |
      v
Optimized API query
      |
      v
SQL Server index
      |
      v
Paged DTO response
      |
      v
Fast Angular render
```

## Logging And Exception HLD

```text
Request
  |
  v
Exception Middleware
  |
  v
Controller -> Service -> Repository
  |
  +-- Success: business log
  |
  +-- Failure: Serilog error log + safe API response
```

## Deployment HLD

The deployment view includes:

- Angular frontend build.
- ASP.NET Core Web API build.
- SQL Server scripts.
- Environment configuration.
- Smoke testing.
- Production monitoring.

The resume does not specify deployment infrastructure, so avoid claiming any specific unlisted platform.

## HLD Interview Questions

### Explain the high-level design of your project.

The Service Desk Portal had Angular 16 frontend, ASP.NET Core Web API backend, application services, EF Core repositories, SQL Server database, Memory Cache, JWT authentication, RBAC, Serilog logging, Swagger documentation, and Global Exception Handling Middleware. Angular called REST APIs with JWT tokens. The API validated authentication and roles, executed business logic through services, accessed SQL Server through repositories, used Memory Cache for master data, and returned DTO responses.

### What are the main components?

The main components are Angular UI, ASP.NET Core Web API, Application layer, Domain layer, Infrastructure layer, SQL Server database, Memory Cache, JWT/RBAC security, Serilog logging, and Swagger.

### How is security handled?

Security is handled with JWT authentication, refresh tokens, RBAC, Angular guards, API authorization attributes, and backend ownership checks for ticket data.

### How is performance handled?

Performance is handled with server-side pagination, optimized LINQ, `AsNoTracking`, DTO projection, SQL indexes, Memory Cache for master data, and optimized Angular table loading.

## Scenario Questions

### Scenario 1: Draw the system in an interview.

Draw Angular -> ASP.NET Core API -> Application Services -> Repositories -> SQL Server, with JWT/RBAC on the API side and Memory Cache/Serilog as cross-cutting components.

### Scenario 2: Explain why Clean Architecture was useful.

It separated controllers, business logic, domain entities, and infrastructure. That made the application easier to maintain and test.

## Final Interview Script

> At a high level, the Service Desk Portal was a layered enterprise application. Angular 16 handled the frontend screens for ticket creation, dashboards, approvals, and SLA monitoring. ASP.NET Core Web API exposed REST endpoints secured by JWT and RBAC. The application layer contained services, DTOs, validation, and mapping. The infrastructure layer used EF Core repositories, SQL Server, Memory Cache, and Serilog. SQL Server stored tickets, users, roles, approvals, comments, assignments, SLA data, and audit history. Performance was improved using server-side pagination, optimized LINQ, indexes, DTO projection, and caching.

## Chapter Summary

HLD explains the Service Desk Portal at system level: users, Angular, API, services, database, security, cache, logs, and deployment considerations.
