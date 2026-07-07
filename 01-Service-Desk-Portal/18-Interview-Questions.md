# 18 - Interview Questions

## Introduction

This chapter contains interview questions and answers for the Service Desk Portal. These questions are designed for a 3+ years Full-Stack .NET Developer profile using Angular, ASP.NET Core Web API, EF Core, SQL Server, JWT, RBAC, Memory Cache, Serilog, Swagger, Clean Architecture, Repository Pattern, FluentValidation, AutoMapper, and production support practices.

Use these answers to build confidence, but keep your delivery natural. Interviewers want clarity, ownership, and practical reasoning.

## Project Explanation

### Tell me about your Service Desk Portal project.

The Service Desk Portal was an enterprise IT support application used for incident management, service requests, approval workflows, ticket dashboards, and SLA tracking. Employees could raise tickets, support teams could assign and resolve them, approvers could approve requests, and managers could monitor SLA. I worked on Angular 16 UI, ASP.NET Core Web API, EF Core, SQL Server, JWT authentication, RBAC, Memory Cache, Serilog, Swagger, Clean Architecture, Repository Pattern, FluentValidation, AutoMapper, and performance optimization.

### What was your role?

I worked as a full-stack .NET developer. I developed Angular screens, REST APIs, validation, authentication, authorization, caching, logging, exception handling, optimized queries, and supported production deployments and defect resolution.

### What business problem did it solve?

It centralized IT support requests and provided structured ticket tracking, assignment, approval, SLA monitoring, audit history, and dashboards.

## Architecture Questions

### Explain the architecture.

The application followed Clean Architecture. Angular 16 was the frontend. ASP.NET Core Web API exposed REST endpoints. The application layer contained services, DTOs, validators, and interfaces. The domain layer contained entities. The infrastructure layer implemented EF Core repositories, SQL Server access, Memory Cache, and logging. JWT and RBAC secured APIs.

### Why Clean Architecture?

It separated responsibilities and improved maintainability. Controllers handled HTTP, services handled business use cases, repositories handled data access, and domain entities represented business concepts.

### Why Repository Pattern?

Repository Pattern isolated EF Core data access from business logic. It kept controllers and services cleaner and centralized query logic.

## Angular Questions

### What did you do in Angular?

I developed Angular 16 screens for incident creation, service requests, ticket dashboards, approval workflows, and SLA monitoring using reactive forms, services, routing, guards, interceptors, PrimeNG, Bootstrap, HTML5, CSS3, and TypeScript.

### Why reactive forms?

Reactive forms provide better control over validation, form state, dynamic behavior, and testability. They are suitable for enterprise forms like ticket creation and approvals.

### What are interceptors?

Interceptors handle common HTTP behavior. In this project, an auth interceptor added JWT tokens to outgoing API requests and an error interceptor handled common HTTP errors.

### What are guards?

Guards control route navigation. Auth guards ensure the user is logged in. Role guards restrict pages based on roles. Backend authorization is still required.

## API Questions

### How did Angular communicate with backend?

Angular services used `HttpClient` to call ASP.NET Core REST APIs. Requests and responses used JSON DTOs. JWT token was attached using an interceptor.

### What APIs did you create?

APIs included ticket creation, ticket search, ticket details, status update, comments, assignment, approvals, master data, SLA dashboard, login, and refresh token.

### Why use DTOs?

DTOs define API contracts, reduce payload size, prevent over-posting, hide internal entity structure, and make frontend-backend integration cleaner.

### How did you handle validation?

Angular reactive forms provided client-side validation. FluentValidation provided backend validation to protect APIs even if frontend validation was bypassed.

## JWT And RBAC Questions

### How did JWT authentication work?

After login, the API issued an access token and refresh token. Angular sent the access token in the Authorization header. ASP.NET Core validated token signature, issuer, audience, and expiry.

### What is refresh token?

A refresh token is used to obtain a new access token when the access token expires. It improves user experience while keeping access tokens short-lived.

### What is RBAC?

RBAC controls access based on roles such as Employee, SupportAgent, SupportLead, Approver, Manager, and Admin.

### Difference between 401 and 403?

`401` means the user is not authenticated or token is invalid. `403` means the user is authenticated but does not have permission.

## SQL Server Questions

### Explain the database design.

The main table was `Tickets`, with related tables for users, roles, categories, priorities, statuses, support groups, assignments, approval requests, comments, audit logs, SLA policies, and refresh tokens.

### Why normalize master data?

Normalization avoids duplicate and inconsistent values. Status, priority, and category are stored in master tables and referenced by id.

### What indexes did you use?

Indexes were useful on status, priority, created date, requester, support group, ticket id, and audit/comment date columns to support dashboard and detail queries.

### What is query optimization?

Query optimization means improving database access by using proper filters, indexes, pagination, projection, and avoiding unnecessary data loading.

## EF Core And LINQ Questions

### How did you optimize LINQ queries?

I used `AsNoTracking` for read-only queries, projected only required fields into DTOs, avoided unnecessary `Include`, applied filters before materialization, and used server-side pagination.

### Why use `AsNoTracking`?

It improves performance for read-only queries because EF Core does not track entity changes.

### What is projection?

Projection means selecting only required fields into a DTO instead of loading full entities.

## Performance Questions

### How did you improve performance?

I improved performance using server-side pagination, optimized LINQ queries, DTO projection, `AsNoTracking`, SQL indexes, reduced API payloads, Memory Cache for master data, and Angular lazy loading.

### What was the measurable impact?

API response time improved from approximately 1.8 seconds to under 800 milliseconds, and page load time was reduced by about 50 percent.

### Why server-side pagination?

It reduces database work, API payload size, network transfer, and Angular rendering cost.

## Memory Cache Questions

### What did you cache?

Frequently accessed master data such as categories, priorities, statuses, and support groups.

### Why not cache tickets?

Ticket data changes frequently and is user-specific. Caching it carelessly can cause stale or unauthorized data.

### How do you handle stale cache?

Use expiration and remove cache keys after master data updates.

## Exception Handling Questions

### What is Global Exception Handling Middleware?

It catches exceptions centrally in ASP.NET Core and returns consistent API error responses while logging unexpected errors.

### Why not use try-catch in every controller?

It creates duplication and inconsistent responses. Middleware centralizes exception handling.

### How do you handle validation errors?

Return `400 Bad Request` with field-level error messages.

## Serilog Questions

### Why use Serilog?

Serilog supports structured logging with properties such as ticket id, user id, endpoint, trace id, and elapsed time, which helps production troubleshooting.

### What should not be logged?

Passwords, JWT tokens, refresh tokens, connection strings, and sensitive data.

### Difference between logs and audit logs?

Serilog logs are for operational troubleshooting. Audit logs are durable business history stored in the database.

## Production Support Questions

### How do you investigate production issue?

Collect user, time, screen, action, ticket number, and error. Check Serilog logs, API response, database state, reproduce, identify root cause, fix, test, review, deploy, and monitor.

### How do you handle a slow dashboard in production?

Check logs, API elapsed time, query, indexes, pagination, payload size, and Angular rendering. Optimize based on findings.

### How do you handle deployment?

Validate code review, build, testing, SQL scripts, configuration, deploy changes, smoke test key flows, and monitor logs.

## Behavioral Project Questions

### What was a challenging part?

Performance optimization was challenging because dashboard data can grow large. I optimized LINQ queries, implemented server-side pagination, reduced API payloads, used indexes, and cached master data.

### What did you learn?

I learned how frontend, backend, database, security, and production support must work together in enterprise applications.

### How did you work in Agile?

I participated in sprint planning, code reviews, development, defect resolution, and production deployment activities.

## Rapid-Fire Questions

| Question | Answer |
|---|---|
| Frontend framework? | Angular 16 |
| Backend framework? | ASP.NET Core Web API on .NET 6 |
| Database? | SQL Server |
| ORM? | Entity Framework Core |
| Authentication? | JWT with refresh token |
| Authorization? | RBAC |
| UI libraries? | PrimeNG and Bootstrap |
| Validation? | Angular reactive forms and FluentValidation |
| Logging? | Serilog |
| API docs? | Swagger |
| Architecture? | Clean Architecture |
| Data access pattern? | Repository Pattern |
| Performance techniques? | Pagination, LINQ optimization, indexing, caching |

## Questions To Ask Interviewer

- What kind of enterprise applications does the team build?
- How does the team handle API performance and monitoring?
- What is the deployment and production support process?
- How are code reviews and architecture decisions handled?
- What frontend framework and backend stack does the team currently use?

## Final Project Pitch

> My strongest project is the Service Desk Portal, an enterprise IT support application for incident management, service requests, approvals, ticket dashboards, and SLA tracking. I worked on Angular 16 frontend and ASP.NET Core Web API backend using EF Core, SQL Server, Clean Architecture, Repository Pattern, JWT, RBAC, Memory Cache, Serilog, Swagger, AutoMapper, and FluentValidation. I built responsive UI screens, REST APIs, secure authentication and authorization, global exception handling, logging, and optimized dashboard performance. I improved API response time from around 1.8 seconds to under 800 milliseconds and reduced page load time by about 50 percent using server-side pagination, optimized LINQ, indexes, caching, and smaller API responses.

## Chapter Summary

This chapter consolidates the most important Service Desk Portal interview questions. Practice explaining the project through business problem, architecture, frontend, backend, database, security, performance, and production support.
