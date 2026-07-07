# 01 - Project Overview

## Introduction

The Service Desk Portal is an enterprise web application built for IT support operations. It allows employees to raise incidents and service requests, support teams to assign and resolve tickets, approvers to review workflow-based requests, and managers to monitor ticket status and SLA performance.

For interview preparation, this project should be presented as a full-stack enterprise application rather than a simple ticket CRUD system. The important story is that the application solved a real operational problem: how to manage IT support requests in a structured, secure, measurable, and scalable way.

The resume mentions the following Service Desk Portal responsibilities and technologies:

- Angular 16 UI for incident creation, service requests, dashboards, approval workflows, and SLA monitoring.
- ASP.NET Core Web API with .NET 6.
- Clean Architecture and Repository Pattern.
- Entity Framework Core, LINQ, and SQL Server.
- JWT authentication, refresh tokens, and RBAC.
- Memory Cache for frequently accessed master data.
- Global Exception Handling Middleware.
- Serilog logging.
- Swagger API documentation.
- AutoMapper and FluentValidation.
- Server-side pagination and optimized API responses.
- API response time improvement from approximately 1.8 seconds to under 800 milliseconds.
- Page load time reduction of around 50 percent.

> Interview positioning: This is the project to use when the interviewer asks about architecture, API design, SQL optimization, Angular implementation, authentication, authorization, caching, logging, exception handling, production support, or performance tuning.

## Why This Topic Exists

Most candidates describe a project by listing technologies. That is not enough for senior interviewers. A strong project explanation must answer:

- What business problem did the project solve?
- Who used the system?
- What modules were implemented?
- How did data flow from Angular to API to SQL Server?
- How was the system secured?
- How was performance improved?
- How were production issues handled?
- What trade-offs were made?

This chapter exists to prepare a complete answer for those questions. It gives you a structured way to explain the Service Desk Portal in interviews with product companies, service companies, and enterprise clients.

## Business Problem

In an enterprise, employees need help with IT issues and service requests. Examples include application access issues, software installation, system errors, machine problems, network connectivity, and support escalations. If these requests are handled through email or informal communication, the organization loses visibility and control.

The business problems are:

| Problem | Impact |
|---|---|
| No centralized ticket tracking | Requests can be missed or duplicated |
| No ownership | Support teams may not know who is responsible |
| No status visibility | Employees repeatedly ask for updates |
| No SLA monitoring | Critical tickets can be delayed |
| No approval workflow | Service requests may be executed without proper approval |
| No audit trail | Difficult to investigate who changed what |
| Poor dashboard performance | Support teams waste time waiting for data |
| Weak authorization | Users may access tickets they should not see |

The Service Desk Portal addresses these problems by creating a structured workflow for ticket creation, assignment, approval, resolution, and SLA tracking.

## One-Minute Interview Answer

The Service Desk Portal was an enterprise IT support application used for incident management, service requests, approval workflows, ticket dashboards, and SLA tracking. I worked as a full-stack .NET developer on Angular 16 screens and ASP.NET Core Web APIs. On the backend, we followed Clean Architecture and Repository Pattern with EF Core, LINQ, and SQL Server. I implemented JWT authentication, refresh tokens, and RBAC for secure access. I also worked on performance improvements using optimized LINQ queries, server-side pagination, smaller API responses, SQL indexing, and Memory Cache for master data. These changes improved API response time from around 1.8 seconds to under 800 milliseconds and reduced page load time by about 50 percent.

## Three-Minute Interview Answer

The Service Desk Portal was built to manage enterprise IT support processes. Employees could create incidents and service requests, support agents could work on assigned tickets, leads could assign or reassign tickets, approvers could approve workflow-driven requests, and managers could monitor SLA status.

On the frontend, I worked with Angular 16, PrimeNG, Bootstrap, TypeScript, reactive forms, routing, guards, services, and interceptors. The UI included ticket creation forms, ticket dashboards, approval screens, and SLA monitoring views.

On the backend, I developed REST APIs using ASP.NET Core Web API on .NET 6. The application followed Clean Architecture, so controllers were kept thin and business logic was placed in application services. EF Core and LINQ were used for SQL Server data access, and Repository Pattern helped isolate data queries from the API layer. FluentValidation was used for request validation, AutoMapper for DTO mapping, Swagger for API documentation, Serilog for structured logging, and Global Exception Handling Middleware for consistent API errors.

Security was implemented using JWT authentication, refresh tokens, and role-based access control. For performance, I optimized dashboard queries, used server-side pagination, projected only required fields into DTOs, used indexes, and cached master data such as categories, priorities, and statuses. This helped improve API response time from about 1.8 seconds to under 800 milliseconds and reduced page load time by around 50 percent.

## System Context

```text
Enterprise Employee
      |
      | Creates incident or service request
      v
Service Desk Portal
      |
      | Routes request based on category, priority, role, and workflow
      v
Support Team / Approver / Manager
      |
      | Updates status, approval, assignment, and resolution
      v
Ticket History + SLA Dashboard + Audit Trail
```

## Actors And Responsibilities

| Actor | What they do in the system |
|---|---|
| Employee | Creates tickets, views own tickets, adds comments, checks status |
| Support Agent | Works on assigned tickets, updates progress, resolves issues |
| Support Lead | Assigns tickets, monitors team queue, handles escalations |
| Approver | Approves or rejects requests that require approval |
| Manager | Tracks SLA, pending work, breached tickets, and team performance |
| Admin | Manages roles, master data, categories, priorities, and configuration |

## Application Modules

### Incident Creation

Incident creation allows employees to report issues. The user selects category, priority, title, and description. The API validates the request, creates a ticket number, assigns an initial status, calculates SLA due date, and stores the ticket.

### Service Requests

Service requests are used when the employee needs a standard IT service. Some requests may require approval before execution. In interviews, explain that this is where workflow logic becomes important.

### Ticket Dashboard

The dashboard is used by employees, support agents, leads, and managers. The dashboard supports filtering, sorting, and pagination. The resume specifically mentions server-side pagination and optimized API responses, so this module is important for performance discussions.

### Approval Workflow

Approval workflow controls requests that cannot be executed directly. A request may move from New to Pending Approval, then Approved or Rejected, and then to In Progress.

### SLA Monitoring

SLA monitoring helps support teams identify tickets that are breached or close to breach. SLA can be based on priority and due date.

### Authentication And Authorization

Authentication verifies the user using JWT. Authorization controls actions using RBAC. Angular guards improve user experience, while backend role checks enforce security.

## Architecture

```mermaid
flowchart TB
    Browser[Browser] --> Angular[Angular 16 Application]
    Angular --> Interceptor[HTTP Interceptor]
    Interceptor --> API[ASP.NET Core Web API]
    API --> Middleware[Exception Handling Middleware]
    API --> Controllers[API Controllers]
    Controllers --> Services[Application Services]
    Services --> Validators[FluentValidation]
    Services --> Mapper[AutoMapper]
    Services --> Repositories[Repositories]
    Repositories --> EF[Entity Framework Core]
    EF --> SQL[(SQL Server)]
    Services --> Cache[Memory Cache]
    API --> Logs[Serilog]
```

## Layered Explanation

| Layer | Responsibility |
|---|---|
| Angular UI | Screens, forms, dashboards, routing, guards, interceptors |
| API Layer | Controllers, authentication, authorization, middleware, Swagger |
| Application Layer | Business use cases, validation, DTOs, service orchestration |
| Domain Layer | Core entities and business concepts |
| Infrastructure Layer | EF Core, repositories, SQL Server, cache, logging |
| Database Layer | Tables, relationships, indexes, views, stored procedures |

## Request Workflow

```mermaid
sequenceDiagram
    participant User
    participant Angular
    participant API
    participant Service
    participant Repository
    participant SQL
    participant Logs

    User->>Angular: Submit ticket form
    Angular->>Angular: Validate reactive form
    Angular->>API: POST /api/tickets with JWT
    API->>API: Authorize user
    API->>Service: CreateTicketAsync
    Service->>Service: Validate request
    Service->>Repository: Add ticket
    Repository->>SQL: Insert ticket and audit log
    Service->>Logs: Log ticket created
    API-->>Angular: 201 Created
    Angular-->>User: Display ticket number
```

## Real Implementation Flow

When a user creates a ticket, the system performs several steps:

1. Angular validates required fields using reactive form validators.
2. Angular sends the request to the API with JWT token.
3. ASP.NET Core validates the token and role.
4. FluentValidation validates the request payload.
5. Application service creates the ticket entity.
6. SLA due date is calculated based on priority or policy.
7. Repository saves the ticket using EF Core.
8. Audit log is created for traceability.
9. Serilog records the business event.
10. API returns a created response with ticket id and ticket number.

## Sample Backend Code

### Controller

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

    [HttpGet("{id:long}")]
    public async Task<ActionResult<TicketDetailsDto>> GetById(
        long id,
        CancellationToken cancellationToken)
    {
        var ticket = await _ticketService.GetDetailsAsync(id, cancellationToken);
        return Ok(ticket);
    }
}
```

### Application Service

```csharp
public sealed class TicketService : ITicketService
{
    private readonly ITicketRepository _ticketRepository;
    private readonly IValidator<CreateTicketRequest> _validator;
    private readonly ICurrentUserService _currentUser;
    private readonly ILogger<TicketService> _logger;

    public TicketService(
        ITicketRepository ticketRepository,
        IValidator<CreateTicketRequest> validator,
        ICurrentUserService currentUser,
        ILogger<TicketService> logger)
    {
        _ticketRepository = ticketRepository;
        _validator = validator;
        _currentUser = currentUser;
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
            RequesterUserId = _currentUser.UserId,
            StatusId = TicketStatusIds.New,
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

## API Examples

### Create Ticket

```http
POST /api/tickets HTTP/1.1
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "title": "Unable to connect to VPN",
  "description": "VPN connection fails with timeout error after login.",
  "categoryId": 2,
  "priorityId": 1,
  "requestType": "Incident"
}
```

Response:

```http
HTTP/1.1 201 Created
Content-Type: application/json
```

```json
{
  "ticketId": 9012,
  "ticketNumber": "SD-2026-009012",
  "status": "New",
  "message": "Ticket created successfully."
}
```

### Search Tickets

```http
GET /api/tickets?pageNumber=1&pageSize=10&statusId=2&priorityId=1 HTTP/1.1
Authorization: Bearer <access-token>
```

Response:

```json
{
  "pageNumber": 1,
  "pageSize": 10,
  "totalRecords": 48,
  "items": [
    {
      "ticketId": 9012,
      "ticketNumber": "SD-2026-009012",
      "title": "Unable to connect to VPN",
      "priorityName": "High",
      "statusName": "In Progress",
      "createdOnUtc": "2026-07-07T05:00:00Z",
      "dueOnUtc": "2026-07-07T13:00:00Z"
    }
  ]
}
```

## SQL Examples

### Dashboard Query Pattern

```sql
SELECT
    t.TicketId,
    t.TicketNumber,
    t.Title,
    c.CategoryName,
    p.PriorityName,
    s.StatusName,
    t.CreatedOnUtc,
    t.DueOnUtc
FROM dbo.Tickets t
INNER JOIN dbo.TicketCategories c ON t.CategoryId = c.CategoryId
INNER JOIN dbo.TicketPriorities p ON t.PriorityId = p.PriorityId
INNER JOIN dbo.TicketStatuses s ON t.StatusId = s.StatusId
WHERE (@StatusId IS NULL OR t.StatusId = @StatusId)
  AND (@PriorityId IS NULL OR t.PriorityId = @PriorityId)
ORDER BY t.CreatedOnUtc DESC
OFFSET (@PageNumber - 1) * @PageSize ROWS
FETCH NEXT @PageSize ROWS ONLY;
```

### Index For Dashboard

```sql
CREATE INDEX IX_Tickets_Dashboard
ON dbo.Tickets (StatusId, PriorityId, CreatedOnUtc DESC)
INCLUDE (TicketNumber, Title, CategoryId, DueOnUtc);
```

## Angular Implementation

### Component Responsibility

The ticket creation component should handle UI concerns:

- Build the reactive form.
- Load dropdown master data.
- Validate user input.
- Submit request through service.
- Show success or error messages.
- Navigate to ticket detail page after creation.

### Angular Ticket Service

```typescript
export class TicketService {
  private readonly baseUrl = environment.apiBaseUrl;

  constructor(private readonly http: HttpClient) {}

  createTicket(request: CreateTicketRequest): Observable<CreateTicketResponse> {
    return this.http.post<CreateTicketResponse>(
      `${this.baseUrl}/api/tickets`,
      request
    );
  }

  getTickets(query: TicketSearchQuery): Observable<PagedResult<TicketListItem>> {
    let params = new HttpParams()
      .set('pageNumber', query.pageNumber)
      .set('pageSize', query.pageSize);

    if (query.statusId) {
      params = params.set('statusId', query.statusId);
    }

    return this.http.get<PagedResult<TicketListItem>>(
      `${this.baseUrl}/api/tickets`,
      { params }
    );
  }
}
```

## Security Overview

Security is handled in layers.

```text
Angular Guard
    |
    | improves user navigation experience
    v
JWT Authentication
    |
    | verifies user identity
    v
API Authorization
    |
    | enforces role and ownership rules
    v
Database Query Filtering
    |
    | returns only allowed data
```

The most important interview point is that Angular guards are not enough. A user can bypass Angular by calling the API directly. Therefore, authorization must be enforced in ASP.NET Core APIs.

## Production Considerations

| Area | Production consideration |
|---|---|
| Logging | Use Serilog to capture structured errors and key business events |
| Exception handling | Return consistent error responses and avoid exposing stack traces |
| Performance | Use pagination, indexing, DTO projection, caching, and optimized LINQ |
| Security | Enforce JWT validation, RBAC, token expiry, and ownership checks |
| Database | Use constraints, indexes, and normalized master tables |
| Monitoring | Track slow endpoints, frequent errors, and SLA dashboard performance |
| Deployment | Validate environment configuration and connection strings before release |
| Defect resolution | Reproduce issue, check logs, find root cause, fix, test, review, deploy |

## Best Practices

- Explain the project through business flow first, then technology.
- Mention measurable improvements: response time reduced from about 1.8 seconds to under 800 milliseconds.
- Connect Angular screens to API endpoints and database tables.
- Emphasize backend authorization, not only frontend guards.
- Talk about why caching was used only for master data.
- Explain performance improvement using specific techniques.
- Keep answers aligned with the resume technologies.
- Use examples from ticket creation, dashboard search, approval, SLA, and production support.

## Common Mistakes

- Describing the project as only a CRUD application.
- Saying "I used Clean Architecture" without explaining layer responsibilities.
- Saying pagination was done in Angular after loading all records.
- Forgetting to mention backend authorization.
- Claiming unlisted technologies such as Docker, Kubernetes, Redis, or cloud deployment without resume support.
- Giving generic answers about performance without mentioning LINQ, indexing, pagination, DTOs, and caching.
- Not knowing how ticket workflow connects to database status and audit history.

## Interview Questions

### Tell me about your Service Desk Portal project.

The Service Desk Portal was an enterprise IT support application for managing incidents, service requests, approvals, ticket dashboards, and SLA tracking. Employees could create tickets, support teams could assign and resolve them, approvers could approve requests, and managers could monitor SLA status. I worked on Angular 16 UI and ASP.NET Core Web APIs using EF Core, SQL Server, Clean Architecture, Repository Pattern, JWT, RBAC, Memory Cache, Serilog, Swagger, AutoMapper, and FluentValidation.

### What was the business use case?

The business use case was to centralize IT support requests and provide structured tracking, assignment, approval, and SLA monitoring. It helped employees track their issues and helped support teams manage workload and resolution timelines.

### What modules did you work on?

I worked on incident creation, service requests, ticket dashboards, approval workflows, SLA monitoring, secure APIs, caching, exception handling, logging, and performance optimization.

### How was the architecture designed?

The application followed Clean Architecture. Angular was the frontend. ASP.NET Core Web API exposed REST endpoints. Application services handled use cases. Domain entities represented core business concepts. Infrastructure contained EF Core repositories, SQL Server access, Memory Cache, and logging. This separation improved maintainability.

### How did you reduce response time?

I optimized LINQ queries, used `AsNoTracking` for read-only data, projected only required columns into DTOs, implemented server-side pagination, used SQL indexes, reduced payload size, and cached master data. These changes reduced API response time from around 1.8 seconds to under 800 milliseconds.

### Why was Memory Cache used?

Memory Cache was used for frequently accessed master data such as categories, priorities, statuses, and support groups. This reduced repeated database calls and improved API response time for screens that repeatedly loaded dropdown and filter data.

### How did you secure the application?

The APIs were secured using JWT authentication and refresh tokens. Role-Based Access Control restricted actions based on roles. Angular guards controlled navigation, but the main security checks were implemented in backend APIs using authorization attributes, role checks, and ownership filtering.

### How did you handle exceptions?

Global Exception Handling Middleware caught application exceptions in one place, logged them using Serilog, and returned consistent error responses to Angular. This avoided duplicate try-catch logic in controllers and prevented stack trace leakage.

## Follow-Up Questions

| Follow-up question | Answer direction |
|---|---|
| What happens after ticket creation? | Status is set, SLA is calculated, ticket is saved, audit is recorded, response is returned |
| How do you avoid users seeing others' tickets? | Use JWT claims and role/ownership filters in backend queries |
| How do you avoid slow dashboard loads? | Server-side pagination, projection, indexing, and small payloads |
| Why use DTOs instead of entities? | API contract stability, security, smaller payloads, separation |
| What is the role of Swagger? | API documentation and testing during development |
| What did Serilog help with? | Structured logs for debugging production issues |
| Why use FluentValidation? | Centralized server-side validation with clean rules |
| How do you handle expired JWT tokens? | Use refresh token flow and retry after token renewal |

## Scenario Questions

### Scenario 1: Employee says they can see another user's ticket.

I would first treat it as a security issue. I would check the API endpoint and verify whether filtering is based on the current user's JWT claims. I would confirm whether the user has a support/admin role or is a normal employee. If the query does not restrict by requester for employees, I would fix the backend query and add tests for role-based data access. I would not rely only on Angular filtering.

### Scenario 2: Dashboard API suddenly becomes slow.

I would check Serilog logs for endpoint timing, review recent changes, inspect the generated SQL, check whether indexes are being used, and verify that pagination is still applied. I would look for accidental `Include` usage, missing `AsNoTracking`, large payloads, or filters applied after materializing data. Then I would optimize the query and validate with realistic data volume.

### Scenario 3: Users get logged out frequently.

I would check access token expiry, refresh token expiry, frontend interceptor behavior, and backend refresh token validation. If the access token is short-lived, Angular should call refresh token API when it receives a 401 response. I would also check whether refresh tokens are being revoked incorrectly or not stored properly.

### Scenario 4: Master dropdown values are outdated.

If Memory Cache is used for master data, stale dropdown values can happen when admin changes data but cache is not invalidated. I would either remove the specific cache key after update or use a shorter expiration depending on business needs.

## Real-World Example

An employee raises an incident because the internal payroll application is not opening. Angular validates the form and sends a `POST /api/tickets` request with the JWT token. The API authenticates the user, validates the request with FluentValidation, creates a new ticket, assigns a default status, calculates SLA based on priority, saves it through EF Core, writes an audit entry, logs the event using Serilog, and returns the ticket number. A support agent sees the ticket in the dashboard because the dashboard API applies role-based filtering and server-side pagination.

This example is useful in interviews because it shows the complete end-to-end flow.

## What The Interviewer Is Really Testing

| Interviewer question | What they are testing |
|---|---|
| Tell me about your project | Communication, ownership, business understanding |
| Explain the architecture | Layering, maintainability, design clarity |
| How did you optimize performance | Practical EF Core, SQL, and API knowledge |
| How did authentication work | JWT, claims, token handling, security basics |
| How did RBAC work | Backend authorization and role design |
| How did Angular call APIs | Services, interceptors, routing, forms |
| How did you handle production issues | Logs, root cause analysis, deployment discipline |

## Final Interview Script

If you need one polished answer, use this:

> I worked on an enterprise Service Desk Portal used for incident management, service requests, approval workflows, ticket dashboards, and SLA tracking. My role was full-stack development using Angular 16, PrimeNG, Bootstrap, ASP.NET Core Web API on .NET 6, EF Core, LINQ, and SQL Server. The backend followed Clean Architecture and Repository Pattern, with controllers, services, repositories, DTOs, FluentValidation, AutoMapper, and dependency injection. I implemented secure access using JWT authentication, refresh tokens, and RBAC. I also worked on performance optimization by implementing server-side pagination, optimizing LINQ queries, using DTO projection, indexing, and caching frequently used master data with Memory Cache. These changes improved API response time from around 1.8 seconds to below 800 milliseconds and reduced page load time by about 50 percent. I also worked with Serilog logging, global exception handling, Swagger documentation, code reviews, Agile sprint planning, production deployments, and defect resolution.

## Chapter Summary

The Service Desk Portal should be presented as a complete enterprise project with business workflow, security, performance, production support, and maintainable architecture. The strongest points from the resume are Angular 16 UI development, ASP.NET Core Web API development, Clean Architecture, EF Core with SQL Server, JWT and RBAC, Memory Cache, Serilog, exception handling, server-side pagination, optimized LINQ queries, and measurable performance improvement.

Use this project whenever an interviewer wants to understand your real-world full-stack .NET experience.
