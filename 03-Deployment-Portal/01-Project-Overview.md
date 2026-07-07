# 01 - Project Overview

## Introduction

The Deployment Portal centralizes release and deployment coordination. Its value is not simply storing requests; it prevents uncontrolled progression by combining validation, multi-level approval, environment tracking, and a visible status lifecycle.

## Why This Topic Exists

Interviewers use project-overview questions to test whether a developer understands the business problem, system boundaries, personal contribution, architecture, and production impact. A useful answer moves from business need to workflow to implementation.

## Business Problem

Without a portal, teams may submit incomplete deployment details, approvers may make decisions through email, and stakeholders may not know whether a release is pending, ready, running, failed, or completed. Those gaps create operational risk and weak auditability.

The portal provides:

- a standard request form;
- target environment selection;
- multi-level release approval;
- controlled deployment statuses;
- searchable execution history;
- a shared view for requesters, approvers, and support users.

## Resume Source Facts

The project is backed by the following resume facts:

- enterprise release and deployment management application;
- deployment requests, release approvals, environment tracking, and status;
- Angular 14 with PrimeNG, Bootstrap, and Reactive Forms;
- reusable Angular components and services;
- ASP.NET Core Web API, Entity Framework Core, SQL Server, and REST;
- Clean Architecture, dependency injection, and SOLID;
- multi-level approval workflow.

## Actors

| Actor | Primary action |
|---|---|
| Requester | Creates, edits, and submits a deployment request |
| Approver | Approves or rejects the assigned approval level |
| Release coordinator | Reviews readiness and coordinates execution |
| Deployment/support user | Updates execution status and records outcomes |
| Read-only stakeholder | Monitors status and history |

These role names are explanatory; actual enterprise naming may differ.

## Core Domain Concepts

| Concept | Meaning |
|---|---|
| Release | A business grouping for a deployable version |
| Deployment request | A request to deploy a release to an environment |
| Environment | A controlled target such as development, test, staging, or production |
| Approval step | One decision in an ordered multi-level approval chain |
| Status history | An immutable record of workflow changes |
| Deployment result | Success, failure, cancellation, or another controlled outcome |

## System Context

```mermaid
flowchart TB
    Requester --> Portal[Deployment Portal]
    Approver --> Portal
    Coordinator[Release Coordinator] --> Portal
    Support[Deployment / Support User] --> Portal
    Portal --> Sql[(SQL Server)]
    Portal -. optional handoff .-> Execution[External deployment process or team]
```

The dotted connection is intentionally described as optional. The resume establishes workflow management, not ownership of an automated deployment engine.

## Architecture

```text
Browser
  |
  v
Angular 14
  |  typed REST calls
  v
ASP.NET Core Web API
  |
  +--> Application use cases
  +--> Domain rules
  +--> Infrastructure / EF Core
  |
  v
SQL Server
```

Clean Architecture protects domain rules from UI and persistence concerns. For example, the rule "a request cannot become Ready until all required approval steps are approved" belongs in application/domain logic, not in a component or SQL query alone.

## Representative Request Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> PendingApproval: Submit
    PendingApproval --> Rejected: Reject
    Rejected --> Draft: Revise
    PendingApproval --> Approved: Final approval
    Approved --> ReadyForDeployment: Readiness confirmed
    ReadyForDeployment --> InProgress: Start
    InProgress --> Completed: Success
    InProgress --> Failed: Failure
    Draft --> Cancelled: Cancel
    PendingApproval --> Cancelled: Withdraw
```

## Realistic Implementation Flow

1. Angular builds a typed command from a validated Reactive Form.
2. The API authenticates the caller and validates the payload.
3. The application service checks release, environment, schedule, and business rules.
4. EF Core stores the request and its initial history within a transaction.
5. Submission creates ordered approval steps.
6. Each approval decision verifies assignment and current status.
7. The final approval changes the request to `Approved`.
8. Execution updates produce status-history records.

## Backend Example

```csharp
public sealed record CreateDeploymentRequestCommand(
    string ReleaseName,
    string Version,
    int EnvironmentId,
    DateTimeOffset PlannedStartUtc,
    string ImplementationPlan,
    string RollbackPlan);

public async Task<int> CreateAsync(
    CreateDeploymentRequestCommand command,
    string requestedBy,
    CancellationToken cancellationToken)
{
    var environmentExists = await _environmentRepository
        .ExistsAsync(command.EnvironmentId, cancellationToken);

    if (!environmentExists)
        throw new BusinessRuleException("The selected environment is invalid.");

    var request = DeploymentRequest.Create(
        command.ReleaseName,
        command.Version,
        command.EnvironmentId,
        command.PlannedStartUtc,
        requestedBy,
        command.ImplementationPlan,
        command.RollbackPlan);

    await _requestRepository.AddAsync(request, cancellationToken);
    await _unitOfWork.SaveChangesAsync(cancellationToken);
    return request.Id;
}
```

## API Example

```http
POST /api/deployment-requests HTTP/1.1
Content-Type: application/json

{
  "releaseName": "Customer Portal 2026.07",
  "version": "6.4.0",
  "environmentId": 3,
  "plannedStartUtc": "2026-07-12T18:30:00Z",
  "implementationPlan": "Deploy approved application package and run verification.",
  "rollbackPlan": "Restore the previous approved version."
}
```

```json
{
  "id": 4821,
  "requestNumber": "DEP-2026-004821",
  "status": "Draft"
}
```

## SQL Example

```sql
SELECT dr.RequestNumber,
       dr.ReleaseName,
       dr.Version,
       e.Name AS EnvironmentName,
       dr.Status,
       dr.PlannedStartUtc
FROM dbo.DeploymentRequest AS dr
INNER JOIN dbo.Environment AS e ON e.EnvironmentId = dr.EnvironmentId
WHERE dr.RequestedBy = @RequestedBy
ORDER BY dr.CreatedUtc DESC;
```

Always parameterize user input. Dashboard queries should return only required columns and use server-side pagination.

## Angular Example

```typescript
this.form = this.fb.nonNullable.group({
  releaseName: ['', [Validators.required, Validators.maxLength(150)]],
  version: ['', [Validators.required, Validators.maxLength(50)]],
  environmentId: [0, [Validators.min(1)]],
  plannedStartUtc: ['', Validators.required],
  implementationPlan: ['', [Validators.required, Validators.maxLength(4000)]],
  rollbackPlan: ['', [Validators.required, Validators.maxLength(4000)]]
});

submit(): void {
  if (this.form.invalid) {
    this.form.markAllAsTouched();
    return;
  }

  this.api.create(this.form.getRawValue()).subscribe(result => {
    this.router.navigate(['/deployment-requests', result.id]);
  });
}
```

## Production Considerations

- Use UTC for persisted timestamps and convert only for display.
- use transactions for request and history changes.
- use a concurrency token to prevent lost updates.
- keep approval records immutable after a decision.
- restrict status-changing endpoints by role and current state.
- make dashboard filters index-friendly.
- keep secrets outside source control.

## Common Mistakes

- Saying "I built the entire system" when discussing team delivery.
- Confusing release approval with physical deployment execution.
- Storing only the current status with no history.
- trusting an environment name sent by the client.
- allowing an approver to approve the same step twice.
- mixing EF Core entities directly into Angular contracts.

## Interview Questions And Answers

### What was the project?

It was an enterprise portal for deployment requests, release approvals, environment tracking, and deployment status. I worked across Angular 14 and ASP.NET Core Web API, using EF Core and SQL Server, with Clean Architecture and dependency injection on the backend.

### What did you develop on the frontend?

I developed reusable Angular components, services, and Reactive Forms using PrimeNG and Bootstrap. The forms captured deployment details, while list and status views supported approval and tracking workflows.

### Why was multi-level approval required?

Different stakeholders can own technical, release, or environment risk. Ordered approval prevents a request from being treated as deployment-ready before all required decisions are complete.

### How did SOLID help?

It kept controllers thin, moved use cases into focused services, separated persistence behind interfaces, and made individual workflow rules easier to change and test.

## Scenario Question

**Two approvers act on the same approval step at nearly the same time. What happens?**

The API loads the current approval state, verifies that it is pending, and saves using optimistic concurrency. One update succeeds; the second receives a conflict and reloads the current state. A unique constraint and idempotent business checks provide additional protection.

## Final Interview Script

> The Deployment Portal replaced fragmented release coordination with a structured workflow. A requester created a deployment request for a release and target environment, and the request passed through multi-level approval before it could progress to deployment. I contributed reusable Angular 14 components, services, and Reactive Forms and worked with ASP.NET Core Web API, EF Core, SQL Server, Clean Architecture, and dependency injection. The important engineering concerns were validation, controlled state transitions, reusable UI design, authorization, audit history, and reliable environment-status tracking.

## Chapter Summary

Present the project as a release-governance workflow, explain your resume-backed contribution precisely, and distinguish confirmed technology from illustrative implementation detail.
