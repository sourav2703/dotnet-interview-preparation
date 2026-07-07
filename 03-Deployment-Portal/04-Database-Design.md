# 04 - Database Design

## Introduction

The database must preserve current deployment state and the history that explains how that state was reached. A realistic SQL Server design separates requests, environments, approvals, and status history while enforcing referential and concurrency rules.

## Why This Topic Exists

Database design is central to interview discussions because deployment workflows require transactional updates, searchable dashboards, ordered approvals, and reliable audit records.

## Conceptual Model

```mermaid
erDiagram
    RELEASE ||--o{ DEPLOYMENT_REQUEST : contains
    ENVIRONMENT ||--o{ DEPLOYMENT_REQUEST : targets
    DEPLOYMENT_REQUEST ||--o{ APPROVAL_STEP : requires
    DEPLOYMENT_REQUEST ||--o{ STATUS_HISTORY : records
    DEPLOYMENT_REQUEST ||--o{ DEPLOYMENT_NOTE : has

    RELEASE {
      int ReleaseId PK
      string Name
      string Version
    }
    ENVIRONMENT {
      int EnvironmentId PK
      string Name
      bool IsActive
    }
    DEPLOYMENT_REQUEST {
      int DeploymentRequestId PK
      string RequestNumber UK
      int ReleaseId FK
      int EnvironmentId FK
      string Status
      rowversion RowVersion
    }
    APPROVAL_STEP {
      int ApprovalStepId PK
      int DeploymentRequestId FK
      int Level
      string Status
      string AssignedTo
    }
    STATUS_HISTORY {
      bigint StatusHistoryId PK
      int DeploymentRequestId FK
      string FromStatus
      string ToStatus
    }
```

## Table Definitions

```sql
CREATE TABLE dbo.Release (
    ReleaseId       int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    Name            nvarchar(150) NOT NULL,
    Version         nvarchar(50) NOT NULL,
    Description     nvarchar(1000) NULL,
    CreatedBy       nvarchar(100) NOT NULL,
    CreatedUtc      datetime2(3) NOT NULL,
    CONSTRAINT UQ_Release_Name_Version UNIQUE (Name, Version)
);

CREATE TABLE dbo.Environment (
    EnvironmentId   int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    Name            nvarchar(100) NOT NULL,
    Code            varchar(30) NOT NULL,
    DisplayOrder    int NOT NULL,
    IsActive        bit NOT NULL CONSTRAINT DF_Environment_IsActive DEFAULT (1),
    CONSTRAINT UQ_Environment_Code UNIQUE (Code)
);

CREATE TABLE dbo.DeploymentRequest (
    DeploymentRequestId int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    RequestNumber       varchar(30) NOT NULL,
    ReleaseId           int NOT NULL,
    EnvironmentId       int NOT NULL,
    Status              varchar(30) NOT NULL,
    PlannedStartUtc     datetime2(3) NOT NULL,
    ImplementationPlan nvarchar(4000) NOT NULL,
    RollbackPlan       nvarchar(4000) NOT NULL,
    RequestedBy        nvarchar(100) NOT NULL,
    CreatedUtc         datetime2(3) NOT NULL,
    UpdatedBy          nvarchar(100) NOT NULL,
    UpdatedUtc         datetime2(3) NOT NULL,
    RowVersion         rowversion NOT NULL,
    CONSTRAINT UQ_DeploymentRequest_Number UNIQUE (RequestNumber),
    CONSTRAINT FK_DeploymentRequest_Release
        FOREIGN KEY (ReleaseId) REFERENCES dbo.Release(ReleaseId),
    CONSTRAINT FK_DeploymentRequest_Environment
        FOREIGN KEY (EnvironmentId) REFERENCES dbo.Environment(EnvironmentId),
    CONSTRAINT CK_DeploymentRequest_Status CHECK
        (Status IN ('Draft','PendingApproval','Rejected','Approved',
                    'ReadyForDeployment','InProgress','Completed','Failed','Cancelled'))
);
```

```sql
CREATE TABLE dbo.ApprovalStep (
    ApprovalStepId       bigint IDENTITY(1,1) NOT NULL PRIMARY KEY,
    DeploymentRequestId int NOT NULL,
    ApprovalCycle       int NOT NULL,
    ApprovalLevel       int NOT NULL,
    AssignedTo          nvarchar(100) NOT NULL,
    Status              varchar(20) NOT NULL,
    DecisionBy          nvarchar(100) NULL,
    DecisionUtc         datetime2(3) NULL,
    Comments            nvarchar(1000) NULL,
    RowVersion          rowversion NOT NULL,
    CONSTRAINT FK_ApprovalStep_Request FOREIGN KEY (DeploymentRequestId)
        REFERENCES dbo.DeploymentRequest(DeploymentRequestId),
    CONSTRAINT UQ_ApprovalStep_Cycle_Level
        UNIQUE (DeploymentRequestId, ApprovalCycle, ApprovalLevel),
    CONSTRAINT CK_ApprovalStep_Status CHECK
        (Status IN ('NotStarted','Pending','Approved','Rejected','Cancelled'))
);

CREATE TABLE dbo.StatusHistory (
    StatusHistoryId     bigint IDENTITY(1,1) NOT NULL PRIMARY KEY,
    DeploymentRequestId int NOT NULL,
    FromStatus          varchar(30) NULL,
    ToStatus            varchar(30) NOT NULL,
    ChangedBy           nvarchar(100) NOT NULL,
    ChangedUtc          datetime2(3) NOT NULL,
    Comments            nvarchar(1000) NULL,
    CONSTRAINT FK_StatusHistory_Request FOREIGN KEY (DeploymentRequestId)
        REFERENCES dbo.DeploymentRequest(DeploymentRequestId)
);
```

## Normalization

The model is primarily third normal form:

- Release data is not repeated on every approval row.
- environment names are stored once and referenced by key.
- approval steps are repeating child records, not `Approver1`, `Approver2`, and `Approver3` columns.
- status history is append-oriented and separate from current status.

Current `Status` remains on `DeploymentRequest` for efficient operational queries, while `StatusHistory` provides the audit sequence. This is deliberate, controlled duplication with different purposes.

## Index Strategy

```sql
CREATE INDEX IX_DeploymentRequest_Status_PlannedStartUtc
ON dbo.DeploymentRequest (Status, PlannedStartUtc DESC)
INCLUDE (RequestNumber, ReleaseId, EnvironmentId, RequestedBy);

CREATE INDEX IX_DeploymentRequest_Environment_Status
ON dbo.DeploymentRequest (EnvironmentId, Status)
INCLUDE (RequestNumber, PlannedStartUtc, UpdatedUtc);

CREATE INDEX IX_DeploymentRequest_RequestedBy_CreatedUtc
ON dbo.DeploymentRequest (RequestedBy, CreatedUtc DESC)
INCLUDE (RequestNumber, Status, EnvironmentId);

CREATE INDEX IX_ApprovalStep_AssignedTo_Status
ON dbo.ApprovalStep (AssignedTo, Status)
INCLUDE (DeploymentRequestId, ApprovalCycle, ApprovalLevel);

CREATE INDEX IX_StatusHistory_Request_ChangedUtc
ON dbo.StatusHistory (DeploymentRequestId, ChangedUtc DESC);
```

Indexes must follow measured query patterns. Every index consumes storage and makes inserts and updates more expensive.

## EF Core Mapping

```csharp
public sealed class DeploymentRequestConfiguration
    : IEntityTypeConfiguration<DeploymentRequest>
{
    public void Configure(EntityTypeBuilder<DeploymentRequest> builder)
    {
        builder.ToTable("DeploymentRequest");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.RequestNumber).HasMaxLength(30).IsRequired();
        builder.HasIndex(x => x.RequestNumber).IsUnique();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(30);
        builder.Property(x => x.RowVersion).IsRowVersion();

        builder.HasMany(x => x.ApprovalSteps)
            .WithOne()
            .HasForeignKey(x => x.DeploymentRequestId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
```

## Query Projection And Pagination

```csharp
var query = _db.DeploymentRequests
    .AsNoTracking()
    .Where(x => filter.Status == null || x.Status == filter.Status)
    .Where(x => filter.EnvironmentId == null ||
                x.EnvironmentId == filter.EnvironmentId);

var total = await query.CountAsync(ct);

var items = await query
    .OrderByDescending(x => x.CreatedUtc)
    .Select(x => new DeploymentRequestSummaryDto(
        x.Id,
        x.RequestNumber,
        x.Release.Name,
        x.Environment.Name,
        x.Status,
        x.PlannedStartUtc))
    .Skip((filter.Page - 1) * filter.PageSize)
    .Take(filter.PageSize)
    .ToListAsync(ct);
```

Always apply deterministic ordering before `Skip` and `Take`.

## Stored Procedure Example

EF Core is the resume-backed data-access technology. A stored procedure can still be a valid reporting option when measurement justifies it; do not claim this exact procedure was used.

```sql
CREATE OR ALTER PROCEDURE dbo.GetDeploymentStatusSummary
    @FromUtc datetime2(3),
    @ToUtc   datetime2(3)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT e.Name AS EnvironmentName,
           dr.Status,
           COUNT_BIG(*) AS RequestCount
    FROM dbo.DeploymentRequest AS dr
    INNER JOIN dbo.Environment AS e
        ON e.EnvironmentId = dr.EnvironmentId
    WHERE dr.CreatedUtc >= @FromUtc
      AND dr.CreatedUtc < @ToUtc
    GROUP BY e.Name, dr.Status
    ORDER BY e.Name, dr.Status;
END;
```

## Approval Transaction Example

```sql
SET XACT_ABORT ON;
BEGIN TRANSACTION;

UPDATE dbo.ApprovalStep
SET Status = 'Approved', DecisionBy = @Actor, DecisionUtc = SYSUTCDATETIME()
WHERE ApprovalStepId = @ApprovalStepId
  AND Status = 'Pending';

IF @@ROWCOUNT <> 1
    THROW 50001, 'Approval step is no longer pending.', 1;

-- The application determines and applies the next valid workflow action.

COMMIT TRANSACTION;
```

In an EF Core application, domain behavior and `SaveChanges` would usually coordinate this work; the SQL illustrates the atomicity requirement.

## Data Retention And Audit

- Retain approval and status records according to enterprise policy.
- avoid hard-deleting completed deployment history.
- restrict who can read sensitive implementation or rollback details.
- archive only through an approved, recoverable process.
- ensure audit timestamps are generated consistently in UTC.

## Common Mistakes

- A comma-separated list of approvers in one column.
- no unique request number.
- no index for approval queues.
- using `nvarchar(max)` for every field.
- storing local time without timezone context.
- deleting history when a request is revised.
- indexing every column without workload evidence.

## Interview Questions

### Why keep both current status and status history?

Current status supports fast operational queries. History explains who changed the request, when, and how it reached that state.

### Why use `rowversion`?

It lets EF Core detect that another transaction changed the row since it was read, preventing silent lost updates in approval and execution workflows.

### How would you optimize a slow approval queue?

Capture the generated SQL and execution plan, verify filtering and pagination, project only needed columns, and consider an index beginning with `AssignedTo` and `Status` if those are selective query predicates.

### Why not store each approval level as a separate column?

That design is rigid, duplicates structure, and becomes difficult when approval levels change. Child rows support ordered and variable approval chains.

## Scenario Question

**The dashboard count and list disagree. How do you investigate?**

Compare filters, time boundaries, status definitions, and transaction timing. Inspect the generated SQL for both queries and verify whether cached summary data is stale. Use one shared filter model to reduce semantic drift.

## Chapter Summary

A sound Deployment Portal database separates master data, workflow aggregates, approval steps, and immutable history. Constraints protect integrity, indexes support measured access paths, and `rowversion` plus transactions protect concurrent workflow changes.
