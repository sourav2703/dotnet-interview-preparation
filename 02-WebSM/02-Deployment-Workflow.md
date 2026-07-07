# 02 - Deployment Workflow

## Introduction

The WebSM workflow is different from the Service Desk Portal because its main purpose is to manage software deployment and web staging activities across development, testing, and staging environments.

The workflow is not primarily about incident assignment, SLA tracking, and ticket resolution. It is about collecting deployment details, validating machine and environment information, completing multi-level approvals, executing the requested activity, and tracking the final status.

> Resume boundary: The resume confirms request creation, multi-level approval, execution, status tracking, software requests, machine configuration, environment provisioning, server access, and deployment workflows. Exact status names and approval levels are inferred enterprise examples.

## Business Problem

Software deployment in an enterprise environment requires control. A request may need:

- Application or software information.
- Target environment.
- Machine or server details.
- Server access.
- Business justification.
- Approval from multiple levels.
- Execution ownership.
- Status tracking.
- Failure analysis.

Without WebSM, these activities may be tracked through emails or spreadsheets, making it difficult to know who approved the request, where it should be executed, and whether it completed successfully.

## WebSM Request Lifecycle

```mermaid
flowchart TD
    A[Create software request] --> B[Validate application details]
    B --> C[Select environment]
    C --> D[Select or configure machine]
    D --> E[Validate server access]
    E --> F[Submit request]
    F --> G[Level 1 Approval]
    G --> H{Approved?}
    H -- No --> I[Rejected or returned]
    H -- Yes --> J[Level 2 Approval]
    J --> K{Approved?}
    K -- No --> I
    K -- Yes --> L[Ready for execution]
    L --> M[Deployment or staging execution]
    M --> N[Update execution status]
    N --> O{Successful?}
    O -- Yes --> P[Completed]
    O -- No --> Q[Failed]
    Q --> R[Root cause analysis]
    R --> M
```

## Status Model

A realistic WebSM status model may include:

| Status | Meaning |
|---|---|
| Draft | Request is being prepared |
| Submitted | Request has entered workflow |
| Pending Level 1 Approval | Waiting for first approval |
| Pending Level 2 Approval | Waiting for second approval |
| Rejected | Approval was rejected |
| Ready For Execution | Required approvals are complete |
| In Progress | Deployment or staging work started |
| Failed | Execution did not complete successfully |
| Completed | Requested activity completed |

These names are examples. In interviews, focus on the lifecycle rather than claiming exact internal status labels.

## Request Creation

The request creation screen collects deployment-specific data rather than incident information.

### Example Request Fields

- Software or application name.
- Target environment.
- Machine or server.
- Required deployment date.
- Business justification.
- Server access requirement.
- Additional deployment instructions.

### Angular Reactive Form

```typescript
this.softwareRequestForm = this.formBuilder.group({
  softwareName: ['', [Validators.required, Validators.maxLength(200)]],
  environmentId: [null, Validators.required],
  machineId: [null],
  businessJustification: ['', [Validators.required, Validators.minLength(10)]],
  serverAccessRequired: [false],
  requestedExecutionDate: [null, Validators.required]
});
```

## Request API

```http
POST /api/software-requests HTTP/1.1
Content-Type: application/json
```

```json
{
  "softwareName": "Internal Reporting Application",
  "environmentId": 2,
  "machineId": 15,
  "businessJustification": "Required for staging validation before testing.",
  "serverAccessRequired": true,
  "requestedExecutionDate": "2026-07-15"
}
```

Response:

```json
{
  "softwareRequestId": 5012,
  "requestNumber": "WSM-2026-005012",
  "status": "Submitted",
  "message": "Software request submitted successfully."
}
```

## Multi-Level Approval

Multi-level approval is one of the strongest WebSM differences.

```text
Submitted
   |
   v
Level 1 Approver
   |
   +-- Reject --> Rejected
   |
   +-- Approve
          |
          v
Level 2 Approver
          |
          +-- Reject --> Rejected
          |
          +-- Approve --> Ready For Execution
```

### Approval Data Model

```sql
CREATE TABLE dbo.DeploymentApprovals
(
    DeploymentApprovalId BIGINT IDENTITY(1,1) PRIMARY KEY,
    SoftwareRequestId    BIGINT NOT NULL,
    ApprovalLevel        INT NOT NULL,
    ApproverUserName     NVARCHAR(150) NOT NULL,
    ApprovalStatus       NVARCHAR(30) NOT NULL,
    Remarks              NVARCHAR(1000) NULL,
    RequestedOnUtc       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    ActionedOnUtc        DATETIME2 NULL,
    CONSTRAINT FK_DeploymentApprovals_Requests FOREIGN KEY (SoftwareRequestId)
        REFERENCES dbo.SoftwareRequests(SoftwareRequestId)
);
```

## Approval API

```http
POST /api/software-requests/5012/approvals/1/approve HTTP/1.1
Content-Type: application/json
```

```json
{
  "remarks": "Approved for staging execution."
}
```

## Execution Workflow

After approval, the request is ready for execution.

Execution may involve:

- Confirming target environment.
- Confirming machine configuration.
- Confirming required server access.
- Starting staging or deployment activity.
- Recording execution start and completion.
- Updating failure remarks if execution fails.

## Execution Data

```sql
CREATE TABLE dbo.DeploymentExecutions
(
    DeploymentExecutionId BIGINT IDENTITY(1,1) PRIMARY KEY,
    SoftwareRequestId     BIGINT NOT NULL,
    ExecutionStatus       NVARCHAR(50) NOT NULL,
    ExecutedBy            NVARCHAR(150) NULL,
    StartedOnUtc          DATETIME2 NULL,
    CompletedOnUtc        DATETIME2 NULL,
    Remarks               NVARCHAR(2000) NULL,
    CONSTRAINT FK_DeploymentExecutions_Requests FOREIGN KEY (SoftwareRequestId)
        REFERENCES dbo.SoftwareRequests(SoftwareRequestId)
);
```

## Status Tracking API

```http
GET /api/software-requests/5012/status-history HTTP/1.1
```

```json
[
  {
    "status": "Submitted",
    "changedOnUtc": "2026-07-08T05:00:00Z",
    "changedBy": "DOMAIN\\requester"
  },
  {
    "status": "Pending Level 1 Approval",
    "changedOnUtc": "2026-07-08T05:01:00Z",
    "changedBy": "System"
  },
  {
    "status": "Ready For Execution",
    "changedOnUtc": "2026-07-08T08:30:00Z",
    "changedBy": "DOMAIN\\approver"
  }
]
```

## Workflow Validation

The backend must prevent invalid transitions.

Examples:

- A request cannot move to execution before all approvals complete.
- A rejected request cannot be executed.
- A completed request should not return directly to Pending Approval.
- An approver should act only on the approval level assigned to them.

```csharp
if (!request.AreAllApprovalsCompleted)
{
    throw new ConflictException(
        "The request cannot be executed until all approval levels are completed.");
}
```

## WebSM Dashboard

The dashboard differs from the ticket dashboard because it focuses on deployment progress.

Typical columns:

- Request number.
- Software name.
- Environment.
- Machine.
- Current approval level.
- Current status.
- Requested execution date.
- Requester.
- Execution owner.

## Dashboard Query

```csharp
var query = _dbContext.SoftwareRequests.AsNoTracking();

if (request.EnvironmentId.HasValue)
{
    query = query.Where(x => x.EnvironmentId == request.EnvironmentId.Value);
}

if (!string.IsNullOrWhiteSpace(request.Status))
{
    query = query.Where(x => x.CurrentStatus == request.Status);
}

var items = await query
    .OrderByDescending(x => x.CreatedOnUtc)
    .Skip((request.PageNumber - 1) * request.PageSize)
    .Take(request.PageSize)
    .Select(x => new SoftwareRequestListItemDto
    {
        SoftwareRequestId = x.SoftwareRequestId,
        RequestNumber = x.RequestNumber,
        SoftwareName = x.SoftwareName,
        EnvironmentName = x.Environment.EnvironmentName,
        MachineName = x.Machine == null ? null : x.Machine.MachineName,
        CurrentStatus = x.CurrentStatus,
        CreatedOnUtc = x.CreatedOnUtc
    })
    .ToListAsync(cancellationToken);
```

## Production Considerations

- Approval state must remain consistent.
- Execution should not start before approvals.
- Machine and environment mapping must be valid.
- Status history should be traceable.
- Failed requests should include useful remarks.
- Dashboard queries should remain performant.
- Windows identity should be recorded for actions.

## Common Mistakes

- Describing WebSM workflow as ticket assignment and SLA resolution.
- Ignoring multi-level approval.
- Starting execution before all approvals.
- Not recording execution status history.
- Mixing machine and environment identifiers.
- Returning full execution details in dashboard list APIs.

## Interview Questions

### Explain the WebSM workflow.

The workflow started with software request creation, where the requester selected software, environment, machine, and deployment details. The request then moved through multi-level approval. After all approvals, it became ready for execution. The staging or deployment team performed the activity and updated execution status. The application tracked the complete request lifecycle and status history.

### What makes this workflow different from Service Desk?

Service Desk focuses on incident assignment, SLA, resolution, and closure. WebSM focuses on environment/machine validation, multi-level approval, deployment execution, and execution status tracking.

### How would you prevent execution before approval?

The backend service should check that all required approval levels are approved before changing the request to Ready For Execution or In Progress. Angular button visibility is not enough.

## Scenario Questions

### Request Is Stuck At Approval

Check approval records, current approval level, assigned approver, Windows identity mapping, request status, and API logs.

### Execution Status Does Not Update

Check execution API, database transaction, current workflow state, and whether the request is approved.

### Dashboard Is Slow

Check stored procedure/view or LINQ query, indexes on environment/status/date, pagination, and response projection.

## Final Interview Script

> WebSM followed a workflow-driven lifecycle. A requester created a software deployment or staging request with environment, machine, server access, and business details. The request passed through multi-level approval. After approval, it moved to execution, where the staging or deployment team performed the activity and updated status. The application tracked request creation, approvals, execution, failures, and completion. I worked on Angular modules, ASP.NET Core APIs, EF Core, SQL Server stored procedures and views, workflow logic, production support, and performance optimization.

## Chapter Summary

The WebSM workflow is deployment-oriented:

- Request creation.
- Environment and machine validation.
- Multi-level approval.
- Execution.
- Status tracking.
- Failure analysis and completion.
