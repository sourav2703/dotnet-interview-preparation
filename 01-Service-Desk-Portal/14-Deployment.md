# 14 - Deployment

## Introduction

Deployment is the process of moving the Service Desk Portal changes from development into a higher environment where users can access them. The resume mentions production deployments, Agile practices, code reviews, Git, Visual Studio, VS Code, ASP.NET Core Web API, Angular, SQL Server, and defect resolution.

This chapter explains deployment from a safe interview perspective. It does not claim unlisted deployment tools or platforms. Instead, it explains the application components, release checklist, configuration concerns, database scripts, validation, rollback thinking, and production support responsibilities.

> Resume boundary: The resume mentions participation in production deployments but does not name a platform, pipeline, server, or deployment tool. This chapter avoids claiming any specific unlisted infrastructure.

## Why Deployment Exists

Deployment exists to safely deliver new features, fixes, and performance improvements to users.

For the Service Desk Portal, deployment may include:

- Angular frontend changes.
- ASP.NET Core Web API changes.
- SQL Server schema or stored procedure changes.
- Configuration changes.
- Bug fixes.
- Performance improvements.

## Business Problem

Service desk applications are used by employees and support teams. A bad deployment can block ticket creation, approval, assignment, SLA tracking, or dashboard usage.

Deployment must therefore be controlled, reviewed, tested, and monitored.

## Application Components

```text
Service Desk Portal Deployment Units
|
|-- Angular frontend build
|-- ASP.NET Core Web API build
|-- SQL Server database scripts
|-- Application configuration
|-- Environment-specific settings
```

## Deployment Flow

```mermaid
flowchart TD
    A[Code changes completed] --> B[Local testing]
    B --> C[Code review]
    C --> D[Build frontend and backend]
    D --> E[Prepare database scripts if needed]
    E --> F[Deploy to target environment]
    F --> G[Smoke testing]
    G --> H[Monitor logs and user feedback]
```

## Pre-Deployment Checklist

| Check | Purpose |
|---|---|
| Code reviewed | Catch defects before release |
| Build successful | Ensure application compiles |
| Unit/local testing done | Validate changed behavior |
| API tested in Swagger/Postman | Confirm backend contract |
| Angular screens tested | Confirm user workflows |
| SQL scripts reviewed | Avoid data/schema issues |
| Config values verified | Prevent environment mistakes |
| Rollback plan discussed | Prepare for failure |

## Angular Deployment Considerations

Angular deployment usually involves building static frontend files.

```text
Angular source
   |
   v
Production build
   |
   v
Static files
   |
   v
Hosted frontend location
```

Important checks:

- Correct API base URL.
- Environment configuration.
- Routing works after refresh.
- Static files are updated.
- Browser cache does not show old files.
- Login and token flow works.

## ASP.NET Core API Deployment Considerations

ASP.NET Core Web API deployment includes compiled backend code and configuration.

Important checks:

- Connection string points to correct SQL Server environment.
- JWT settings are correct.
- CORS settings are correct for Angular origin, if applicable.
- Logging configuration is correct.
- Environment-specific settings are not mixed.
- Swagger is enabled or disabled according to environment policy.

## SQL Server Deployment Considerations

Database changes should be reviewed carefully.

Examples:

- New table.
- New column.
- New index.
- Stored procedure update.
- View update.
- Master data seed.

### SQL Script Example

```sql
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IX_Tickets_Status_Priority_CreatedOn'
      AND object_id = OBJECT_ID('dbo.Tickets')
)
BEGIN
    CREATE INDEX IX_Tickets_Status_Priority_CreatedOn
    ON dbo.Tickets (StatusId, PriorityId, CreatedOnUtc DESC)
    INCLUDE (TicketNumber, Title, RequesterUserId, CurrentOwnerUserId, DueOnUtc);
END;
```

## Configuration Management

Configuration must be environment-specific.

Common configuration items:

- Database connection string.
- JWT issuer.
- JWT audience.
- JWT signing key.
- Logging level.
- API base URL for Angular.
- Cache expiration values.

Do not hard-code environment-specific values in code.

## Smoke Testing

After deployment, smoke testing verifies critical flows.

| Flow | Smoke test |
|---|---|
| Login | User can authenticate |
| Ticket creation | User can create ticket |
| Ticket dashboard | Tickets load with pagination |
| Ticket detail | Details screen opens |
| Status update | Agent can update status |
| Approval | Approver can approve/reject |
| SLA dashboard | Summary loads |
| Error handling | Invalid request returns proper error |

## Deployment Validation

```text
Deploy
  |
  v
Open application
  |
  v
Login
  |
  v
Create test ticket
  |
  v
Check dashboard
  |
  v
Check logs
  |
  v
Confirm no critical errors
```

## Rollback Thinking

A rollback plan is important if deployment causes critical issues.

Possible rollback considerations:

- Revert application build.
- Revert frontend files.
- Restore previous API version.
- Carefully handle database changes.
- Disable problematic feature if configurable.

Database rollback can be difficult, so SQL scripts must be reviewed carefully before deployment.

## Production Support After Deployment

After deployment:

- Monitor error logs.
- Validate key workflows.
- Check slow endpoints.
- Watch for authentication or authorization issues.
- Confirm users can create and view tickets.
- Track user-reported defects.

## Common Deployment Issues

| Issue | Possible cause |
|---|---|
| Angular cannot call API | Wrong API base URL or CORS issue |
| Login fails | JWT configuration mismatch |
| API database error | Wrong connection string or script issue |
| Dashboard slow | Missing index or query regression |
| New field missing | Database script not applied |
| User gets 403 | Role/configuration mismatch |

## Best Practices

- Keep deployment checklist.
- Review SQL scripts carefully.
- Verify environment configuration.
- Smoke test critical flows.
- Monitor logs after release.
- Coordinate with team during production deployment.
- Keep rollback plan.
- Avoid unreviewed production changes.
- Document deployment issues and fixes.

## Common Mistakes

- Hard-coding configuration.
- Skipping smoke testing.
- Deploying database changes without review.
- Not checking logs after deployment.
- Mixing environment settings.
- Forgetting Angular API base URL.
- Not validating authentication after deployment.
- No rollback thinking.

## Interview Questions And Answers

### What was your role in deployment?

I participated in production deployments by validating changes, supporting release activities, checking key workflows after deployment, monitoring logs, and helping resolve defects if issues were reported.

### What do you check before deployment?

I check code review status, successful build, local testing, API testing, SQL scripts, environment configuration, and deployment checklist.

### What do you test after deployment?

I smoke test login, ticket creation, dashboard pagination, ticket details, status update, approval workflow, SLA dashboard, and logs for errors.

### Why are database scripts risky?

Database changes can affect existing data and may be hard to roll back. Scripts should be reviewed, tested in lower environments, and written carefully.

## Scenario Questions

### Scenario 1: API works locally but fails after deployment.

Check environment configuration, connection string, JWT settings, CORS, logs, and whether database scripts were applied.

### Scenario 2: Angular shows old version after deployment.

Check browser cache or whether static files were updated correctly.

### Scenario 3: Dashboard is slow after deployment.

Check recent query changes, missing indexes, logs, database execution plan, and payload size.

## Final Interview Script

> I participated in Service Desk Portal production deployments by validating frontend, backend, and database-related changes. Before deployment, I ensured code review, build, local testing, API testing, and SQL script review were completed. After deployment, I performed smoke testing for login, ticket creation, dashboard, approval, status update, and SLA screens. I also monitored Serilog logs and helped resolve defects if any production issue was reported.

## Chapter Summary

Deployment is about safely moving changes to users. For the Service Desk Portal, deployment involved Angular, ASP.NET Core Web API, SQL Server scripts, configuration, smoke testing, logs, and post-release support.
