# 03 - Architecture

## Introduction

Architecture is the way the Service Desk Portal is organized so that the application remains secure, maintainable, testable, and performant as the business workflow grows. In this project, the resume clearly mentions ASP.NET Core Web API, .NET 6, Angular 16, Entity Framework Core, SQL Server, Clean Architecture, Repository Pattern, Dependency Injection, JWT authentication, RBAC, Memory Cache, Serilog, Swagger, AutoMapper, FluentValidation, LINQ, PrimeNG, Bootstrap, and production support.

This chapter explains how those pieces fit together in a realistic enterprise application. The goal is to help you answer architecture questions confidently in interviews without sounding generic.

> Resume boundary: The resume does not provide the exact solution folder names or class names. The examples below use realistic enterprise structure based on the technologies and responsibilities listed in the resume.

## Why Architecture Exists

The Service Desk Portal includes multiple business modules:

- Incident creation.
- Service request creation.
- Ticket dashboards.
- Approval workflows.
- SLA monitoring.
- Ticket assignment.
- Authentication and authorization.
- Production logging and exception handling.
- Performance optimization.

If all logic is written directly inside Angular components or API controllers, the code becomes difficult to test, difficult to change, and risky to deploy. Architecture exists to control that complexity.

Good architecture gives the project:

- Clear separation of responsibilities.
- Reusable business logic.
- Consistent API behavior.
- Secure authorization boundaries.
- Better testability.
- Easier performance tuning.
- Safer production support.
- Better onboarding for new developers.

## Business Problem Solved By Architecture

The business problem is that the portal must support many user roles and workflows without becoming fragile.

For example:

- Employees should create and view their own tickets.
- Support agents should work on assigned tickets.
- Support leads should assign or reassign tickets.
- Approvers should approve or reject requests.
- Managers should monitor SLA dashboards.
- Admins should manage configuration and master data.

These flows touch UI, API, validation, authorization, database, cache, and logs. Architecture ensures that each concern is handled in the right place.

## High-Level Architecture

```text
+-------------------------------------------------------------------+
|                         Browser / User                            |
|          Employee | Agent | Lead | Approver | Manager | Admin      |
+----------------------------------+--------------------------------+
                                   |
                                   v
+-------------------------------------------------------------------+
|                           Angular 16 UI                           |
|  Components | Services | Reactive Forms | Guards | Interceptors    |
|  PrimeNG | Bootstrap | TypeScript | Routing                         |
+----------------------------------+--------------------------------+
                                   |
                              HTTPS + JSON
                              JWT Bearer
                                   |
                                   v
+-------------------------------------------------------------------+
|                    ASP.NET Core Web API (.NET 6)                  |
|  Controllers | Middleware | Authentication | Authorization | Swagger |
+----------------------------------+--------------------------------+
                                   |
                                   v
+-------------------------------------------------------------------+
|                         Application Layer                         |
|  Services | DTOs | Validators | Interfaces | AutoMapper Profiles   |
+----------------------------------+--------------------------------+
                                   |
                                   v
+-------------------------------------------------------------------+
|                           Domain Layer                            |
|  Ticket | User | Role | Category | Priority | SLA | Approval       |
+----------------------------------+--------------------------------+
                                   |
                                   v
+-------------------------------------------------------------------+
|                       Infrastructure Layer                        |
|  EF Core | Repositories | Memory Cache | Serilog Integration        |
+----------------------------------+--------------------------------+
                                   |
                                   v
+-------------------------------------------------------------------+
|                            SQL Server                             |
|  Tables | Views | Stored Procedures | Indexes | Constraints         |
+-------------------------------------------------------------------+
```

## Architecture Diagram

```mermaid
flowchart TB
    User[Enterprise Users] --> UI[Angular 16 Frontend]
    UI --> Guards[Route Guards]
    UI --> Interceptors[HTTP Interceptors]
    Interceptors --> API[ASP.NET Core Web API]
    API --> Auth[JWT Authentication]
    API --> RBAC[Role-Based Authorization]
    API --> Middleware[Global Exception Middleware]
    API --> Controllers[Controllers]
    Controllers --> AppServices[Application Services]
    AppServices --> Validators[FluentValidation]
    AppServices --> Mapper[AutoMapper]
    AppServices --> Repos[Repository Interfaces]
    Repos --> RepoImpl[Repository Implementations]
    RepoImpl --> EF[Entity Framework Core]
    EF --> DB[(SQL Server)]
    AppServices --> Cache[Memory Cache]
    API --> Logs[Serilog]
    API --> Swagger[Swagger]
```

## Clean Architecture

Clean Architecture separates the application into layers where outer layers depend on inner layers, but core business logic does not depend directly on infrastructure details.

### Layer Direction

```text
API Layer
   |
   v
Application Layer
   |
   v
Domain Layer

Infrastructure Layer implements interfaces defined by Application.
```

### Practical Dependency Direction

```text
ServiceDesk.API
    references ServiceDesk.Application
    references ServiceDesk.Infrastructure

ServiceDesk.Application
    references ServiceDesk.Domain

ServiceDesk.Infrastructure
    references ServiceDesk.Application
    references ServiceDesk.Domain

ServiceDesk.Domain
    references no application-specific framework project
```

This dependency direction keeps the business concepts independent from controllers, EF Core, and logging implementations.

## Suggested Solution Structure

```text
ServiceDeskPortal/
|-- ServiceDesk.API/
|   |-- Controllers/
|   |-- Middleware/
|   |-- Extensions/
|   |-- Filters/
|   |-- Program.cs
|
|-- ServiceDesk.Application/
|   |-- DTOs/
|   |-- Interfaces/
|   |-- Services/
|   |-- Validators/
|   |-- Mappings/
|   |-- Common/
|
|-- ServiceDesk.Domain/
|   |-- Entities/
|   |-- Enums/
|   |-- Constants/
|
|-- ServiceDesk.Infrastructure/
|   |-- Data/
|   |-- Repositories/
|   |-- Cache/
|   |-- Configurations/
|
|-- ServiceDesk.UI/
|   |-- src/app/core/
|   |-- src/app/shared/
|   |-- src/app/features/
```

## Layer Responsibilities

| Layer | Responsibility | Examples |
|---|---|---|
| Angular UI | User interaction and presentation | Ticket form, dashboard, approval screen |
| API | HTTP boundary and security | Controllers, JWT, RBAC, middleware, Swagger |
| Application | Use cases and orchestration | Create ticket, assign ticket, approve request |
| Domain | Core business entities | Ticket, ApprovalRequest, SLA policy |
| Infrastructure | Technical implementation | EF Core repositories, SQL Server, cache |
| Database | Persistent storage | Tables, indexes, views, stored procedures |

## Angular Architecture

The Angular frontend should be structured by feature. This avoids one large module where every component and service becomes tangled.

### Angular Folder Design

```text
src/app/
|-- core/
|   |-- guards/
|   |-- interceptors/
|   |-- services/
|   |-- models/
|
|-- shared/
|   |-- components/
|   |-- pipes/
|   |-- directives/
|
|-- features/
|   |-- tickets/
|   |   |-- ticket-create/
|   |   |-- ticket-list/
|   |   |-- ticket-detail/
|   |   |-- ticket.service.ts
|   |   |-- ticket-routing.module.ts
|   |
|   |-- approvals/
|   |-- dashboard/
|   |-- master-data/
|
|-- layouts/
|-- app-routing.module.ts
```

### Why Angular Is Structured This Way

| Angular area | Purpose |
|---|---|
| `core` | Singleton services, guards, interceptors, authentication |
| `shared` | Reusable UI components, pipes, directives |
| `features` | Business modules such as tickets, approvals, dashboard |
| `layouts` | Shell layout, navigation, header, sidebar |

### Angular Request Flow

```mermaid
sequenceDiagram
    participant Component
    participant Service
    participant Interceptor
    participant API

    Component->>Service: createTicket(request)
    Service->>Interceptor: HTTP POST
    Interceptor->>Interceptor: Add JWT token
    Interceptor->>API: POST /api/tickets
    API-->>Interceptor: Response
    Interceptor-->>Service: Typed response
    Service-->>Component: Observable result
```

### Angular Architecture Best Practices

- Components should handle UI behavior, not complex business rules.
- Services should handle API communication.
- Interceptors should attach tokens and handle common HTTP concerns.
- Guards should protect routes from unauthorized navigation.
- Backend APIs must still enforce authorization.
- Reactive forms should validate required fields before API submission.
- PrimeNG components should be bound to typed models and server-side pagination events.

## API Architecture

The API layer is the HTTP boundary. It should receive requests, validate authentication, authorize access, call application services, and return consistent responses.

### API Layer Responsibilities

- Expose REST endpoints.
- Validate JWT token.
- Enforce role-based authorization.
- Use middleware for exception handling.
- Use Swagger for API documentation.
- Delegate business logic to application services.
- Return proper HTTP status codes.

### Controller Example

```csharp
[ApiController]
[Route("api/tickets")]
[Authorize]
public sealed class TicketsController : ControllerBase
{
    private readonly ITicketService _ticketService;

    public TicketsController(ITicketService ticketService)
    {
        _ticketService = ticketService;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<TicketListItemDto>>> Search(
        [FromQuery] TicketSearchRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _ticketService.SearchAsync(request, cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<CreateTicketResponse>> Create(
        CreateTicketRequest request,
        CancellationToken cancellationToken)
    {
        var response = await _ticketService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = response.TicketId }, response);
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<TicketDetailsDto>> GetById(
        long id,
        CancellationToken cancellationToken)
    {
        var response = await _ticketService.GetByIdAsync(id, cancellationToken);
        return Ok(response);
    }
}
```

### Why Controllers Should Be Thin

Controllers should not contain complex business logic because they are part of the HTTP layer. If controller methods become large, code becomes difficult to test and reuse.

Bad controller responsibilities:

- Writing LINQ queries directly.
- Calculating SLA rules.
- Validating every field manually.
- Deciding workflow transitions inline.
- Writing audit log manually in multiple actions.

Better approach:

- Controller accepts request.
- Controller calls service.
- Service coordinates validation, workflow, repository, cache, logging, and response.

## Application Layer Architecture

The application layer contains use cases. For the Service Desk Portal, use cases include creating tickets, searching dashboards, assigning tickets, approving requests, updating status, and loading master data.

### Application Layer Components

| Component | Purpose |
|---|---|
| DTOs | API request and response models |
| Services | Business use case orchestration |
| Interfaces | Contracts for repositories, current user, cache, etc. |
| Validators | FluentValidation rules |
| Mapping profiles | AutoMapper configuration |
| Common models | Pagination, API response, error result |

### Application Service Example

```csharp
public sealed class TicketService : ITicketService
{
    private readonly ITicketRepository _ticketRepository;
    private readonly ICurrentUserService _currentUserService;
    private readonly IValidator<CreateTicketRequest> _validator;
    private readonly ILogger<TicketService> _logger;

    public TicketService(
        ITicketRepository ticketRepository,
        ICurrentUserService currentUserService,
        IValidator<CreateTicketRequest> validator,
        ILogger<TicketService> logger)
    {
        _ticketRepository = ticketRepository;
        _currentUserService = currentUserService;
        _validator = validator;
        _logger = logger;
    }

    public async Task<CreateTicketResponse> CreateAsync(
        CreateTicketRequest request,
        CancellationToken cancellationToken)
    {
        await _validator.ValidateAndThrowAsync(request, cancellationToken);

        var ticket = new Ticket
        {
            TicketNumber = TicketNumberGenerator.Create(),
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            CategoryId = request.CategoryId,
            PriorityId = request.PriorityId,
            RequesterUserId = _currentUserService.UserId,
            StatusId = TicketStatusIds.New,
            CreatedOnUtc = DateTime.UtcNow
        };

        await _ticketRepository.AddAsync(ticket, cancellationToken);
        await _ticketRepository.SaveChangesAsync(cancellationToken);

        _logger.LogInformation(
            "Ticket {TicketNumber} created by user {UserId}",
            ticket.TicketNumber,
            _currentUserService.UserId);

        return new CreateTicketResponse
        {
            TicketId = ticket.TicketId,
            TicketNumber = ticket.TicketNumber,
            Status = "New",
            Message = "Ticket created successfully."
        };
    }
}
```

## Domain Layer Architecture

The domain layer represents the business concepts. It should be free from HTTP concerns, Angular concerns, and database-specific implementation details.

### Domain Entity Examples

```csharp
public sealed class Ticket
{
    public long TicketId { get; set; }
    public string TicketNumber { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public int PriorityId { get; set; }
    public int StatusId { get; set; }
    public int RequesterUserId { get; set; }
    public int? CurrentOwnerUserId { get; set; }
    public int? SupportGroupId { get; set; }
    public DateTime CreatedOnUtc { get; set; }
    public DateTime? DueOnUtc { get; set; }
    public DateTime? ResolvedOnUtc { get; set; }
    public DateTime? ClosedOnUtc { get; set; }
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();
}

public sealed class ApprovalRequest
{
    public long ApprovalRequestId { get; set; }
    public long TicketId { get; set; }
    public int ApproverUserId { get; set; }
    public string ApprovalStatus { get; set; } = string.Empty;
    public DateTime RequestedOnUtc { get; set; }
    public DateTime? ActionedOnUtc { get; set; }
    public string? Remarks { get; set; }
}
```

### Domain Rules

Examples of domain or application-level rules:

- A ticket cannot move to In Progress before approval if approval is required.
- A closed ticket should not be updated except through a reopen flow.
- A user should not approve their own request if business policy forbids it.
- SLA breach applies only to non-terminal tickets.
- Ticket title and description are required.

## Infrastructure Layer Architecture

The infrastructure layer implements technical details.

### Infrastructure Responsibilities

- EF Core `DbContext`.
- Repository implementations.
- Entity configurations.
- SQL Server integration.
- Memory Cache implementation.
- Logging integration.

### Repository Example

```csharp
public sealed class TicketRepository : ITicketRepository
{
    private readonly ServiceDeskDbContext _dbContext;

    public TicketRepository(ServiceDeskDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task AddAsync(Ticket ticket, CancellationToken cancellationToken)
    {
        await _dbContext.Tickets.AddAsync(ticket, cancellationToken);
    }

    public Task<Ticket?> GetByIdAsync(long ticketId, CancellationToken cancellationToken)
    {
        return _dbContext.Tickets
            .FirstOrDefaultAsync(x => x.TicketId == ticketId, cancellationToken);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        return _dbContext.SaveChangesAsync(cancellationToken);
    }
}
```

### EF Core DbContext Example

```csharp
public sealed class ServiceDeskDbContext : DbContext
{
    public ServiceDeskDbContext(DbContextOptions<ServiceDeskDbContext> options)
        : base(options)
    {
    }

    public DbSet<Ticket> Tickets => Set<Ticket>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<ApprovalRequest> ApprovalRequests => Set<ApprovalRequest>();
    public DbSet<TicketAuditLog> TicketAuditLogs => Set<TicketAuditLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ServiceDeskDbContext).Assembly);
    }
}
```

## Database Architecture

SQL Server stores the application's transactional and master data.

### Main Table Groups

| Table group | Examples |
|---|---|
| User and security | Users, Roles, UserRoles, RefreshTokens |
| Master data | Categories, Priorities, Statuses, SupportGroups, SlaPolicies |
| Transactional | Tickets, TicketComments, TicketAssignments, ApprovalRequests |
| Audit | TicketAuditLogs |

### Database Relationship Overview

```mermaid
erDiagram
    Users ||--o{ Tickets : raises
    Tickets ||--o{ TicketComments : has
    Tickets ||--o{ TicketAssignments : has
    Tickets ||--o{ ApprovalRequests : requires
    Tickets ||--o{ TicketAuditLogs : records
    TicketCategories ||--o{ Tickets : categorizes
    TicketPriorities ||--o{ Tickets : prioritizes
    TicketStatuses ||--o{ Tickets : tracks
    SupportGroups ||--o{ Tickets : owns
    Roles ||--o{ UserRoles : contains
    Users ||--o{ UserRoles : has
```

## Security Architecture

Security in the Service Desk Portal has multiple layers.

```text
Login
  |
  v
JWT access token + refresh token
  |
  v
Angular interceptor adds token
  |
  v
ASP.NET Core validates token
  |
  v
RBAC checks role permission
  |
  v
Ownership checks filter data
```

### JWT Authentication

JWT identifies the user and carries claims such as user id and roles. The token is sent from Angular to the API in the `Authorization` header.

```http
Authorization: Bearer <access-token>
```

### Role-Based Authorization

```csharp
[Authorize(Roles = "SupportLead,Admin")]
[HttpPost("{ticketId:long}/assign")]
public async Task<IActionResult> Assign(
    long ticketId,
    AssignTicketRequest request,
    CancellationToken cancellationToken)
{
    await _ticketService.AssignAsync(ticketId, request, cancellationToken);
    return Ok(new { message = "Ticket assigned successfully." });
}
```

### Ownership-Based Authorization

RBAC alone is not always enough. An employee may have the Employee role, but that does not mean they can view every employee's ticket. The API should also check ownership.

```csharp
if (currentUser.IsEmployeeOnly)
{
    query = query.Where(t => t.RequesterUserId == currentUser.UserId);
}
```

## Caching Architecture

The resume mentions Memory Cache for frequently accessed master data. This is an important architectural decision because master data is read often and changes less frequently.

### Cache Candidates

| Data | Reason to cache |
|---|---|
| Ticket categories | Used in create form and filters |
| Priorities | Used in forms, filters, and SLA calculation |
| Statuses | Used in dashboard filters and status update |
| Support groups | Used in assignment screens |

### Cache Flow

```mermaid
flowchart LR
    API[Master Data API] --> CacheCheck{Memory Cache Hit?}
    CacheCheck -- Yes --> ReturnCached[Return Cached Data]
    CacheCheck -- No --> SQL[Read From SQL Server]
    SQL --> StoreCache[Store In Cache]
    StoreCache --> ReturnCached
```

### Cache Example

```csharp
public async Task<IReadOnlyList<LookupDto>> GetTicketStatusesAsync(
    CancellationToken cancellationToken)
{
    return await _cache.GetOrCreateAsync("master:ticket-statuses", async entry =>
    {
        entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(30);

        return await _dbContext.TicketStatuses
            .AsNoTracking()
            .OrderBy(x => x.StatusName)
            .Select(x => new LookupDto
            {
                Id = x.StatusId,
                Name = x.StatusName
            })
            .ToListAsync(cancellationToken);
    }) ?? new List<LookupDto>();
}
```

## Logging Architecture

Serilog supports structured logging. In production support, structured logs help identify which user performed an action, which ticket was affected, and which endpoint failed.

### Logging Flow

```text
API request
   |
   v
Controller / Service
   |
   v
Serilog structured event
   |
   v
Log sink configured by project environment
```

### Log Example

```csharp
_logger.LogInformation(
    "Ticket {TicketNumber} assigned to user {AssignedToUserId} by {AssignedByUserId}",
    ticket.TicketNumber,
    request.AssignedToUserId,
    currentUserId);
```

### Logging Best Practices

- Log important business events such as ticket creation, assignment, approval, and resolution.
- Log exceptions centrally.
- Include identifiers such as ticket id and user id.
- Avoid logging passwords, raw JWT tokens, or sensitive personal data.
- Use log levels correctly.

## Exception Handling Architecture

Global Exception Handling Middleware provides consistent error handling.

```mermaid
flowchart TD
    Request[HTTP Request] --> Middleware[Exception Middleware]
    Middleware --> Controller[Controller]
    Controller --> Service[Application Service]
    Service --> Repository[Repository]
    Repository --> Database[(SQL Server)]
    Service -- Exception --> Middleware
    Middleware --> Log[Serilog Error Log]
    Middleware --> Response[Consistent Error Response]
```

### Error Response Shape

```json
{
  "errorCode": "VALIDATION_ERROR",
  "message": "One or more validation errors occurred.",
  "errors": [
    {
      "field": "title",
      "message": "Title is required."
    }
  ]
}
```

## API Documentation Architecture

Swagger helps developers and testers understand and test APIs.

### Swagger Benefits

- Shows endpoints, request models, and response models.
- Helps test APIs without Angular.
- Improves collaboration with frontend developers.
- Makes authentication requirements visible.
- Helps during code reviews and defect reproduction.

## Performance Architecture

The resume gives measurable performance outcomes:

- API response time improved from approximately 1.8 seconds to under 800 milliseconds.
- Page load time reduced by 50 percent.

These improvements come from architecture decisions, not only isolated fixes.

### Performance Architecture Diagram

```text
Angular Dashboard
   |
   | sends filters, page number, page size
   v
API Controller
   |
   | delegates to service
   v
Application Service
   |
   | role-aware search logic
   v
Repository
   |
   | optimized LINQ projection
   v
SQL Server
   |
   | indexes support filters and sorting
   v
Paged DTO Response
```

### EF Core Optimization Example

```csharp
var items = await _dbContext.Tickets
    .AsNoTracking()
    .Where(t => t.StatusId == request.StatusId)
    .OrderByDescending(t => t.CreatedOnUtc)
    .Skip((request.PageNumber - 1) * request.PageSize)
    .Take(request.PageSize)
    .Select(t => new TicketListItemDto
    {
        TicketId = t.TicketId,
        TicketNumber = t.TicketNumber,
        Title = t.Title,
        StatusName = t.Status.StatusName,
        PriorityName = t.Priority.PriorityName,
        CreatedOnUtc = t.CreatedOnUtc
    })
    .ToListAsync(cancellationToken);
```

### SQL Index Example

```sql
CREATE INDEX IX_Tickets_Status_Priority_CreatedOn
ON dbo.Tickets (StatusId, PriorityId, CreatedOnUtc DESC)
INCLUDE (TicketNumber, Title, RequesterUserId, CurrentOwnerUserId, DueOnUtc);
```

## Dependency Injection

Dependency Injection is central to ASP.NET Core architecture. It allows services to depend on abstractions instead of manually creating dependencies.

### Registration Example

```csharp
builder.Services.AddScoped<ITicketService, TicketService>();
builder.Services.AddScoped<ITicketRepository, TicketRepository>();
builder.Services.AddMemoryCache();
builder.Services.AddAutoMapper(typeof(TicketMappingProfile).Assembly);
builder.Services.AddValidatorsFromAssembly(typeof(CreateTicketRequestValidator).Assembly);
```

### Why Dependency Injection Matters

| Benefit | Explanation |
|---|---|
| Loose coupling | Services depend on interfaces |
| Testability | Dependencies can be mocked |
| Maintainability | Implementation can change without changing consumers |
| Central configuration | Services are registered in one place |

## Repository Pattern

Repository Pattern abstracts data access.

### Why Repository Pattern Was Useful

- Keeps EF Core queries out of controllers.
- Centralizes query logic.
- Helps reuse common queries.
- Makes application services cleaner.
- Aligns with Clean Architecture.

### Repository Interview Explanation

In this project, Repository Pattern was used to separate data access from business logic. Controllers called application services, and services used repository interfaces. Repository implementations used EF Core and LINQ to query SQL Server. This kept the API layer clean and made the code easier to maintain.

## AutoMapper

AutoMapper helps map entities to DTOs and request models to entities when mapping is straightforward.

### Mapping Example

```csharp
public sealed class TicketMappingProfile : Profile
{
    public TicketMappingProfile()
    {
        CreateMap<Ticket, TicketDetailsDto>()
            .ForMember(dest => dest.StatusName,
                opt => opt.MapFrom(src => src.Status.StatusName))
            .ForMember(dest => dest.PriorityName,
                opt => opt.MapFrom(src => src.Priority.PriorityName));
    }
}
```

### Best Practice

Use AutoMapper for simple mapping. For complex business decisions, write explicit code in application services so logic remains visible.

## FluentValidation

FluentValidation keeps validation rules clean and testable.

### Validation Example

```csharp
public sealed class AssignTicketRequestValidator
    : AbstractValidator<AssignTicketRequest>
{
    public AssignTicketRequestValidator()
    {
        RuleFor(x => x.SupportGroupId)
            .GreaterThan(0);

        RuleFor(x => x.Remarks)
            .MaximumLength(1000);
    }
}
```

### Why Server-Side Validation Is Required

Angular validation improves user experience, but it is not security. A user can bypass Angular and call the API directly. Backend validation is mandatory.

## Deployment Architecture

The resume mentions production deployments but does not specify deployment platform or pipeline tools. So the safe interview explanation is:

> I participated in production deployments by validating changes, coordinating release activities, supporting defect resolution, and monitoring issues after deployment. The application had Angular frontend, ASP.NET Core Web API backend, and SQL Server database components.

Do not claim unsupported deployment technologies unless they are explicitly part of your real experience.

## Production Support Architecture

Production support depends on architecture because logs, errors, and data boundaries must be traceable.

```text
User reports issue
   |
   v
Identify screen and action
   |
   v
Check API endpoint and request
   |
   v
Check Serilog logs
   |
   v
Check database state if needed
   |
   v
Find root cause
   |
   v
Fix, test, review, deploy, monitor
```

## Common Architecture Mistakes

- Putting all business logic in controllers.
- Returning EF Core entities directly from APIs.
- Keeping Angular business rules only on the client.
- Loading all records and paginating in Angular.
- Not separating application services and repositories.
- Using cache for frequently changing user-specific data without careful design.
- Not logging important business events.
- Not using consistent error response models.
- Not enforcing ownership checks in backend queries.
- Creating circular dependencies between layers.

## Architecture Best Practices

- Keep controllers thin.
- Put use cases in application services.
- Keep entities in the domain layer.
- Use repositories for data access.
- Use DTOs for API contracts.
- Use FluentValidation for request validation.
- Use AutoMapper for simple mappings.
- Use Memory Cache for stable master data.
- Use Serilog for structured logs.
- Use server-side pagination for dashboards.
- Use backend RBAC and ownership checks.
- Use indexes based on real query patterns.

## Interview Questions And Answers

### Explain the architecture of your Service Desk Portal.

The application followed a layered Clean Architecture. Angular 16 was used for the frontend with PrimeNG, Bootstrap, reactive forms, guards, services, and interceptors. ASP.NET Core Web API on .NET 6 exposed REST endpoints. The API layer handled controllers, JWT authentication, RBAC, Swagger, and exception middleware. The application layer contained services, DTOs, validation, interfaces, and mapping. The domain layer contained core entities such as Ticket, User, Role, Approval, and SLA-related data. The infrastructure layer implemented EF Core repositories, SQL Server access, Memory Cache, and logging integration.

### Why did you use Clean Architecture?

Clean Architecture helped separate responsibilities and made the application easier to maintain. Controllers handled HTTP requests, services handled business use cases, repositories handled data access, and the domain layer represented core entities. This avoided putting everything in controllers and made the code easier to test and change.

### What is the role of the Application layer?

The Application layer contains business use cases. For example, creating a ticket, assigning a ticket, approving a request, searching dashboard data, and loading master data. It coordinates validation, repositories, mapping, current user information, caching, and logging.

### What is the role of the Infrastructure layer?

The Infrastructure layer contains technical implementations such as EF Core DbContext, repository classes, SQL Server access, Memory Cache implementation, and logging-related configuration. It implements interfaces defined in the application layer.

### Why should controllers be thin?

Controllers should be thin because their job is to handle HTTP concerns. If business logic is written directly in controllers, the code becomes harder to test and maintain. Thin controllers delegate use cases to application services.

### How did Angular fit into the architecture?

Angular was the frontend layer. It used components for screens, services for API calls, reactive forms for validation, guards for route protection, and interceptors for adding JWT tokens to HTTP requests. PrimeNG and Bootstrap were used for UI components and responsive layout.

### How did authentication and authorization work architecturally?

JWT authentication identified the user, and RBAC controlled what actions the user could perform. Angular guards protected routes for better user experience, but backend APIs enforced authorization using roles and ownership checks. This prevented users from accessing unauthorized ticket data through direct API calls.

### How was performance handled architecturally?

Performance was handled through server-side pagination, optimized LINQ queries, DTO projection, `AsNoTracking` for read-only queries, SQL indexes, smaller API responses, and Memory Cache for frequently accessed master data. These helped improve API response time from about 1.8 seconds to under 800 milliseconds and reduced page load time by around 50 percent.

### Why was Memory Cache used?

Memory Cache was used for frequently accessed master data such as categories, priorities, statuses, and support groups. These values are read often and change less frequently, so caching reduced repeated database calls and improved response time.

### Why use DTOs?

DTOs define the API contract and prevent exposing database entities directly. They reduce payload size, improve security, and allow the backend model to change without breaking the frontend contract.

## Follow-Up Questions

| Follow-up question | Strong answer direction |
|---|---|
| Where do you put validation? | Backend FluentValidation and frontend reactive forms |
| Where do you put business rules? | Application services or domain methods, not controllers |
| Where do you put SQL queries? | Repository layer using EF Core and LINQ |
| Where do you enforce roles? | Backend API authorization; Angular guards only improve UX |
| Where do you cache data? | Stable master data, not volatile ticket lists by default |
| How do you avoid circular dependencies? | Keep dependency direction aligned with Clean Architecture |
| How do you handle exceptions? | Global Exception Handling Middleware and Serilog |
| How do you document APIs? | Swagger |

## Scenario Questions

### Scenario 1: A controller has 500 lines of logic. What would you do?

I would refactor the business logic into application services. Validation would move to FluentValidation, data access to repositories, mapping to AutoMapper or explicit mapping, and exception handling to middleware. The controller would only accept the request, call the service, and return the response.

### Scenario 2: Angular hides the Assign button, but a user calls the assign API directly.

The backend API must still reject the request using `[Authorize]`, role checks, and business validation. Angular guards and hidden buttons are only for user experience. The backend is the real security boundary.

### Scenario 3: Dashboard is slow after ticket volume increases.

I would review the API query and ensure filters, sorting, and pagination are applied in SQL Server. I would use `AsNoTracking`, DTO projection, proper indexes, and avoid unnecessary `Include` statements. I would also check payload size and cache master data.

### Scenario 4: Master data changes but Angular still shows old values.

If Memory Cache is used, the cache may still contain old values. I would remove the cache key when master data changes or use a suitable expiration policy.

### Scenario 5: A production error occurs but there is no useful log.

I would improve structured logging around important business operations and exception middleware. Logs should include key identifiers such as ticket id, user id, endpoint, and action name, while avoiding sensitive data.

## Real-World Architecture Explanation

When an employee creates a ticket, Angular handles the form and sends the request with JWT token. The API validates authentication and authorization, then passes the request to the application service. The service validates the request using FluentValidation, creates the ticket entity, calculates business values such as initial status or SLA due date, and calls the repository. The repository uses EF Core to save data in SQL Server. Serilog records the business event. If an exception occurs, middleware logs it and returns a consistent error response.

This flow shows why architecture matters: every layer has a clear responsibility.

## What Not To Say In Interviews

Avoid saying:

- "Everything was written in the controller."
- "Angular handled authorization."
- "We loaded all tickets and filtered in UI."
- "I used Clean Architecture but I do not know the layers."
- "Repository Pattern means only writing CRUD methods."
- "Caching was used for all data."

Say instead:

- "Controllers were thin and delegated use cases to services."
- "Backend APIs enforced RBAC and ownership checks."
- "Dashboard filtering and pagination were applied server-side."
- "Clean Architecture separated API, application, domain, and infrastructure layers."
- "Repositories encapsulated EF Core query logic."
- "Memory Cache was used for frequently accessed master data."

## Final Interview Script

> The Service Desk Portal followed Clean Architecture with Angular 16 as the frontend and ASP.NET Core Web API on .NET 6 as the backend. Angular handled UI screens, reactive forms, guards, services, and interceptors. The API layer handled REST endpoints, JWT authentication, RBAC, Swagger, and global exception middleware. The application layer contained business services, DTOs, FluentValidation validators, AutoMapper profiles, and repository interfaces. The domain layer contained core entities like Ticket, User, Role, Approval, and SLA-related models. The infrastructure layer implemented EF Core repositories, SQL Server access, Memory Cache, and logging integration. This architecture helped keep controllers thin, improved maintainability, supported secure role-based access, and allowed performance improvements through optimized LINQ, server-side pagination, caching, and SQL indexing.

## Chapter Summary

The architecture of the Service Desk Portal is best explained as a layered enterprise application:

- Angular 16 handles the frontend experience.
- ASP.NET Core Web API handles HTTP, security, Swagger, and middleware.
- Application services handle business use cases.
- Domain entities represent the core business model.
- Infrastructure implements EF Core repositories, SQL Server access, Memory Cache, and logging.
- SQL Server stores normalized transactional and master data.
- JWT and RBAC secure the APIs.
- Server-side pagination, optimized LINQ, indexes, DTO projection, and caching support performance.
- Serilog and Global Exception Handling Middleware support production troubleshooting.

For interviews, always connect architecture choices to business needs: maintainability, security, performance, workflow control, and production support.
