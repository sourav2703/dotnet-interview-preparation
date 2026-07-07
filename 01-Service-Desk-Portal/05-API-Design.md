# 05 - API Design

## Introduction

API design is the contract between the Angular 16 frontend and the ASP.NET Core Web API backend. In the Service Desk Portal, APIs support ticket creation, ticket dashboards, service requests, approval workflows, assignment, SLA monitoring, authentication, refresh tokens, master data, comments, and status updates.

The resume mentions RESTful APIs, Swagger, JSON, API integration, ASP.NET Core Web API, .NET 6, JWT authentication, refresh tokens, RBAC, FluentValidation, AutoMapper, Clean Architecture, Repository Pattern, EF Core, LINQ, SQL Server, Global Exception Handling Middleware, Serilog, and performance optimization. This chapter explains how those pieces fit together in API design.

> Resume boundary: The resume does not provide exact endpoint names. The APIs below are realistic enterprise REST contracts inferred from the listed project modules and technologies.

## Why API Design Exists

Good API design exists so that frontend and backend teams can work with a clear contract. In the Service Desk Portal, Angular needs predictable APIs for:

- Creating incidents and service requests.
- Loading ticket dashboards.
- Viewing ticket details.
- Adding comments.
- Assigning tickets.
- Updating status.
- Approving or rejecting requests.
- Loading master data dropdowns.
- Showing SLA dashboard summaries.
- Authenticating users and refreshing tokens.

Without a consistent API design, the frontend becomes difficult to maintain, validation becomes inconsistent, and production issues become harder to troubleshoot.

## Business Problem

The business problem is that service desk workflows involve multiple roles and many state changes. APIs must enforce:

- Who can create a ticket.
- Who can view a ticket.
- Who can assign a ticket.
- Who can approve a request.
- Which status transitions are valid.
- Which data should be shown in a dashboard.
- How errors are returned consistently.
- How performance is maintained for large ticket lists.

API design is therefore both a technical contract and a business-rule boundary.

## API Design Principles

| Principle | Explanation |
|---|---|
| Resource-oriented URLs | Use nouns such as `tickets`, `approvals`, `master-data` |
| Correct HTTP verbs | `GET` for read, `POST` for create/action, `PUT` for update |
| DTO-based contracts | Do not expose EF Core entities directly |
| Consistent error model | Same response shape for validation and server errors |
| Backend authorization | Enforce JWT, RBAC, and ownership checks in API |
| Server-side pagination | Do not return all dashboard records |
| Small response payloads | Return only fields required by each screen |
| Swagger documentation | Make endpoints testable and discoverable |
| Validation | Validate request payloads with FluentValidation |
| Logging | Log important API actions with Serilog |

## API Surface Overview

```text
/api/auth
    POST /login
    POST /refresh-token
    POST /logout

/api/tickets
    GET /
    GET /{id}
    POST /
    PUT /{id}/status
    POST /{id}/comments
    POST /{id}/assign

/api/approvals
    GET /pending
    POST /{approvalRequestId}/approve
    POST /{approvalRequestId}/reject

/api/master-data
    GET /ticket-categories
    GET /priorities
    GET /statuses
    GET /support-groups

/api/dashboard
    GET /sla-summary
    GET /ticket-summary
```

## API Architecture

```mermaid
flowchart TB
    Angular[Angular 16 UI] --> Interceptor[Auth Interceptor]
    Interceptor --> Controller[ASP.NET Core Controllers]
    Controller --> Auth[JWT Authentication]
    Controller --> RBAC[Role Authorization]
    Controller --> Service[Application Service]
    Service --> Validation[FluentValidation]
    Service --> Mapper[AutoMapper]
    Service --> Repository[Repository]
    Repository --> EF[EF Core LINQ]
    EF --> SQL[(SQL Server)]
    Service --> Cache[Memory Cache]
    Controller --> Swagger[Swagger]
    Controller --> Logs[Serilog]
    Controller --> Middleware[Exception Middleware]
```

## REST Endpoint Inventory

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| `POST` | `/api/auth/login` | Login and issue tokens | Anonymous |
| `POST` | `/api/auth/refresh-token` | Generate new access token | Refresh token |
| `POST` | `/api/auth/logout` | Revoke refresh token | Authenticated |
| `GET` | `/api/tickets` | Search tickets with pagination | Employee, Agent, Lead, Manager, Admin |
| `GET` | `/api/tickets/{id}` | Get ticket details | Owner or support role |
| `POST` | `/api/tickets` | Create incident or service request | Authenticated |
| `PUT` | `/api/tickets/{id}/status` | Update ticket status | Agent, Lead, Admin |
| `POST` | `/api/tickets/{id}/comments` | Add ticket comment | Authorized user |
| `POST` | `/api/tickets/{id}/assign` | Assign ticket | Lead, Admin |
| `GET` | `/api/approvals/pending` | Get pending approvals | Approver, Admin |
| `POST` | `/api/approvals/{id}/approve` | Approve request | Approver, Admin |
| `POST` | `/api/approvals/{id}/reject` | Reject request | Approver, Admin |
| `GET` | `/api/master-data/ticket-categories` | Load categories | Authenticated |
| `GET` | `/api/master-data/priorities` | Load priorities | Authenticated |
| `GET` | `/api/master-data/statuses` | Load statuses | Authenticated |
| `GET` | `/api/dashboard/sla-summary` | SLA dashboard | Lead, Manager, Admin |

## Authentication APIs

### Login

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json
```

```json
{
  "username": "sourav.kumar",
  "password": "********"
}
```

Response:

```json
{
  "accessToken": "eyJhbGciOi...",
  "refreshToken": "e9f7a5...",
  "expiresInSeconds": 900,
  "user": {
    "userId": 101,
    "fullName": "Sourav Kumar",
    "email": "sourav.kumar@example.com",
    "roles": ["Employee", "SupportAgent"]
  }
}
```

### Refresh Token

```http
POST /api/auth/refresh-token HTTP/1.1
Content-Type: application/json
```

```json
{
  "accessToken": "expired-or-near-expiry-token",
  "refreshToken": "e9f7a5..."
}
```

Response:

```json
{
  "accessToken": "eyJhbGciOi...",
  "refreshToken": "new-refresh-token",
  "expiresInSeconds": 900
}
```

## Ticket APIs

### Search Tickets

This endpoint supports dashboard filtering and server-side pagination.

```http
GET /api/tickets?pageNumber=1&pageSize=20&statusId=2&priorityId=1&sortBy=createdOnUtc&sortDirection=desc HTTP/1.1
Authorization: Bearer <access-token>
Accept: application/json
```

Response:

```json
{
  "pageNumber": 1,
  "pageSize": 20,
  "totalRecords": 126,
  "totalPages": 7,
  "items": [
    {
      "ticketId": 10421,
      "ticketNumber": "SD-2026-010421",
      "title": "VPN access issue",
      "requestType": "Incident",
      "categoryName": "Network",
      "priorityName": "High",
      "statusName": "In Progress",
      "requesterName": "Amit Sharma",
      "currentOwnerName": "Service Desk Agent",
      "createdOnUtc": "2026-07-07T05:30:00Z",
      "dueOnUtc": "2026-07-07T13:30:00Z",
      "isSlaBreached": false
    }
  ]
}
```

### Create Ticket

```http
POST /api/tickets HTTP/1.1
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "title": "Unable to access payroll application",
  "description": "The payroll application shows an unauthorized error after login.",
  "categoryId": 3,
  "priorityId": 2,
  "requestType": "Incident"
}
```

Response:

```http
HTTP/1.1 201 Created
Location: /api/tickets/10422
Content-Type: application/json
```

```json
{
  "ticketId": 10422,
  "ticketNumber": "SD-2026-010422",
  "status": "New",
  "message": "Ticket created successfully."
}
```

### Get Ticket Details

```http
GET /api/tickets/10422 HTTP/1.1
Authorization: Bearer <access-token>
```

Response:

```json
{
  "ticketId": 10422,
  "ticketNumber": "SD-2026-010422",
  "title": "Unable to access payroll application",
  "description": "The payroll application shows an unauthorized error after login.",
  "requestType": "Incident",
  "categoryName": "Application",
  "priorityName": "Medium",
  "statusName": "New",
  "requesterName": "Amit Sharma",
  "supportGroupName": "Application Support",
  "createdOnUtc": "2026-07-07T05:30:00Z",
  "dueOnUtc": "2026-07-08T05:30:00Z",
  "comments": [
    {
      "commentId": 991,
      "commentText": "Ticket created by user.",
      "createdBy": "Amit Sharma",
      "createdOnUtc": "2026-07-07T05:30:00Z"
    }
  ],
  "auditHistory": [
    {
      "actionName": "TicketCreated",
      "performedBy": "Amit Sharma",
      "performedOnUtc": "2026-07-07T05:30:00Z"
    }
  ]
}
```

### Update Ticket Status

```http
PUT /api/tickets/10422/status HTTP/1.1
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "statusId": 4,
  "remarks": "Started investigation."
}
```

Response:

```json
{
  "ticketId": 10422,
  "oldStatus": "Assigned",
  "newStatus": "In Progress",
  "message": "Ticket status updated successfully."
}
```

### Assign Ticket

```http
POST /api/tickets/10422/assign HTTP/1.1
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "supportGroupId": 5,
  "assignedToUserId": 42,
  "remarks": "Assigned to application support team."
}
```

Response:

```json
{
  "ticketId": 10422,
  "assignedToUserId": 42,
  "supportGroupId": 5,
  "message": "Ticket assigned successfully."
}
```

### Add Comment

```http
POST /api/tickets/10422/comments HTTP/1.1
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "commentText": "User confirmed that the issue happens only on VPN.",
  "isInternal": false
}
```

Response:

```json
{
  "commentId": 1201,
  "message": "Comment added successfully."
}
```

## Approval APIs

### Get Pending Approvals

```http
GET /api/approvals/pending?pageNumber=1&pageSize=10 HTTP/1.1
Authorization: Bearer <access-token>
```

Response:

```json
{
  "pageNumber": 1,
  "pageSize": 10,
  "totalRecords": 8,
  "items": [
    {
      "approvalRequestId": 501,
      "ticketId": 10425,
      "ticketNumber": "SD-2026-010425",
      "title": "Request for restricted application access",
      "requestedBy": "Neha Singh",
      "requestedOnUtc": "2026-07-07T06:00:00Z"
    }
  ]
}
```

### Approve Request

```http
POST /api/approvals/501/approve HTTP/1.1
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "remarks": "Approved for project work."
}
```

Response:

```json
{
  "approvalRequestId": 501,
  "status": "Approved",
  "message": "Request approved successfully."
}
```

### Reject Request

```http
POST /api/approvals/501/reject HTTP/1.1
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "remarks": "Access request does not have required business justification."
}
```

Response:

```json
{
  "approvalRequestId": 501,
  "status": "Rejected",
  "message": "Request rejected successfully."
}
```

## Master Data APIs

Master data APIs are good candidates for Memory Cache because these values are read frequently and change less often.

### Get Priorities

```http
GET /api/master-data/priorities HTTP/1.1
Authorization: Bearer <access-token>
```

Response:

```json
[
  {
    "id": 1,
    "name": "High"
  },
  {
    "id": 2,
    "name": "Medium"
  },
  {
    "id": 3,
    "name": "Low"
  }
]
```

## Dashboard APIs

### SLA Summary

```http
GET /api/dashboard/sla-summary?supportGroupId=5 HTTP/1.1
Authorization: Bearer <access-token>
```

Response:

```json
{
  "totalOpenTickets": 342,
  "breachedTickets": 18,
  "nearBreachTickets": 27,
  "highPriorityOpenTickets": 11
}
```

## DTO Design

### Request DTO

```csharp
public sealed class CreateTicketRequest
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public int PriorityId { get; set; }
    public string RequestType { get; set; } = string.Empty;
}
```

### Response DTO

```csharp
public sealed class CreateTicketResponse
{
    public long TicketId { get; set; }
    public string TicketNumber { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}
```

### Paged Result DTO

```csharp
public sealed class PagedResult<T>
{
    public int PageNumber { get; init; }
    public int PageSize { get; init; }
    public int TotalRecords { get; init; }
    public int TotalPages => (int)Math.Ceiling((double)TotalRecords / PageSize);
    public IReadOnlyList<T> Items { get; init; } = Array.Empty<T>();
}
```

## Validation

Validation should happen in both Angular and ASP.NET Core. Angular validation improves user experience; backend validation protects the API.

### FluentValidation Example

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

        RuleFor(x => x.RequestType)
            .NotEmpty()
            .Must(x => x == "Incident" || x == "ServiceRequest")
            .WithMessage("Request type must be Incident or ServiceRequest.");
    }
}
```

## Status Codes

| Status code | Meaning | Example |
|---|---|---|
| `200 OK` | Successful read or update | Search tickets |
| `201 Created` | Resource created | Create ticket |
| `400 Bad Request` | Validation failed | Missing title |
| `401 Unauthorized` | Missing or invalid token | Expired JWT |
| `403 Forbidden` | User lacks permission | Employee tries to assign ticket |
| `404 Not Found` | Resource not found | Ticket id does not exist |
| `409 Conflict` | State or concurrency conflict | Invalid status transition |
| `500 Internal Server Error` | Unexpected error | Database failure |

## Error Response Design

### Validation Error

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

### Forbidden Error

```json
{
  "errorCode": "FORBIDDEN",
  "message": "You do not have permission to perform this action."
}
```

### Conflict Error

```json
{
  "errorCode": "INVALID_STATUS_TRANSITION",
  "message": "Ticket cannot move from Pending Approval to In Progress before approval."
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
        var result = await _ticketService.GetByIdAsync(id, cancellationToken);
        return Ok(result);
    }
}
```

## Authorization Design

### Role-Based Authorization

```csharp
[Authorize(Roles = "SupportLead,Admin")]
[HttpPost("{ticketId:long}/assign")]
public async Task<IActionResult> AssignTicket(
    long ticketId,
    AssignTicketRequest request,
    CancellationToken cancellationToken)
{
    await _ticketService.AssignAsync(ticketId, request, cancellationToken);
    return Ok(new { message = "Ticket assigned successfully." });
}
```

### Ownership Authorization

Employees should not see other employees' tickets unless they have a support or admin role.

```csharp
if (currentUser.IsEmployeeOnly)
{
    query = query.Where(ticket => ticket.RequesterUserId == currentUser.UserId);
}
```

## Swagger Documentation

Swagger should describe:

- Endpoint URL.
- HTTP method.
- Request body.
- Query parameters.
- Response body.
- Status codes.
- Authentication requirement.

### Swagger Example Annotation

```csharp
[ProducesResponseType(typeof(CreateTicketResponse), StatusCodes.Status201Created)]
[ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status400BadRequest)]
[ProducesResponseType(typeof(ApiErrorResponse), StatusCodes.Status401Unauthorized)]
[HttpPost]
public async Task<ActionResult<CreateTicketResponse>> Create(
    CreateTicketRequest request,
    CancellationToken cancellationToken)
{
    var response = await _ticketService.CreateAsync(request, cancellationToken);
    return CreatedAtAction(nameof(GetById), new { id = response.TicketId }, response);
}
```

## Performance Considerations

The resume mentions improved API response time from about 1.8 seconds to under 800 milliseconds. API design contributed to that improvement.

### Performance Techniques

| Technique | API benefit |
|---|---|
| Server-side pagination | Smaller database result and smaller JSON response |
| DTO projection | Avoids unnecessary fields and entity graphs |
| `AsNoTracking` | Improves read-only EF Core query performance |
| Indexing | Faster SQL filtering and sorting |
| Memory Cache | Reduces repeated master data queries |
| Smaller payloads | Faster network transfer and JSON serialization |
| Role-aware queries | Returns only authorized data |

### Optimized Search Query

```csharp
var items = await query
    .AsNoTracking()
    .OrderByDescending(x => x.CreatedOnUtc)
    .Skip((request.PageNumber - 1) * request.PageSize)
    .Take(request.PageSize)
    .Select(x => new TicketListItemDto
    {
        TicketId = x.TicketId,
        TicketNumber = x.TicketNumber,
        Title = x.Title,
        PriorityName = x.Priority.PriorityName,
        StatusName = x.Status.StatusName,
        CreatedOnUtc = x.CreatedOnUtc,
        DueOnUtc = x.DueOnUtc
    })
    .ToListAsync(cancellationToken);
```

## Logging Considerations

Important API operations should be logged using Serilog.

```csharp
_logger.LogInformation(
    "Ticket {TicketNumber} created by user {UserId}",
    response.TicketNumber,
    currentUser.UserId);
```

Log:

- Ticket created.
- Ticket assigned.
- Approval approved or rejected.
- Status changed.
- Unexpected exception.
- Slow or failed operation where relevant.

Do not log:

- Passwords.
- Raw JWT tokens.
- Refresh tokens.
- Sensitive request data.

## Production Considerations

| Area | Production concern |
|---|---|
| Authentication | Token expiry, refresh token revocation |
| Authorization | Role and ownership checks |
| Validation | Consistent error response for bad input |
| Performance | Pagination, indexes, payload size |
| Observability | Serilog logs and correlation details |
| Exception handling | Safe error messages |
| API versioning | Useful if contracts change in future |
| Swagger | Useful for testing and defect reproduction |

## Best Practices

- Use RESTful resource naming.
- Keep controllers thin.
- Use DTOs for request and response contracts.
- Validate requests with FluentValidation.
- Enforce RBAC in APIs.
- Enforce ownership checks in backend queries.
- Use server-side pagination for dashboards.
- Return proper HTTP status codes.
- Use Swagger for API documentation.
- Use Global Exception Handling Middleware.
- Log important business actions using Serilog.
- Avoid returning EF Core entities directly.

## Common Mistakes

- Returning all tickets without pagination.
- Exposing entity models directly as API responses.
- Trusting Angular guards for security.
- Returning `200 OK` for every outcome.
- Sending raw exception messages to the frontend.
- Not documenting APIs in Swagger.
- Not validating request bodies in backend.
- Using `POST` for every endpoint without meaning.
- Returning large nested objects in dashboard APIs.
- Not handling token expiry.

## Interview Questions And Answers

### Explain the API design of the Service Desk Portal.

The API was designed as RESTful ASP.NET Core Web API endpoints. Angular consumed APIs for tickets, approvals, master data, dashboard, authentication, and refresh tokens. APIs used DTOs for request and response contracts, FluentValidation for validation, JWT for authentication, RBAC for authorization, Swagger for documentation, and Global Exception Handling Middleware for consistent errors. Dashboard APIs used server-side pagination and optimized DTO responses for performance.

### Why did you use DTOs?

DTOs separate API contracts from database entities. They prevent over-posting, reduce payload size, hide internal fields, and allow the backend model to evolve without breaking the frontend.

### How did you secure APIs?

APIs were secured using JWT authentication and RBAC. Angular sent the JWT token in the Authorization header through an interceptor. ASP.NET Core validated the token and enforced roles using authorization attributes and service-level ownership checks.

### What is the difference between 401 and 403?

`401 Unauthorized` means the user is not authenticated or the token is invalid. `403 Forbidden` means the user is authenticated but does not have permission to perform the action.

### How did you handle validation?

Angular reactive forms handled client-side validation for user experience. FluentValidation handled backend validation to protect the API even if the frontend was bypassed.

### How did you improve API performance?

I improved API performance by using server-side pagination, optimized LINQ queries, `AsNoTracking`, DTO projection, SQL indexes, smaller response payloads, and Memory Cache for frequently accessed master data.

### Why use Swagger?

Swagger documents the API contract and helps developers and testers understand and test endpoints. It is useful for checking request payloads, responses, status codes, and authentication requirements.

### How do you handle exceptions in APIs?

Global Exception Handling Middleware catches exceptions centrally, logs them using Serilog, and returns consistent safe error responses to the frontend.

## Follow-Up Questions

| Follow-up | Strong answer |
|---|---|
| How do you handle expired JWT? | Use refresh token API and Angular interceptor logic |
| Why not expose entities? | Security, payload control, contract stability |
| How do you protect ticket details? | Role and ownership checks in backend |
| How do you return validation errors? | Standard error response with field-level messages |
| How do you document auth in Swagger? | Add bearer token security definition |
| How do you handle invalid state transition? | Return `409 Conflict` with clear error code |
| How do you reduce dashboard payload? | Return list DTO, not full ticket details |
| How do you test APIs? | Swagger and Postman |

## Scenario Questions

### Scenario 1: Employee calls assign-ticket API directly.

The API should return `403 Forbidden` because assignment is allowed only for support leads or admins. Angular may hide the button, but backend authorization is mandatory.

### Scenario 2: Ticket creation request has empty title.

FluentValidation should reject the request and return `400 Bad Request` with a validation error response. Angular should also show a required-field message before submission.

### Scenario 3: Dashboard API is slow.

I would check whether pagination is applied at database level, whether the query uses `AsNoTracking`, whether DTO projection is used, whether indexes support filters, and whether the response includes unnecessary nested data.

### Scenario 4: User receives 401 after token expiry.

Angular interceptor should call the refresh token API if a valid refresh token exists. If refresh fails, the user should be redirected to login.

### Scenario 5: API returns internal stack trace.

That should be fixed by Global Exception Handling Middleware. The API should log the exception internally and return a safe error message to the client.

## Real-World API Flow

An employee creates a ticket from Angular. The Angular service sends `POST /api/tickets` with JSON payload and JWT token. ASP.NET Core validates the token, checks authorization, validates the request using FluentValidation, creates the ticket through the application service, saves it using EF Core, logs the action using Serilog, and returns `201 Created` with the ticket number. If validation fails, the API returns `400 Bad Request`. If the user is not authorized, it returns `403 Forbidden`.

## Final Interview Script

> The Service Desk Portal APIs were built using ASP.NET Core Web API and consumed by Angular. We designed RESTful endpoints for authentication, tickets, approvals, master data, and dashboards. APIs used DTOs for request and response models, FluentValidation for backend validation, Swagger for documentation, JWT authentication and RBAC for security, and Global Exception Handling Middleware for consistent errors. For dashboard performance, APIs supported server-side pagination, filtering, sorting, optimized LINQ queries, DTO projection, SQL indexing, and Memory Cache for master data. This helped improve API response time from around 1.8 seconds to under 800 milliseconds.

## Chapter Summary

API design in the Service Desk Portal connects Angular screens to secure backend workflows.

Key points:

- REST APIs support tickets, approvals, dashboards, master data, authentication, and refresh tokens.
- DTOs define stable API contracts.
- FluentValidation protects the backend.
- JWT and RBAC secure API access.
- Ownership checks prevent unauthorized ticket access.
- Swagger documents endpoints.
- Global Exception Handling Middleware returns consistent errors.
- Serilog supports production troubleshooting.
- Server-side pagination and optimized responses improve performance.

This chapter prepares you for Web API, REST, Swagger, validation, authentication, authorization, performance, and production API interview questions.
