# 13 - Production Support

## Introduction

Production support is the process of keeping the Service Desk Portal reliable after deployment. The resume mentions production deployments, defect resolution, performance optimization, Agile ceremonies, code reviews, Serilog, Global Exception Handling Middleware, SQL optimization, and application support work.

In interviews, production support is a strong topic because it proves that you understand real-world software beyond local development. It shows that you can investigate issues, read logs, understand data, reproduce defects, fix root causes, and safely release changes.

## Why Production Support Exists

Enterprise applications are used by real users under real conditions. Even well-tested features can face issues due to data, permissions, workflow state, performance, environment configuration, or unexpected user behavior.

Production support exists to:

- Resolve user-reported issues.
- Investigate root cause.
- Fix defects safely.
- Monitor application behavior.
- Support deployments.
- Validate business workflows after release.
- Improve application stability over time.

## Business Problem

The Service Desk Portal supports IT support operations. If ticket creation, assignment, approval, or SLA dashboards fail, support teams lose visibility and employees lose trust in the system.

| Production issue | Business impact |
|---|---|
| Ticket creation fails | Employees cannot report issues |
| Dashboard is slow | Agents cannot pick tickets quickly |
| Approval action fails | Service requests get delayed |
| Wrong ticket visibility | Security and privacy risk |
| SLA count is wrong | Managers make poor decisions |
| Status update fails | Ticket workflow gets blocked |

## Production Support Workflow

```mermaid
flowchart TD
    A[Issue reported] --> B[Collect details]
    B --> C[Reproduce if possible]
    C --> D[Check Serilog logs]
    D --> E[Check API and database state]
    E --> F[Identify root cause]
    F --> G[Fix code or data]
    G --> H[Test in lower environment]
    H --> I[Code review]
    I --> J[Deploy fix]
    J --> K[Monitor after deployment]
```

## Information To Collect

When a production issue is reported, collect:

- User name or user id.
- Time of issue.
- Screen name.
- Action performed.
- Ticket number or approval request id.
- Error message.
- Trace id, if displayed.
- Browser behavior, if frontend-related.
- Whether issue affects one user or many.

## Logs And Traceability

Serilog helps locate what happened.

```csharp
_logger.LogError(
    exception,
    "Unhandled exception occurred for request {Method} {Path}. TraceId: {TraceId}",
    context.Request.Method,
    context.Request.Path,
    context.TraceIdentifier);
```

Trace id can connect Angular error messages with backend logs.

## Common Production Issues

| Issue | Investigation path |
|---|---|
| Ticket not created | Check validation, API logs, database insert |
| Dashboard slow | Check API elapsed time, query, indexes, pagination |
| User gets 403 | Check JWT roles and endpoint authorization |
| Ticket not visible | Check ownership filters and role-based query |
| Approval not showing | Check approver mapping and approval status |
| SLA mismatch | Check status filters, due date, terminal states |
| Old dropdown values | Check Memory Cache invalidation |

## Root Cause Analysis

Root cause analysis means finding why the problem happened, not just making the symptom disappear.

Example:

Symptom: Approval request not visible to approver.

Possible root causes:

- Approval record not created.
- Wrong approver assigned.
- Approval status already changed.
- API query filters wrong status.
- Angular route hides the page due to role issue.
- JWT does not include updated role.

## Production Debugging Example

Problem:

> User says they created a ticket, but it does not appear in My Tickets.

Steps:

1. Ask for ticket number or creation time.
2. Check `POST /api/tickets` logs.
3. Verify ticket exists in SQL Server.
4. Check requester user id in ticket row.
5. Check My Tickets API query filter.
6. Check pagination and sorting.
7. Check Angular filters.
8. Fix query or UI if root cause is found.

## SQL Checks

```sql
SELECT
    TicketId,
    TicketNumber,
    RequesterUserId,
    StatusId,
    CreatedOnUtc
FROM dbo.Tickets
WHERE TicketNumber = @TicketNumber;
```

```sql
SELECT
    ar.ApprovalRequestId,
    ar.TicketId,
    ar.ApproverUserId,
    ar.ApprovalStatus,
    ar.RequestedOnUtc
FROM dbo.ApprovalRequests ar
WHERE ar.TicketId = @TicketId;
```

## Defect Resolution Lifecycle

```text
Bug reported
  |
  v
Analysis and reproduction
  |
  v
Root cause identified
  |
  v
Code fix or configuration/data correction
  |
  v
Unit/local testing
  |
  v
Peer review
  |
  v
Deployment
  |
  v
Post-release monitoring
```

## Production Support And Agile

The resume mentions Agile ceremonies and sprint planning. Production defects often become:

- Bug tickets.
- Hotfix tasks.
- Sprint backlog items.
- Technical debt items.
- Performance improvement tasks.

In interviews, explain that production issues were handled with proper tracking, prioritization, code review, and deployment discipline.

## Best Practices

- Reproduce before fixing when possible.
- Check logs before guessing.
- Identify root cause, not just symptom.
- Use trace id, ticket number, and user id for correlation.
- Avoid direct production data changes unless approved.
- Test fixes in lower environment.
- Get code reviewed.
- Monitor after deployment.
- Document recurring issues and permanent fixes.

## Common Mistakes

- Guessing without logs.
- Fixing UI only when backend query is wrong.
- Ignoring security implications.
- Not checking user role or ownership.
- Treating all errors as code bugs.
- Making unreviewed production changes.
- Not monitoring after deployment.
- Not documenting root cause.

## Interview Questions And Answers

### What production support activities did you do?

I participated in production deployments and defect resolution. I investigated issues using logs, API behavior, database state, and user-reported details. I worked on root cause analysis, bug fixing, performance optimization, code reviews, and post-deployment validation.

### How do you investigate a production issue?

I collect user, time, screen, action, ticket number, and error details. Then I check Serilog logs, API endpoint behavior, database state, and recent changes. I reproduce the issue if possible, identify root cause, fix it, test it, get review, deploy, and monitor.

### How do you troubleshoot a slow API?

I check request logs and elapsed time, inspect the LINQ query, review generated SQL and indexes, verify server-side pagination, check response size, and ensure unnecessary includes are not used.

### How do you handle a 403 production issue?

I check whether the user is authenticated, what roles are present in the JWT, whether the endpoint requires a specific role, and whether the backend ownership rules are correct.

## Scenario Questions

### Scenario 1: Users cannot create tickets.

Check API logs, validation errors, database connectivity, recent deployments, and whether master data required by ticket creation is valid.

### Scenario 2: SLA dashboard count is wrong.

Compare dashboard query with ticket list query. Check terminal statuses, due dates, UTC handling, support group filters, and breach calculation.

### Scenario 3: Approval button fails.

Check user role, approval request status, endpoint logs, request payload, and whether the ticket workflow state allows approval.

## Final Interview Script

> I was involved in production support for the Service Desk Portal, including production deployments, defect resolution, and performance investigation. When issues were reported, I collected details such as user, time, screen, ticket number, and error message, then checked Serilog logs, API behavior, and SQL Server data. I focused on root cause analysis, whether the issue was validation, authorization, workflow, database, or performance related. After fixing, I tested in lower environments, participated in code review, supported deployment, and monitored the fix.

## Chapter Summary

Production support proves real-world ownership. For the Service Desk Portal, it involved logs, database checks, API analysis, defect fixes, performance tuning, deployments, and monitoring.
