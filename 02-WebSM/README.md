# WebSM - Web Staging Manager

## Introduction

WebSM, or Web Staging Manager, is different from the Service Desk Portal because it focuses on software deployment requests, machine configuration, environment provisioning, server access, and deployment workflows across development, testing, and staging environments.

The Service Desk Portal is primarily an IT ticketing and support workflow system. WebSM is closer to an enterprise staging and deployment operations system. It deals with requests related to software staging, machines, environments, server access, approvals, execution, and status tracking.

> Resume boundary: This document is based on the resume details for WebSM. The resume mentions Angular 14, PrimeNG, Bootstrap, ASP.NET Core Web API, Entity Framework Core, SQL Server, Stored Procedures, REST APIs, Windows Authentication, Windows Active Directory, SCCM, HTML5, CSS3, and TypeScript. It also mentions software requests, machine configuration, approval workflows, multi-level approval, execution, status tracking, bug fixing, production support, root cause analysis, and performance optimization.

## What Is Different From Service Desk Portal

| Area | Service Desk Portal | WebSM |
|---|---|---|
| Main business purpose | Incident management and service requests | Web staging, software deployment requests, machine configuration, environment provisioning |
| Primary users | Employees, support agents, approvers, managers | Requesters, approvers, deployment/staging teams, environment/server support teams |
| Frontend version | Angular 16 | Angular 14 |
| Authentication | JWT authentication and refresh token | Windows Authentication and Windows Active Directory |
| Main workflow | Ticket creation, assignment, SLA tracking, resolution | Request creation, multi-level approval, execution, deployment/status tracking |
| Main data | Tickets, comments, assignments, SLA, audit | Software requests, machines, environments, server access, approvals, execution status |
| Integration context | REST APIs inside service desk domain | REST APIs plus enterprise Windows AD/SCCM context |
| Database emphasis | Normalized ticketing schema and SLA dashboards | Stored procedures, views, deployment/machine/environment queries |
| Performance focus | Dashboard pagination, cache, LINQ optimization | LINQ optimization, stored procedures, views, data retrieval performance |
| Production work | Deployments and defect resolution | Bug fixing, production support, root cause analysis, performance optimization |

## Resume Source Facts

| Area | Resume-backed details |
|---|---|
| Application | WebSM, Web Staging Manager |
| Description | Enterprise Web Staging Management application |
| Business purpose | Manage software deployment requests, machine configuration, environment provisioning, server access, and deployment workflows |
| Environments | Development, testing, and staging environments |
| Frontend | Angular 14, PrimeNG, Bootstrap, HTML5, CSS3, TypeScript |
| Backend | ASP.NET Core Web API |
| Database | SQL Server, Entity Framework Core, Stored Procedures, Views |
| APIs | RESTful APIs |
| Authentication | Windows Authentication, Windows Active Directory |
| Enterprise platform/context | SCCM |
| Responsibilities | Developed/enhanced modules, designed/consumed APIs, optimized LINQ, stored procedures, views, workflow lifecycle, multi-level approval, execution, status tracking, bug fixing, production support, RCA, performance optimization |

## Business Problem

Large enterprises need controlled processes for staging and deployment. Software cannot simply be installed, deployed, or configured manually without request tracking, approval, environment readiness, server access validation, and execution status.

WebSM solves problems such as:

- How does a team request software deployment to a staging environment?
- Which machine or server is involved?
- Is the environment ready?
- Who approved the request?
- What is the current execution status?
- Was the machine configuration completed?
- Is server access available?
- Did the request fail during execution?
- What is the root cause of failure?

This makes WebSM different from a normal support ticket system. It is more focused on deployment operations and environment management.

## WebSM Workflow

```mermaid
flowchart TD
    A[Requester creates software/deployment request] --> B[Validate request details]
    B --> C[Select environment and machine details]
    C --> D[Submit request]
    D --> E[Multi-level approval]
    E --> F{Approved?}
    F -- No --> G[Rejected or returned]
    F -- Yes --> H[Execution queue]
    H --> I[Machine/environment/server access checks]
    I --> J[Deployment or staging execution]
    J --> K[Status tracking]
    K --> L{Completed?}
    L -- No --> M[Failure analysis and correction]
    M --> J
    L -- Yes --> N[Completed and closed]
```

## Key Modules

| Module | WebSM purpose |
|---|---|
| Software Request | Create and track software deployment or staging requests |
| Machine Configuration | Manage machines involved in staging/deployment |
| Environment Provisioning | Prepare development, testing, or staging environments |
| Server Access | Track access required for servers or machines |
| Approval Workflow | Multi-level approval before execution |
| Execution Tracking | Monitor execution status after approval |
| Production Support | Bug fixing, RCA, performance optimization |

## Authentication Difference

The biggest security difference from Service Desk Portal is authentication.

Service Desk Portal used:

- JWT authentication.
- Refresh token.
- RBAC.

WebSM used:

- Windows Authentication.
- Windows Active Directory.

In interviews, explain it like this:

> In WebSM, authentication was based on Windows Authentication and Windows Active Directory, so the application could identify enterprise users through their domain identity. This is different from the Service Desk Portal where JWT authentication and refresh tokens were used for API security.

## Windows Authentication Flow

```text
User opens WebSM in enterprise network
        |
        v
Browser sends Windows identity
        |
        v
ASP.NET Core receives authenticated domain user
        |
        v
Application maps domain user to application permissions
        |
        v
User accesses request, approval, or execution modules
```

## Database Difference

WebSM database design is different because it is built around deployment and staging operations.

Realistic WebSM tables may include:

- `SoftwareRequests`
- `Machines`
- `Environments`
- `ServerAccessRequests`
- `DeploymentApprovals`
- `DeploymentExecutions`
- `RequestStatusHistory`
- `ApplicationUsers`

The resume also specifically mentions SQL Server Stored Procedures and Views. So WebSM interviews should emphasize query optimization, stored procedures, views, joins, and EF Core LINQ optimization.

## Example WebSM Tables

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
    IsActive            BIT NOT NULL DEFAULT 1,
    CONSTRAINT FK_Machines_Environments FOREIGN KEY (EnvironmentId)
        REFERENCES dbo.Environments(EnvironmentId)
);

CREATE TABLE dbo.SoftwareRequests
(
    SoftwareRequestId   BIGINT IDENTITY(1,1) PRIMARY KEY,
    RequestNumber       NVARCHAR(30) NOT NULL UNIQUE,
    SoftwareName        NVARCHAR(200) NOT NULL,
    RequestedBy         NVARCHAR(150) NOT NULL,
    EnvironmentId       INT NOT NULL,
    MachineId           INT NULL,
    CurrentStatus       NVARCHAR(50) NOT NULL,
    CreatedOnUtc        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedOnUtc        DATETIME2 NULL,
    CONSTRAINT FK_SoftwareRequests_Environments FOREIGN KEY (EnvironmentId)
        REFERENCES dbo.Environments(EnvironmentId),
    CONSTRAINT FK_SoftwareRequests_Machines FOREIGN KEY (MachineId)
        REFERENCES dbo.Machines(MachineId)
);
```

## Stored Procedure Example

```sql
CREATE OR ALTER PROCEDURE dbo.usp_GetDeploymentRequestDashboard
    @EnvironmentId INT = NULL,
    @Status NVARCHAR(50) = NULL,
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
        sr.CurrentStatus,
        sr.CreatedOnUtc
    FROM dbo.SoftwareRequests sr
    INNER JOIN dbo.Environments e ON sr.EnvironmentId = e.EnvironmentId
    LEFT JOIN dbo.Machines m ON sr.MachineId = m.MachineId
    WHERE (@EnvironmentId IS NULL OR sr.EnvironmentId = @EnvironmentId)
      AND (@Status IS NULL OR sr.CurrentStatus = @Status)
    ORDER BY sr.CreatedOnUtc DESC
    OFFSET (@PageNumber - 1) * @PageSize ROWS
    FETCH NEXT @PageSize ROWS ONLY;
END;
```

## View Example

```sql
CREATE OR ALTER VIEW dbo.vw_WebSMRequestSummary
AS
SELECT
    sr.SoftwareRequestId,
    sr.RequestNumber,
    sr.SoftwareName,
    e.EnvironmentName,
    e.EnvironmentType,
    m.MachineName,
    sr.CurrentStatus,
    sr.RequestedBy,
    sr.CreatedOnUtc
FROM dbo.SoftwareRequests sr
INNER JOIN dbo.Environments e ON sr.EnvironmentId = e.EnvironmentId
LEFT JOIN dbo.Machines m ON sr.MachineId = m.MachineId;
```

## API Difference

Service Desk APIs are ticket-focused. WebSM APIs are staging/deployment-focused.

| API area | Example endpoint |
|---|---|
| Software requests | `POST /api/software-requests` |
| Request dashboard | `GET /api/software-requests` |
| Machine configuration | `GET /api/machines`, `PUT /api/machines/{id}` |
| Environment provisioning | `GET /api/environments` |
| Server access | `POST /api/server-access-requests` |
| Approval | `POST /api/software-requests/{id}/approve` |
| Execution | `POST /api/software-requests/{id}/execute` |
| Status tracking | `GET /api/software-requests/{id}/status-history` |

## API Request Example

```http
POST /api/software-requests HTTP/1.1
Content-Type: application/json
```

```json
{
  "softwareName": "Internal Reporting Application",
  "environmentId": 2,
  "machineId": 15,
  "businessJustification": "Required for staging validation before testing."
}
```

## API Response Example

```json
{
  "softwareRequestId": 5012,
  "requestNumber": "WSM-2026-005012",
  "status": "PendingApproval",
  "message": "Software request submitted successfully."
}
```

## Angular Difference

WebSM used Angular 14, not Angular 16. The frontend still used enterprise Angular concepts:

- Components.
- Services.
- Reactive forms.
- Routing.
- PrimeNG.
- Bootstrap.
- TypeScript.

But the screens are different:

| Service Desk screen | WebSM equivalent |
|---|---|
| Incident creation | Software request creation |
| Ticket dashboard | Deployment request dashboard |
| SLA dashboard | Deployment/status tracking dashboard |
| Ticket assignment | Execution or staging ownership |
| Approval workflow | Multi-level deployment approval |
| Master data dropdowns | Environment, machine, status dropdowns |

## Angular Folder Example

```text
src/app/features/websm/
|-- software-requests/
|   |-- request-create/
|   |-- request-list/
|   |-- request-detail/
|   |-- software-request.service.ts
|
|-- machine-configuration/
|   |-- machine-list/
|   |-- machine-detail/
|   |-- machine.service.ts
|
|-- environments/
|   |-- environment-list/
|   |-- environment.service.ts
|
|-- approvals/
|   |-- approval-list/
|   |-- approval-action/
```

## SCCM Context

The resume mentions SCCM. In interview language, keep this careful:

> WebSM was related to enterprise staging and deployment operations where SCCM was part of the environment/context for software and machine management. My work focused on Angular modules, ASP.NET Core Web APIs, EF Core, SQL Server queries, stored procedures, views, workflow, bug fixing, production support, and performance optimization.

Do not claim deep SCCM administration unless that is part of your actual experience.

## Production Support Difference

WebSM production issues are different from Service Desk Portal issues.

| Service Desk production issue | WebSM production issue |
|---|---|
| Ticket not created | Software request not submitted |
| SLA dashboard slow | Deployment request dashboard slow |
| User cannot assign ticket | Approver cannot approve deployment request |
| Ticket status wrong | Execution status not updated |
| Cache stale master data | Environment/machine list mismatch |
| Employee sees wrong ticket | User sees request outside allowed environment |

## Interview Answer: Explain WebSM

WebSM was an enterprise Web Staging Management application used to manage software deployment requests, machine configuration, environment provisioning, server access, and deployment workflows across development, testing, and staging environments. I worked on Angular 14 frontend modules and ASP.NET Core Web APIs with EF Core and SQL Server. I designed and consumed REST APIs for software requests, machine configuration, and approval workflows. I also optimized LINQ queries, stored procedures, and views to improve data retrieval performance. The workflow included request creation, multi-level approval, execution, and status tracking. Authentication was based on Windows Authentication and Windows Active Directory.

## Interview Question: How Is WebSM Different From Service Desk Portal?

Service Desk Portal was focused on IT incidents, service requests, ticket dashboards, SLA tracking, JWT authentication, RBAC, and ticket lifecycle management. WebSM was focused on staging and deployment operations, including software deployment requests, machine configuration, environment provisioning, server access, multi-level approval, execution, and status tracking. WebSM used Angular 14 and Windows Authentication with Active Directory, while Service Desk Portal used Angular 16 and JWT authentication with refresh tokens.

## Interview Question: What Was Your Role In WebSM?

I developed and enhanced enterprise modules using Angular, ASP.NET Core Web API, EF Core, and SQL Server. I designed and consumed REST APIs for software requests, machine configuration, and approval workflows. I optimized LINQ queries, stored procedures, and views to improve data retrieval performance. I also worked on workflow-driven request lifecycle, including request creation, multi-level approval, execution, status tracking, bug fixing, production support, root cause analysis, and performance optimization.

## Interview Question: Why Stored Procedures And Views Were Important?

WebSM had dashboard and reporting-style queries involving software requests, machines, environments, approvals, and execution status. Stored procedures and views helped centralize complex SQL joins and improve data retrieval performance. EF Core and LINQ were used in the application, but stored procedures and views were useful for optimized read scenarios.

## Scenario Question: Deployment Request Dashboard Is Slow

I would check the API response time, SQL query, stored procedure or view used by the dashboard, indexes on environment, status, and created date, and whether pagination is applied. I would also verify that the API returns only required fields to Angular and does not load unnecessary related data.

## Scenario Question: User Cannot Approve A Request

I would check Windows identity, Active Directory user mapping, approver configuration, current request status, approval level, and API logs. I would verify whether the request is assigned to that approver and whether it is in a state where approval is allowed.

## Scenario Question: Machine Configuration Data Is Wrong

I would check the machine record in SQL Server, environment mapping, API response, UI binding, and whether any stored procedure or view is returning stale or incorrect joined data. If SCCM-related context is involved, I would coordinate with the relevant support team rather than assuming the issue is only in WebSM code.

## Best Practices

- Explain WebSM as a deployment/staging workflow system, not a ticketing system.
- Mention Windows Authentication and Active Directory clearly.
- Emphasize stored procedures, views, joins, and query optimization.
- Connect Angular screens to software request and machine configuration workflows.
- Explain multi-level approval and execution status tracking.
- Be careful with SCCM: mention it as part of the enterprise context from the resume, not as deep admin ownership unless true.
- Avoid repeating Service Desk JWT, SLA, and Memory Cache details unless comparing differences.

## Common Mistakes

- Describing WebSM as another Service Desk Portal.
- Saying WebSM used JWT when the resume says Windows Authentication and Active Directory.
- Ignoring SCCM even though it is listed in the WebSM stack.
- Not explaining machine configuration or environment provisioning.
- Forgetting stored procedures and views.
- Claiming unsupported deployment tools or cloud platforms.

## Chapter Summary

WebSM is different because it is a Web Staging Management application, not a service desk ticketing portal. Its strongest interview points are:

- Software deployment requests.
- Machine configuration.
- Environment provisioning.
- Server access.
- Multi-level approval.
- Execution and status tracking.
- Windows Authentication and Active Directory.
- SCCM enterprise context.
- Angular 14 frontend.
- ASP.NET Core Web API backend.
- EF Core, SQL Server, stored procedures, views, and query optimization.

Use WebSM when the interviewer asks about deployment workflows, staging environments, Windows Authentication, stored procedures, views, production support, or root cause analysis.
