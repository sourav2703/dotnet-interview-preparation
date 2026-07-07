# 11 - Serilog Logging

## Introduction

Serilog logging is an important production-readiness feature in the Service Desk Portal. The resume explicitly mentions Serilog, Global Exception Handling Middleware, production deployments, defect resolution, performance optimization, ASP.NET Core Web API, and enterprise support work.

Logging is not just printing messages. In an enterprise application, logging helps developers and support teams answer production questions:

- Which user created the ticket?
- Which ticket failed during assignment?
- Which endpoint threw an exception?
- Which approval request was rejected?
- Which API is slow?
- What happened before a defect was reported?
- Is the problem validation, authorization, workflow, database, or code?

Serilog is useful because it supports structured logging. Structured logs capture named properties such as `TicketId`, `UserId`, `Endpoint`, `Status`, and `TraceId`, making logs easier to search, filter, and analyze.

> Resume boundary: The resume confirms Serilog usage but does not specify a log sink or monitoring platform. This chapter explains Serilog concepts and realistic ASP.NET Core implementation without claiming a specific external logging system.

## Why Logging Exists

The Service Desk Portal handles business-critical service desk operations:

- Incident creation.
- Service request creation.
- Approval decisions.
- Ticket assignments.
- Status changes.
- SLA monitoring.
- Production defect resolution.

When something fails, users may report only a symptom:

> "I clicked approve, but nothing happened."

Without logs, developers must guess. With structured logs, the team can check the endpoint, user, ticket id, exception, request time, and workflow step.

Logging exists to:

- Support production troubleshooting.
- Capture important business events.
- Record unexpected exceptions.
- Help investigate performance issues.
- Improve defect resolution.
- Provide traceability for critical workflows.

## Business Problem

In a service desk system, support actions affect enterprise users. If ticket assignment, approval, or status update fails, the business needs fast root cause analysis.

| Production question | Logging helps answer |
|---|---|
| Who created this ticket? | Log ticket creation with user id and ticket number |
| Why did approval fail? | Log approval request id and exception |
| Which endpoint is slow? | Log request path and elapsed time |
| Who changed the status? | Log old status, new status, user id |
| Why did Angular show an error? | Match frontend trace id with backend log |
| Did API validation fail? | Log validation summary if needed |
| Was access denied correctly? | Log authorization warning for restricted actions |

## What Is Structured Logging?

Traditional string logging:

```csharp
_logger.LogInformation("Ticket SD-2026-010421 created by user 101");
```

Structured logging:

```csharp
_logger.LogInformation(
    "Ticket {TicketNumber} created by user {UserId}",
    ticket.TicketNumber,
    currentUserId);
```

The second version stores `TicketNumber` and `UserId` as searchable properties, not just text inside a message.

## Serilog In ASP.NET Core

Serilog can be configured as the logging provider for ASP.NET Core.

```csharp
Log.Logger = new LoggerConfiguration()
    .ReadFrom.Configuration(builder.Configuration)
    .Enrich.FromLogContext()
    .CreateLogger();

builder.Host.UseSerilog();
```

This allows application code to use `ILogger<T>` while Serilog handles structured output.

## Example Configuration

The exact configuration depends on project standards. A realistic `appsettings.json` configuration may look like this:

```json
{
  "Serilog": {
    "MinimumLevel": {
      "Default": "Information",
      "Override": {
        "Microsoft": "Warning",
        "Microsoft.AspNetCore": "Warning",
        "System": "Warning"
      }
    },
    "Enrich": [
      "FromLogContext"
    ],
    "Properties": {
      "Application": "ServiceDeskPortal"
    }
  }
}
```

This example avoids naming a specific log destination because that detail is not present in the resume.

## Logging Architecture

```mermaid
flowchart TD
    A[Angular request] --> B[ASP.NET Core API]
    B --> C[Middleware]
    C --> D[Controller]
    D --> E[Application Service]
    E --> F[Repository / EF Core]
    E --> G[Business Event Log]
    C --> H[Request Context]
    F --> I[(SQL Server)]
    E -- Exception --> J[Global Exception Middleware]
    J --> K[Serilog Error Log]
```

## ASCII Logging Flow

```text
User action in Angular
        |
        v
API endpoint receives request
        |
        v
Controller calls service
        |
        v
Service performs business action
        |
        +-- Success --> Log business event
        |
        +-- Failure --> Exception middleware logs error
```

## Log Levels

Using log levels correctly is important.

| Level | Use case in Service Desk Portal |
|---|---|
| Trace | Very detailed diagnostic information, rarely enabled in production |
| Debug | Development-level details |
| Information | Normal business events such as ticket created |
| Warning | Suspicious or recoverable issues, such as unauthorized attempt |
| Error | Failed operation or exception |
| Critical | Severe failure affecting application availability |

## What To Log

Good logs should help answer production questions without exposing sensitive data.

### Business Events

Log important business workflow events:

- Ticket created.
- Ticket assigned.
- Ticket status changed.
- Approval request created.
- Approval approved.
- Approval rejected.
- Ticket resolved.
- Ticket reopened.
- SLA summary requested, if needed for diagnostics.

### Technical Events

Log technical issues:

- Unhandled exceptions.
- Database save failures.
- Concurrency conflicts.
- Repeated authorization failures.
- Slow API execution where measured.

## What Not To Log

Do not log:

- Passwords.
- Raw JWT access tokens.
- Refresh tokens.
- Connection strings.
- Sensitive personal data beyond what is required.
- Full request body if it contains sensitive information.
- Stack traces in client responses.

Server-side logs may include exception stack traces, but API responses should remain safe.

## Ticket Creation Logging

```csharp
_logger.LogInformation(
    "Ticket {TicketNumber} created by user {UserId} with priority {PriorityId}",
    ticket.TicketNumber,
    currentUser.UserId,
    ticket.PriorityId);
```

Why this is useful:

- `TicketNumber` helps find the business record.
- `UserId` identifies who performed the action.
- `PriorityId` helps investigate SLA-related behavior.

## Ticket Assignment Logging

```csharp
_logger.LogInformation(
    "Ticket {TicketId} assigned to user {AssignedToUserId} in support group {SupportGroupId} by user {AssignedByUserId}",
    ticketId,
    request.AssignedToUserId,
    request.SupportGroupId,
    currentUser.UserId);
```

This helps answer:

- Who assigned the ticket?
- Who was it assigned to?
- Which support group owns it?
- Which ticket was affected?

## Status Change Logging

```csharp
_logger.LogInformation(
    "Ticket {TicketId} status changed from {OldStatusId} to {NewStatusId} by user {UserId}",
    ticket.TicketId,
    oldStatusId,
    request.StatusId,
    currentUser.UserId);
```

Status change logs are useful when users ask:

> "Why did my ticket move to Resolved?"

The audit table provides durable business history. Serilog provides operational diagnostics.

## Approval Logging

```csharp
_logger.LogInformation(
    "Approval request {ApprovalRequestId} for ticket {TicketId} was {ApprovalStatus} by user {ApproverUserId}",
    approval.ApprovalRequestId,
    approval.TicketId,
    approval.ApprovalStatus,
    currentUser.UserId);
```

## Authorization Warning Logs

Unauthorized action attempts should be logged carefully. Do not log tokens.

```csharp
_logger.LogWarning(
    "User {UserId} attempted unauthorized action {ActionName} on ticket {TicketId}",
    currentUser.UserId,
    "AssignTicket",
    ticketId);
```

This helps production support identify misuse, incorrect role setup, or UI role-display issues.

## Exception Logging In Middleware

Global Exception Handling Middleware should log unexpected exceptions.

```csharp
_logger.LogError(
    exception,
    "Unhandled exception occurred for request {Method} {Path}. TraceId: {TraceId}",
    context.Request.Method,
    context.Request.Path,
    context.TraceIdentifier);
```

The response sent to Angular should be safe:

```json
{
  "errorCode": "INTERNAL_SERVER_ERROR",
  "message": "An unexpected error occurred.",
  "traceId": "0HMSK9J9M4R5D:00000001"
}
```

## Trace Id

Trace id helps connect frontend errors to backend logs.

```csharp
var traceId = context.TraceIdentifier;
```

If Angular displays or captures the trace id, support teams can search backend logs using the same value.

## Log Context

Serilog supports adding contextual properties to logs.

```csharp
using (LogContext.PushProperty("UserId", currentUser.UserId))
using (LogContext.PushProperty("TicketId", ticketId))
{
    _logger.LogInformation("Updating ticket status");
    await _ticketService.UpdateStatusAsync(ticketId, request, cancellationToken);
}
```

This avoids repeating the same properties in every log message inside the block.

## Request Logging

ASP.NET Core request logging can capture request method, path, status code, and elapsed time.

```csharp
app.UseSerilogRequestLogging(options =>
{
    options.MessageTemplate =
        "HTTP {RequestMethod} {RequestPath} responded {StatusCode} in {Elapsed:0.0000} ms";
});
```

This is useful for performance analysis because the resume mentions API response time improvement.

## Performance Logging

For slow operations, log elapsed time.

```csharp
var stopwatch = Stopwatch.StartNew();

var result = await _ticketRepository.SearchAsync(
    request,
    currentUser,
    cancellationToken);

stopwatch.Stop();

if (stopwatch.ElapsedMilliseconds > 1000)
{
    _logger.LogWarning(
        "Slow ticket search detected. ElapsedMs: {ElapsedMs}, UserId: {UserId}, PageNumber: {PageNumber}, PageSize: {PageSize}",
        stopwatch.ElapsedMilliseconds,
        currentUser.UserId,
        request.PageNumber,
        request.PageSize);
}
```

This helps detect dashboard performance issues.

## Logging And API Response Time

The resume states that API response time improved from approximately 1.8 seconds to under 800 milliseconds. Logging can help measure and verify such improvements by showing:

- Endpoint path.
- HTTP status code.
- Elapsed time.
- Whether slow requests are concentrated in dashboard APIs.
- Whether specific filters cause slow SQL queries.

Logging does not optimize performance by itself. It helps find and prove where optimization is needed.

## Logging And Database Queries

For production-friendly logging, avoid logging every SQL query by default unless needed for debugging. Too much logging can create noise and performance overhead.

Better approach:

- Log business operation start/end where useful.
- Log slow operations.
- Log unexpected exceptions.
- Use targeted query investigation when diagnosing performance.

## Logging And Audit Logs

Serilog logs and database audit logs are related but not the same.

| Feature | Purpose |
|---|---|
| Serilog | Operational diagnostics and troubleshooting |
| Audit table | Durable business history for ticket actions |

Example:

- Audit log records that ticket status changed from Assigned to In Progress.
- Serilog records that API request completed or failed and includes technical context.

Both are useful.

## Logging In Clean Architecture

| Layer | Logging responsibility |
|---|---|
| API Middleware | Request logging and exception logging |
| Controller | Usually minimal logging |
| Application service | Business event logging |
| Repository | Avoid noisy logs unless diagnosing data access |
| Angular | User-facing errors and optional trace id display |

Controllers should not become noisy with repeated logs. Application services are better places for business event logs because they know the use case.

## Example Ticket Service With Logging

```csharp
public sealed class TicketService : ITicketService
{
    private readonly ITicketRepository _ticketRepository;
    private readonly ILogger<TicketService> _logger;
    private readonly ICurrentUserService _currentUser;

    public TicketService(
        ITicketRepository ticketRepository,
        ILogger<TicketService> logger,
        ICurrentUserService currentUser)
    {
        _ticketRepository = ticketRepository;
        _logger = logger;
        _currentUser = currentUser;
    }

    public async Task<CreateTicketResponse> CreateAsync(
        CreateTicketRequest request,
        CancellationToken cancellationToken)
    {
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

## Angular Error And Trace Id

Angular can show a safe error message and optionally keep the trace id for support.

```typescript
this.ticketService.createTicket(request).subscribe({
  next: response => {
    this.router.navigate(['/tickets', response.ticketId]);
  },
  error: (error: HttpErrorResponse) => {
    const traceId = error.error?.traceId;

    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail: traceId
        ? `Unable to create ticket. Reference: ${traceId}`
        : 'Unable to create ticket. Please try again.'
    });
  }
});
```

## Log Message Quality

Good log message:

```csharp
_logger.LogInformation(
    "Ticket {TicketId} moved from status {OldStatusId} to {NewStatusId} by user {UserId}",
    ticketId,
    oldStatusId,
    newStatusId,
    currentUserId);
```

Poor log message:

```csharp
_logger.LogInformation("Done");
```

Good logs include:

- Action.
- Business id.
- User id.
- Result.
- Timing if relevant.

## Production Troubleshooting Example

Problem:

> User says ticket assignment failed.

Investigation:

1. Ask for ticket number, time, and user.
2. Search logs by ticket number or trace id.
3. Check whether request reached assignment endpoint.
4. Check whether API returned 403, 404, 409, or 500.
5. If 403, verify user role.
6. If 404, verify ticket exists.
7. If 409, check workflow state or concurrency.
8. If 500, inspect exception details in Serilog logs.
9. Reproduce in lower environment.
10. Fix, test, review, deploy, and monitor.

## Logging And Security

Logging can create security risks if done carelessly.

### Safe To Log

- User id.
- Ticket id.
- Ticket number.
- Endpoint path.
- HTTP method.
- Status code.
- Elapsed time.
- Error code.

### Avoid Logging

- Password.
- Access token.
- Refresh token.
- Full authentication header.
- Sensitive personal details.
- Connection string.

## Logging And Validation

Validation errors are expected user-input problems. They usually do not need error-level logs.

Example:

```csharp
if (!validationResult.IsValid)
{
    _logger.LogInformation(
        "Validation failed for CreateTicket request by user {UserId}",
        currentUser.UserId);
}
```

Avoid flooding production logs with every validation detail unless needed.

## Logging And Authorization

Authorization failures may be logged as warnings when useful.

```csharp
_logger.LogWarning(
    "Forbidden action {ActionName}. UserId: {UserId}, Roles: {Roles}",
    "ApproveRequest",
    currentUser.UserId,
    string.Join(",", currentUser.Roles));
```

Be careful not to log sensitive data. Role names are usually acceptable, but always follow project policy.

## Production Considerations

| Area | Consideration |
|---|---|
| Log volume | Too many logs make troubleshooting harder |
| Sensitive data | Never log tokens or passwords |
| Log levels | Use Information, Warning, Error correctly |
| Traceability | Include trace id, ticket id, user id where useful |
| Performance | Log slow operations selectively |
| Business events | Log important workflow actions |
| Exception handling | Log unexpected exceptions centrally |
| Audit | Do not replace durable audit history with application logs |

## Best Practices

- Use structured logging with named properties.
- Log important business events.
- Log unexpected exceptions in middleware.
- Use trace id for correlation.
- Avoid logging sensitive data.
- Use appropriate log levels.
- Keep logs meaningful and searchable.
- Do not use logs as the source of truth for business history.
- Pair Serilog logs with database audit logs.
- Use request logging to identify slow endpoints.

## Common Mistakes

- Logging only plain strings without properties.
- Logging too much noise.
- Logging passwords or tokens.
- Returning log details to Angular.
- Logging every validation error as an exception.
- Not logging ticket id or user id for important actions.
- Not logging unauthorized attempts where useful.
- Using `Error` level for normal business events.
- Forgetting trace id in error responses.
- Relying only on logs instead of audit tables.

## Interview Questions And Answers

### What is Serilog?

Serilog is a structured logging library for .NET. It allows logs to include named properties such as `TicketId`, `UserId`, `TraceId`, and `ElapsedMs`, making logs easier to search and analyze.

### How did you use Serilog in the Service Desk Portal?

Serilog was used for structured logging in ASP.NET Core Web API. It helped log important business events such as ticket creation, assignment, approval decisions, and status changes. It was also used with global exception handling to log unexpected errors for production troubleshooting.

### Why is structured logging better than normal string logging?

Structured logging captures values as named properties instead of only text. For example, logging `TicketId` and `UserId` as properties makes it easier to filter and search logs during production support.

### What kind of events should be logged?

Important business actions such as ticket creation, assignment, approval, rejection, status change, and resolution should be logged. Unexpected exceptions and slow operations should also be logged.

### What should not be logged?

Passwords, JWT tokens, refresh tokens, connection strings, sensitive personal data, and full authentication headers should not be logged.

### How does Serilog help production support?

Serilog helps identify what happened during a failed request. Logs can show endpoint, user id, ticket id, trace id, exception details, and elapsed time. This helps reproduce and resolve defects faster.

### What is a trace id?

A trace id identifies a specific request. If Angular shows the trace id in an error message, developers can search backend logs using that id and find the related exception or request details.

### Is logging the same as audit logging?

No. Serilog is mainly for operational diagnostics. Audit logs are durable business records stored in the database to track ticket actions such as assignment, approval, and status changes.

## Follow-Up Questions

| Follow-up | Strong answer |
|---|---|
| Where should exception logging happen? | Global Exception Handling Middleware |
| Where should business event logging happen? | Application services |
| Should validation errors be logged as errors? | Usually no; they are expected input issues |
| Should tokens be logged? | No |
| Why include user id? | To know who performed the action |
| Why include ticket id? | To correlate logs with business records |
| Can logging improve performance directly? | No, but it helps identify slow endpoints |
| Should logs replace audit tables? | No, they serve different purposes |

## Scenario Questions

### Scenario 1: User reports approval failed.

I would ask for time, user, and ticket number or trace id. Then I would search Serilog logs for the approval endpoint, approval request id, or ticket id. I would check whether the error was authorization, not found, invalid status, or unexpected exception.

### Scenario 2: Dashboard is slow.

I would review request logs and elapsed time for dashboard endpoints. If slow requests are found, I would inspect the query, filters, pagination, indexes, and payload size. Logging helps identify where the performance issue starts.

### Scenario 3: Logs show many 403 responses.

I would check whether users are trying actions they should not perform or whether Angular is incorrectly showing restricted buttons. Backend authorization should remain enforced.

### Scenario 4: Production error response has trace id.

I would use the trace id to find the matching backend log entry. That log should contain exception details and request context needed for root cause analysis.

### Scenario 5: Log files contain JWT tokens.

That is a security issue. I would remove token logging immediately, rotate affected credentials if required by policy, and ensure authentication headers are not logged.

## Real-World Example

An employee submits a ticket and Angular receives a generic error with a trace id. The support team searches the backend logs using that trace id. Serilog shows that the request hit `POST /api/tickets`, failed during database save, and includes the exception stack trace on the server. The user sees only a safe error message, while developers get enough detail to fix the issue.

## Final Interview Script

> In the Service Desk Portal, Serilog was used for structured logging in ASP.NET Core Web API. We logged important business events such as ticket creation, assignment, approval decisions, and status changes with properties like ticket id, ticket number, user id, and status. Global Exception Handling Middleware logged unexpected exceptions with request path and trace id, while Angular received safe error responses. Serilog helped during production support because we could correlate user-reported issues with backend logs and identify whether the root cause was validation, authorization, workflow, database, or unexpected application error.

## Chapter Summary

Serilog logging makes the Service Desk Portal easier to support in production.

Key points:

- Serilog supports structured logging.
- Business events should include useful properties such as user id and ticket id.
- Unexpected exceptions should be logged centrally.
- Trace id helps connect Angular errors to backend logs.
- Logs should not expose tokens, passwords, or sensitive data.
- Logging helps diagnose performance issues but does not optimize by itself.
- Serilog logs and database audit logs serve different purposes.

This chapter prepares you for Serilog, structured logging, production troubleshooting, exception logging, traceability, and scenario-based interview questions.
