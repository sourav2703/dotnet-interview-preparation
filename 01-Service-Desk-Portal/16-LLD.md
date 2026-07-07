# 16 - LLD

## Introduction

LLD stands for Low-Level Design. While HLD explains the system at component level, LLD explains how the Service Desk Portal can be implemented using classes, interfaces, DTOs, validators, repositories, services, controllers, and database mappings.

The resume mentions ASP.NET Core Web API, .NET 6, Angular 16, EF Core, LINQ, SQL Server, Clean Architecture, Repository Pattern, AutoMapper, FluentValidation, JWT, RBAC, Memory Cache, Serilog, and Global Exception Handling Middleware. This LLD uses those technologies and patterns.

## Why LLD Exists

LLD exists to make implementation clear. It helps answer:

- What classes are needed?
- What DTOs are used?
- Which service handles which use case?
- How does validation happen?
- How does repository interact with EF Core?
- How is authorization applied?
- How are errors handled?

## Package Structure

```text
ServiceDesk.API/
|-- Controllers/
|-- Middleware/
|-- Extensions/

ServiceDesk.Application/
|-- DTOs/
|-- Services/
|-- Interfaces/
|-- Validators/
|-- Mappings/

ServiceDesk.Domain/
|-- Entities/
|-- Enums/
|-- Constants/

ServiceDesk.Infrastructure/
|-- Data/
|-- Repositories/
|-- Configurations/
|-- Cache/
```

## Core Classes

| Class/interface | Responsibility |
|---|---|
| `TicketsController` | HTTP endpoints for ticket operations |
| `ITicketService` | Ticket use case contract |
| `TicketService` | Business logic for tickets |
| `ITicketRepository` | Ticket data access contract |
| `TicketRepository` | EF Core implementation |
| `CreateTicketRequestValidator` | FluentValidation rules |
| `TicketMappingProfile` | AutoMapper mappings |
| `ExceptionHandlingMiddleware` | Centralized error handling |
| `CurrentUserService` | Reads user id and roles from JWT |
| `MasterDataService` | Loads cached lookup data |

## Class Diagram

```mermaid
classDiagram
    class TicketsController {
        +Search(request)
        +Create(request)
        +GetById(id)
        +UpdateStatus(id, request)
    }

    class ITicketService {
        +SearchAsync(request)
        +CreateAsync(request)
        +GetByIdAsync(id)
        +UpdateStatusAsync(id, request)
    }

    class TicketService
    class ITicketRepository
    class TicketRepository
    class ServiceDeskDbContext
    class CreateTicketRequestValidator
    class CurrentUserService

    TicketsController --> ITicketService
    ITicketService <|.. TicketService
    TicketService --> ITicketRepository
    TicketService --> CreateTicketRequestValidator
    TicketService --> CurrentUserService
    ITicketRepository <|.. TicketRepository
    TicketRepository --> ServiceDeskDbContext
```

## Entity Design

```csharp
public sealed class Ticket
{
    public long TicketId { get; set; }
    public string TicketNumber { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string RequestType { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public int PriorityId { get; set; }
    public int StatusId { get; set; }
    public int RequesterUserId { get; set; }
    public int? CurrentOwnerUserId { get; set; }
    public int? SupportGroupId { get; set; }
    public DateTime CreatedOnUtc { get; set; }
    public DateTime? DueOnUtc { get; set; }
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();
}
```

## DTO Design

```csharp
public sealed class CreateTicketRequest
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public int PriorityId { get; set; }
    public string RequestType { get; set; } = string.Empty;
}

public sealed class TicketListItemDto
{
    public long TicketId { get; set; }
    public string TicketNumber { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string PriorityName { get; set; } = string.Empty;
    public string StatusName { get; set; } = string.Empty;
    public DateTime CreatedOnUtc { get; set; }
    public DateTime? DueOnUtc { get; set; }
}
```

## Validator Design

```csharp
public sealed class CreateTicketRequestValidator
    : AbstractValidator<CreateTicketRequest>
{
    public CreateTicketRequestValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty()
            .MaximumLength(200);

        RuleFor(x => x.Description)
            .NotEmpty()
            .MinimumLength(10);

        RuleFor(x => x.CategoryId)
            .GreaterThan(0);

        RuleFor(x => x.PriorityId)
            .GreaterThan(0);
    }
}
```

## Controller Design

```csharp
[Authorize]
[ApiController]
[Route("api/tickets")]
public sealed class TicketsController : ControllerBase
{
    private readonly ITicketService _ticketService;

    public TicketsController(ITicketService ticketService)
    {
        _ticketService = ticketService;
    }

    [HttpPost]
    public async Task<ActionResult<CreateTicketResponse>> Create(
        CreateTicketRequest request,
        CancellationToken cancellationToken)
    {
        var response = await _ticketService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = response.TicketId }, response);
    }
}
```

## Service Design

```csharp
public interface ITicketService
{
    Task<CreateTicketResponse> CreateAsync(
        CreateTicketRequest request,
        CancellationToken cancellationToken);

    Task<PagedResult<TicketListItemDto>> SearchAsync(
        TicketSearchRequest request,
        CancellationToken cancellationToken);
}
```

```csharp
public sealed class TicketService : ITicketService
{
    private readonly ITicketRepository _ticketRepository;
    private readonly IValidator<CreateTicketRequest> _validator;
    private readonly ICurrentUserService _currentUser;
    private readonly ILogger<TicketService> _logger;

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
            RequestType = request.RequestType,
            CategoryId = request.CategoryId,
            PriorityId = request.PriorityId,
            StatusId = TicketStatusIds.New,
            RequesterUserId = _currentUser.UserId,
            CreatedOnUtc = DateTime.UtcNow
        };

        await _ticketRepository.AddAsync(ticket, cancellationToken);
        await _ticketRepository.SaveChangesAsync(cancellationToken);

        _logger.LogInformation(
            "Ticket {TicketNumber} created by user {UserId}",
            ticket.TicketNumber,
            _currentUser.UserId);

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

## Repository Design

```csharp
public interface ITicketRepository
{
    Task AddAsync(Ticket ticket, CancellationToken cancellationToken);
    Task<Ticket?> GetByIdAsync(long ticketId, CancellationToken cancellationToken);
    Task SaveChangesAsync(CancellationToken cancellationToken);
}
```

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

## Sequence Diagram: Create Ticket

```mermaid
sequenceDiagram
    participant Angular
    participant Controller
    participant Service
    participant Validator
    participant Repository
    participant SQL
    participant Logger

    Angular->>Controller: POST /api/tickets
    Controller->>Service: CreateAsync(request)
    Service->>Validator: Validate request
    Validator-->>Service: Valid
    Service->>Repository: Add ticket
    Repository->>SQL: INSERT ticket
    Service->>Logger: Log ticket created
    Service-->>Controller: CreateTicketResponse
    Controller-->>Angular: 201 Created
```

## Sequence Diagram: Search Tickets

```mermaid
sequenceDiagram
    participant Angular
    participant API
    participant Service
    participant Repository
    participant SQL

    Angular->>API: GET /api/tickets?pageNumber=1
    API->>Service: SearchAsync
    Service->>Repository: Search with user roles
    Repository->>SQL: Filter + sort + paginate
    SQL-->>Repository: Paged rows
    Repository-->>Service: Paged DTOs
    Service-->>API: PagedResult
    API-->>Angular: 200 OK
```

## Dependency Injection

```csharp
builder.Services.AddScoped<ITicketService, TicketService>();
builder.Services.AddScoped<ITicketRepository, TicketRepository>();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
builder.Services.AddMemoryCache();
builder.Services.AddValidatorsFromAssembly(typeof(CreateTicketRequestValidator).Assembly);
builder.Services.AddAutoMapper(typeof(TicketMappingProfile).Assembly);
```

## LLD Best Practices

- Keep controllers thin.
- Keep business logic in services.
- Use DTOs for API contracts.
- Validate with FluentValidation.
- Use repositories for data access.
- Use `AsNoTracking` for read-only queries.
- Use structured logging.
- Use middleware for exceptions.
- Use role and ownership checks in backend.

## Common Mistakes

- Controller contains all business logic.
- API returns EF Core entities directly.
- Validation exists only in Angular.
- Repository returns too much data.
- Service ignores current user role.
- Exceptions are handled inconsistently.
- No interface boundaries.

## Interview Questions

### Explain the low-level design of ticket creation.

Angular sends `CreateTicketRequest` to `TicketsController`. The controller calls `TicketService`. The service validates using FluentValidation, reads current user from JWT claims, creates the `Ticket` entity, saves through `TicketRepository`, logs with Serilog, and returns `CreateTicketResponse`.

### Why use service and repository interfaces?

Interfaces decouple business logic from implementation details, improve testability, and align with Clean Architecture.

## Final Interview Script

> At LLD level, the Service Desk Portal used controllers, services, repositories, DTOs, validators, entities, and middleware. For example, ticket creation started from `TicketsController`, moved to `TicketService`, validated with FluentValidation, created a `Ticket` entity, saved through `TicketRepository` using EF Core, logged with Serilog, and returned a DTO response. This design kept controllers thin and separated API, business, and data access responsibilities.

## Chapter Summary

LLD explains the class-level design behind the Service Desk Portal. It shows how APIs, services, validators, repositories, EF Core, logging, and exception handling work together.
