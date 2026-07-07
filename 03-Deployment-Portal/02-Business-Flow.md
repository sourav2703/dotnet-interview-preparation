# 02 - Business Flow

## Introduction

The business flow defines how a deployment request moves from an idea to an approved and traceable outcome. In this portal, status is not decorative UI text; it represents controlled business state.

## Why This Topic Exists

Interviewers ask workflow questions to determine whether a developer can translate business rules into forms, APIs, database transactions, authorization, and failure handling.

## Business Problem

A release can fail before execution begins if essential information is missing, approval responsibility is unclear, or the target environment is incorrect. A governed flow creates explicit ownership and prevents invalid transitions.

## End-to-End Workflow

```mermaid
flowchart TD
    A[Requester opens form] --> B[Enter release and environment details]
    B --> C{Client validation passes?}
    C -- No --> B
    C -- Yes --> D[API performs authoritative validation]
    D --> E{Valid?}
    E -- No --> F[Return validation errors]
    F --> B
    E -- Yes --> G[Save Draft]
    G --> H[Submit]
    H --> I[Create ordered approval steps]
    I --> J[Current approver reviews]
    J --> K{Decision}
    K -- Reject --> L[Rejected]
    K -- Approve, more levels --> M[Activate next level]
    M --> J
    K -- Final approval --> N[Approved]
    N --> O[Ready for deployment]
    O --> P[In progress]
    P --> Q{Outcome}
    Q -- Success --> R[Completed]
    Q -- Failure --> S[Failed]
    S --> T[Investigate / rollback decision]
```

## Status Model

| Status | Meaning | Typical permitted action |
|---|---|---|
| Draft | Request is editable and not yet submitted | Edit, submit, cancel |
| PendingApproval | One or more approval decisions are pending | Approve, reject, withdraw |
| Rejected | An approver rejected the request | Revise or close according to policy |
| Approved | All required approval levels completed | Confirm readiness |
| ReadyForDeployment | Request can begin execution | Start |
| InProgress | Deployment activity is underway | Complete or fail |
| Completed | Deployment succeeded | View history |
| Failed | Deployment did not complete successfully | Record analysis and rollback outcome |
| Cancelled | Request was terminated | View history |

The exact status names are a realistic model. In an interview, use production names only when known.

## Transition Rules

```text
Draft -> PendingApproval       requester submits valid request
PendingApproval -> Approved   final required approval succeeds
PendingApproval -> Rejected   active approver rejects
Approved -> Ready             release coordinator confirms readiness
Ready -> InProgress           authorized execution user starts
InProgress -> Completed       successful outcome recorded
InProgress -> Failed          failure recorded
```

An API should expose business actions, such as `/submit` and `/approve`, instead of accepting arbitrary status values from the browser.

## Request Creation Flow

Required data typically includes:

- release name and version;
- target environment;
- planned deployment window;
- business or technical summary;
- implementation plan;
- validation steps;
- rollback plan.

### Validation layers

| Layer | Example |
|---|---|
| Angular | Required field, date format, maximum length |
| API contract | Required property and structural validation |
| Application | Planned time is permitted; environment is active |
| Domain | Current state permits the requested action |
| Database | Foreign keys, uniqueness, non-null constraints |

## Multi-Level Approval

Assume a request needs levels 1 through 3. Only level 1 is initially active. When it is approved, level 2 becomes active. A rejection ends the approval cycle. After level 3 approves, the request becomes `Approved`.

```mermaid
sequenceDiagram
    participant R as Requester
    participant API as Web API
    participant DB as SQL Server
    participant A1 as Level 1 Approver
    participant A2 as Level 2 Approver

    R->>API: Submit request
    API->>DB: Create approval steps
    A1->>API: Approve active step
    API->>DB: Complete level 1, activate level 2
    A2->>API: Approve active step
    API->>DB: Complete final step, mark Approved
```

## Application Service Example

```csharp
public async Task ApproveAsync(
    int requestId,
    string approverId,
    string? comments,
    CancellationToken cancellationToken)
{
    var request = await _repository.GetWithApprovalsAsync(requestId, cancellationToken)
        ?? throw new NotFoundException("Deployment request was not found.");

    request.ApproveCurrentStep(approverId, comments, _clock.UtcNow);
    await _unitOfWork.SaveChangesAsync(cancellationToken);
}
```

```csharp
public void ApproveCurrentStep(string actorId, string? comments, DateTimeOffset now)
{
    if (Status != DeploymentStatus.PendingApproval)
        throw new BusinessRuleException("The request is not awaiting approval.");

    var step = ApprovalSteps.SingleOrDefault(x => x.Status == ApprovalStatus.Pending)
        ?? throw new BusinessRuleException("No active approval step exists.");

    step.Approve(actorId, comments, now);

    var next = ApprovalSteps
        .Where(x => x.Status == ApprovalStatus.NotStarted)
        .OrderBy(x => x.Level)
        .FirstOrDefault();

    if (next is null)
        ChangeStatus(DeploymentStatus.Approved, actorId, now);
    else
        next.Activate(now);
}
```

## API Actions

| Action | Endpoint | Success |
|---|---|---|
| Create draft | `POST /api/deployment-requests` | `201 Created` |
| Update draft | `PUT /api/deployment-requests/{id}` | `204 No Content` |
| Submit | `POST /api/deployment-requests/{id}/submit` | `200 OK` |
| Approve | `POST /api/deployment-requests/{id}/approvals/current/approve` | `200 OK` |
| Reject | `POST /api/deployment-requests/{id}/approvals/current/reject` | `200 OK` |
| Start | `POST /api/deployment-requests/{id}/start` | `200 OK` |
| Complete | `POST /api/deployment-requests/{id}/complete` | `200 OK` |
| Fail | `POST /api/deployment-requests/{id}/fail` | `200 OK` |

## Transaction Boundary

An approval action may update the current step, activate the next step, update the request, and insert history. These operations must succeed or fail together.

```csharp
await using var transaction = await _db.Database.BeginTransactionAsync(ct);
request.ApproveCurrentStep(userId, comments, _clock.UtcNow);
await _db.SaveChangesAsync(ct);
await transaction.CommitAsync(ct);
```

`SaveChanges` itself is transactional for a single call. An explicit transaction is useful only when the use case spans multiple saves or other transactional operations.

## Rejection And Resubmission

The system should define whether a rejected request can return to draft or requires a new request. If revision is allowed:

1. Keep the original approval decisions immutable.
2. create a new approval cycle or version number.
3. record which fields changed.
4. route the revised request through the required levels again.

Reusing old approved steps after material changes weakens auditability.

## Failure And Rollback

The portal should record that deployment failed, why it failed, who recorded the result, and whether rollback was required. It should not mark a deployment `Completed` merely because execution started.

```json
{
  "failureCategory": "Post-deployment validation",
  "summary": "Health verification did not meet the acceptance criteria.",
  "rollbackRequired": true
}
```

## Concurrency And Idempotency

- Add a SQL Server `rowversion` to mutable workflow records.
- return `409 Conflict` when state changed since the client loaded it.
- reject a repeated approval when the step is no longer pending.
- consider an idempotency key for requests likely to be retried.
- enforce unique approval level per approval cycle.

## Best Practices

- Model transitions explicitly.
- centralize rules in application/domain services.
- authorize every business action.
- write history in the same transaction as the state change.
- return current state after important actions.
- use UTC timestamps and stable user identifiers.

## Common Mistakes

- Encoding workflow only with disabled buttons.
- deleting rejected approval records.
- allowing two active approval levels accidentally.
- treating `Approved` and `Completed` as the same state.
- automatically retrying a non-idempotent approval request without protection.
- changing a production request after approval without reapproval.

## Interview Questions

### Why not expose `PUT /requests/{id}/status`?

Because the client could attempt an invalid transition. Action-oriented endpoints express business intent and allow the server to apply transition-specific validation and authorization.

### How do you guarantee approval order?

The server identifies the single active pending step, checks its level and assignment, completes it, and activates only the next ordered step within the same transaction.

### How would you handle concurrent approval?

Use a `rowversion` concurrency token, verify the step remains pending, and return `409 Conflict` to the stale request.

### What should be audited?

Creation, submission, every approval decision, material edit, status transition, actor, UTC timestamp, comments, and relevant correlation information.

## Scenario Question

**A request was approved, but the requester changes the target environment. What should happen?**

Treat the environment as approval-sensitive. Block direct editing after submission or create a revision that invalidates prior approvals and starts a fresh approval cycle. Record both the old and new values in history.

## Chapter Summary

The workflow is a state machine backed by authoritative validation, ordered approval, transactions, authorization, concurrency control, and immutable history. That is the central design story of the Deployment Portal.
