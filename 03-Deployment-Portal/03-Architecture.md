# 03 - Architecture

## Introduction

The Deployment Portal uses a layered enterprise architecture: Angular 14 presents the workflow, ASP.NET Core Web API exposes use cases, Clean Architecture separates business rules from infrastructure, Entity Framework Core performs data access, and SQL Server persists operational and audit data.

## Why Architecture Exists

Deployment rules change independently from UI and database details. Architecture provides boundaries so that approval sequencing, state transitions, and environment validation remain understandable, testable, and reusable.

## Quality Requirements

| Requirement | Architectural response |
|---|---|
| Maintainability | Clean Architecture and SOLID responsibilities |
| Auditability | Immutable approval and status-history records |
| Security | Authentication plus server-side action authorization |
| Reliability | Transactions, validation, and concurrency control |
| Performance | Projection, pagination, indexes, and selective caching |
| Usability | Reusable Angular components and consistent status presentation |

## High-Level Architecture

```mermaid
flowchart TB
    U[Requester / Approver / Coordinator] --> A[Angular 14 SPA]
    A -->|HTTPS + REST + JSON| P[ASP.NET Core Web API]
    P --> AP[Application Layer]
    AP --> D[Domain Layer]
    AP --> I[Infrastructure Layer]
    I --> E[Entity Framework Core]
    E --> S[(SQL Server)]
```

## Dependency Rule

```text
API ---------> Application ---------> Domain
                    ^
                    |
Infrastructure ----+
```

The Domain layer does not depend on Angular, controllers, EF Core, or SQL Server. Infrastructure implements interfaces defined inward. The API is the composition root where dependencies are registered.

## Suggested Solution Structure

```text
DeploymentPortal.sln
src/
|-- DeploymentPortal.Api/
|   |-- Controllers/
|   |-- Middleware/
|   |-- Contracts/
|   `-- Program.cs
|-- DeploymentPortal.Application/
|   |-- Abstractions/
|   |-- DeploymentRequests/
|   |-- Approvals/
|   |-- Environments/
|   `-- Common/
|-- DeploymentPortal.Domain/
|   |-- Entities/
|   |-- Enums/
|   |-- Exceptions/
|   `-- Rules/
`-- DeploymentPortal.Infrastructure/
    |-- Persistence/
    |-- Repositories/
    `-- Configuration/
tests/
|-- DeploymentPortal.Domain.Tests/
|-- DeploymentPortal.Application.Tests/
`-- DeploymentPortal.Api.Tests/
```

This is an illustrative structure consistent with Clean Architecture, not a claim about exact production project names.

## Layer Responsibilities

### Presentation: Angular

- Render request, approval, and tracking screens.
- perform immediate form validation.
- call REST services through typed clients.
- display API validation and conflict errors.
- hide actions for usability while relying on API authorization for security.

### API

- Map HTTP requests to application use cases.
- apply authentication and authorization.
- translate failures into consistent HTTP responses.
- avoid embedding approval workflow inside controllers.

### Application

- Coordinate create, submit, approve, reject, start, and complete use cases.
- load entities through abstractions.
- enforce use-case validation and transaction boundaries.
- return DTOs rather than persistence entities.

### Domain

- Own request and approval states.
- enforce valid transitions.
- preserve invariants such as one active approval step.
- remain independent of persistence technology.

### Infrastructure

- Implement EF Core repositories.
- configure SQL mappings and concurrency.
- provide external technical services behind interfaces.

## Request Path

```mermaid
sequenceDiagram
    participant UI as Angular Component
    participant S as Angular Service
    participant C as API Controller
    participant A as Application Service
    participant R as Repository
    participant DB as SQL Server

    UI->>S: submit(form value)
    S->>C: POST /deployment-requests/{id}/submit
    C->>A: SubmitAsync(id, actor)
    A->>R: GetWithApprovalsAsync(id)
    R->>DB: Parameterized query
    DB-->>R: Aggregate
    A->>A: Validate and transition
    A->>R: Save changes
    R->>DB: Request + approvals + history transaction
    A-->>C: Result DTO
    C-->>S: 200 OK
```

## Domain Model

```csharp
public sealed class DeploymentRequest
{
    private readonly List<ApprovalStep> _approvalSteps = new();
    private readonly List<StatusHistory> _history = new();

    public int Id { get; private set; }
    public string RequestNumber { get; private set; } = null!;
    public DeploymentStatus Status { get; private set; }
    public int EnvironmentId { get; private set; }
    public byte[] RowVersion { get; private set; } = Array.Empty<byte>();

    public IReadOnlyCollection<ApprovalStep> ApprovalSteps => _approvalSteps;

    public void Submit(string actor, DateTimeOffset now)
    {
        EnsureStatus(DeploymentStatus.Draft);
        EnsureRequiredDetails();
        BuildApprovalSteps(now);
        ChangeStatus(DeploymentStatus.PendingApproval, actor, now);
    }
}
```

Methods protect invariants; public setters would allow arbitrary state mutation.

## Repository Pattern

```csharp
public interface IDeploymentRequestRepository
{
    Task<DeploymentRequest?> GetAsync(int id, CancellationToken ct);
    Task<DeploymentRequest?> GetWithApprovalsAsync(int id, CancellationToken ct);
    Task AddAsync(DeploymentRequest request, CancellationToken ct);
    Task<PagedResult<DeploymentRequestSummary>> SearchAsync(
        DeploymentRequestFilter filter,
        CancellationToken ct);
}
```

Use repositories to express aggregate-oriented persistence. Avoid a generic repository that simply reproduces every `DbSet` operation and leaks `IQueryable` across layers.

## Dependency Injection

```csharp
builder.Services.AddScoped<IDeploymentRequestService, DeploymentRequestService>();
builder.Services.AddScoped<IDeploymentRequestRepository, DeploymentRequestRepository>();
builder.Services.AddScoped<IUnitOfWork>(sp =>
    sp.GetRequiredService<DeploymentPortalDbContext>());

builder.Services.AddDbContext<DeploymentPortalDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DeploymentPortal")));
```

`Scoped` is appropriate because one API request normally uses one EF Core `DbContext`. Singleton services must not capture scoped dependencies.

## Angular Architecture

```text
src/app/
|-- core/
|   |-- guards/
|   |-- interceptors/
|   `-- services/
|-- shared/
|   |-- components/
|   |-- models/
|   `-- validators/
|-- deployment-requests/
|   |-- pages/
|   |-- components/
|   |-- services/
|   `-- deployment-requests-routing.module.ts
|-- approvals/
|-- environments/
`-- dashboard/
```

Feature modules own business screens. Shared components remain presentation-oriented and should not become a container for unrelated business logic.

## Security Architecture

```text
Identity -> authentication -> user principal
                               |
                               v
Endpoint policy -> application authorization -> domain transition
```

Authentication technology is not specified for this project in the resume. Chapter 07 presents JWT as a plausible API design and explicitly preserves that distinction.

## Data Integrity Architecture

- Foreign keys prevent invalid release and environment references.
- unique constraints protect request numbers and approval levels.
- `rowversion` detects stale updates.
- transactions keep state and history aligned.
- check constraints can restrict known status values, although application rules remain authoritative.

## Performance Architecture

- Query DTO projections instead of loading full aggregates for lists.
- paginate dashboard results.
- index status, environment, planned date, and requester search paths.
- cache only slow-changing reference data when justified.
- use `AsNoTracking` for read-only EF Core queries.
- inspect generated SQL before adding indexes.

## Testing Strategy

| Test type | Focus |
|---|---|
| Domain unit test | transition and approval invariants |
| Application unit test | orchestration, authorization collaboration, failures |
| Integration test | EF Core mappings, transactions, concurrency, SQL behavior |
| API test | routing, status codes, validation, authorization |
| Angular test | form rules, service calls, component state |

## Common Mistakes

- Referencing EF Core from the Domain project.
- placing all rules in controllers.
- creating one service with every project responsibility.
- returning entities directly from API endpoints.
- using repositories without a meaningful boundary.
- assuming folder names alone create Clean Architecture.

## Interview Questions

### Why Clean Architecture for this portal?

Approval and deployment-state rules are core business behavior. Clean Architecture keeps them independent from Angular, HTTP, and EF Core so they can evolve and be tested in isolation.

### Where should a status transition be validated?

The API validates the request shape, the application layer validates use-case context and authorization, and the domain protects the transition invariant. The database provides final structural integrity.

### Why dependency injection?

It removes hard-coded infrastructure construction, provides clear dependencies, supports testing with substitutes, and centralizes object lifetime management.

### Is Repository Pattern always necessary with EF Core?

No. EF Core already provides repository and unit-of-work characteristics. A custom repository is useful when it expresses domain-focused queries, protects boundaries, and matches the established project architecture.

## Scenario Question

**A new approval rule depends on target environment. Where should it go?**

The UI may explain the requirement, but the authoritative rule belongs in application/domain behavior. A configuration repository can supply environment-specific approval policy; the request aggregate or workflow service uses that policy when constructing approval steps.

## Chapter Summary

The architecture is valuable because it gives the release workflow explicit boundaries. Angular handles interaction, the API handles HTTP, application services coordinate use cases, the domain protects business state, and infrastructure persists it through EF Core and SQL Server.
