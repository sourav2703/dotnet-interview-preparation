# 04 - Database Design

## Introduction

Database design is one of the most important parts of the Service Desk Portal because the application depends on accurate ticket tracking, user ownership, role-based access, approval history, SLA monitoring, dashboard filtering, and auditability.

The resume mentions SQL Server, Entity Framework Core, LINQ, Stored Procedures, Views, Joins, Query Optimization, Indexing, Clean Architecture, Repository Pattern, Memory Cache, and performance improvement. This chapter explains a realistic SQL Server design for the Service Desk Portal using those technologies and practices.

> Resume boundary: The resume does not provide exact table names or physical schema. The schema in this chapter is a realistic enterprise design inferred from the project description: incident management, service requests, problem management, change requests, SLA tracking, approval workflows, ticket assignment, JWT, RBAC, and refresh tokens.

## Why Database Design Exists

The Service Desk Portal cannot work reliably without a strong database design. Every important business question depends on the database:

- Who raised the ticket?
- What category and priority does it have?
- What is the current status?
- Who owns the ticket?
- Is approval required?
- Who approved or rejected it?
- Is the SLA breached?
- What comments were added?
- What actions happened and when?
- Which tickets should this user be allowed to see?

The database exists not only to store records, but to enforce consistency, support performance, and provide traceability.

## Business Problem

The Service Desk Portal handles enterprise IT support workflows. That means the database must support:

| Business need | Database design response |
|---|---|
| Employees create tickets | `Tickets` table with requester reference |
| Support teams assign work | `TicketAssignments` table |
| Service requests need approval | `ApprovalRequests` table |
| Managers monitor SLA | SLA fields and `SlaPolicies` table |
| Users add comments | `TicketComments` table |
| Security uses roles | `Users`, `Roles`, `UserRoles` tables |
| JWT refresh flow | `RefreshTokens` table |
| Status and priority must be consistent | Master tables |
| Production support needs traceability | `TicketAuditLogs` table |
| Dashboard must be fast | Indexes and optimized queries |

## Design Goals

The database design should satisfy these goals:

- Normalize repeated values into master tables.
- Preserve history for assignments, approvals, comments, and status changes.
- Support fast dashboard queries.
- Support role-based and ownership-based filtering.
- Avoid duplicate and inconsistent text values.
- Support audit and production investigation.
- Work well with EF Core and LINQ.
- Support stored procedures or views where useful for reporting.

## High-Level Data Model

```text
+----------------+       +-------------------+       +----------------+
|     Users      |       |      Tickets      |       | TicketStatuses |
+----------------+       +-------------------+       +----------------+
| UserId         |<----+ | TicketId          | +---->| StatusId       |
| EmployeeCode   |     | | RequesterUserId   | |     | StatusName     |
| FullName       |     | | StatusId          |-+     | IsTerminal     |
| Email          |     | | PriorityId        |       +----------------+
+----------------+     | | CategoryId        |
                       | | DueOnUtc          |       +----------------+
+----------------+     | +-------------------+ +---->| Priorities     |
| Roles          |     |          |            |     +----------------+
+----------------+     |          |            |     | PriorityId     |
| RoleId         |     |          v            |     | PriorityName   |
| RoleName       |     | +-------------------+ |     +----------------+
+----------------+     | | TicketComments    | |
        ^              | +-------------------+ |
        |              |                       |
+----------------+     | +-------------------+ |
| UserRoles      |-----+ | ApprovalRequests  | |
+----------------+       +-------------------+ |
                         | TicketAssignments | |
                         +-------------------+ |
                                               |
+----------------+       +-------------------+ |
| Categories     |<------+ SlaPolicies       | |
+----------------+       +-------------------+ |
```

## ER Diagram

```mermaid
erDiagram
    Users ||--o{ Tickets : raises
    Users ||--o{ TicketComments : writes
    Users ||--o{ TicketAssignments : assigned_to
    Users ||--o{ ApprovalRequests : approves
    Users ||--o{ UserRoles : has
    Roles ||--o{ UserRoles : contains
    TicketCategories ||--o{ Tickets : classifies
    TicketPriorities ||--o{ Tickets : prioritizes
    TicketStatuses ||--o{ Tickets : tracks
    SupportGroups ||--o{ Tickets : owns
    SlaPolicies ||--o{ Tickets : governs
    Tickets ||--o{ TicketComments : contains
    Tickets ||--o{ TicketAssignments : records
    Tickets ||--o{ ApprovalRequests : requires
    Tickets ||--o{ TicketAuditLogs : audits
```

## Table Categories

| Category | Tables |
|---|---|
| Security | `Users`, `Roles`, `UserRoles`, `RefreshTokens` |
| Master data | `TicketCategories`, `TicketPriorities`, `TicketStatuses`, `SupportGroups`, `SlaPolicies` |
| Transactional | `Tickets`, `TicketComments`, `TicketAssignments`, `ApprovalRequests` |
| Audit | `TicketAuditLogs` |

## Security Tables

### Users

The `Users` table represents employees, support agents, approvers, managers, and admins.

```sql
CREATE TABLE dbo.Users
(
    UserId              INT IDENTITY(1,1) NOT NULL,
    EmployeeCode        NVARCHAR(50) NOT NULL,
    FullName            NVARCHAR(150) NOT NULL,
    Email               NVARCHAR(200) NOT NULL,
    Department          NVARCHAR(100) NULL,
    IsActive            BIT NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT 1,
    CreatedOnUtc        DATETIME2 NOT NULL CONSTRAINT DF_Users_CreatedOnUtc DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Users PRIMARY KEY (UserId),
    CONSTRAINT UQ_Users_EmployeeCode UNIQUE (EmployeeCode),
    CONSTRAINT UQ_Users_Email UNIQUE (Email)
);
```

### Roles

```sql
CREATE TABLE dbo.Roles
(
    RoleId              INT IDENTITY(1,1) NOT NULL,
    RoleName            NVARCHAR(50) NOT NULL,
    Description         NVARCHAR(250) NULL,
    IsActive            BIT NOT NULL CONSTRAINT DF_Roles_IsActive DEFAULT 1,

    CONSTRAINT PK_Roles PRIMARY KEY (RoleId),
    CONSTRAINT UQ_Roles_RoleName UNIQUE (RoleName)
);
```

### UserRoles

One user can have multiple roles. For example, a support lead may also be an approver.

```sql
CREATE TABLE dbo.UserRoles
(
    UserId              INT NOT NULL,
    RoleId              INT NOT NULL,
    AssignedOnUtc       DATETIME2 NOT NULL CONSTRAINT DF_UserRoles_AssignedOnUtc DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_UserRoles PRIMARY KEY (UserId, RoleId),
    CONSTRAINT FK_UserRoles_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
    CONSTRAINT FK_UserRoles_Roles FOREIGN KEY (RoleId) REFERENCES dbo.Roles(RoleId)
);
```

### RefreshTokens

The resume mentions JWT and refresh tokens. Refresh tokens should be stored securely, typically as a hash rather than plain text.

```sql
CREATE TABLE dbo.RefreshTokens
(
    RefreshTokenId      BIGINT IDENTITY(1,1) NOT NULL,
    UserId              INT NOT NULL,
    TokenHash           NVARCHAR(512) NOT NULL,
    ExpiresOnUtc        DATETIME2 NOT NULL,
    RevokedOnUtc        DATETIME2 NULL,
    CreatedOnUtc        DATETIME2 NOT NULL CONSTRAINT DF_RefreshTokens_CreatedOnUtc DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_RefreshTokens PRIMARY KEY (RefreshTokenId),
    CONSTRAINT FK_RefreshTokens_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId)
);
```

## Master Data Tables

Master data keeps repeated values consistent across the application.

### TicketCategories

```sql
CREATE TABLE dbo.TicketCategories
(
    CategoryId          INT IDENTITY(1,1) NOT NULL,
    CategoryName        NVARCHAR(100) NOT NULL,
    IsActive            BIT NOT NULL CONSTRAINT DF_TicketCategories_IsActive DEFAULT 1,
    CreatedOnUtc        DATETIME2 NOT NULL CONSTRAINT DF_TicketCategories_CreatedOnUtc DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_TicketCategories PRIMARY KEY (CategoryId),
    CONSTRAINT UQ_TicketCategories_CategoryName UNIQUE (CategoryName)
);
```

### TicketPriorities

```sql
CREATE TABLE dbo.TicketPriorities
(
    PriorityId          INT IDENTITY(1,1) NOT NULL,
    PriorityName        NVARCHAR(50) NOT NULL,
    SortOrder           INT NOT NULL,
    IsActive            BIT NOT NULL CONSTRAINT DF_TicketPriorities_IsActive DEFAULT 1,

    CONSTRAINT PK_TicketPriorities PRIMARY KEY (PriorityId),
    CONSTRAINT UQ_TicketPriorities_PriorityName UNIQUE (PriorityName)
);
```

### TicketStatuses

```sql
CREATE TABLE dbo.TicketStatuses
(
    StatusId            INT IDENTITY(1,1) NOT NULL,
    StatusName          NVARCHAR(50) NOT NULL,
    IsTerminal          BIT NOT NULL CONSTRAINT DF_TicketStatuses_IsTerminal DEFAULT 0,
    SortOrder           INT NOT NULL,

    CONSTRAINT PK_TicketStatuses PRIMARY KEY (StatusId),
    CONSTRAINT UQ_TicketStatuses_StatusName UNIQUE (StatusName)
);
```

### SupportGroups

```sql
CREATE TABLE dbo.SupportGroups
(
    SupportGroupId      INT IDENTITY(1,1) NOT NULL,
    GroupName           NVARCHAR(150) NOT NULL,
    IsActive            BIT NOT NULL CONSTRAINT DF_SupportGroups_IsActive DEFAULT 1,

    CONSTRAINT PK_SupportGroups PRIMARY KEY (SupportGroupId),
    CONSTRAINT UQ_SupportGroups_GroupName UNIQUE (GroupName)
);
```

### SlaPolicies

```sql
CREATE TABLE dbo.SlaPolicies
(
    SlaPolicyId         INT IDENTITY(1,1) NOT NULL,
    PriorityId          INT NOT NULL,
    ResponseHours       INT NOT NULL,
    ResolutionHours     INT NOT NULL,
    IsActive            BIT NOT NULL CONSTRAINT DF_SlaPolicies_IsActive DEFAULT 1,

    CONSTRAINT PK_SlaPolicies PRIMARY KEY (SlaPolicyId),
    CONSTRAINT FK_SlaPolicies_TicketPriorities FOREIGN KEY (PriorityId)
        REFERENCES dbo.TicketPriorities(PriorityId),
    CONSTRAINT CK_SlaPolicies_ResponseHours CHECK (ResponseHours > 0),
    CONSTRAINT CK_SlaPolicies_ResolutionHours CHECK (ResolutionHours > 0)
);
```

## Transaction Tables

### Tickets

The `Tickets` table is the core transaction table.

```sql
CREATE TABLE dbo.Tickets
(
    TicketId            BIGINT IDENTITY(1,1) NOT NULL,
    TicketNumber        NVARCHAR(30) NOT NULL,
    Title               NVARCHAR(200) NOT NULL,
    Description         NVARCHAR(MAX) NOT NULL,
    RequestType         NVARCHAR(30) NOT NULL,
    CategoryId          INT NOT NULL,
    PriorityId          INT NOT NULL,
    StatusId            INT NOT NULL,
    RequesterUserId     INT NOT NULL,
    CurrentOwnerUserId  INT NULL,
    SupportGroupId      INT NULL,
    SlaPolicyId         INT NULL,
    CreatedOnUtc        DATETIME2 NOT NULL CONSTRAINT DF_Tickets_CreatedOnUtc DEFAULT SYSUTCDATETIME(),
    UpdatedOnUtc        DATETIME2 NULL,
    DueOnUtc            DATETIME2 NULL,
    ResolvedOnUtc       DATETIME2 NULL,
    ClosedOnUtc         DATETIME2 NULL,
    RowVersion          ROWVERSION NOT NULL,

    CONSTRAINT PK_Tickets PRIMARY KEY (TicketId),
    CONSTRAINT UQ_Tickets_TicketNumber UNIQUE (TicketNumber),
    CONSTRAINT FK_Tickets_Category FOREIGN KEY (CategoryId) REFERENCES dbo.TicketCategories(CategoryId),
    CONSTRAINT FK_Tickets_Priority FOREIGN KEY (PriorityId) REFERENCES dbo.TicketPriorities(PriorityId),
    CONSTRAINT FK_Tickets_Status FOREIGN KEY (StatusId) REFERENCES dbo.TicketStatuses(StatusId),
    CONSTRAINT FK_Tickets_Requester FOREIGN KEY (RequesterUserId) REFERENCES dbo.Users(UserId),
    CONSTRAINT FK_Tickets_CurrentOwner FOREIGN KEY (CurrentOwnerUserId) REFERENCES dbo.Users(UserId),
    CONSTRAINT FK_Tickets_SupportGroup FOREIGN KEY (SupportGroupId) REFERENCES dbo.SupportGroups(SupportGroupId),
    CONSTRAINT FK_Tickets_SlaPolicy FOREIGN KEY (SlaPolicyId) REFERENCES dbo.SlaPolicies(SlaPolicyId),
    CONSTRAINT CK_Tickets_RequestType CHECK (RequestType IN ('Incident', 'ServiceRequest', 'Problem', 'ChangeRequest'))
);
```

### Why `RowVersion` Exists

`RowVersion` supports optimistic concurrency. If two agents try to update the same ticket at the same time, the application can detect that the record changed after it was loaded.

### TicketComments

```sql
CREATE TABLE dbo.TicketComments
(
    CommentId           BIGINT IDENTITY(1,1) NOT NULL,
    TicketId            BIGINT NOT NULL,
    CommentText         NVARCHAR(MAX) NOT NULL,
    CreatedByUserId     INT NOT NULL,
    CreatedOnUtc        DATETIME2 NOT NULL CONSTRAINT DF_TicketComments_CreatedOnUtc DEFAULT SYSUTCDATETIME(),
    IsInternal          BIT NOT NULL CONSTRAINT DF_TicketComments_IsInternal DEFAULT 0,

    CONSTRAINT PK_TicketComments PRIMARY KEY (CommentId),
    CONSTRAINT FK_TicketComments_Tickets FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(TicketId),
    CONSTRAINT FK_TicketComments_Users FOREIGN KEY (CreatedByUserId) REFERENCES dbo.Users(UserId)
);
```

### TicketAssignments

This table keeps assignment history instead of overwriting only the current owner.

```sql
CREATE TABLE dbo.TicketAssignments
(
    AssignmentId        BIGINT IDENTITY(1,1) NOT NULL,
    TicketId            BIGINT NOT NULL,
    SupportGroupId      INT NOT NULL,
    AssignedToUserId    INT NULL,
    AssignedByUserId    INT NOT NULL,
    AssignedOnUtc       DATETIME2 NOT NULL CONSTRAINT DF_TicketAssignments_AssignedOnUtc DEFAULT SYSUTCDATETIME(),
    IsCurrent           BIT NOT NULL CONSTRAINT DF_TicketAssignments_IsCurrent DEFAULT 1,
    Remarks             NVARCHAR(1000) NULL,

    CONSTRAINT PK_TicketAssignments PRIMARY KEY (AssignmentId),
    CONSTRAINT FK_TicketAssignments_Tickets FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(TicketId),
    CONSTRAINT FK_TicketAssignments_SupportGroups FOREIGN KEY (SupportGroupId) REFERENCES dbo.SupportGroups(SupportGroupId),
    CONSTRAINT FK_TicketAssignments_AssignedTo FOREIGN KEY (AssignedToUserId) REFERENCES dbo.Users(UserId),
    CONSTRAINT FK_TicketAssignments_AssignedBy FOREIGN KEY (AssignedByUserId) REFERENCES dbo.Users(UserId)
);
```

### ApprovalRequests

```sql
CREATE TABLE dbo.ApprovalRequests
(
    ApprovalRequestId   BIGINT IDENTITY(1,1) NOT NULL,
    TicketId            BIGINT NOT NULL,
    ApproverUserId      INT NOT NULL,
    ApprovalStatus      NVARCHAR(30) NOT NULL,
    RequestedOnUtc      DATETIME2 NOT NULL CONSTRAINT DF_ApprovalRequests_RequestedOnUtc DEFAULT SYSUTCDATETIME(),
    ActionedOnUtc       DATETIME2 NULL,
    Remarks             NVARCHAR(1000) NULL,

    CONSTRAINT PK_ApprovalRequests PRIMARY KEY (ApprovalRequestId),
    CONSTRAINT FK_ApprovalRequests_Tickets FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(TicketId),
    CONSTRAINT FK_ApprovalRequests_Users FOREIGN KEY (ApproverUserId) REFERENCES dbo.Users(UserId),
    CONSTRAINT CK_ApprovalRequests_Status CHECK (ApprovalStatus IN ('Pending', 'Approved', 'Rejected'))
);
```

## Audit Table

### TicketAuditLogs

Audit logs help support production investigations and workflow traceability.

```sql
CREATE TABLE dbo.TicketAuditLogs
(
    AuditLogId          BIGINT IDENTITY(1,1) NOT NULL,
    TicketId            BIGINT NOT NULL,
    ActionName          NVARCHAR(100) NOT NULL,
    OldValue            NVARCHAR(500) NULL,
    NewValue            NVARCHAR(500) NULL,
    Remarks             NVARCHAR(1000) NULL,
    PerformedByUserId   INT NOT NULL,
    PerformedOnUtc      DATETIME2 NOT NULL CONSTRAINT DF_TicketAuditLogs_PerformedOnUtc DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_TicketAuditLogs PRIMARY KEY (AuditLogId),
    CONSTRAINT FK_TicketAuditLogs_Tickets FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(TicketId),
    CONSTRAINT FK_TicketAuditLogs_Users FOREIGN KEY (PerformedByUserId) REFERENCES dbo.Users(UserId)
);
```

## Normalization

Normalization means organizing data to reduce duplication and improve consistency.

### First Normal Form

Each column stores a single value. For example, a ticket has one `PriorityId`, not a comma-separated priority list.

### Second Normal Form

Non-key columns depend on the whole key. For example, in `UserRoles`, the assignment date belongs to the combination of `UserId` and `RoleId`.

### Third Normal Form

Non-key columns should not depend on other non-key columns. For example, `PriorityName` is not stored in `Tickets`; only `PriorityId` is stored. The name comes from `TicketPriorities`.

### Normalization Example

Bad design:

```sql
CREATE TABLE dbo.Tickets_Bad
(
    TicketId BIGINT,
    Title NVARCHAR(200),
    PriorityName NVARCHAR(50),
    StatusName NVARCHAR(50),
    CategoryName NVARCHAR(100)
);
```

Problems:

- Duplicate text values.
- Inconsistent spelling.
- Difficult reporting.
- Hard to change priority name globally.

Better design:

```sql
CREATE TABLE dbo.Tickets
(
    TicketId BIGINT,
    Title NVARCHAR(200),
    PriorityId INT,
    StatusId INT,
    CategoryId INT
);
```

## Index Design

Indexes are critical for the ticket dashboard and SLA monitoring. The resume mentions query optimization and indexing, so this is a strong interview topic.

### Dashboard Index

```sql
CREATE INDEX IX_Tickets_Status_Priority_CreatedOn
ON dbo.Tickets (StatusId, PriorityId, CreatedOnUtc DESC)
INCLUDE (TicketNumber, Title, RequesterUserId, CurrentOwnerUserId, SupportGroupId, DueOnUtc);
```

### My Tickets Index

```sql
CREATE INDEX IX_Tickets_Requester_CreatedOn
ON dbo.Tickets (RequesterUserId, CreatedOnUtc DESC)
INCLUDE (TicketNumber, Title, StatusId, PriorityId, DueOnUtc);
```

### Team Queue Index

```sql
CREATE INDEX IX_Tickets_SupportGroup_Status_DueOn
ON dbo.Tickets (SupportGroupId, StatusId, DueOnUtc)
INCLUDE (TicketNumber, Title, PriorityId, CurrentOwnerUserId);
```

### Comments Index

```sql
CREATE INDEX IX_TicketComments_Ticket_CreatedOn
ON dbo.TicketComments (TicketId, CreatedOnUtc DESC);
```

### Audit Index

```sql
CREATE INDEX IX_TicketAuditLogs_Ticket_PerformedOn
ON dbo.TicketAuditLogs (TicketId, PerformedOnUtc DESC);
```

### Refresh Token Index

```sql
CREATE INDEX IX_RefreshTokens_User_Expires
ON dbo.RefreshTokens (UserId, ExpiresOnUtc)
INCLUDE (RevokedOnUtc);
```

## Why These Indexes Matter

| Query pattern | Helpful index |
|---|---|
| Dashboard by status and priority | `IX_Tickets_Status_Priority_CreatedOn` |
| Employee's own tickets | `IX_Tickets_Requester_CreatedOn` |
| Support team queue | `IX_Tickets_SupportGroup_Status_DueOn` |
| Ticket comments screen | `IX_TicketComments_Ticket_CreatedOn` |
| Ticket audit timeline | `IX_TicketAuditLogs_Ticket_PerformedOn` |
| Token refresh validation | `IX_RefreshTokens_User_Expires` |

## Views

Views can simplify dashboard and reporting queries. They are useful when the same joins are repeated in multiple places.

```sql
CREATE OR ALTER VIEW dbo.vw_TicketDashboard
AS
SELECT
    t.TicketId,
    t.TicketNumber,
    t.Title,
    t.RequestType,
    c.CategoryName,
    p.PriorityName,
    s.StatusName,
    s.IsTerminal,
    requester.FullName AS RequesterName,
    owner.FullName AS CurrentOwnerName,
    sg.GroupName AS SupportGroupName,
    t.CreatedOnUtc,
    t.DueOnUtc,
    CASE
        WHEN t.DueOnUtc < SYSUTCDATETIME() AND s.IsTerminal = 0 THEN CAST(1 AS BIT)
        ELSE CAST(0 AS BIT)
    END AS IsSlaBreached
FROM dbo.Tickets t
INNER JOIN dbo.TicketCategories c ON t.CategoryId = c.CategoryId
INNER JOIN dbo.TicketPriorities p ON t.PriorityId = p.PriorityId
INNER JOIN dbo.TicketStatuses s ON t.StatusId = s.StatusId
INNER JOIN dbo.Users requester ON t.RequesterUserId = requester.UserId
LEFT JOIN dbo.Users owner ON t.CurrentOwnerUserId = owner.UserId
LEFT JOIN dbo.SupportGroups sg ON t.SupportGroupId = sg.SupportGroupId;
```

## Stored Procedures

EF Core and LINQ are suitable for most application queries. Stored procedures are useful for reports, complex summaries, and operations that benefit from explicit SQL control.

### SLA Dashboard Stored Procedure

```sql
CREATE OR ALTER PROCEDURE dbo.usp_GetSlaDashboardSummary
    @SupportGroupId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        COUNT(1) AS TotalOpenTickets,
        SUM(CASE
                WHEN t.DueOnUtc < SYSUTCDATETIME()
                 AND s.IsTerminal = 0 THEN 1 ELSE 0
            END) AS BreachedTickets,
        SUM(CASE
                WHEN t.DueOnUtc >= SYSUTCDATETIME()
                 AND t.DueOnUtc <= DATEADD(HOUR, 4, SYSUTCDATETIME())
                 AND s.IsTerminal = 0 THEN 1 ELSE 0
            END) AS NearBreachTickets,
        SUM(CASE
                WHEN p.PriorityName = 'High'
                 AND s.IsTerminal = 0 THEN 1 ELSE 0
            END) AS HighPriorityOpenTickets
    FROM dbo.Tickets t
    INNER JOIN dbo.TicketStatuses s ON t.StatusId = s.StatusId
    INNER JOIN dbo.TicketPriorities p ON t.PriorityId = p.PriorityId
    WHERE s.IsTerminal = 0
      AND (@SupportGroupId IS NULL OR t.SupportGroupId = @SupportGroupId);
END;
```

### Ticket Search Stored Procedure

```sql
CREATE OR ALTER PROCEDURE dbo.usp_SearchTickets
    @UserId INT,
    @IsSupportRole BIT,
    @StatusId INT = NULL,
    @PriorityId INT = NULL,
    @PageNumber INT = 1,
    @PageSize INT = 20
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        t.TicketId,
        t.TicketNumber,
        t.Title,
        c.CategoryName,
        p.PriorityName,
        s.StatusName,
        t.CreatedOnUtc,
        t.DueOnUtc
    FROM dbo.Tickets t
    INNER JOIN dbo.TicketCategories c ON t.CategoryId = c.CategoryId
    INNER JOIN dbo.TicketPriorities p ON t.PriorityId = p.PriorityId
    INNER JOIN dbo.TicketStatuses s ON t.StatusId = s.StatusId
    WHERE (@IsSupportRole = 1 OR t.RequesterUserId = @UserId)
      AND (@StatusId IS NULL OR t.StatusId = @StatusId)
      AND (@PriorityId IS NULL OR t.PriorityId = @PriorityId)
    ORDER BY t.CreatedOnUtc DESC
    OFFSET (@PageNumber - 1) * @PageSize ROWS
    FETCH NEXT @PageSize ROWS ONLY;
END;
```

## EF Core Mapping

### Entity Configuration Example

```csharp
public sealed class TicketConfiguration : IEntityTypeConfiguration<Ticket>
{
    public void Configure(EntityTypeBuilder<Ticket> builder)
    {
        builder.ToTable("Tickets");

        builder.HasKey(x => x.TicketId);

        builder.Property(x => x.TicketNumber)
            .HasMaxLength(30)
            .IsRequired();

        builder.HasIndex(x => x.TicketNumber)
            .IsUnique();

        builder.Property(x => x.Title)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(x => x.Description)
            .IsRequired();

        builder.Property(x => x.RowVersion)
            .IsRowVersion();
    }
}
```

## LINQ Query Design

### Good Dashboard Query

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
        CategoryName = t.Category.CategoryName,
        PriorityName = t.Priority.PriorityName,
        StatusName = t.Status.StatusName,
        DueOnUtc = t.DueOnUtc
    })
    .ToListAsync(cancellationToken);
```

### Bad Dashboard Query

```csharp
var tickets = await _dbContext.Tickets
    .Include(t => t.Comments)
    .Include(t => t.AuditLogs)
    .ToListAsync(cancellationToken);

var page = tickets
    .Where(t => t.StatusId == request.StatusId)
    .Skip((request.PageNumber - 1) * request.PageSize)
    .Take(request.PageSize)
    .ToList();
```

Problems:

- Loads too much data.
- Filters in memory.
- Includes comments and audit logs unnecessarily.
- Does not scale for dashboards.

## Pagination Query

```sql
DECLARE @PageNumber INT = 1;
DECLARE @PageSize INT = 20;

SELECT
    t.TicketId,
    t.TicketNumber,
    t.Title,
    t.CreatedOnUtc
FROM dbo.Tickets t
ORDER BY t.CreatedOnUtc DESC
OFFSET (@PageNumber - 1) * @PageSize ROWS
FETCH NEXT @PageSize ROWS ONLY;
```

## Concurrency Handling

Two support agents may open the same ticket and attempt to update it. `RowVersion` helps detect this situation.

### EF Core Concept

```csharp
try
{
    await _dbContext.SaveChangesAsync(cancellationToken);
}
catch (DbUpdateConcurrencyException)
{
    throw new ConflictException(
        "The ticket was modified by another user. Please reload and try again.");
}
```

## Data Retention And Audit

For enterprise support applications, audit history is important. Do not overwrite important history without a reason.

Examples of history to preserve:

- Status changes.
- Assignment changes.
- Approval decisions.
- Resolution comments.
- Reopen events.

## Production Considerations

| Area | Consideration |
|---|---|
| Index maintenance | Too many indexes slow writes; too few slow reads |
| Query plans | Review slow dashboard queries |
| Data volume | Ticket tables grow continuously |
| Audit history | Can become large; query by ticket id and date |
| Refresh tokens | Store hashes and expire old tokens |
| Master data | Cache stable values but invalidate on updates |
| Concurrency | Use row version for conflicting updates |
| Security | Filter ticket queries by current user and role |
| Time zone | Store dates in UTC |

## Best Practices

- Use normalized master tables for status, priority, category, and support group.
- Use foreign keys to preserve referential integrity.
- Use indexes based on actual query patterns.
- Use `AsNoTracking` for read-only EF Core queries.
- Use projection into DTOs instead of loading full entities.
- Apply pagination at the database level.
- Store dates in UTC.
- Keep audit logs for important business actions.
- Hash refresh tokens.
- Do not expose database entities directly from APIs.
- Use constraints for valid values where appropriate.

## Common Mistakes

- Storing status and priority as free-text fields in `Tickets`.
- Loading all tickets into memory before filtering.
- Missing indexes on dashboard filters.
- Indexing every column without understanding write overhead.
- Deleting assignment history instead of marking current assignment.
- Storing refresh tokens in plain text.
- Returning `NVARCHAR(MAX)` descriptions in list APIs.
- Not using UTC for date fields.
- Not handling concurrency conflicts.
- Not enforcing ownership filters in ticket queries.

## Interview Questions And Answers

### Explain the database design of the Service Desk Portal.

The database design was centered around the `Tickets` table. It had references to users, categories, priorities, statuses, support groups, and SLA policies. Supporting tables handled comments, assignments, approvals, audit logs, roles, and refresh tokens. Master tables were used to normalize repeated values such as status, priority, and category. Indexes supported dashboard filtering, team queues, user-specific ticket lists, comments, and audit timelines.

### Why did you normalize status, priority, and category?

Normalization prevents duplicate and inconsistent text values. Instead of storing status names directly in each ticket, the ticket stores `StatusId`, which references a master table. This makes reporting consistent and allows changes to master data without updating every ticket row.

### How did indexing improve performance?

Dashboard APIs frequently filter by status, priority, support group, requester, and created date. Indexes on these columns help SQL Server find and sort records faster. Combined with server-side pagination and DTO projection, indexing helped reduce API response time.

### What is the purpose of audit logs?

Audit logs record important actions such as ticket creation, assignment, status change, approval, rejection, resolution, and closure. They help with production support, traceability, and answering user questions about what happened to a ticket.

### Why use `RowVersion`?

`RowVersion` supports optimistic concurrency. If two users update the same ticket at the same time, the application can detect the conflict and ask the user to reload instead of silently overwriting changes.

### When would you use a stored procedure?

I would use stored procedures for complex reports, dashboard summaries, or queries where explicit SQL control is helpful. For normal CRUD and query operations, EF Core and LINQ are usually suitable.

### Why store dates in UTC?

UTC avoids confusion across users and environments. The backend stores UTC dates, and the frontend can display local time if needed.

### Why should refresh tokens be hashed?

Refresh tokens are sensitive. If the database is exposed, plain refresh tokens can be misused. Storing a hash reduces risk because the original token is not directly available.

## Follow-Up Questions

| Follow-up | Strong answer |
|---|---|
| How do you design dashboard indexes? | Based on filters, sorting, joins, and query frequency |
| Why not index every column? | Indexes improve reads but slow writes and consume storage |
| How do you avoid stale dashboard data? | Query live ticket data and cache only stable master data |
| How do you handle large audit tables? | Index by ticket/date and consider archival based on policy |
| How do you secure ticket queries? | Filter by user id and role in backend query |
| How do you improve slow SQL? | Review execution plan, indexes, joins, and row counts |
| How do you avoid duplicate ticket numbers? | Unique constraint on `TicketNumber` |
| Why use foreign keys? | Enforce valid relationships and data integrity |

## Scenario Questions

### Scenario 1: Dashboard query is slow.

I would check whether filtering and pagination are happening in SQL Server. I would review indexes on status, priority, support group, requester, and created date. I would check whether the query is loading unnecessary columns such as descriptions or comments. I would use `AsNoTracking` and projection into DTOs. I would also review the SQL execution plan.

### Scenario 2: Duplicate ticket numbers are created.

I would add or verify a unique constraint on `TicketNumber`. I would also review the ticket number generation logic to ensure it is safe under concurrent requests.

### Scenario 3: User sees another employee's ticket.

I would check the backend query. Employees should be filtered by `RequesterUserId` from JWT claims. The issue should not be fixed only in Angular because API calls can bypass frontend restrictions.

### Scenario 4: Master data shows duplicate priorities.

I would check whether the `TicketPriorities` table has a unique constraint on `PriorityName`. I would clean duplicate data and enforce the constraint to prevent future duplicates.

### Scenario 5: Two agents update the same ticket.

I would use `RowVersion` for optimistic concurrency. If the row changed since the first agent loaded it, EF Core throws a concurrency exception. The API can return a `409 Conflict` response.

## Real-World Example

An employee creates an incident. The API inserts a row into `Tickets` with requester, category, priority, status, created date, and due date. The system also writes an audit log saying the ticket was created. A support lead assigns the ticket, creating a row in `TicketAssignments` and updating the current owner fields on `Tickets`. A support agent adds comments in `TicketComments`. If the ticket requires approval, `ApprovalRequests` stores the approval decision. The dashboard joins ticket data with master tables and uses indexes to return paginated results quickly.

## Final Interview Script

> The Service Desk Portal database was designed around a normalized SQL Server schema. The main transaction table was Tickets, with foreign keys to Users, Categories, Priorities, Statuses, Support Groups, and SLA Policies. Separate tables handled comments, assignments, approvals, audit logs, roles, user roles, and refresh tokens. Master tables helped keep values consistent, and audit tables helped with production traceability. For performance, dashboard queries used server-side pagination, optimized joins, indexes on status, priority, requester, support group, and created date, and EF Core projections into DTOs. We used LINQ and EF Core for data access, and stored procedures or views could be used for reporting and dashboard summaries.

## Chapter Summary

The Service Desk Portal database design supports workflow, security, performance, and traceability.

Key points:

- `Tickets` is the core transaction table.
- Master tables normalize status, priority, category, support group, and SLA policy.
- `TicketComments`, `TicketAssignments`, and `ApprovalRequests` preserve workflow history.
- `TicketAuditLogs` supports production investigation.
- `Users`, `Roles`, and `UserRoles` support RBAC.
- `RefreshTokens` supports JWT refresh flow.
- Indexes support dashboard performance.
- EF Core and LINQ should use `AsNoTracking`, DTO projection, and server-side pagination.
- Stored procedures and views are useful for reporting and summaries.

This chapter prepares you for SQL Server, EF Core, database design, query optimization, and production-support interview questions related to the Service Desk Portal.
