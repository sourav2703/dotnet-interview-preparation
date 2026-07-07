# Deployment Portal

## Introduction

The Deployment Portal is an enterprise release and deployment management application. It provides a controlled workflow for creating deployment requests, obtaining release approvals, selecting target environments, and tracking deployment status. This handbook explains the project as a complete interview case study for a Full-Stack .NET Developer.

The resume identifies Angular 14, PrimeNG, Bootstrap, ASP.NET Core Web API, Entity Framework Core, SQL Server, REST, Clean Architecture, dependency injection, Reactive Forms, reusable Angular components, multi-level approval, environment tracking, and SOLID principles. Those facts are the source of truth.

> **Scope note:** Detailed table names, endpoints, state rules, JWT, caching, logging, and hosting examples are realistic enterprise designs used to explain how such a portal can be implemented. They are not claims that every example appeared exactly this way in the production system.

## Why This Project Exists

Deployment activity becomes risky when requests, approvals, target environments, and execution results are spread across email and spreadsheets. The portal creates one auditable record from request creation to completion.

It addresses five business needs:

1. Standardize deployment request information.
2. Enforce multi-level release approval.
3. prevent deployment to the wrong environment.
4. expose current status to stakeholders.
5. preserve decision and status history for support and audit.

## Resume-Aligned Technology Stack

| Area | Technology |
|---|---|
| Frontend | Angular 14, TypeScript, HTML5, CSS3 |
| UI libraries | PrimeNG, Bootstrap |
| Forms | Angular Reactive Forms |
| Backend | ASP.NET Core Web API |
| Data access | Entity Framework Core, LINQ |
| Database | SQL Server |
| Integration style | REST and JSON |
| Architecture | Clean Architecture and dependency injection |
| Engineering principles | SOLID and reusable components/services |

## Core Business Flow

```mermaid
flowchart LR
    A[Create deployment request] --> B[Validate release and environment]
    B --> C[Submit for approval]
    C --> D{All levels approved?}
    D -- No, pending --> C
    D -- Rejected --> E[Return to requester]
    D -- Yes --> F[Ready for deployment]
    F --> G[Execution starts]
    G --> H{Result}
    H -- Success --> I[Completed]
    H -- Failure --> J[Failed / rollback decision]
    I --> K[History and reporting]
    J --> K
```

## High-Level Architecture

```text
+---------------- Angular 14 ----------------+
| Request Form | Approval Queue | Dashboard  |
| Reactive Forms | Services | Shared UI      |
+---------------------+-----------------------+
                      | HTTPS / REST / JSON
+---------------------v-----------------------+
|            ASP.NET Core Web API             |
| Controllers | Middleware | Dependency DI    |
+---------------------+-----------------------+
| Application: use cases, DTOs, validation   |
+---------------------+-----------------------+
| Domain: entities, rules, status transitions|
+---------------------+-----------------------+
| Infrastructure: EF Core repositories       |
+---------------------+-----------------------+
                      |
+---------------------v-----------------------+
| SQL Server: requests, approvals, history   |
+---------------------------------------------+
```

## Main Modules

| Module | Responsibility |
|---|---|
| Deployment Requests | Capture release, version, schedule, target environment, and implementation details |
| Approval Queue | Present pending decisions to authorized approvers |
| Release Tracking | Associate requests with releases and versions |
| Environment Tracking | Show target environment and deployment state |
| Status Dashboard | Search, filter, and summarize deployment progress |
| History | Preserve status and approval events |

## Project Boundaries

The Deployment Portal manages release governance and status. It should not be described as a CI/CD engine unless the production system actually performed automation. A strong interview explanation is: the portal controlled the business workflow around deployment, while an execution tool or operations team could perform the physical deployment.

## Chapter Guide

| Chapter | Focus |
|---|---|
| [01](01-Project-Overview.md) | Project context, responsibilities, and interview narrative |
| [02](02-Business-Flow.md) | End-to-end release and approval lifecycle |
| [03](03-Architecture.md) | Clean Architecture and component boundaries |
| [04](04-Database-Design.md) | SQL Server model, relationships, indexes, and audit history |
| [05](05-API-Design.md) | REST resources, validation, status codes, and examples |
| [06](06-Angular-Frontend.md) | Angular 14, PrimeNG, Bootstrap, and Reactive Forms |
| [07](07-JWT-Authentication.md) | Authentication design and resume-safe interview framing |
| [08](08-RBAC.md) | Access control and multi-level approval authorization |
| [09](09-Memory-Cache.md) | Reference-data caching design |
| [10](10-Exception-Handling.md) | Consistent API errors and middleware |
| [11](11-Serilog-Logging.md) | Structured logging design and claim boundaries |
| [12](12-Performance-Optimization.md) | Angular, API, EF Core, and SQL optimization |
| [13](13-Production-Support.md) | Incident diagnosis and production support |
| [14](14-Deployment.md) | Application release and configuration practices |
| [15](15-HLD.md) | High-level design |
| [16](16-LLD.md) | Classes, interfaces, rules, and sequence design |
| [17](17-Scenario-Based-Questions.md) | Troubleshooting and design scenarios |
| [18](18-Interview-Questions.md) | Consolidated interview questions and answers |

## Interview Introduction

> I worked on an enterprise Deployment Portal used to manage deployment requests, release approvals, environment tracking, and deployment status. I developed reusable Angular 14 components, services, and Reactive Forms, and worked with ASP.NET Core Web API, Entity Framework Core, and SQL Server. The backend followed Clean Architecture and dependency injection, while multi-level approval rules controlled when a request could become ready for deployment.

## Best Practices

- Treat approval and deployment status as controlled state transitions.
- Validate authorization on the API, not only in Angular.
- preserve immutable approval and status history.
- use optimistic concurrency for competing updates.
- keep environment identifiers separate from display names.
- paginate and filter dashboard data on the server.
- avoid logging credentials, tokens, or sensitive release data.

## Common Interview Mistakes

- Calling the portal a deployment automation platform without evidence.
- Claiming authentication or logging products that are not project facts.
- Explaining only screens and not the business lifecycle.
- Allowing clients to set arbitrary statuses.
- Ignoring duplicate approvals and concurrent updates.
- Describing Clean Architecture as merely a folder structure.

## Chapter Summary

The Deployment Portal is best presented as a governed release workflow: it captures a deployment request, validates business data, routes approval decisions, controls status transitions, tracks environments, and keeps an auditable history. The following chapters turn that narrative into a complete interview-ready design.
