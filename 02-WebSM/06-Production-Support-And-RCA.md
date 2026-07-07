# 06 - Production Support And Root Cause Analysis

## Introduction

Production support and root cause analysis are explicit WebSM responsibilities in the resume. This is a useful difference from the Service Desk Portal because WebSM production issues can involve deployment requests, machine configuration, environment mapping, approval levels, server access, execution status, stored procedures, and views.

## Production Issue Categories

| Category | Example |
|---|---|
| Request creation | Software request fails to submit |
| Authentication | Windows user is not identified |
| Approval | Request is stuck at an approval level |
| Machine configuration | Machine is missing or mapped incorrectly |
| Environment | Wrong environment appears in request |
| Server access | Access request remains pending |
| Execution | Deployment status does not update |
| Database | Stored procedure or view returns incorrect data |
| Performance | Dashboard or approval queue is slow |

## RCA Workflow

```mermaid
flowchart TD
    A[Issue reported] --> B[Collect request/user/environment details]
    B --> C[Check application logs]
    C --> D[Check API response]
    D --> E[Check SQL Server data]
    E --> F[Check stored procedure/view]
    F --> G[Check workflow state]
    G --> H[Identify root cause]
    H --> I[Fix and test]
    I --> J[Code review and deployment]
    J --> K[Monitor]
```

## Information To Collect

- Request number.
- Software name.
- Environment.
- Machine.
- Domain username.
- Current workflow status.
- Approval level.
- Error message.
- Time of failure.
- Whether issue affects one request or many.

## Example 1: Approval Stuck

### Investigation

1. Check request current status.
2. Check `DeploymentApprovals`.
3. Check assigned approver.
4. Check approval level.
5. Check Windows identity.
6. Check API logs.
7. Check whether previous approval completed.

```sql
SELECT
    DeploymentApprovalId,
    ApprovalLevel,
    ApproverUserName,
    ApprovalStatus,
    RequestedOnUtc,
    ActionedOnUtc
FROM dbo.DeploymentApprovals
WHERE SoftwareRequestId = @SoftwareRequestId
ORDER BY ApprovalLevel;
```

## Example 2: Dashboard Slow

### Investigation

- Check API elapsed time.
- Check stored procedure or LINQ query.
- Review environment and status filters.
- Verify pagination.
- Review indexes.
- Check returned columns.
- Check Angular duplicate calls.

## Example 3: Machine Missing

### Investigation

```sql
SELECT
    MachineId,
    MachineName,
    EnvironmentId,
    IsActive
FROM dbo.Machines
WHERE MachineName = @MachineName;
```

Then verify:

- Machine is active.
- Environment mapping is correct.
- API filters by selected environment.
- Angular updates the dependent dropdown.

## Example 4: Execution Status Not Updated

Check:

- Request is fully approved.
- Execution record exists.
- Execution API was called.
- Database save succeeded.
- Current status transition is valid.
- Logs contain exception or validation failure.

## Bug Fixing Approach

```text
Reproduce
   |
   v
Find affected layer
   |
   +-- Angular
   +-- API
   +-- Workflow
   +-- SQL
   +-- Authentication
   |
   v
Implement minimal fix
   |
   v
Test related workflow
   |
   v
Code review
   |
   v
Deploy and monitor
```

## Performance RCA

If data retrieval is slow:

```sql
EXEC dbo.usp_SearchSoftwareRequests
    @EnvironmentId = 2,
    @Status = 'Ready For Execution',
    @PageNumber = 1,
    @PageSize = 20;
```

Review:

- Execution plan.
- Index usage.
- Join conditions.
- Returned columns.
- Filter selectivity.
- Data volume.

## Windows Authentication RCA

If a user cannot access WebSM:

- Confirm they are in enterprise environment.
- Check authenticated identity.
- Check application user mapping.
- Check approval or execution permissions.
- Check environment-specific access.
- Check logs for forbidden or unauthenticated response.

## Production Support Best Practices

- Use request number as the main correlation id.
- Capture domain username and environment.
- Check workflow state before changing data.
- Review stored procedures and views for data issues.
- Avoid direct production data changes without approval.
- Fix root cause, not only visible symptom.
- Retest multi-level approval after workflow fixes.
- Monitor after deployment.

## Common Mistakes

- Treating every issue as Angular bug.
- Ignoring Windows user mapping.
- Updating request status directly without checking approvals.
- Changing production data without root cause.
- Ignoring stored procedure/view behavior.
- Not checking machine-environment mapping.
- Not reproducing with similar workflow state.

## Interview Questions

### What production support work did you do in WebSM?

I worked on bug fixing, production support, root cause analysis, and performance optimization. I investigated request workflow, Windows user identity, approval levels, machine/environment data, API behavior, stored procedures, views, and SQL Server records.

### How did you do root cause analysis?

I collected request number, user, environment, machine, status, and error details. Then I checked logs, API behavior, database records, stored procedures/views, and workflow state. After identifying the root cause, I fixed, tested, reviewed, deployed, and monitored.

### How did you handle slow data retrieval?

I reviewed LINQ queries, stored procedures, views, joins, indexes, pagination, and returned columns. I optimized the query based on the actual bottleneck.

## Scenario Questions

### Request Works For One Environment But Not Another

Check environment configuration, active machines, request validation, stored procedure filters, and user/environment access.

### Approval Works For One User But Not Another

Check domain identity, approver assignment, application user mapping, and approval level.

### Stored Procedure Returns Correct Data In SQL But UI Is Wrong

Check API mapping, DTO fields, JSON response, Angular model, and component binding.

## Final Interview Script

> In WebSM, I worked on bug fixing, production support, root cause analysis, and performance optimization. When a problem was reported, I collected the request number, domain user, environment, machine, workflow status, and error details. I checked API logs, SQL Server records, stored procedures, views, and workflow state to identify whether the issue was in Angular, API, database, authentication, or approval logic. I then fixed the root cause, tested the complete workflow, participated in review and deployment, and monitored the result.

## Chapter Summary

WebSM RCA should focus on deployment request state, approvals, Windows identity, machine/environment mapping, stored procedures/views, and execution status.
