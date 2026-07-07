# 10 - Exception Handling

## Introduction

Exception handling is the mechanism that keeps the Service Desk Portal predictable when something goes wrong. The resume explicitly mentions Global Exception Handling Middleware, centralized error handling, consistent API responses, ASP.NET Core Web API, Angular, FluentValidation, Serilog, and production defect resolution.

In an enterprise service desk application, errors are not rare edge cases. Users can submit invalid ticket data, tokens can expire, users may try unauthorized actions, tickets may not exist, status transitions may be invalid, database updates may fail, and production issues may need root cause analysis. Exception handling ensures that these failures are handled consistently and safely.

> Resume boundary: The resume confirms Global Exception Handling Middleware and consistent API responses. The exact error classes and response shape below are realistic ASP.NET Core enterprise examples.

## Why Exception Handling Exists

Exception handling exists to solve several problems:

- Avoid repeated `try-catch` blocks in every controller.
- Return consistent error responses to Angular.
- Log unexpected errors using Serilog.
- Prevent internal stack traces from being exposed to users.
- Convert known business exceptions into correct HTTP status codes.
- Improve production support and defect resolution.
- Make API behavior predictable for frontend developers.

Without centralized exception handling, every controller may return errors differently. That makes Angular error handling messy and production troubleshooting slower.

## Business Problem

The Service Desk Portal supports workflows such as ticket creation, assignment, approval, SLA monitoring, and status updates. Many things can go wrong in these workflows.

| Business situation | Possible error |
|---|---|
| Employee creates ticket without title | Validation error |
| User opens deleted or invalid ticket id | Not found error |
| Employee tries to assign ticket | Forbidden error |
| Access token expires | Unauthorized error |
| Agent updates already modified ticket | Conflict error |
| Ticket moves from Pending Approval to In Progress | Invalid workflow transition |
| Database connection fails | Internal server error |

The API should not return random error messages for these cases. It should return meaningful, consistent, secure responses.

## High-Level Error Flow

```mermaid
flowchart TD
    A[Angular sends API request] --> B[ASP.NET Core middleware pipeline]
    B --> C[Controller]
    C --> D[Application service]
    D --> E[Repository / EF Core]
    E --> F[(SQL Server)]
    D -- Known exception --> G[Global Exception Middleware]
    E -- Unexpected exception --> G
    G --> H[Serilog error log]
    G --> I[Consistent API error response]
    I --> J[Angular error handling]
```

## ASCII Flow

```text
Request
  |
  v
Exception Handling Middleware
  |
  v
Controller
  |
  v
Application Service
  |
  v
Repository / SQL Server
  |
  +-- Success --> Response
  |
  +-- Exception --> Middleware catches exception
                    |
                    v
               Log with Serilog
                    |
                    v
               Return safe error response
```

## Error Response Standard

A consistent error response helps Angular handle errors predictably.

```json
{
  "errorCode": "VALIDATION_ERROR",
  "message": "One or more validation errors occurred.",
  "traceId": "0HMSK9J9M4R5D:00000001",
  "errors": [
    {
      "field": "title",
      "message": "Title is required."
    }
  ]
}
```

### Error Response Fields

| Field | Purpose |
|---|---|
| `errorCode` | Machine-readable error identifier |
| `message` | User-safe explanation |
| `traceId` | Helps correlate frontend issue with backend logs |
| `errors` | Field-level validation errors, if applicable |

## HTTP Status Code Strategy

| Status code | Meaning | Service Desk example |
|---|---|---|
| `400 Bad Request` | Request is invalid | Missing title, invalid priority |
| `401 Unauthorized` | User is not authenticated | Missing or expired JWT |
| `403 Forbidden` | User lacks permission | Employee tries to assign ticket |
| `404 Not Found` | Resource does not exist | Ticket id not found |
| `409 Conflict` | Business or concurrency conflict | Invalid status transition |
| `500 Internal Server Error` | Unexpected server failure | Unhandled database error |

## Custom Exception Types

Custom exceptions make it easier for middleware to map errors to HTTP responses.

```csharp
public abstract class AppException : Exception
{
    protected AppException(string message)
        : base(message)
    {
    }

    public abstract string ErrorCode { get; }
    public abstract int StatusCode { get; }
}

public sealed class NotFoundException : AppException
{
    public NotFoundException(string message)
        : base(message)
    {
    }

    public override string ErrorCode => "NOT_FOUND";
    public override int StatusCode => StatusCodes.Status404NotFound;
}

public sealed class ForbiddenException : AppException
{
    public ForbiddenException(string message)
        : base(message)
    {
    }

    public override string ErrorCode => "FORBIDDEN";
    public override int StatusCode => StatusCodes.Status403Forbidden;
}

public sealed class ConflictException : AppException
{
    public ConflictException(string message)
        : base(message)
    {
    }

    public override string ErrorCode => "CONFLICT";
    public override int StatusCode => StatusCodes.Status409Conflict;
}
```

## Global Exception Handling Middleware

The middleware catches exceptions from the request pipeline and converts them into consistent API responses.

```csharp
public sealed class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;

    public ExceptionHandlingMiddleware(
        RequestDelegate next,
        ILogger<ExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (ValidationException ex)
        {
            await HandleValidationExceptionAsync(context, ex);
        }
        catch (AppException ex)
        {
            await HandleAppExceptionAsync(context, ex);
        }
        catch (Exception ex)
        {
            await HandleUnexpectedExceptionAsync(context, ex);
        }
    }

    private static async Task HandleValidationExceptionAsync(
        HttpContext context,
        ValidationException exception)
    {
        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        context.Response.ContentType = "application/json";

        var response = new
        {
            errorCode = "VALIDATION_ERROR",
            message = "One or more validation errors occurred.",
            traceId = context.TraceIdentifier,
            errors = exception.Errors.Select(error => new
            {
                field = error.PropertyName,
                message = error.ErrorMessage
            })
        };

        await context.Response.WriteAsJsonAsync(response);
    }

    private static async Task HandleAppExceptionAsync(
        HttpContext context,
        AppException exception)
    {
        context.Response.StatusCode = exception.StatusCode;
        context.Response.ContentType = "application/json";

        var response = new
        {
            errorCode = exception.ErrorCode,
            message = exception.Message,
            traceId = context.TraceIdentifier
        };

        await context.Response.WriteAsJsonAsync(response);
    }

    private async Task HandleUnexpectedExceptionAsync(
        HttpContext context,
        Exception exception)
    {
        _logger.LogError(
            exception,
            "Unhandled exception occurred for request {Method} {Path}. TraceId: {TraceId}",
            context.Request.Method,
            context.Request.Path,
            context.TraceIdentifier);

        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        context.Response.ContentType = "application/json";

        var response = new
        {
            errorCode = "INTERNAL_SERVER_ERROR",
            message = "An unexpected error occurred.",
            traceId = context.TraceIdentifier
        };

        await context.Response.WriteAsJsonAsync(response);
    }
}
```

## Middleware Registration

The exception middleware should be registered early enough to catch downstream exceptions.

```csharp
app.UseMiddleware<ExceptionHandlingMiddleware>();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
```

## Validation Error Handling

The resume mentions FluentValidation. Validation errors are expected failures, not server crashes.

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
    }
}
```

### Validation Response

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json
```

```json
{
  "errorCode": "VALIDATION_ERROR",
  "message": "One or more validation errors occurred.",
  "traceId": "0HMSK9J9M4R5D:00000001",
  "errors": [
    {
      "field": "Title",
      "message": "Title must not be empty."
    }
  ]
}
```

## Not Found Error

When a ticket does not exist, return `404 Not Found`.

```csharp
public async Task<TicketDetailsDto> GetByIdAsync(
    long ticketId,
    CancellationToken cancellationToken)
{
    var ticket = await _ticketRepository.GetDetailsAsync(ticketId, cancellationToken);

    if (ticket == null)
    {
        throw new NotFoundException($"Ticket {ticketId} was not found.");
    }

    return ticket;
}
```

Response:

```json
{
  "errorCode": "NOT_FOUND",
  "message": "Ticket 10422 was not found.",
  "traceId": "0HMSK9J9M4R5D:00000002"
}
```

## Forbidden Error

When a user is authenticated but does not have permission, return `403 Forbidden`.

```csharp
if (!currentUser.Roles.Contains("SupportLead") &&
    !currentUser.Roles.Contains("Admin"))
{
    throw new ForbiddenException("You do not have permission to assign tickets.");
}
```

Response:

```json
{
  "errorCode": "FORBIDDEN",
  "message": "You do not have permission to assign tickets.",
  "traceId": "0HMSK9J9M4R5D:00000003"
}
```

## Conflict Error

Conflict errors are useful for invalid workflow transitions or concurrency conflicts.

```csharp
if (ticket.StatusId == TicketStatusIds.PendingApproval &&
    request.StatusId == TicketStatusIds.InProgress)
{
    throw new ConflictException(
        "Ticket cannot move to In Progress before approval.");
}
```

Response:

```json
{
  "errorCode": "CONFLICT",
  "message": "Ticket cannot move to In Progress before approval.",
  "traceId": "0HMSK9J9M4R5D:00000004"
}
```

## EF Core Concurrency Exception

If `RowVersion` is used, EF Core can detect concurrent updates.

```csharp
try
{
    await _dbContext.SaveChangesAsync(cancellationToken);
}
catch (DbUpdateConcurrencyException ex)
{
    throw new ConflictException(
        "The ticket was modified by another user. Please reload and try again.");
}
```

In production code, preserve the original exception when useful for logging, or log it before throwing the business-safe exception.

## Unauthorized Errors

`401 Unauthorized` is usually handled by ASP.NET Core authentication middleware when the token is missing, invalid, or expired.

Example:

```http
HTTP/1.1 401 Unauthorized
```

In Angular, this commonly triggers refresh token flow or redirects the user to login.

## Angular Error Handling

Angular should translate API errors into user-friendly behavior.

### Error Interceptor

```typescript
intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
  return next.handle(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        this.authService.logout();
        this.router.navigate(['/login']);
      }

      if (error.status === 403) {
        this.router.navigate(['/unauthorized']);
      }

      return throwError(() => error);
    })
  );
}
```

### Component-Level Validation Display

```typescript
this.ticketService.createTicket(request).subscribe({
  next: response => {
    this.router.navigate(['/tickets', response.ticketId]);
  },
  error: (error: HttpErrorResponse) => {
    if (error.status === 400 && error.error?.errors) {
      this.validationErrors = error.error.errors;
      return;
    }

    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail: 'Unable to create ticket. Please try again.'
    });
  }
});
```

## Exception Handling And Serilog

Global exception handling should log unexpected errors. Known validation errors usually do not need error-level logs because they are caused by user input.

### Good Error Log

```csharp
_logger.LogError(
    exception,
    "Unhandled exception occurred for request {Method} {Path}. TraceId: {TraceId}",
    context.Request.Method,
    context.Request.Path,
    context.TraceIdentifier);
```

### Business Warning Log

```csharp
_logger.LogWarning(
    "User {UserId} attempted to assign ticket {TicketId} without permission",
    currentUser.UserId,
    ticketId);
```

## What Not To Expose

API responses should not expose:

- Stack traces.
- SQL queries.
- Connection strings.
- Internal server paths.
- JWT tokens.
- Refresh tokens.
- Sensitive user data.

Bad response:

```json
{
  "message": "System.NullReferenceException at ServiceDesk.Application.Services.TicketService..."
}
```

Better response:

```json
{
  "errorCode": "INTERNAL_SERVER_ERROR",
  "message": "An unexpected error occurred.",
  "traceId": "0HMSK9J9M4R5D:00000005"
}
```

## Exception Handling In Clean Architecture

| Layer | Responsibility |
|---|---|
| Controller | Avoid unnecessary try-catch; call service |
| Application service | Throw meaningful business exceptions |
| Repository | Let data exceptions bubble or translate when appropriate |
| Middleware | Convert exceptions to HTTP responses |
| Serilog | Record unexpected failures |
| Angular | Display user-friendly messages |

## Controller Without Repeated Try-Catch

```csharp
[HttpPost]
public async Task<ActionResult<CreateTicketResponse>> Create(
    CreateTicketRequest request,
    CancellationToken cancellationToken)
{
    var response = await _ticketService.CreateAsync(request, cancellationToken);
    return CreatedAtAction(nameof(GetById), new { id = response.TicketId }, response);
}
```

This controller is clean because validation, business rules, repository errors, and unexpected exceptions are handled elsewhere.

## API Error Examples

### Invalid Ticket Creation

```http
POST /api/tickets
```

```json
{
  "title": "",
  "description": "short",
  "categoryId": 0,
  "priorityId": 0
}
```

Response:

```http
HTTP/1.1 400 Bad Request
```

### Ticket Not Found

```http
GET /api/tickets/999999
```

Response:

```http
HTTP/1.1 404 Not Found
```

### Employee Tries To Assign

```http
POST /api/tickets/10422/assign
```

Response:

```http
HTTP/1.1 403 Forbidden
```

### Invalid Status Transition

```http
PUT /api/tickets/10422/status
```

Response:

```http
HTTP/1.1 409 Conflict
```

## Production Support Workflow

```mermaid
flowchart LR
    A[User reports error] --> B[Collect time, user, screen, action]
    B --> C[Find traceId or endpoint]
    C --> D[Check Serilog logs]
    D --> E[Identify exception and request path]
    E --> F[Reproduce in lower environment]
    F --> G[Fix and test]
    G --> H[Deploy and monitor]
```

## Production Considerations

| Area | Consideration |
|---|---|
| Error response | Safe, consistent, and frontend-friendly |
| Logging | Unexpected exceptions should be logged with context |
| Traceability | Include trace id or correlation information |
| Security | Do not expose internal details |
| Validation | Return field-level errors |
| Workflow | Use conflict errors for invalid transitions |
| Authorization | Return correct 401 or 403 |
| Monitoring | Review repeated exceptions and slow endpoints |

## Best Practices

- Use Global Exception Handling Middleware.
- Keep controllers free from repeated try-catch blocks.
- Return consistent error response models.
- Use correct HTTP status codes.
- Log unexpected exceptions with Serilog.
- Do not expose stack traces to Angular.
- Use FluentValidation for request validation.
- Use custom exceptions for known business failures.
- Include trace id for production troubleshooting.
- Handle 401 and 403 clearly in Angular.

## Common Mistakes

- Writing try-catch in every controller action.
- Returning `200 OK` for error cases.
- Returning raw exception messages to frontend.
- Logging sensitive data such as tokens.
- Treating validation errors as server crashes.
- Not distinguishing `401` and `403`.
- Not handling concurrency conflicts.
- Returning inconsistent error formats.
- Swallowing exceptions without logging.
- Showing technical messages to business users.

## Interview Questions And Answers

### What is Global Exception Handling Middleware?

Global Exception Handling Middleware is ASP.NET Core middleware that catches exceptions from the request pipeline and converts them into consistent API error responses. It helps avoid repeated try-catch blocks in controllers and logs unexpected errors centrally.

### Why did you implement global exception handling?

It provided centralized error handling, consistent API responses, safe error messages, and better production troubleshooting. Angular could handle errors predictably, and backend logs captured unexpected failures using Serilog.

### How do you handle validation errors?

Validation errors are handled using FluentValidation. If validation fails, the API returns `400 Bad Request` with field-level error messages. Angular displays those messages to the user.

### What is the difference between 401 and 403?

`401 Unauthorized` means the user is not authenticated or the token is invalid or expired. `403 Forbidden` means the user is authenticated but does not have permission to perform the action.

### How do you handle not found errors?

If a ticket or resource does not exist, the service throws a not found exception. Middleware converts it to `404 Not Found` with a safe error response.

### How do you handle invalid workflow transitions?

Invalid workflow transitions, such as moving a ticket from Pending Approval to In Progress before approval, should return `409 Conflict` because the request conflicts with the current business state.

### Why should stack traces not be returned to Angular?

Stack traces expose internal implementation details and can create security risks. They should be logged on the server but not shown to users.

### How does exception handling help production support?

It logs unexpected errors with context such as endpoint, trace id, and exception details. This helps reproduce issues, identify root cause, and fix defects faster.

## Follow-Up Questions

| Follow-up | Strong answer |
|---|---|
| Where should try-catch be used? | Mostly in middleware or specific places where recovery is possible |
| Should validation errors be logged as errors? | Usually no; they are expected user input issues |
| What should be logged for unexpected errors? | Exception, endpoint, method, trace id, useful context |
| What should not be logged? | Passwords, tokens, sensitive data |
| What status for concurrency conflict? | `409 Conflict` |
| What status for missing ticket? | `404 Not Found` |
| What status for invalid model? | `400 Bad Request` |
| What status for no permission? | `403 Forbidden` |

## Scenario Questions

### Scenario 1: Angular shows "Internal server error" with no details.

I would ask for the time, user, action, endpoint, and trace id if available. Then I would check Serilog logs for that trace id or endpoint. The user should see a safe message, while the server logs should contain the exception details.

### Scenario 2: Employee tries to assign a ticket.

The API should return `403 Forbidden`. This is not a server error. It is an authorization failure and should be handled as a known error.

### Scenario 3: User submits ticket form without title.

The API should return `400 Bad Request` with validation error details. Angular should display the title validation message.

### Scenario 4: Two agents update the same ticket.

If optimistic concurrency is used, one update may fail with a conflict. The API should return `409 Conflict` and ask the user to reload the ticket.

### Scenario 5: API returns raw SQL exception to Angular.

That is a security and quality issue. The middleware should log the detailed exception internally and return a generic safe error response.

## Real-World Example

An employee submits a ticket creation form without selecting priority. Angular may catch this first using reactive form validation. If the user bypasses Angular and calls the API directly, FluentValidation catches the missing priority and throws a validation exception. Global Exception Handling Middleware catches it and returns `400 Bad Request` with field-level errors. Angular can then display a proper message instead of showing a generic failure.

## Final Interview Script

> In the Service Desk Portal, I implemented Global Exception Handling Middleware in ASP.NET Core to centralize error handling and return consistent API responses. Instead of adding try-catch blocks in every controller, exceptions from services and repositories were caught in middleware. Validation errors returned `400 Bad Request`, missing resources returned `404`, authorization failures returned `403`, invalid workflow or concurrency issues returned `409`, and unexpected failures returned `500` with a safe message. Unexpected exceptions were logged using Serilog with request context and trace id. This improved Angular error handling and helped production support during defect resolution.

## Chapter Summary

Exception handling makes the Service Desk Portal predictable, secure, and supportable.

Key points:

- Global Exception Handling Middleware centralizes API error handling.
- FluentValidation errors should return `400 Bad Request`.
- Missing resources should return `404 Not Found`.
- Unauthorized users receive `401`; forbidden actions receive `403`.
- Invalid workflow transitions and concurrency issues should return `409 Conflict`.
- Unexpected errors should return safe `500` responses.
- Serilog should capture detailed server-side logs.
- Angular should show user-friendly messages.
- Stack traces and sensitive details should never be exposed to users.

This chapter prepares you for ASP.NET Core middleware, API error design, FluentValidation, Serilog logging, Angular error handling, production support, and scenario-based interview questions.
