# Issue 02 - Duplicate Ticket Creation Due To Double Submit And Network Retry

## Application

| Field | Details |
|---|---|
| Application | Service Desk Portal |
| Module | Ticket creation |
| Area | Angular form submission, ASP.NET Core Web API, SQL Server |
| Severity | High |
| Technology | Angular 16, TypeScript, ASP.NET Core Web API, EF Core, SQL Server |

## Issue Summary

Some users reported that the same incident or service request was created twice. This did not happen for every user. It mostly happened when the user clicked the Submit button more than once or when the network was slow and the browser/client retried after the first ticket had already been created.

Reason 1: User double-clicked Submit.

Reason 2: Network retry happened after the ticket was already created.

## Business Impact

- Support agents saw duplicate tickets in their queue.
- SLA, assignment, and notification counts became confusing.
- Users received more than one ticket number for the same issue.
- Support agents had to manually identify and close duplicates.
- Managers could see incorrect ticket volume if duplicates were not cleaned up.

## Initial Assumptions

We did not directly assume the database or API was wrong. We first considered:

- The user may have submitted the form twice.
- Angular validation may have allowed multiple submits.
- The API may not have been idempotent.
- A network retry may have repeated the same create request.
- The database may not have had a unique business key for creation requests.

## Investigation And Evidence

Browser Network tab showed duplicate requests close together:

```text
11:20:14.210 POST /api/tickets 201 Created
11:20:14.390 POST /api/tickets 201 Created
```

The request bodies were almost the same:

```json
{
  "title": "Laptop is not connecting to VPN",
  "categoryId": 4,
  "priority": "High",
  "description": "VPN connection fails after password reset"
}
```

SQL Server showed two records created within the same second:

```text
TicketId  TicketNumber  CreatedByUserId  Title                         CreatedDate
7011      INC-7011      108              Laptop is not connecting...    2026-07-08 11:20:14.260
7012      INC-7012      108              Laptop is not connecting...    2026-07-08 11:20:14.430
```

Serilog showed two successful create calls with different request IDs:

```text
Information Ticket created TicketId=7011 CreatedByUserId=108 CorrelationId=abc-101
Information Ticket created TicketId=7012 CreatedByUserId=108 CorrelationId=abc-102
```

Confirmed root cause:

- The Submit button could be triggered more than once before the first request completed.
- The backend create API was not idempotent, so every valid request created a new ticket.
- A retry after a slow or lost response could create another ticket because the server could not identify that it was the same client operation.

## Flow Before The Fix

```text
Angular Ticket Create Component
        |
        v
User clicks Submit twice or request retries
        |
        v
Angular Ticket Service sends POST /api/tickets twice
        |
        v
ASP.NET Core TicketsController
        |
        v
Ticket Application Service
        |
        v
Repository inserts a new ticket for each request
        |
        v
SQL Server stores duplicate tickets
        |
        v
User/support team sees duplicate ticket numbers
```

Failure point:

The UI did not fully prevent repeated submit, and the backend did not have idempotency protection.

## Final Implemented Solution

The fix had two layers:

1. Frontend prevention: disable Submit while the request is in progress.
2. Backend idempotency: use a client request ID so repeated create requests return the already-created ticket instead of creating another one.

The important decision was not to rely only on disabling the button. UI protection improves user experience, but backend idempotency is required because network retries and duplicate requests can still happen.

## API Contract

### Create Ticket API

| Item | Value |
|---|---|
| Method | `POST` |
| Endpoint | `/api/tickets` |
| Purpose | Create a new ticket safely |

Request headers:

```http
Content-Type: application/json
Authorization: Bearer access-token
X-Correlation-Id: b4a261c8f82a4e20
Idempotency-Key: 4b69f4a5-7a8e-4c87-97db-45d2ac091001
```

Request body:

```json
{
  "title": "Laptop is not connecting to VPN",
  "categoryId": 4,
  "priority": "High",
  "description": "VPN connection fails after password reset"
}
```

Success response for first request:

```http
HTTP/1.1 201 Created
```

```json
{
  "ticketId": 7011,
  "ticketNumber": "INC-7011",
  "status": "New",
  "message": "Ticket created successfully."
}
```

Success response for duplicate retry with same idempotency key:

```http
HTTP/1.1 200 OK
```

```json
{
  "ticketId": 7011,
  "ticketNumber": "INC-7011",
  "status": "New",
  "message": "Ticket already created for this request."
}
```

Validation response:

```http
HTTP/1.1 400 Bad Request
```

```json
{
  "message": "Title and category are required."
}
```

Conflict response:

```http
HTTP/1.1 409 Conflict
```

```json
{
  "message": "This request is already being processed. Please check ticket status."
}
```

## Key Code

### Angular Component

```ts
submitTicket(): void {
  if (this.isSubmitting || this.ticketForm.invalid) {
    return;
  }

  this.isSubmitting = true;
  const clientRequestId = crypto.randomUUID();

  this.ticketService
    .createTicket(this.ticketForm.value, clientRequestId)
    .pipe(finalize(() => this.isSubmitting = false))
    .subscribe({
      next: response => {
        this.router.navigate(['/tickets', response.ticketId]);
      },
      error: () => {
        this.notificationService.showError(
          'Ticket could not be created. Please try again.'
        );
      }
    });
}
```

Execution walkthrough:

- `submitTicket` executes when the user clicks Submit.
- `isSubmitting` prevents another click from starting another request.
- `clientRequestId` uniquely identifies this create operation.
- `ticketService.createTicket` sends the request and idempotency key.
- `finalize` resets the button state after success or failure.
- On success, user is navigated to the created ticket.
- On failure, user sees an error message.

### Angular Service

```ts
createTicket(
  request: CreateTicketRequest,
  clientRequestId: string
): Observable<CreateTicketResponse> {
  return this.http.post<CreateTicketResponse>(
    `${environment.apiUrl}/tickets`,
    request,
    {
      headers: {
        'Idempotency-Key': clientRequestId
      }
    }
  );
}
```

Execution walkthrough:

- The service receives form data and `clientRequestId`.
- It sends `POST /api/tickets`.
- The idempotency key is passed in the request header.
- The API returns either a newly created ticket or the existing ticket for the same request key.

### ASP.NET Core Controller

```csharp
[HttpPost]
public async Task<ActionResult<CreateTicketResponse>> CreateTicket(
    [FromBody] CreateTicketRequest request,
    CancellationToken cancellationToken)
{
    var idempotencyKey = Request.Headers["Idempotency-Key"].ToString();

    if (string.IsNullOrWhiteSpace(idempotencyKey))
    {
        return BadRequest(new
        {
            message = "Idempotency key is required."
        });
    }

    var result = await _ticketService.CreateTicketAsync(
        request,
        idempotencyKey,
        cancellationToken);

    if (result.AlreadyCreated)
    {
        return Ok(result.Response);
    }

    return CreatedAtAction(
        nameof(GetTicketById),
        new { ticketId = result.Response.TicketId },
        result.Response);
}
```

Execution walkthrough:

- Controller reads `Idempotency-Key` from request headers.
- If the key is missing, API rejects the request.
- Controller passes the request and key to the application service.
- If the service finds an existing ticket for the same key, it returns `200 OK`.
- If the ticket is new, it returns `201 Created`.

### Application Service

```csharp
public async Task<CreateTicketResult> CreateTicketAsync(
    CreateTicketRequest request,
    string idempotencyKey,
    CancellationToken cancellationToken)
{
    var userId = _currentUser.UserId;

    var existingRequest = await _dbContext.TicketCreateRequests
        .AsNoTracking()
        .FirstOrDefaultAsync(
            x => x.UserId == userId &&
                 x.IdempotencyKey == idempotencyKey,
            cancellationToken);

    if (existingRequest != null)
    {
        var existingTicket = await _dbContext.Tickets
            .AsNoTracking()
            .Where(x => x.Id == existingRequest.TicketId)
            .Select(x => new CreateTicketResponse
            {
                TicketId = x.Id,
                TicketNumber = x.TicketNumber,
                Status = x.Status
            })
            .SingleAsync(cancellationToken);

        return CreateTicketResult.Existing(existingTicket);
    }

    var ticket = new Ticket
    {
        Title = request.Title,
        CategoryId = request.CategoryId,
        Priority = request.Priority,
        Description = request.Description,
        Status = "New",
        CreatedByUserId = userId,
        CreatedDate = DateTime.UtcNow
    };

    _dbContext.Tickets.Add(ticket);

    _dbContext.TicketCreateRequests.Add(new TicketCreateRequest
    {
        UserId = userId,
        IdempotencyKey = idempotencyKey,
        Ticket = ticket,
        CreatedDate = DateTime.UtcNow
    });

    await _dbContext.SaveChangesAsync(cancellationToken);

    return CreateTicketResult.Created(new CreateTicketResponse
    {
        TicketId = ticket.Id,
        TicketNumber = ticket.TicketNumber,
        Status = ticket.Status
    });
}
```

Execution walkthrough:

- The service gets the current logged-in user.
- It checks whether the same user already used the same idempotency key.
- If found, it returns the existing ticket instead of creating a duplicate.
- If not found, it creates both `Ticket` and `TicketCreateRequest`.
- `SaveChangesAsync` stores both records.
- A database unique constraint should protect against two identical keys being inserted at the same time.

### Database Constraint

```sql
CREATE UNIQUE INDEX UX_TicketCreateRequests_UserId_IdempotencyKey
ON TicketCreateRequests(UserId, IdempotencyKey);
```

This protects the system even if two requests reach the backend at almost the exact same time.

## Edge Cases

| Edge case | Handling |
|---|---|
| User double-clicks Submit | Second click is blocked by `isSubmitting` |
| Network retry after successful create | Same idempotency key returns existing ticket |
| API creates ticket but response is lost | Retry returns the already-created ticket |
| Two identical requests reach API together | Unique index prevents duplicate key creation |
| User opens a new ticket form | New idempotency key creates a new ticket |
| Validation fails | Ticket is not created and key is not stored as successful |
| User refreshes page before response | If client retries with same key, API returns existing ticket |

## Failure Scenarios

| Failure | Handling |
|---|---|
| Database failure before save | No ticket is created; API returns failure |
| Database failure after ticket insert but before response | Retry with same key can return existing ticket if transaction committed |
| Missing idempotency key | API returns `400 Bad Request` |
| Unique constraint conflict | API checks existing request and returns existing ticket |
| Network timeout | User can retry; same operation is protected by key |

## Observability

Useful logs:

```text
Information Ticket create requested UserId=108 IdempotencyKeyHash=82AF CorrelationId=b4a261
Information Ticket created TicketId=7011 UserId=108 CorrelationId=b4a261
Information Duplicate create request returned existing ticket TicketId=7011 UserId=108
```

Do not log:

- Full description if it contains sensitive issue details.
- Access token.
- Refresh token.
- Password.
- Full personally identifiable information.

Useful metrics:

- Ticket create requests count.
- Duplicate idempotency hits.
- Ticket create failures.
- Average ticket create duration.

## Testing And Validation

- Double-clicked Submit quickly and confirmed only one ticket was created.
- Simulated slow network and repeated the same request.
- Sent two API requests with the same `Idempotency-Key`.
- Confirmed first request returned `201 Created`.
- Confirmed duplicate request returned existing ticket with `200 OK`.
- Confirmed two different idempotency keys still created two different tickets.
- Confirmed duplicate prevention did not block valid new tickets.

## Result

Duplicate ticket creation was prevented for double-click and retry scenarios. Users received one ticket number for one submit operation, and support agents no longer had to manually clean up those duplicate cases.

## Interview Explanation

We had a production issue where duplicate tickets were created when users double-clicked Submit or when a slow network caused retry behavior. Initially, we checked whether validation or ticket numbering was wrong, but Network tab and database timestamps showed two successful create requests for the same user and same ticket details.

I fixed it with two layers. On the Angular side, I disabled Submit while the create request was in progress. On the backend, we used an idempotency key for ticket creation. If the same request came again, the API returned the already-created ticket instead of inserting a new one. A database unique index protected the same user and idempotency key combination.

## Resume Bullet

- Prevented duplicate ticket creation by adding idempotent ticket-submit handling for double-click and network retry scenarios in the Service Desk Portal.

## What Not To Say

| Avoid saying | Safer alternative |
|---|---|
| "I fixed it only by disabling the button." | "I used UI prevention plus backend idempotency." |
| "Duplicate tickets are impossible now in every situation." | "The known double-submit and retry paths are protected." |
| "I deleted duplicate production records manually." | "I helped prevent new duplicates and existing cleanup followed team process." |
| "I logged full ticket descriptions for debugging." | "I used correlation IDs and ticket IDs without logging sensitive content." |

## Final Revision Sheet

Problem: duplicate tickets were created.

User impact: users got multiple ticket numbers and agents saw duplicate queue items.

Root cause: repeated submit/retry requests were treated as new create operations.

Evidence: Network tab showed duplicate `POST /api/tickets`; SQL showed records created within the same second.

Final solution: disable Submit while saving and use backend idempotency key.

Important code: Angular submit guard, `Idempotency-Key` header, backend idempotency check, unique index.

Testing: double-click, slow network, duplicate API request, normal new request.

Result: one logical submit operation creates only one ticket.

Five interviewer questions:

1. Why is disabling the button alone not enough?
2. What is an idempotency key?
3. What happens if the response is lost after the database save?
4. Why do we need a database unique index?
5. How do you avoid blocking valid new tickets?

