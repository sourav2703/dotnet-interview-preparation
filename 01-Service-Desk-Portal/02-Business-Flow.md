# 02 - Business Flow

## Introduction

Business flow is the most important way to explain the Service Desk Portal in interviews. Technologies matter, but interviewers usually want to know whether you understand how the application actually works for users, support teams, approvers, and managers.

The Service Desk Portal is not just a ticket entry screen. It supports incident creation, service requests, ticket assignment, approval workflows, status tracking, SLA monitoring, dashboards, comments, audit history, and production support visibility. The resume specifically mentions incident creation, service requests, ticket dashboards, approval workflows, SLA monitoring, JWT authentication, RBAC, server-side pagination, optimized APIs, Memory Cache, Global Exception Handling Middleware, and Serilog. This chapter connects those technical pieces to the business process.

> Resume boundary: Exact workflow states are not listed in the resume. The states and transitions below are realistic enterprise service desk examples based on the described project responsibilities.

## Why Business Flow Exists

A service desk system exists because IT support work must be controlled and measurable. If a user raises a support request, the organization must know where it is, who owns it, whether it needs approval, whether the SLA is breached, and what action was taken.

Business flow provides:

- A predictable lifecycle for incidents and service requests.
- Clear ownership for support teams.
- Audit history for every important action.
- SLA visibility for managers.
- Controlled approval for sensitive requests.
- Secure access based on role.
- Better user experience through dashboards and status tracking.

Without a strong business flow, the application becomes a collection of disconnected CRUD screens.

## Business Problem

Before the Service Desk Portal, an enterprise support process may suffer from:

| Problem | Business impact |
|---|---|
| Requests raised through email or chat | No reliable tracking |
| No ticket owner | Delayed resolution |
| No approval flow | Unauthorized changes or service fulfillment |
| No SLA tracking | No accountability for delays |
| No centralized dashboard | Managers cannot monitor workload |
| No audit trail | Difficult root cause analysis |
| No role-based access | Security and data visibility risks |
| Slow dashboard | Agents lose productivity |

The Service Desk Portal solves these by enforcing a structured lifecycle from ticket creation to closure.

## Main Business Objects

| Object | Meaning |
|---|---|
| Ticket | Main record for an incident or service request |
| Category | Type of issue or request, such as network, application, access, or hardware |
| Priority | Business urgency, used for SLA calculation |
| Status | Current lifecycle stage of the ticket |
| Support Group | Team responsible for handling the request |
| Assignment | Current or historical ownership of a ticket |
| Approval Request | Approval step for workflow-driven service requests |
| Comment | Communication or internal note on the ticket |
| SLA Policy | Response and resolution timing rule |
| Audit Log | Historical record of changes |

## End-To-End Business Flow

```mermaid
flowchart TD
    A[Employee logs in] --> B[Create incident or service request]
    B --> C[Frontend validation]
    C --> D[API authentication and authorization]
    D --> E[Backend validation]
    E --> F[Create ticket number]
    F --> G[Save ticket as New]
    G --> H[Calculate SLA due date]
    H --> I[Assign support group]
    I --> J{Approval required?}
    J -- Yes --> K[Create approval request]
    K --> L[Pending Approval]
    L --> M{Approver decision}
    M -- Approved --> N[In Progress]
    M -- Rejected --> O[Rejected or returned]
    J -- No --> N
    N --> P[Agent works on ticket]
    P --> Q[Add comments and update status]
    Q --> R{Resolved?}
    R -- No --> P
    R -- Yes --> S[Resolved]
    S --> T[Closed]
```

## ASCII Business Flow

```text
+-----------+      +--------------+      +------------------+
| Employee  | ---> | Angular Form | ---> | ASP.NET Core API |
+-----------+      +--------------+      +------------------+
                                             |
                                             v
                                    +------------------+
                                    | Validate Request |
                                    +------------------+
                                             |
                                             v
                                    +------------------+
                                    | Create Ticket    |
                                    +------------------+
                                             |
                  +--------------------------+--------------------------+
                  |                                                     |
                  v                                                     v
       +---------------------+                              +---------------------+
       | Approval Required  |                              | No Approval Needed  |
       +---------------------+                              +---------------------+
                  |                                                     |
                  v                                                     v
       +---------------------+                              +---------------------+
       | Approver Decision  |                              | Support Queue       |
       +---------------------+                              +---------------------+
                  |                                                     |
                  v                                                     v
       +---------------------+                              +---------------------+
       | Approved/Rejected  |                              | Work In Progress    |
       +---------------------+                              +---------------------+
                  |                                                     |
                  +--------------------------+--------------------------+
                                             |
                                             v
                                    +------------------+
                                    | Resolve / Close  |
                                    +------------------+
```

## Ticket Lifecycle States

The exact statuses may vary by organization, but a realistic lifecycle for the described Service Desk Portal is:

| Status | Meaning | Typical owner |
|---|---|---|
| New | Ticket has been created but not yet worked on | System / queue |
| Assigned | Ticket has been assigned to a team or agent | Support lead |
| Pending Approval | Request requires approval before work starts | Approver |
| Approved | Request has been approved | Approver / system |
| Rejected | Request was rejected | Approver |
| In Progress | Agent is actively working on the ticket | Support agent |
| On Hold | Waiting for user input or dependency | Support agent |
| Resolved | Agent has provided a resolution | Support agent |
| Closed | Ticket is completed | Employee / system |
| Reopened | User reports issue is not fixed | Employee / support |

## State Transition Diagram

```mermaid
stateDiagram-v2
    [*] --> New
    New --> Assigned
    Assigned --> PendingApproval
    Assigned --> InProgress
    PendingApproval --> Approved
    PendingApproval --> Rejected
    Approved --> InProgress
    InProgress --> OnHold
    OnHold --> InProgress
    InProgress --> Resolved
    Resolved --> Closed
    Resolved --> Reopened
    Reopened --> InProgress
    Rejected --> [*]
    Closed --> [*]
```

## Workflow 1: Incident Creation

An incident is an unplanned interruption or issue. Example: an employee cannot access an internal application.

### Business Steps

1. Employee logs in.
2. Employee opens the incident creation screen.
3. Angular loads master data such as categories and priorities.
4. Employee enters title, description, category, and priority.
5. Angular validates required fields.
6. Angular submits the request to `POST /api/tickets`.
7. API validates JWT token.
8. API validates request using FluentValidation.
9. Application service creates the ticket.
10. SQL Server stores the ticket.
11. Audit log records ticket creation.
12. API returns ticket number.
13. Angular displays success message.

### API Example

```http
POST /api/tickets HTTP/1.1
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "title": "Unable to access payroll application",
  "description": "Application shows unauthorized error after login.",
  "categoryId": 3,
  "priorityId": 2,
  "requestType": "Incident"
}
```

### SQL Insert Concept

```sql
INSERT INTO dbo.Tickets
(
    TicketNumber,
    Title,
    Description,
    CategoryId,
    PriorityId,
    StatusId,
    RequesterUserId,
    CreatedOnUtc,
    DueOnUtc
)
VALUES
(
    @TicketNumber,
    @Title,
    @Description,
    @CategoryId,
    @PriorityId,
    @StatusId,
    @RequesterUserId,
    SYSUTCDATETIME(),
    @DueOnUtc
);
```

## Workflow 2: Service Request With Approval

A service request may require approval. Example: an employee requests special software installation or access to a restricted application.

### Business Steps

1. Employee creates a service request.
2. System checks whether approval is required.
3. If approval is required, ticket moves to Pending Approval.
4. Approver sees the request in approval dashboard.
5. Approver approves or rejects the request.
6. If approved, support team starts work.
7. If rejected, employee sees the rejection status and remarks.

```mermaid
sequenceDiagram
    participant Employee
    participant Angular
    participant API
    participant ApprovalService
    participant Approver
    participant SQL

    Employee->>Angular: Submit service request
    Angular->>API: POST /api/tickets
    API->>ApprovalService: Check approval requirement
    ApprovalService->>SQL: Create ticket and approval request
    API-->>Angular: Ticket pending approval
    Approver->>Angular: Open approval queue
    Angular->>API: POST /api/approvals/{id}/approve
    API->>SQL: Update approval and ticket status
    API-->>Angular: Approval completed
```

## Workflow 3: Ticket Assignment

Assignment ensures that every ticket has an owner or responsible team.

### Assignment Rules

Assignment can be based on:

- Category.
- Priority.
- Support group.
- Current workload.
- Manual lead decision.

The resume does not specify the exact algorithm, so in interviews you can say:

> The portal supported assignment to support teams as part of the ticket workflow. Assignment could be handled based on category or by support leads depending on business rules.

### API Example

```http
POST /api/tickets/10421/assign HTTP/1.1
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

## Workflow 4: Status Update

Status update is one of the most common operations in the portal.

### Business Rules

- Only authorized users can update status.
- Invalid transitions should be blocked.
- Every status change should be audited.
- SLA calculation may depend on terminal status.
- Comments may be required for some transitions.

### Example Validations

| Transition | Valid? | Reason |
|---|---|---|
| New to Assigned | Yes | Ticket can be assigned |
| Assigned to In Progress | Yes | Agent starts work |
| Pending Approval to In Progress | No | Must be approved first |
| In Progress to Resolved | Yes | Work completed |
| Closed to In Progress | No | Closed ticket should be reopened first |

### API Example

```http
PUT /api/tickets/10421/status HTTP/1.1
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "statusId": 4,
  "remarks": "Started investigation."
}
```

## Workflow 5: SLA Monitoring

SLA tracking ensures that tickets are handled within agreed timelines.

### SLA Concepts

| Term | Meaning |
|---|---|
| Response SLA | Time within which support must acknowledge or start work |
| Resolution SLA | Time within which issue should be resolved |
| Due date | Calculated deadline |
| Breached | Due date passed and ticket is not terminal |
| Near breach | Ticket is close to SLA deadline |

### SLA Calculation Example

```csharp
public DateTime CalculateDueDate(DateTime createdOnUtc, int resolutionHours)
{
    return createdOnUtc.AddHours(resolutionHours);
}
```

This is a simplified example. In a production enterprise application, SLA calculation may also consider business hours, holidays, priority, and support group rules. Only mention those as possible enterprise considerations unless the interviewer asks how you would enhance it.

### SLA Dashboard Query

```sql
SELECT
    SUM(CASE WHEN t.DueOnUtc < SYSUTCDATETIME()
              AND s.IsTerminal = 0 THEN 1 ELSE 0 END) AS BreachedTickets,
    SUM(CASE WHEN t.DueOnUtc >= SYSUTCDATETIME()
              AND t.DueOnUtc <= DATEADD(HOUR, 4, SYSUTCDATETIME())
              AND s.IsTerminal = 0 THEN 1 ELSE 0 END) AS NearBreachTickets,
    COUNT(1) AS TotalOpenTickets
FROM dbo.Tickets t
INNER JOIN dbo.TicketStatuses s ON t.StatusId = s.StatusId
WHERE s.IsTerminal = 0;
```

## Workflow 6: Ticket Dashboard

The dashboard is a high-value module because it combines business flow and performance optimization.

### Dashboard Filters

Common filters:

- Ticket number.
- Status.
- Priority.
- Category.
- Support group.
- Requester.
- Assigned agent.
- Created date range.
- SLA breach status.

### Why Server-Side Pagination Was Needed

If the system loads all tickets into Angular and then filters on the client, performance becomes poor as data grows. The resume mentions a 50 percent page load improvement through server-side pagination and optimized API responses.

```text
Bad flow:
SQL Server -> API returns thousands of records -> Angular filters locally -> slow page

Better flow:
Angular sends filters -> API applies LINQ filters -> SQL Server returns one page -> fast page
```

### LINQ Pattern

```csharp
var query = _dbContext.Tickets
    .AsNoTracking()
    .Where(t => t.StatusId == request.StatusId);

var items = await query
    .OrderByDescending(t => t.CreatedOnUtc)
    .Skip((request.PageNumber - 1) * request.PageSize)
    .Take(request.PageSize)
    .Select(t => new TicketListItemDto
    {
        TicketId = t.TicketId,
        TicketNumber = t.TicketNumber,
        Title = t.Title,
        CreatedOnUtc = t.CreatedOnUtc
    })
    .ToListAsync(cancellationToken);
```

## Workflow 7: Comments And Audit Trail

Comments support communication. Audit logs support traceability.

### Difference Between Comment And Audit

| Feature | Purpose |
|---|---|
| Comment | Human-readable note added by user or support agent |
| Audit log | System history of important changes |

### Example Audit Events

- Ticket created.
- Ticket assigned.
- Status changed.
- Priority changed.
- Approval requested.
- Approval approved or rejected.
- Ticket resolved.
- Ticket closed.

### Audit SQL Example

```sql
INSERT INTO dbo.TicketAuditLogs
(
    TicketId,
    ActionName,
    OldValue,
    NewValue,
    PerformedByUserId,
    PerformedOnUtc
)
VALUES
(
    @TicketId,
    'StatusChanged',
    @OldStatus,
    @NewStatus,
    @PerformedByUserId,
    SYSUTCDATETIME()
);
```

## Authentication And Business Flow

Every business action depends on identity.

```text
JWT claim: user id
JWT claim: role
        |
        v
Business decision:
- Can this user create a ticket?
- Can this user see this ticket?
- Can this user approve this request?
- Can this user assign this ticket?
- Can this user update status?
```

### RBAC Matrix

| Action | Employee | Support Agent | Support Lead | Approver | Manager | Admin |
|---|---:|---:|---:|---:|---:|---:|
| Create ticket | Yes | Yes | Yes | Yes | Yes | Yes |
| View own ticket | Yes | Yes | Yes | Yes | Yes | Yes |
| View team queue | No | Yes | Yes | No | Yes | Yes |
| Assign ticket | No | No | Yes | No | No | Yes |
| Approve request | No | No | No | Yes | No | Yes |
| Update master data | No | No | No | No | No | Yes |
| View SLA dashboard | No | Limited | Yes | No | Yes | Yes |

## Memory Cache In The Business Flow

Memory Cache improves screens that repeatedly load master data.

### Cached Data Examples

| Cached data | Used in |
|---|---|
| Ticket categories | Create ticket form, filters |
| Priorities | Create ticket form, dashboard filters, SLA logic |
| Statuses | Dashboard filters, status update |
| Support groups | Assignment screen |

### Cache Flow

```mermaid
flowchart LR
    A[Angular opens create ticket screen] --> B[GET master data API]
    B --> C{Cache hit?}
    C -- Yes --> D[Return cached lookup data]
    C -- No --> E[Read from SQL Server]
    E --> F[Store in Memory Cache]
    F --> D
```

## Exception Handling In The Business Flow

Errors can happen at any step: invalid request, unauthorized access, missing ticket, invalid status transition, database issue, or unexpected exception.

### Error Response Example

```json
{
  "errorCode": "INVALID_STATUS_TRANSITION",
  "message": "Ticket cannot move from Pending Approval to In Progress before approval."
}
```

### Why Global Exception Middleware Matters

It ensures:

- Consistent error response structure.
- Centralized logging.
- No repeated try-catch in every controller.
- No stack trace leakage to Angular.
- Easier production troubleshooting.

## Serilog In The Business Flow

Structured logs help answer production questions.

### Useful Log Events

```csharp
_logger.LogInformation(
    "Ticket {TicketNumber} moved from {OldStatus} to {NewStatus} by user {UserId}",
    ticket.TicketNumber,
    oldStatus,
    newStatus,
    currentUserId);
```

Production teams can use this kind of log to trace what happened without manually debugging the application.

## Production Considerations

| Area | Consideration |
|---|---|
| Ticket creation | Must be reliable and validate required data |
| Approval | Must prevent unauthorized approval actions |
| Assignment | Must avoid losing ownership history |
| SLA | Must be calculated consistently |
| Dashboard | Must remain fast with high ticket volume |
| Audit | Must record important state changes |
| Logging | Must help root cause analysis |
| Security | Must enforce backend authorization |
| Cache | Must avoid stale master data |

## Best Practices

- Treat workflow transitions as business rules, not only UI dropdown changes.
- Validate state transitions in the backend.
- Audit important actions.
- Use server-side pagination for dashboards.
- Use role and ownership checks in API queries.
- Keep master data normalized in SQL Server.
- Cache stable lookup data.
- Return consistent API errors.
- Log business events with structured properties.
- Keep Angular components focused on user interaction, not business rule enforcement.

## Common Mistakes

- Allowing any status to move to any other status.
- Trusting status values sent from Angular without backend validation.
- Authorizing buttons in Angular but not API actions.
- Not recording assignment history.
- Not auditing approval decisions.
- Loading all tickets for dashboard filtering.
- Caching ticket lists without user-specific cache keys.
- Returning large ticket descriptions in dashboard list APIs.
- Showing raw server errors to the user.
- Forgetting to log failed workflow actions.

## Interview Questions And Answers

### Explain the business flow of your Service Desk Portal.

An employee logs in and creates an incident or service request from Angular. The frontend validates the form and sends the request to ASP.NET Core Web API with JWT token. The API authenticates the user, validates the request, creates a ticket, assigns an initial status, calculates SLA, stores the ticket in SQL Server through EF Core, records audit history, and returns the ticket number. Depending on the request type, the ticket may go through approval before support teams work on it. Support agents update status, add comments, resolve the ticket, and the dashboard tracks SLA and status.

### How does approval workflow fit into the ticket process?

Some service requests require approval before execution. In those cases, after ticket creation, the system creates an approval request and moves the ticket to Pending Approval. The approver can approve or reject it. If approved, the ticket moves forward to support execution. If rejected, the ticket is marked accordingly with remarks.

### How do you prevent invalid status changes?

I would validate status transitions in the backend. For example, a ticket should not move from Pending Approval directly to In Progress unless it is approved. The API should check the current status, target status, user role, and required remarks before saving the change.

### How does SLA monitoring work?

SLA monitoring uses ticket priority and SLA policy to calculate due date. Dashboards compare due date with current UTC time and ticket status. If the due date has passed and the ticket is not in a terminal state, it is marked as breached. Near-breach tickets can also be shown to help support teams prioritize work.

### Why is audit history important?

Audit history helps trace important actions such as creation, assignment, approval, status change, and closure. It is useful for production support, compliance, debugging, and answering user questions about what happened to a ticket.

### Where did performance optimization apply in the business flow?

The dashboard was the main performance-sensitive flow. I optimized it using server-side pagination, LINQ query optimization, DTO projection, SQL indexing, and smaller API responses. Memory Cache improved repeated master data lookups for forms and filters.

## Follow-Up Questions

| Follow-up | Strong answer |
|---|---|
| What happens if approval is rejected? | Ticket moves to rejected or returned status, remarks are saved, and user can see the decision |
| Can an employee close a ticket? | Depending on business rule, employee may confirm closure or system may auto-close after resolution |
| How do you reopen a ticket? | Move from Resolved or Closed to Reopened if business allows, then back to In Progress |
| Should SLA pause on hold? | It depends on business rules; if required, on-hold duration must be tracked separately |
| How do you show different dashboards by role? | Use JWT claims and backend role-based query filters |
| Why audit status changes? | To track who changed status, when, and why |
| Why use master tables? | To keep category, status, and priority consistent |
| How do you handle stale cache? | Expire cache or remove cache key when master data changes |

## Scenario Questions

### Scenario 1: A support agent tries to approve a service request.

The API should reject the action with `403 Forbidden` unless the support agent also has an approver role. Angular may hide the approve button, but the backend must enforce the rule.

### Scenario 2: A ticket is stuck in Pending Approval.

I would check approval request records, approver mapping, status history, and logs. I would verify whether the approval request was created correctly and whether the approver has access to the approval queue.

### Scenario 3: SLA dashboard count does not match ticket list.

I would compare the dashboard query and ticket list query filters. The mismatch may come from terminal status handling, support group filter, time zone assumptions, or different breach calculation logic.

### Scenario 4: A user says ticket status changed without explanation.

I would check audit logs for the ticket, identify the user who performed the action, check the old and new status, review comments or remarks, and correlate with Serilog logs if needed.

### Scenario 5: Ticket creation succeeds but dashboard does not show it.

I would check role-based filters, status filters, support group assignment, pagination order, cache assumptions, and whether the dashboard query includes newly created status.

## Real-World Example

An employee raises a service request for application access. Because access requests may require approval, the system creates the ticket in Pending Approval status and creates an approval record. The approver opens the approval dashboard, reviews the request, and approves it. The ticket then moves to In Progress and becomes visible to the responsible support group. The support agent completes the work, adds a resolution comment, marks it Resolved, and the ticket is eventually Closed. Throughout the process, the system stores audit history and monitors SLA.

## Production Support Example

Problem: Users report that approved requests are not appearing in the support queue.

Investigation:

1. Check whether approval action updated the approval record.
2. Check whether ticket status changed from Pending Approval to Approved or In Progress.
3. Check support group assignment.
4. Check dashboard filters and role-based query.
5. Check Serilog logs for approval endpoint.
6. Verify database records in Tickets and ApprovalRequests.
7. Fix workflow transition or assignment logic if needed.

This is the kind of answer that shows production ownership.

## Final Interview Script

> The business flow started when an employee created an incident or service request from the Angular UI. The request was validated on the frontend and backend, then sent to ASP.NET Core Web API with JWT authentication. The backend created a ticket in SQL Server using EF Core, assigned initial status, calculated SLA, and wrote audit history. If the request required approval, it moved to Pending Approval and waited for an approver decision. Once approved, the support team worked on it, updated status, added comments, and resolved it. Dashboards used server-side pagination and optimized APIs to show tickets based on role, filters, priority, status, and SLA. RBAC ensured that employees, agents, approvers, leads, managers, and admins saw only the actions and data allowed for their roles.

## Chapter Summary

The Service Desk Portal business flow connects users, tickets, approvals, assignments, SLA tracking, dashboards, comments, audit logs, authentication, authorization, caching, logging, and production support. A strong interview explanation should show that you understand both the business process and the technical implementation behind it.

The most important points to remember are:

- Ticket workflow is more than CRUD.
- Backend validation controls status transitions.
- RBAC must be enforced in the API.
- SLA dashboards depend on accurate status and due dates.
- Audit logs are essential for traceability.
- Server-side pagination and optimized API responses are critical for dashboard performance.
- Memory Cache is useful for stable master data.
- Serilog and global exception handling support production troubleshooting.
