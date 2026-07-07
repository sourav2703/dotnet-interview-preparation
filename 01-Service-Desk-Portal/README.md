# Service Desk Portal

## Introduction

The Service Desk Portal is an enterprise IT support application used for incident management, service requests, problem management, change requests, SLA tracking, approval workflows, ticket dashboards, and support team assignment. In interview terms, this project is the strongest example of full-stack enterprise development in the resume because it combines Angular 16, ASP.NET Core Web API on .NET 6, Entity Framework Core, SQL Server, JWT authentication, refresh tokens, RBAC, Clean Architecture, Repository Pattern, Memory Cache, Serilog, Swagger, AutoMapper, FluentValidation, PrimeNG, Bootstrap, and production support practices.

This chapter prepares you to explain the project like a real engineer who worked on it, not like someone reciting technology names. The goal is to connect every technical decision to a business problem: users need to raise tickets quickly, support teams need to prioritize work, managers need SLA visibility, and the system must remain secure, fast, observable, and maintainable.

> Resume boundary: This document is based on the resume details for the Service Desk Portal. Where the resume does not provide exact schema, endpoint names, or class names, the examples use realistic enterprise implementations using the listed stack and practices.

## Resume Source Facts

| Area | Resume-backed details |
|---|---|
| Role | Full Stack .NET Developer at Wipro Technologies |
| Project | Service Desk Portal |
| Business domain | Enterprise service desk, incident management, service requests, problem management, change requests, SLA tracking |
| Frontend | Angular 16, PrimeNG, Bootstrap, HTML5, CSS3, TypeScript |
| Backend | ASP.NET Core Web API, .NET 6 |
| Data access | Entity Framework Core, LINQ, SQL Server |
| Architecture | Clean Architecture, Repository Pattern, Dependency Injection |
| Security | JWT Authentication, Refresh Token, Role-Based Access Control |
| Validation and mapping | FluentValidation, AutoMapper |
| Performance | Memory Cache, optimized LINQ queries, server-side pagination, optimized API responses |
| Observability | Serilog, Global Exception Handling Middleware |
| API documentation | Swagger |
| Delivery practices | Agile sprint planning, code reviews, production deployments, defect resolution |
| Performance result | API response time improved from approximately 1.8 seconds to under 800 ms |
| UI result | Page load time reduced by 50 percent through server-side pagination and optimized API responses |

## Why This Project Exists

In a large organization, employees face IT issues every day: laptop problems, access requests, application errors, network issues, software installation requests, and production support escalations. Without a centralized service desk, these requests are often handled through emails, phone calls, spreadsheets, or chat messages. That creates multiple problems:

- No single place to raise and track issues.
- No structured priority, category, or SLA handling.
- No clear ownership for support teams.
- No reliable audit trail for status changes and approvals.
- No dashboard for pending, breached, or high-priority tickets.
- No consistent way to separate incidents, service requests, problems, and change requests.

The Service Desk Portal solves this by providing a structured workflow-driven system where employees can create tickets, support teams can work on them, approvers can review actions, and managers can monitor SLA compliance.

## Business Problem

The core business problem is not simply "ticket creation." The real problem is operational control over IT support work.

An enterprise service desk must answer questions like:

- Who raised the issue?
- What type of request is it?
- Which team owns it?
- How urgent is it?
- Is approval required?
- Is the SLA close to breach?
- What is the current status?
- Who changed the status and when?
- What was the resolution?
- Which tickets are delayed?

From an interview perspective, this is important because it proves that the application is not just CRUD. It includes workflow, authorization, auditability, performance tuning, and production support.

## Project Responsibilities

The resume indicates the following responsibilities:

- Developed responsive Angular 16 user interfaces for incident creation, service requests, ticket dashboards, approval workflows, and SLA monitoring.
- Developed ASP.NET Core Web APIs using Clean Architecture and Repository Pattern.
- Implemented in-memory caching for frequently accessed master data to reduce database calls.
- Improved API response time from around 1.8 seconds to below 800 milliseconds through optimized LINQ queries and database access.
- Implemented JWT authentication, refresh tokens, and RBAC for secure API access.
- Reduced page load time by 50 percent using server-side pagination and optimized API responses.
- Implemented Global Exception Handling Middleware for centralized error handling and consistent API responses.
- Used Serilog for structured logging.
- Participated in code reviews, Agile sprint planning, production deployments, and defect resolution.

## High-Level Architecture

The Service Desk Portal can be explained as a layered enterprise web application. Angular handles the user experience. ASP.NET Core Web API exposes REST endpoints. The application layer contains business use cases. The infrastructure layer handles persistence, logging, caching, and external concerns. SQL Server stores transactional and master data.

```text
+--------------------------------------------------------------+
|                       Employee / Agent / Admin                |
+-------------------------------+------------------------------+
                                |
                                v
+--------------------------------------------------------------+
|                         Angular 16 UI                         |
|  PrimeNG | Bootstrap | Reactive Forms | Guards | Interceptors |
+-------------------------------+------------------------------+
                                |
                         HTTPS + JWT Bearer
                                |
                                v
+--------------------------------------------------------------+
|                    ASP.NET Core Web API (.NET 6)              |
|  Controllers | Middleware | Filters | Swagger | DI Container  |
+-------------------------------+------------------------------+
                                |
                                v
+--------------------------------------------------------------+
|                         Application Layer                     |
|  Services | DTOs | Validators | AutoMapper | Use Case Logic   |
+-------------------------------+------------------------------+
                                |
                                v
+--------------------------------------------------------------+
|                           Domain Layer                        |
|  Ticket | SLA | User | Role | Approval | Status | Assignment  |
+-------------------------------+------------------------------+
                                |
                                v
+--------------------------------------------------------------+
|                       Infrastructure Layer                    |
|  EF Core | Repository Pattern | Memory Cache | Serilog         |
+-------------------------------+------------------------------+
                                |
                                v
+--------------------------------------------------------------+
|                           SQL Server                          |
|  Tables | Indexes | Views | Stored Procedures | Constraints   |
+--------------------------------------------------------------+
```

## Clean Architecture View

Clean Architecture helps separate business rules from frameworks. In interviews, the cleanest explanation is:

- The Domain layer contains core business entities and rules.
- The Application layer contains use cases, DTOs, interfaces, validation, and service orchestration.
- The Infrastructure layer implements database, cache, logging, and repository details.
- The API layer exposes HTTP endpoints, authentication, authorization, and middleware.
- The Angular application consumes API endpoints and manages user interaction.

```mermaid
flowchart TB
    UI[Angular 16 UI] --> API[ASP.NET Core Web API]
    API --> APP[Application Layer]
    APP --> DOMAIN[Domain Layer]
    APP --> INFRA[Infrastructure Layer]
    INFRA --> DB[(SQL Server)]
    INFRA --> CACHE[(Memory Cache)]
    API --> LOGS[Serilog Logs]
```

## Why Clean Architecture Was Useful

Clean Architecture exists in this project because enterprise service desk applications change frequently. New request types, approval rules, filters, dashboard columns, SLA calculations, and role-based permissions can change across releases. If all code is placed directly in controllers, every change becomes risky.

The separation helps in practical ways:

| Problem | Clean Architecture benefit |
|---|---|
| Controller becoming too large | Business logic moves to application services |
| Data access tightly coupled to API | Repositories isolate EF Core usage |
| Validation repeated in many places | FluentValidation centralizes request validation |
| Entity exposed directly to frontend | DTOs protect domain and database shape |
| Changing SQL query affects many files | Repository/application layer controls query boundary |
| Unit testing is difficult | Application services can be tested through interfaces |

## Suggested Repository Structure For The Application

The real codebase structure is not provided in the resume, so this is a realistic structure you can explain as an enterprise implementation pattern.

```text
ServiceDeskPortal/
|-- src/
|   |-- ServiceDesk.API/
|   |   |-- Controllers/
|   |   |-- Middleware/
|   |   |-- Extensions/
|   |   |-- Program.cs
|   |
|   |-- ServiceDesk.Application/
|   |   |-- DTOs/
|   |   |-- Interfaces/
|   |   |-- Services/
|   |   |-- Validators/
|   |   |-- Mappings/
|   |
|   |-- ServiceDesk.Domain/
|   |   |-- Entities/
|   |   |-- Enums/
|   |   |-- Constants/
|   |
|   |-- ServiceDesk.Infrastructure/
|   |   |-- Data/
|   |   |-- Repositories/
|   |   |-- Cache/
|   |   |-- Logging/
|   |
|   |-- ServiceDesk.UI/
|       |-- src/app/
|           |-- core/
|           |-- shared/
|           |-- features/
|           |-- layouts/
```

## Business Workflow

The ticket lifecycle is the heart of the system.

```mermaid
flowchart TD
    A[Employee creates ticket] --> B[Validate request]
    B --> C[Save ticket as New]
    C --> D[Assign to support group]
    D --> E{Approval required?}
    E -- Yes --> F[Send to approver]
    F --> G{Approved?}
    G -- No --> H[Reject or return for clarification]
    G -- Yes --> I[Move to In Progress]
    E -- No --> I
    I --> J[Agent works on ticket]
    J --> K{Resolved?}
    K -- No --> J
    K -- Yes --> L[Mark Resolved]
    L --> M[Employee confirmation or auto-close]
    M --> N[Closed]
```

## Main Actors

| Actor | Responsibility |
|---|---|
| Employee | Creates incidents or service requests and tracks status |
| Support Agent | Works on assigned tickets, updates status, adds resolution comments |
| Support Lead | Manages assignment, escalation, and workload |
| Approver | Approves service requests or change-related actions |
| Admin | Manages master data, categories, priorities, roles, and SLA configuration |
| Manager | Monitors SLA dashboards, pending queues, and team performance |

## Core Modules

| Module | Purpose |
|---|---|
| Incident Creation | Allows employees to report IT issues |
| Service Requests | Allows employees to request standard services |
| Ticket Dashboard | Lists tickets with filters, pagination, sorting, and role-specific views |
| Approval Workflow | Handles approval for selected request types |
| SLA Monitoring | Tracks due dates, breach status, and priority-based response |
| Assignment | Assigns tickets to support teams or agents |
| Authentication | Secures APIs using JWT and refresh tokens |
| Authorization | Controls access using RBAC |
| Master Data | Provides categories, priorities, statuses, support groups, and SLA rules |
| Logging and Error Handling | Captures application behavior and production issues |

## Database Design

The resume does not include exact tables, but a realistic SQL Server design for the described application would include transactional tables for tickets, comments, assignments, approvals, and refresh tokens, plus master tables for category, priority, status, roles, and support groups.

### Entity Relationship Overview

```mermaid
erDiagram
    Users ||--o{ Tickets : raises
    Users ||--o{ TicketComments : writes
    Users ||--o{ TicketAssignments : assigned_to
    Users ||--o{ ApprovalRequests : approves
    Roles ||--o{ UserRoles : maps
    Users ||--o{ UserRoles : has
    Tickets ||--o{ TicketComments : contains
    Tickets ||--o{ TicketAssignments : has
    Tickets ||--o{ ApprovalRequests : requires
    Tickets ||--o{ TicketAuditLogs : tracks
    TicketCategories ||--o{ Tickets : classifies
    TicketPriorities ||--o{ Tickets : prioritizes
    TicketStatuses ||--o{ Tickets : indicates
    SupportGroups ||--o{ TicketAssignments : owns
    SlaPolicies ||--o{ Tickets : governs
```

### Core Tables

```sql
CREATE TABLE dbo.Users
(
    UserId              INT IDENTITY(1,1) PRIMARY KEY,
    EmployeeCode        NVARCHAR(50) NOT NULL UNIQUE,
    FullName            NVARCHAR(150) NOT NULL,
    Email               NVARCHAR(200) NOT NULL UNIQUE,
    Department          NVARCHAR(100) NULL,
    IsActive            BIT NOT NULL DEFAULT 1,
    CreatedOnUtc        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE dbo.Roles
(
    RoleId              INT IDENTITY(1,1) PRIMARY KEY,
    RoleName            NVARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE dbo.UserRoles
(
    UserId              INT NOT NULL,
    RoleId              INT NOT NULL,
    CONSTRAINT PK_UserRoles PRIMARY KEY (UserId, RoleId),
    CONSTRAINT FK_UserRoles_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
    CONSTRAINT FK_UserRoles_Roles FOREIGN KEY (RoleId) REFERENCES dbo.Roles(RoleId)
);

CREATE TABLE dbo.TicketCategories
(
    CategoryId          INT IDENTITY(1,1) PRIMARY KEY,
    CategoryName        NVARCHAR(100) NOT NULL,
    IsActive            BIT NOT NULL DEFAULT 1
);

CREATE TABLE dbo.TicketPriorities
(
    PriorityId          INT IDENTITY(1,1) PRIMARY KEY,
    PriorityName        NVARCHAR(50) NOT NULL,
    SortOrder           INT NOT NULL,
    IsActive            BIT NOT NULL DEFAULT 1
);

CREATE TABLE dbo.TicketStatuses
(
    StatusId            INT IDENTITY(1,1) PRIMARY KEY,
    StatusName          NVARCHAR(50) NOT NULL,
    IsTerminal          BIT NOT NULL DEFAULT 0
);

CREATE TABLE dbo.SupportGroups
(
    SupportGroupId      INT IDENTITY(1,1) PRIMARY KEY,
    GroupName           NVARCHAR(150) NOT NULL,
    IsActive            BIT NOT NULL DEFAULT 1
);

CREATE TABLE dbo.SlaPolicies
(
    SlaPolicyId         INT IDENTITY(1,1) PRIMARY KEY,
    PriorityId          INT NOT NULL,
    ResponseHours       INT NOT NULL,
    ResolutionHours     INT NOT NULL,
    IsActive            BIT NOT NULL DEFAULT 1,
    CONSTRAINT FK_SlaPolicies_Priorities FOREIGN KEY (PriorityId)
        REFERENCES dbo.TicketPriorities(PriorityId)
);

CREATE TABLE dbo.Tickets
(
    TicketId            BIGINT IDENTITY(1,1) PRIMARY KEY,
    TicketNumber        NVARCHAR(30) NOT NULL UNIQUE,
    Title               NVARCHAR(200) NOT NULL,
    Description         NVARCHAR(MAX) NOT NULL,
    CategoryId          INT NOT NULL,
    PriorityId          INT NOT NULL,
    StatusId            INT NOT NULL,
    RequesterUserId     INT NOT NULL,
    CurrentOwnerUserId  INT NULL,
    SupportGroupId      INT NULL,
    SlaPolicyId         INT NULL,
    CreatedOnUtc        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedOnUtc        DATETIME2 NULL,
    DueOnUtc            DATETIME2 NULL,
    ResolvedOnUtc       DATETIME2 NULL,
    ClosedOnUtc         DATETIME2 NULL,
    RowVersion          ROWVERSION NOT NULL,
    CONSTRAINT FK_Tickets_Category FOREIGN KEY (CategoryId) REFERENCES dbo.TicketCategories(CategoryId),
    CONSTRAINT FK_Tickets_Priority FOREIGN KEY (PriorityId) REFERENCES dbo.TicketPriorities(PriorityId),
    CONSTRAINT FK_Tickets_Status FOREIGN KEY (StatusId) REFERENCES dbo.TicketStatuses(StatusId),
    CONSTRAINT FK_Tickets_Requester FOREIGN KEY (RequesterUserId) REFERENCES dbo.Users(UserId),
    CONSTRAINT FK_Tickets_CurrentOwner FOREIGN KEY (CurrentOwnerUserId) REFERENCES dbo.Users(UserId),
    CONSTRAINT FK_Tickets_SupportGroup FOREIGN KEY (SupportGroupId) REFERENCES dbo.SupportGroups(SupportGroupId),
    CONSTRAINT FK_Tickets_SlaPolicy FOREIGN KEY (SlaPolicyId) REFERENCES dbo.SlaPolicies(SlaPolicyId)
);
```

### Supporting Tables

```sql
CREATE TABLE dbo.TicketComments
(
    CommentId           BIGINT IDENTITY(1,1) PRIMARY KEY,
    TicketId            BIGINT NOT NULL,
    CommentText         NVARCHAR(MAX) NOT NULL,
    CreatedByUserId     INT NOT NULL,
    CreatedOnUtc        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    IsInternal          BIT NOT NULL DEFAULT 0,
    CONSTRAINT FK_TicketComments_Tickets FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(TicketId),
    CONSTRAINT FK_TicketComments_Users FOREIGN KEY (CreatedByUserId) REFERENCES dbo.Users(UserId)
);

CREATE TABLE dbo.TicketAssignments
(
    AssignmentId        BIGINT IDENTITY(1,1) PRIMARY KEY,
    TicketId            BIGINT NOT NULL,
    AssignedToUserId    INT NULL,
    SupportGroupId      INT NOT NULL,
    AssignedByUserId    INT NOT NULL,
    AssignedOnUtc       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    IsCurrent           BIT NOT NULL DEFAULT 1,
    CONSTRAINT FK_Assignments_Tickets FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(TicketId),
    CONSTRAINT FK_Assignments_AssignedTo FOREIGN KEY (AssignedToUserId) REFERENCES dbo.Users(UserId),
    CONSTRAINT FK_Assignments_Group FOREIGN KEY (SupportGroupId) REFERENCES dbo.SupportGroups(SupportGroupId),
    CONSTRAINT FK_Assignments_AssignedBy FOREIGN KEY (AssignedByUserId) REFERENCES dbo.Users(UserId)
);

CREATE TABLE dbo.ApprovalRequests
(
    ApprovalRequestId   BIGINT IDENTITY(1,1) PRIMARY KEY,
    TicketId            BIGINT NOT NULL,
    ApproverUserId      INT NOT NULL,
    ApprovalStatus      NVARCHAR(30) NOT NULL,
    RequestedOnUtc      DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    ActionedOnUtc       DATETIME2 NULL,
    Remarks             NVARCHAR(1000) NULL,
    CONSTRAINT FK_Approvals_Tickets FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(TicketId),
    CONSTRAINT FK_Approvals_Users FOREIGN KEY (ApproverUserId) REFERENCES dbo.Users(UserId)
);

CREATE TABLE dbo.TicketAuditLogs
(
    AuditLogId          BIGINT IDENTITY(1,1) PRIMARY KEY,
    TicketId            BIGINT NOT NULL,
    ActionName          NVARCHAR(100) NOT NULL,
    OldValue            NVARCHAR(500) NULL,
    NewValue            NVARCHAR(500) NULL,
    PerformedByUserId   INT NOT NULL,
    PerformedOnUtc      DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Audit_Tickets FOREIGN KEY (TicketId) REFERENCES dbo.Tickets(TicketId),
    CONSTRAINT FK_Audit_Users FOREIGN KEY (PerformedByUserId) REFERENCES dbo.Users(UserId)
);

CREATE TABLE dbo.RefreshTokens
(
    RefreshTokenId      BIGINT IDENTITY(1,1) PRIMARY KEY,
    UserId              INT NOT NULL,
    TokenHash           NVARCHAR(512) NOT NULL,
    ExpiresOnUtc        DATETIME2 NOT NULL,
    RevokedOnUtc        DATETIME2 NULL,
    CreatedOnUtc        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_RefreshTokens_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId)
);
```

## Indexing Strategy

Indexes are important because the dashboard is usually the highest-traffic screen. Users filter by status, priority, requester, support group, owner, date, and SLA due date.

```sql
CREATE INDEX IX_Tickets_Status_Priority_CreatedOn
ON dbo.Tickets (StatusId, PriorityId, CreatedOnUtc DESC)
INCLUDE (TicketNumber, Title, RequesterUserId, CurrentOwnerUserId, DueOnUtc);

CREATE INDEX IX_Tickets_Requester_CreatedOn
ON dbo.Tickets (RequesterUserId, CreatedOnUtc DESC)
INCLUDE (TicketNumber, Title, StatusId, PriorityId);

CREATE INDEX IX_Tickets_SupportGroup_Status
ON dbo.Tickets (SupportGroupId, StatusId, DueOnUtc)
INCLUDE (TicketNumber, Title, PriorityId, CurrentOwnerUserId);

CREATE INDEX IX_TicketComments_Ticket_CreatedOn
ON dbo.TicketComments (TicketId, CreatedOnUtc DESC);

CREATE INDEX IX_Audit_Ticket_PerformedOn
ON dbo.TicketAuditLogs (TicketId, PerformedOnUtc DESC);
```

### Why These Indexes Exist

| Index | Business reason |
|---|---|
| Status + priority + created date | Fast dashboard filtering for active queues |
| Requester + created date | Fast "My Tickets" view |
| Support group + status | Fast agent/team queue |
| Ticket comments by ticket | Fast ticket details screen |
| Audit logs by ticket | Fast timeline/history view |

## Normalization Explanation

The database is normalized so repeated values are stored in master tables instead of repeated text columns. For example, priority is stored in `TicketPriorities`, status is stored in `TicketStatuses`, and category is stored in `TicketCategories`.

This avoids:

- Duplicate status names such as `InProgress`, `In Progress`, and `in-progress`.
- Incorrect category text entered by users.
- Hard-coded SLA rules in application code.
- Inconsistent reporting.

In interviews, explain that normalization improves data quality, while indexes and selective denormalized DTOs improve read performance.

## Stored Procedure Example

Although EF Core and LINQ were used, enterprise SQL Server applications often use stored procedures for reports or dashboard summaries. This example is realistic for SLA monitoring.

```sql
CREATE OR ALTER PROCEDURE dbo.usp_GetSlaDashboardSummary
    @SupportGroupId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        COUNT(1) AS TotalOpenTickets,
        SUM(CASE WHEN t.DueOnUtc < SYSUTCDATETIME()
                  AND s.IsTerminal = 0 THEN 1 ELSE 0 END) AS BreachedTickets,
        SUM(CASE WHEN t.DueOnUtc >= SYSUTCDATETIME()
                  AND t.DueOnUtc <= DATEADD(HOUR, 4, SYSUTCDATETIME())
                  AND s.IsTerminal = 0 THEN 1 ELSE 0 END) AS NearBreachTickets,
        SUM(CASE WHEN p.PriorityName = 'High'
                  AND s.IsTerminal = 0 THEN 1 ELSE 0 END) AS HighPriorityOpenTickets
    FROM dbo.Tickets t
    INNER JOIN dbo.TicketStatuses s ON t.StatusId = s.StatusId
    INNER JOIN dbo.TicketPriorities p ON t.PriorityId = p.PriorityId
    WHERE s.IsTerminal = 0
      AND (@SupportGroupId IS NULL OR t.SupportGroupId = @SupportGroupId);
END;
```

## API Design

REST APIs should be resource-oriented, predictable, secure, and easy to test in Swagger or Postman.

### Main Endpoints

| Method | Endpoint | Purpose | Authorization |
|---|---|---|---|
| `POST` | `/api/auth/login` | Authenticate user and issue JWT | Anonymous |
| `POST` | `/api/auth/refresh-token` | Issue new access token | Valid refresh token |
| `GET` | `/api/tickets` | Search tickets with pagination, sorting, filtering | Employee, Agent, Admin |
| `GET` | `/api/tickets/{id}` | Get ticket details | Employee owns ticket or support role |
| `POST` | `/api/tickets` | Create incident or service request | Employee |
| `PUT` | `/api/tickets/{id}/status` | Update ticket status | Agent, Lead, Admin |
| `POST` | `/api/tickets/{id}/comments` | Add ticket comment | Authorized user |
| `POST` | `/api/tickets/{id}/assign` | Assign ticket | Lead, Admin |
| `GET` | `/api/master-data/ticket-categories` | Get categories | Authenticated |
| `GET` | `/api/master-data/priorities` | Get priorities | Authenticated |
| `GET` | `/api/dashboard/sla-summary` | Get SLA summary | Lead, Manager, Admin |

### Ticket Search Request

```http
GET /api/tickets?pageNumber=1&pageSize=20&statusId=2&priorityId=1&sortBy=createdOnUtc&sortDirection=desc HTTP/1.1
Authorization: Bearer eyJhbGciOi...
Accept: application/json
```

### Ticket Search Response

```json
{
  "pageNumber": 1,
  "pageSize": 20,
  "totalRecords": 126,
  "totalPages": 7,
  "items": [
    {
      "ticketId": 10421,
      "ticketNumber": "SD-2026-010421",
      "title": "VPN access issue",
      "categoryName": "Network",
      "priorityName": "High",
      "statusName": "In Progress",
      "requesterName": "Amit Sharma",
      "currentOwnerName": "Service Desk Agent",
      "createdOnUtc": "2026-07-07T05:30:00Z",
      "dueOnUtc": "2026-07-07T13:30:00Z",
      "isSlaBreached": false
    }
  ]
}
```

### Create Ticket Request

```http
POST /api/tickets HTTP/1.1
Authorization: Bearer eyJhbGciOi...
Content-Type: application/json
```

```json
{
  "title": "Unable to access payroll application",
  "description": "The payroll application shows an unauthorized error after login.",
  "categoryId": 3,
  "priorityId": 2,
  "requestType": "Incident"
}
```

### Create Ticket Response

```json
{
  "ticketId": 10422,
  "ticketNumber": "SD-2026-010422",
  "status": "New",
  "message": "Ticket created successfully."
}
```

### Common Status Codes

| Status code | Usage |
|---|---|
| `200 OK` | Successful read or update |
| `201 Created` | Ticket created successfully |
| `400 Bad Request` | Validation error |
| `401 Unauthorized` | Missing or invalid token |
| `403 Forbidden` | User is authenticated but does not have permission |
| `404 Not Found` | Ticket or resource not found |
| `409 Conflict` | Concurrency conflict or invalid state transition |
| `500 Internal Server Error` | Unexpected server error handled by middleware |

## Backend Implementation

### Entity Example

```csharp
public sealed class Ticket
{
    public long TicketId { get; set; }
    public string TicketNumber { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public int PriorityId { get; set; }
    public int StatusId { get; set; }
    public int RequesterUserId { get; set; }
    public int? CurrentOwnerUserId { get; set; }
    public int? SupportGroupId { get; set; }
    public DateTime CreatedOnUtc { get; set; }
    public DateTime? DueOnUtc { get; set; }
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();
}
```

### DTO Example

```csharp
public sealed class CreateTicketRequest
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public int PriorityId { get; set; }
    public string RequestType { get; set; } = string.Empty;
}

public sealed class CreateTicketResponse
{
    public long TicketId { get; set; }
    public string TicketNumber { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}
```

### FluentValidation Example

```csharp
public sealed class CreateTicketRequestValidator
    : AbstractValidator<CreateTicketRequest>
{
    public CreateTicketRequestValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty()
            .MaximumLength(200);

        RuleFor(x => x.Description)
            .NotEmpty()
            .MinimumLength(10);

        RuleFor(x => x.CategoryId)
            .GreaterThan(0);

        RuleFor(x => x.PriorityId)
            .GreaterThan(0);

        RuleFor(x => x.RequestType)
            .NotEmpty()
            .Must(x => x == "Incident" || x == "ServiceRequest")
            .WithMessage("Request type must be Incident or ServiceRequest.");
    }
}
```

### Repository Interface

```csharp
public interface ITicketRepository
{
    Task<PagedResult<TicketListItemDto>> SearchAsync(
        TicketSearchRequest request,
        int currentUserId,
        IReadOnlyCollection<string> roles,
        CancellationToken cancellationToken);

    Task<Ticket?> GetByIdAsync(long ticketId, CancellationToken cancellationToken);

    Task AddAsync(Ticket ticket, CancellationToken cancellationToken);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}
```

### Optimized LINQ Query

The resume mentions API response time improvement through optimized LINQ and database access. A good interview explanation is that the application avoided loading full entity graphs when the dashboard needed only list data.

```csharp
public async Task<PagedResult<TicketListItemDto>> SearchAsync(
    TicketSearchRequest request,
    int currentUserId,
    IReadOnlyCollection<string> roles,
    CancellationToken cancellationToken)
{
    IQueryable<Ticket> query = _dbContext.Tickets.AsNoTracking();

    if (!roles.Contains("Admin") && !roles.Contains("SupportAgent"))
    {
        query = query.Where(t => t.RequesterUserId == currentUserId);
    }

    if (request.StatusId.HasValue)
    {
        query = query.Where(t => t.StatusId == request.StatusId.Value);
    }

    if (request.PriorityId.HasValue)
    {
        query = query.Where(t => t.PriorityId == request.PriorityId.Value);
    }

    var totalRecords = await query.CountAsync(cancellationToken);

    var items = await query
        .OrderByDescending(t => t.CreatedOnUtc)
        .Skip((request.PageNumber - 1) * request.PageSize)
        .Take(request.PageSize)
        .Select(t => new TicketListItemDto
        {
            TicketId = t.TicketId,
            TicketNumber = t.TicketNumber,
            Title = t.Title,
            CreatedOnUtc = t.CreatedOnUtc,
            DueOnUtc = t.DueOnUtc,
            CategoryName = t.Category.CategoryName,
            PriorityName = t.Priority.PriorityName,
            StatusName = t.Status.StatusName,
            RequesterName = t.Requester.FullName,
            CurrentOwnerName = t.CurrentOwner == null ? null : t.CurrentOwner.FullName
        })
        .ToListAsync(cancellationToken);

    return PagedResult<TicketListItemDto>.Create(
        items,
        request.PageNumber,
        request.PageSize,
        totalRecords);
}
```

### Why This Query Performs Better

| Technique | Benefit |
|---|---|
| `AsNoTracking()` | Avoids change tracking overhead for read-only dashboard data |
| Projection with `Select` | Fetches only columns required by the UI |
| Server-side pagination | Avoids returning thousands of rows to Angular |
| `CountAsync` before paging | Supports accurate pagination metadata |
| Indexed filter columns | Helps SQL Server locate rows faster |
| Role-aware filtering | Prevents unauthorized data exposure |

## Memory Cache

The resume explicitly mentions in-memory caching for frequently accessed master data. Good candidates include categories, priorities, statuses, support groups, and SLA policy lookups.

### Why Memory Cache Exists

Master data changes less frequently than ticket data. Without caching, every ticket creation screen, filter dropdown, and dashboard request may hit the database for the same category and priority lists.

```csharp
public sealed class MasterDataService : IMasterDataService
{
    private readonly IMemoryCache _cache;
    private readonly ServiceDeskDbContext _dbContext;

    public MasterDataService(IMemoryCache cache, ServiceDeskDbContext dbContext)
    {
        _cache = cache;
        _dbContext = dbContext;
    }

    public Task<List<LookupDto>> GetPrioritiesAsync(CancellationToken cancellationToken)
    {
        return _cache.GetOrCreateAsync("master:ticket-priorities", async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(30);
            entry.SlidingExpiration = TimeSpan.FromMinutes(10);

            return await _dbContext.TicketPriorities
                .AsNoTracking()
                .Where(x => x.IsActive)
                .OrderBy(x => x.SortOrder)
                .Select(x => new LookupDto
                {
                    Id = x.PriorityId,
                    Name = x.PriorityName
                })
                .ToListAsync(cancellationToken);
        })!;
    }
}
```

### Cache Best Practices

- Cache stable master data, not highly volatile ticket lists.
- Use clear cache keys such as `master:ticket-priorities`.
- Set expiration to prevent stale data from living forever.
- Invalidate cache when admin updates master data.
- Do not cache user-specific authorization decisions without careful key design.

## JWT Authentication And Refresh Token Flow

JWT authentication protects API endpoints. The access token is short-lived. The refresh token allows a new access token without forcing the user to log in repeatedly.

```mermaid
sequenceDiagram
    participant User
    participant Angular
    participant API
    participant DB

    User->>Angular: Enters credentials
    Angular->>API: POST /api/auth/login
    API->>DB: Validate user and roles
    API-->>Angular: Access token + refresh token
    Angular->>API: API request with Bearer token
    API-->>Angular: Protected resource
    Angular->>API: POST /api/auth/refresh-token
    API->>DB: Validate refresh token
    API-->>Angular: New access token
```

### Authentication Interview Answer

I implemented secure API access using JWT authentication and refresh tokens. After successful login, the API generated an access token containing user identity and role claims. Angular stored and sent the token in the `Authorization` header through an HTTP interceptor. Protected APIs used `[Authorize]`, and role-specific APIs used role policies. Refresh tokens were used to reduce frequent login prompts while keeping access tokens short-lived.

## RBAC

Role-Based Access Control ensures that users can perform only the operations allowed by their role.

| Role | Allowed actions |
|---|---|
| Employee | Create ticket, view own tickets, add comments |
| SupportAgent | View assigned/team tickets, update status, add internal comments |
| SupportLead | Assign tickets, monitor team queue, escalate |
| Approver | Approve or reject approval requests |
| Admin | Manage master data, roles, and system configuration |
| Manager | View SLA dashboards and reports |

### API Authorization Example

```csharp
[Authorize(Roles = "SupportLead,Admin")]
[HttpPost("{ticketId:long}/assign")]
public async Task<IActionResult> AssignTicket(
    long ticketId,
    AssignTicketRequest request,
    CancellationToken cancellationToken)
{
    await _ticketService.AssignAsync(ticketId, request, cancellationToken);
    return Ok(new { message = "Ticket assigned successfully." });
}
```

## Global Exception Handling

The resume mentions Global Exception Handling Middleware. This is important because APIs should return consistent error responses instead of raw stack traces.

```csharp
public sealed class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;

    public ExceptionHandlingMiddleware(
        RequestDelegate next,
        ILogger<ExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (ValidationException ex)
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            await context.Response.WriteAsJsonAsync(new
            {
                errorCode = "VALIDATION_ERROR",
                message = "One or more validation errors occurred.",
                errors = ex.Errors.Select(e => new { e.PropertyName, e.ErrorMessage })
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception occurred.");
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            await context.Response.WriteAsJsonAsync(new
            {
                errorCode = "INTERNAL_SERVER_ERROR",
                message = "An unexpected error occurred."
            });
        }
    }
}
```

## Serilog Logging

Serilog is useful for structured logging. Instead of logging only text messages, structured logs capture fields such as ticket id, user id, endpoint, correlation id, and elapsed time.

```csharp
Log.Information(
    "Ticket {TicketNumber} created by user {UserId} with priority {PriorityId}",
    ticket.TicketNumber,
    currentUserId,
    request.PriorityId);
```

### Production Logging Best Practices

- Log business events such as ticket creation, assignment, approval, and status change.
- Log errors with exception details on the server, but return safe messages to clients.
- Include correlation id for tracing a request across logs.
- Do not log passwords, raw tokens, or sensitive personal data.
- Use log levels correctly: Information for business events, Warning for recoverable issues, Error for failures.

## Angular Frontend

The Angular 16 frontend should be explained as a feature-based application. PrimeNG provides rich UI components such as tables, dropdowns, dialogs, calendars, and toast notifications. Bootstrap helps with layout and responsive styling.

### Angular Folder Structure

```text
src/app/
|-- core/
|   |-- guards/
|   |   |-- auth.guard.ts
|   |   |-- role.guard.ts
|   |-- interceptors/
|   |   |-- auth.interceptor.ts
|   |   |-- error.interceptor.ts
|   |-- services/
|       |-- auth.service.ts
|       |-- token.service.ts
|
|-- shared/
|   |-- components/
|   |-- models/
|   |-- pipes/
|
|-- features/
|   |-- tickets/
|   |   |-- ticket-list/
|   |   |-- ticket-create/
|   |   |-- ticket-detail/
|   |   |-- ticket-routing.module.ts
|   |   |-- ticket.service.ts
|   |
|   |-- dashboard/
|   |-- approvals/
|   |-- master-data/
|
|-- layouts/
|-- app-routing.module.ts
```

### Reactive Form Example

```typescript
this.ticketForm = this.formBuilder.group({
  title: ['', [Validators.required, Validators.maxLength(200)]],
  description: ['', [Validators.required, Validators.minLength(10)]],
  categoryId: [null, Validators.required],
  priorityId: [null, Validators.required],
  requestType: ['Incident', Validators.required]
});
```

### Angular Service Example

```typescript
createTicket(request: CreateTicketRequest): Observable<CreateTicketResponse> {
  return this.http.post<CreateTicketResponse>(
    `${this.baseUrl}/api/tickets`,
    request
  );
}

searchTickets(query: TicketSearchQuery): Observable<PagedResult<TicketListItem>> {
  let params = new HttpParams()
    .set('pageNumber', query.pageNumber)
    .set('pageSize', query.pageSize);

  if (query.statusId) {
    params = params.set('statusId', query.statusId);
  }

  if (query.priorityId) {
    params = params.set('priorityId', query.priorityId);
  }

  return this.http.get<PagedResult<TicketListItem>>(
    `${this.baseUrl}/api/tickets`,
    { params }
  );
}
```

### HTTP Interceptor Example

```typescript
intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
  const token = this.tokenService.getAccessToken();

  if (!token) {
    return next.handle(req);
  }

  const authRequest = req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });

  return next.handle(authRequest);
}
```

## Server-Side Pagination

Server-side pagination was one of the important performance improvements in the resume. The key interview point is that the application stopped sending unnecessary records to the browser.

### Before Optimization

```text
Angular loads all tickets
API fetches thousands of rows
SQL Server returns large result set
Browser filters and renders too much data
Page load becomes slow
```

### After Optimization

```text
Angular sends page number, page size, filters, sorting
API applies filters in LINQ
SQL Server returns only required page
Angular renders only visible records
Page load improves significantly
```

## Performance Optimization Talking Points

The resume gives two strong metrics:

- API response time improved from approximately 1.8 seconds to under 800 ms.
- Page load time reduced by 50 percent.

In interviews, explain this with concrete technical changes:

| Optimization | Explanation |
|---|---|
| Server-side pagination | Returned only required records instead of all tickets |
| Optimized LINQ | Used projection and avoided unnecessary entity loading |
| `AsNoTracking` | Reduced EF Core overhead for read-only queries |
| Indexing | Improved SQL Server filtering and sorting |
| Memory cache | Reduced repeated database calls for master data |
| Smaller DTOs | Reduced API payload size |
| Better API response shape | Avoided unnecessary nested data in list screens |

## Production Support

Production support is not only fixing bugs. It includes identifying root cause, checking logs, reproducing issues, validating data, and shipping safe fixes.

### Example Production Issue

Problem: Users report that the ticket dashboard is slow during business hours.

Investigation steps:

1. Check API response time in logs.
2. Identify the slow endpoint, such as `GET /api/tickets`.
3. Review query filters and generated SQL.
4. Check whether pagination is applied correctly.
5. Review SQL Server execution plan.
6. Add or adjust indexes if the query is scanning too many rows.
7. Ensure DTO projection avoids loading large fields such as full descriptions.
8. Validate improvement in lower environment.
9. Deploy fix following release process.

### Defect Resolution Workflow

```mermaid
flowchart LR
    A[Issue reported] --> B[Reproduce]
    B --> C[Check logs]
    C --> D[Find root cause]
    D --> E[Fix code or data]
    E --> F[Test locally]
    F --> G[Peer review]
    G --> H[Deploy]
    H --> I[Monitor]
```

## Security Considerations

| Risk | Mitigation |
|---|---|
| Unauthorized ticket access | Role checks and ownership checks |
| Token theft | Short-lived access token and refresh token rotation |
| SQL injection | EF Core parameterized queries and stored procedure parameters |
| Over-posting | Use DTOs instead of binding directly to entities |
| Sensitive error leakage | Global exception handling returns safe error responses |
| Excessive permissions | RBAC with least privilege |
| Stale user session | Refresh token expiry and revocation |

## Common Mistakes

- Putting business logic directly in controllers.
- Returning EF Core entities directly from APIs.
- Loading all tickets into memory and then filtering.
- Using client-side pagination for large enterprise datasets.
- Caching user-specific data with generic cache keys.
- Logging JWT tokens or sensitive request data.
- Returning raw exception messages to Angular.
- Adding role checks only in Angular and not in the API.
- Ignoring database indexes until production performance issues appear.
- Creating one large Angular module instead of feature-based modules.

## Best Practices

- Keep controllers thin and move business logic into application services.
- Use DTOs for API contracts.
- Validate requests with FluentValidation.
- Use `AsNoTracking` for read-only EF Core queries.
- Use server-side pagination for large grids.
- Cache stable master data with expiration.
- Add indexes based on real query patterns.
- Use JWT claims and server-side authorization policies.
- Keep Angular components focused on UI behavior.
- Put reusable API calls in Angular services.
- Use interceptors for token handling and common error handling.
- Use Serilog structured logs for production troubleshooting.

## Interview Explanation

### Short Version

The Service Desk Portal was an enterprise IT support application for incident management, service requests, approval workflows, SLA tracking, and ticket dashboards. I worked as a full-stack .NET developer using Angular 16, ASP.NET Core Web API, .NET 6, EF Core, SQL Server, JWT, RBAC, Clean Architecture, Repository Pattern, Memory Cache, Serilog, Swagger, AutoMapper, and FluentValidation. I developed responsive UI screens, REST APIs, authentication and authorization, optimized LINQ queries, implemented server-side pagination, used memory cache for master data, and supported production deployments and defect resolution.

### Detailed Version

In this project, employees could raise IT support tickets and support teams could manage them through assignment, approval, status tracking, and SLA monitoring. On the frontend, I built Angular 16 screens using PrimeNG, Bootstrap, reactive forms, services, routing, guards, and interceptors. On the backend, I developed ASP.NET Core Web APIs following Clean Architecture and Repository Pattern. I used EF Core and LINQ for data access with SQL Server. I implemented JWT authentication, refresh tokens, and RBAC to secure the APIs. For performance, I optimized queries, used server-side pagination, reduced payload size, and cached frequently used master data. These improvements helped reduce API response time from around 1.8 seconds to under 800 milliseconds and reduced page load time by about 50 percent.

## Scenario-Based Questions

### 1. How would you handle a slow ticket dashboard?

I would first check whether the slowness is in Angular, API, or SQL Server. I would inspect API logs using Serilog, check endpoint response time, review the LINQ query, and verify that pagination is applied at the database level. Then I would check whether the query uses proper indexes on status, priority, support group, requester, and created date. I would avoid loading full entities and use DTO projection. I would also ensure master data is cached and the API response does not contain unnecessary nested objects.

### 2. How would you ensure users can view only their own tickets?

I would enforce this in the backend, not only in Angular. After reading the user id and roles from JWT claims, the query would filter tickets based on role. Employees would see only tickets where `RequesterUserId` matches their user id. Support agents and admins could see wider queues depending on role. Angular guards improve user experience, but API authorization is the real security boundary.

### 3. How would you implement SLA breach calculation?

When a ticket is created, I would identify the SLA policy based on priority or category and calculate `DueOnUtc`. For dashboards, I would compare `DueOnUtc` with current UTC time and terminal status. If the due date has passed and the ticket is not resolved or closed, it is breached. For performance, I would calculate simple breach flags in SQL or projection queries and index due date/status columns.

### 4. How would you handle validation?

I would validate on both frontend and backend. Angular reactive forms provide immediate user feedback. FluentValidation enforces server-side rules, such as required title, description length, valid category, and valid priority. Backend validation is mandatory because API clients can bypass frontend validation.

### 5. How would you troubleshoot a production exception?

I would use Serilog logs to find the exception, endpoint, correlation id, user context, and request timing. Then I would reproduce the issue in a lower environment using similar input. I would identify whether the issue is data-related, code-related, authorization-related, or integration-related. After fixing it, I would add validation or logging if needed, complete peer review, deploy, and monitor logs after release.

## Interview Questions And Answers

### What was the Service Desk Portal?

It was an enterprise IT service desk application used for incident management, service requests, problem management, change requests, approval workflows, ticket dashboards, SLA tracking, assignment, and status monitoring.

### What was your role?

I worked as a full-stack .NET developer. I developed Angular 16 UI screens, ASP.NET Core Web APIs, EF Core data access, JWT authentication, RBAC, caching, exception handling, logging, and performance improvements. I also participated in Agile ceremonies, code reviews, production deployments, and defect resolution.

### Why did you use Clean Architecture?

Clean Architecture helped separate API concerns, business logic, domain entities, and infrastructure code. It made the application easier to maintain, test, and extend. For example, controllers handled HTTP requests, application services handled use cases, repositories handled data access, and the domain layer represented core entities.

### Why did you use Repository Pattern with EF Core?

Repository Pattern provided an abstraction over data access and helped keep query logic away from controllers. It made the application layer cleaner and allowed commonly used data operations to be centralized. In this project, repositories were useful for ticket search, ticket details, assignment, and dashboard queries.

### How did you improve API performance?

I improved performance by optimizing LINQ queries, using `AsNoTracking` for read-only operations, projecting only required fields into DTOs, applying server-side pagination, adding or using proper SQL indexes, reducing response payload size, and caching frequently accessed master data. These changes improved API response time from around 1.8 seconds to under 800 milliseconds.

### How did server-side pagination help?

Server-side pagination ensured that the API and database returned only the records needed for the current page. This reduced database load, network payload, API serialization time, and Angular rendering time. It also helped reduce page load time by around 50 percent.

### How did you implement authentication?

The application used JWT authentication. After successful login, the backend issued an access token and refresh token. Angular sent the access token in the `Authorization` header using an interceptor. The API validated the token and used claims for user identity and role-based authorization.

### What is RBAC?

RBAC means Role-Based Access Control. It controls what users can do based on roles such as Employee, SupportAgent, SupportLead, Approver, Manager, and Admin. For example, employees can create and view their own tickets, while leads can assign tickets and managers can view SLA dashboards.

### Why use Global Exception Handling Middleware?

Global middleware centralizes error handling. Instead of writing try-catch blocks in every controller, unexpected exceptions are caught in one place, logged using Serilog, and returned as consistent API responses. It also prevents internal stack traces from being exposed to users.

### What did you cache?

I cached frequently accessed master data such as ticket categories, priorities, statuses, support groups, or similar lookup data. This reduced repeated database calls and improved response time for screens that needed dropdowns and filters.

### How did Angular communicate with the API?

Angular services used `HttpClient` to call REST APIs. Interceptors added JWT tokens to requests and handled common errors. Components used services to load data, submit forms, and update views. Reactive forms handled validation and form state.

## Follow-Up Questions

| Question | Strong answer direction |
|---|---|
| Why not cache all tickets? | Ticket data changes frequently and is user-specific. Caching it can cause stale or unauthorized data if not designed carefully. |
| Why not authorize only in Angular? | Angular can be bypassed. API authorization is mandatory because the backend is the security boundary. |
| Why use DTOs? | DTOs protect domain models, reduce payload size, and create stable API contracts. |
| Why use `AsNoTracking`? | It improves read-only query performance by avoiding EF Core change tracking overhead. |
| How do you prevent SQL injection? | Use EF Core parameterized queries and stored procedure parameters, not string-concatenated SQL. |
| What is the difference between 401 and 403? | 401 means unauthenticated. 403 means authenticated but not authorized. |
| How do you handle token expiry? | Angular can detect 401 responses, call refresh token API, update token, and retry the request if valid. |
| How do you debug slow SQL? | Check generated SQL, execution plan, indexes, row count, joins, and whether pagination is applied in SQL. |

## Real-World Example Explanation

Suppose an employee creates a ticket because they cannot access an internal application. Angular validates the form and sends the request to the ASP.NET Core API. The API validates the request again using FluentValidation, reads the user identity from JWT claims, creates a ticket number, assigns default status as New, calculates SLA due date based on priority, saves the ticket using EF Core, writes an audit entry, logs the event using Serilog, and returns a `201 Created` response. The dashboard then shows the ticket using server-side pagination and role-based filtering.

This explanation is effective because it connects frontend, API, validation, database, security, logging, and workflow in one realistic flow.

## What To Avoid Saying In Interviews

Avoid saying:

- "I only created APIs."
- "I used JWT because it is popular."
- "Pagination was done in Angular after loading all records."
- "We handled security in the frontend."
- "I don't know how the database was designed."
- "I used caching everywhere."

Say instead:

- "I worked on both Angular UI and ASP.NET Core Web APIs."
- "JWT was used to secure stateless API calls, and RBAC controlled role-specific actions."
- "Pagination was applied server-side to reduce database, API, network, and rendering load."
- "Authorization was enforced in the API using user claims and roles."
- "The database had normalized master tables, transactional ticket tables, indexes, and audit history."
- "Caching was used for frequently accessed master data, not volatile ticket data."

## Chapter Summary

The Service Desk Portal is a strong interview project because it demonstrates real enterprise engineering:

- Full-stack development with Angular 16 and ASP.NET Core Web API.
- SQL Server database design with normalized entities and indexes.
- Secure authentication and authorization using JWT, refresh tokens, and RBAC.
- Clean Architecture, Repository Pattern, Dependency Injection, AutoMapper, and FluentValidation.
- Performance optimization through LINQ tuning, server-side pagination, DTO projection, indexing, and Memory Cache.
- Production readiness through Serilog, Global Exception Handling Middleware, Swagger, code reviews, deployments, and defect resolution.

If you can explain this project clearly, you can answer most 3+ year .NET full-stack interview questions around architecture, APIs, SQL, Angular, authentication, performance, and production support.
