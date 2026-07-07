# 04 - Database, Stored Procedures And Views

## Introduction

Database work is a stronger WebSM differentiator because the resume explicitly mentions optimized LINQ queries, SQL Server Stored Procedures, and Views to improve data retrieval performance.

The Service Desk Portal database is centered on tickets, SLA, comments, and assignments. WebSM data is centered on software requests, environments, machines, server access, approval levels, execution records, and request status history.

> Resume boundary: Exact table, procedure, and view names are not provided. The examples below are realistic WebSM implementations based on the resume.

## Business Data Model

```mermaid
erDiagram
    Environments ||--o{ Machines : contains
    Environments ||--o{ SoftwareRequests : targets
    Machines ||--o{ SoftwareRequests : assigned
    SoftwareRequests ||--o{ DeploymentApprovals : requires
    SoftwareRequests ||--o{ DeploymentExecutions : executes
    SoftwareRequests ||--o{ RequestStatusHistory : tracks
    SoftwareRequests ||--o{ ServerAccessRequests : requires
```

## Core Tables

```sql
CREATE TABLE dbo.Environments
(
    EnvironmentId       INT IDENTITY(1,1) PRIMARY KEY,
    EnvironmentName     NVARCHAR(100) NOT NULL,
    EnvironmentType     NVARCHAR(50) NOT NULL,
    IsActive            BIT NOT NULL DEFAULT 1
);

CREATE TABLE dbo.Machines
(
    MachineId           INT IDENTITY(1,1) PRIMARY KEY,
    MachineName         NVARCHAR(150) NOT NULL,
    EnvironmentId       INT NOT NULL,
    IpAddress           NVARCHAR(50) NULL,
    OperatingSystem     NVARCHAR(100) NULL,
    IsActive            BIT NOT NULL DEFAULT 1,
    CONSTRAINT FK_Machines_Environments FOREIGN KEY (EnvironmentId)
        REFERENCES dbo.Environments(EnvironmentId)
);

CREATE TABLE dbo.SoftwareRequests
(
    SoftwareRequestId   BIGINT IDENTITY(1,1) PRIMARY KEY,
    RequestNumber       NVARCHAR(30) NOT NULL UNIQUE,
    SoftwareName        NVARCHAR(200) NOT NULL,
    EnvironmentId       INT NOT NULL,
    MachineId           INT NULL,
    RequestedBy         NVARCHAR(150) NOT NULL,
    BusinessJustification NVARCHAR(2000) NOT NULL,
    CurrentStatus       NVARCHAR(50) NOT NULL,
    RequestedExecutionDate DATE NULL,
    CreatedOnUtc        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedOnUtc        DATETIME2 NULL,
    CONSTRAINT FK_SoftwareRequests_Environments FOREIGN KEY (EnvironmentId)
        REFERENCES dbo.Environments(EnvironmentId),
    CONSTRAINT FK_SoftwareRequests_Machines FOREIGN KEY (MachineId)
        REFERENCES dbo.Machines(MachineId)
);
```

## Server Access Table

```sql
CREATE TABLE dbo.ServerAccessRequests
(
    ServerAccessRequestId BIGINT IDENTITY(1,1) PRIMARY KEY,
    SoftwareRequestId     BIGINT NOT NULL,
    MachineId             INT NOT NULL,
    RequestedForUser      NVARCHAR(150) NOT NULL,
    AccessStatus          NVARCHAR(50) NOT NULL,
    RequestedOnUtc        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CompletedOnUtc        DATETIME2 NULL,
    CONSTRAINT FK_ServerAccessRequests_SoftwareRequests FOREIGN KEY (SoftwareRequestId)
        REFERENCES dbo.SoftwareRequests(SoftwareRequestId),
    CONSTRAINT FK_ServerAccessRequests_Machines FOREIGN KEY (MachineId)
        REFERENCES dbo.Machines(MachineId)
);
```

## Approval And Execution Tables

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
    CONSTRAINT FK_DeploymentApprovals_SoftwareRequests FOREIGN KEY (SoftwareRequestId)
        REFERENCES dbo.SoftwareRequests(SoftwareRequestId)
);

CREATE TABLE dbo.DeploymentExecutions
(
    DeploymentExecutionId BIGINT IDENTITY(1,1) PRIMARY KEY,
    SoftwareRequestId     BIGINT NOT NULL,
    ExecutionStatus       NVARCHAR(50) NOT NULL,
    ExecutedBy            NVARCHAR(150) NULL,
    StartedOnUtc          DATETIME2 NULL,
    CompletedOnUtc        DATETIME2 NULL,
    Remarks               NVARCHAR(2000) NULL,
    CONSTRAINT FK_DeploymentExecutions_SoftwareRequests FOREIGN KEY (SoftwareRequestId)
        REFERENCES dbo.SoftwareRequests(SoftwareRequestId)
);
```

## Why Stored Procedures Were Useful

Stored procedures can help when:

- Dashboard queries join multiple tables.
- Pagination and filtering must be consistent.
- Reports require explicit SQL control.
- Complex approval or execution summaries are reused.
- Performance tuning needs a stable SQL unit.

## Dashboard Stored Procedure

```sql
CREATE OR ALTER PROCEDURE dbo.usp_SearchSoftwareRequests
    @EnvironmentId INT = NULL,
    @Status NVARCHAR(50) = NULL,
    @RequestedBy NVARCHAR(150) = NULL,
    @PageNumber INT = 1,
    @PageSize INT = 20
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        sr.SoftwareRequestId,
        sr.RequestNumber,
        sr.SoftwareName,
        e.EnvironmentName,
        m.MachineName,
        sr.RequestedBy,
        sr.CurrentStatus,
        sr.RequestedExecutionDate,
        sr.CreatedOnUtc
    FROM dbo.SoftwareRequests sr
    INNER JOIN dbo.Environments e
        ON sr.EnvironmentId = e.EnvironmentId
    LEFT JOIN dbo.Machines m
        ON sr.MachineId = m.MachineId
    WHERE (@EnvironmentId IS NULL OR sr.EnvironmentId = @EnvironmentId)
      AND (@Status IS NULL OR sr.CurrentStatus = @Status)
      AND (@RequestedBy IS NULL OR sr.RequestedBy = @RequestedBy)
    ORDER BY sr.CreatedOnUtc DESC
    OFFSET (@PageNumber - 1) * @PageSize ROWS
    FETCH NEXT @PageSize ROWS ONLY;
END;
```

## Approval Summary Stored Procedure

```sql
CREATE OR ALTER PROCEDURE dbo.usp_GetPendingApprovals
    @ApproverUserName NVARCHAR(150)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        da.DeploymentApprovalId,
        da.SoftwareRequestId,
        sr.RequestNumber,
        sr.SoftwareName,
        e.EnvironmentName,
        da.ApprovalLevel,
        da.RequestedOnUtc
    FROM dbo.DeploymentApprovals da
    INNER JOIN dbo.SoftwareRequests sr
        ON da.SoftwareRequestId = sr.SoftwareRequestId
    INNER JOIN dbo.Environments e
        ON sr.EnvironmentId = e.EnvironmentId
    WHERE da.ApproverUserName = @ApproverUserName
      AND da.ApprovalStatus = 'Pending'
    ORDER BY da.RequestedOnUtc;
END;
```

## Why Views Were Useful

Views can centralize repeated joins and provide a consistent read model.

```sql
CREATE OR ALTER VIEW dbo.vw_WebSMRequestSummary
AS
SELECT
    sr.SoftwareRequestId,
    sr.RequestNumber,
    sr.SoftwareName,
    sr.RequestedBy,
    e.EnvironmentName,
    e.EnvironmentType,
    m.MachineName,
    sr.CurrentStatus,
    sr.RequestedExecutionDate,
    sr.CreatedOnUtc
FROM dbo.SoftwareRequests sr
INNER JOIN dbo.Environments e
    ON sr.EnvironmentId = e.EnvironmentId
LEFT JOIN dbo.Machines m
    ON sr.MachineId = m.MachineId;
```

## EF Core LINQ Optimization

```csharp
var query = _dbContext.SoftwareRequests.AsNoTracking();

if (request.EnvironmentId.HasValue)
{
    query = query.Where(x => x.EnvironmentId == request.EnvironmentId);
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

## Indexes

```sql
CREATE INDEX IX_SoftwareRequests_Environment_Status_CreatedOn
ON dbo.SoftwareRequests (EnvironmentId, CurrentStatus, CreatedOnUtc DESC)
INCLUDE (RequestNumber, SoftwareName, MachineId, RequestedBy);

CREATE INDEX IX_DeploymentApprovals_Approver_Status
ON dbo.DeploymentApprovals (ApproverUserName, ApprovalStatus, RequestedOnUtc)
INCLUDE (SoftwareRequestId, ApprovalLevel);

CREATE INDEX IX_DeploymentExecutions_Request
ON dbo.DeploymentExecutions (SoftwareRequestId, StartedOnUtc DESC);
```

## Performance Investigation

If a WebSM dashboard is slow:

1. Check API elapsed time.
2. Identify whether LINQ, stored procedure, or view is used.
3. Check filters and pagination.
4. Review indexes.
5. Review joins and row counts.
6. Return only required columns.
7. Check Angular rendering and duplicate requests.

## Stored Procedure vs LINQ

| Use case | Suitable approach |
|---|---|
| Simple CRUD or filtered query | EF Core LINQ |
| Complex reusable dashboard/report | Stored procedure or view may help |
| Entity update | EF Core |
| Multi-table read summary | View or projection |

Avoid saying one approach is always better. Explain that the choice depends on complexity, maintainability, and performance.

## Common Mistakes

- Loading full request entities for dashboard lists.
- Missing pagination.
- Repeating the same complex joins in many places.
- Using stored procedures without parameters.
- Missing indexes on environment, status, and approver.
- Returning unnecessary columns.
- Filtering after materializing data.

## Interview Questions

### What SQL work did you do in WebSM?

I worked with SQL Server stored procedures, views, joins, and optimized LINQ queries using EF Core. The queries supported software requests, machine configuration, approval workflow, and status tracking.

### Why use views?

Views can centralize repeated joins and provide a consistent read model for request dashboards and summaries.

### How did you improve query performance?

I optimized LINQ queries, projected only required fields, used `AsNoTracking` for reads, applied pagination, reviewed stored procedures/views, and used indexes on common filter columns.

### When would you use a stored procedure instead of LINQ?

For complex reusable SQL operations or reports where explicit SQL control is useful. For simple application queries and updates, EF Core LINQ is suitable.

## Scenario Questions

### Stored Procedure Is Slow

Review execution plan, filters, joins, parameters, indexes, returned columns, and data volume.

### View Returns Duplicate Rows

Check join cardinality. A one-to-many join may multiply rows. Use correct join conditions or aggregate based on the required result.

### LINQ Loads Too Much Data

Use projection, pagination, `AsNoTracking`, and avoid unnecessary navigation loading.

## Final Interview Script

> In WebSM, database work involved EF Core LINQ, SQL Server stored procedures, and views. The data model included software requests, environments, machines, approvals, execution records, server access, and status history. I optimized data retrieval by filtering before materialization, using projection, pagination, indexes, and reviewing stored procedures and views used by dashboards and workflow screens.

## Chapter Summary

WebSM database topics differ from Service Desk because they focus on software requests, machines, environments, approvals, execution, stored procedures, and views.
