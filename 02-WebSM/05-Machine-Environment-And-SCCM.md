# 05 - Machine, Environment And SCCM Context

## Introduction

Machine configuration, environment provisioning, server access, and SCCM context are WebSM-specific topics. They do not belong to the core Service Desk Portal explanation.

The resume describes WebSM as an enterprise application for managing software deployment requests, machine configuration, environment provisioning, server access, and deployment workflows across development, testing, and staging environments. SCCM is listed in the WebSM technology/context stack.

> Resume boundary: This chapter treats SCCM as part of the enterprise software and machine management context. It does not claim SCCM administration, package creation, or infrastructure ownership that is not stated in the resume.

## Environment Management

WebSM works across:

- Development environments.
- Testing environments.
- Staging environments.

An environment record can contain:

- Environment name.
- Environment type.
- Active status.
- Associated machines.
- Availability for requests.

```sql
CREATE TABLE dbo.Environments
(
    EnvironmentId       INT IDENTITY(1,1) PRIMARY KEY,
    EnvironmentName     NVARCHAR(100) NOT NULL,
    EnvironmentType     NVARCHAR(50) NOT NULL,
    IsActive            BIT NOT NULL DEFAULT 1
);
```

## Machine Configuration

Machine configuration is central to WebSM because deployment requests need a target.

```sql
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
```

## Machine And Environment Flow

```mermaid
flowchart TD
    A[User selects environment] --> B[API loads active machines]
    B --> C[User selects target machine]
    C --> D[Application validates machine belongs to environment]
    D --> E[Request submitted]
    E --> F[Approval]
    F --> G[Execution uses selected target context]
```

## Angular Dependent Dropdown

```typescript
onEnvironmentChanged(environmentId: number): void {
  this.machineService.getMachinesByEnvironment(environmentId)
    .subscribe(machines => {
      this.machines = machines;
      this.softwareRequestForm.patchValue({ machineId: null });
    });
}
```

## Machine API

```http
GET /api/environments/2/machines HTTP/1.1
```

```json
[
  {
    "machineId": 15,
    "machineName": "STG-WEB-015",
    "environmentName": "Staging",
    "isActive": true
  }
]
```

## Backend Validation

The API should validate that the selected machine belongs to the selected environment.

```csharp
var machineExists = await _dbContext.Machines
    .AsNoTracking()
    .AnyAsync(
        x => x.MachineId == request.MachineId &&
             x.EnvironmentId == request.EnvironmentId &&
             x.IsActive,
        cancellationToken);

if (!machineExists)
{
    throw new ValidationException(
        "The selected machine is not valid for the selected environment.");
}
```

## Environment Provisioning

Environment provisioning in WebSM should be explained as managing or requesting the setup needed for a development, testing, or staging environment.

Possible workflow information:

- Target environment.
- Required machine.
- Required software.
- Required access.
- Approval status.
- Provisioning status.

Avoid claiming infrastructure automation tools that are not in the resume.

## Server Access

Server access can be part of the deployment request workflow.

```sql
CREATE TABLE dbo.ServerAccessRequests
(
    ServerAccessRequestId BIGINT IDENTITY(1,1) PRIMARY KEY,
    SoftwareRequestId     BIGINT NOT NULL,
    MachineId             INT NOT NULL,
    RequestedForUser      NVARCHAR(150) NOT NULL,
    AccessStatus          NVARCHAR(50) NOT NULL,
    RequestedOnUtc        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CompletedOnUtc        DATETIME2 NULL
);
```

## Server Access API

```http
POST /api/server-access-requests HTTP/1.1
Content-Type: application/json
```

```json
{
  "softwareRequestId": 5012,
  "machineId": 15,
  "requestedForUser": "DOMAIN\\developer"
}
```

## SCCM Context

SCCM is commonly associated with enterprise software and machine management. In the WebSM interview story, mention it carefully:

> SCCM was part of the enterprise environment for software and machine management. WebSM handled the request, approval, machine/environment data, and status-tracking workflow. My development work focused on Angular, ASP.NET Core Web API, EF Core, SQL Server, stored procedures, views, workflow, bug fixing, and performance optimization.

This wording is accurate to the resume without overstating SCCM responsibilities.

## What Not To Claim

Do not claim unless it is true:

- SCCM server administration.
- SCCM package creation.
- SCCM infrastructure design.
- Endpoint administration.
- Deployment automation ownership.

## Production Issues

| Issue | Investigation |
|---|---|
| Machine not listed | Check active flag and environment mapping |
| Wrong machine shown | Check API filter by environment |
| Server access stuck | Check access request status and workflow |
| Execution targets wrong environment | Validate request/machine relationship |
| SCCM-related result unclear | Coordinate with relevant support team and inspect WebSM status data |

## Best Practices

- Validate machine-environment relationship in backend.
- Show only active machines.
- Keep environment and machine master data consistent.
- Record domain user for access requests.
- Track server access status.
- Keep SCCM explanation within actual development responsibility.
- Use stored procedures/views where complex reads require them.

## Common Mistakes

- Allowing machine from one environment to be selected for another.
- Trusting Angular dropdown without backend validation.
- Hard-coding environment names.
- Claiming SCCM administration without experience.
- Mixing access status with deployment execution status.

## Interview Questions

### What machine configuration work was involved?

WebSM included modules and APIs for managing machine information associated with development, testing, and staging environments. Requests could select or reference the target machine required for staging or deployment.

### What is environment provisioning in WebSM?

It is the workflow of preparing or requesting the required environment, machine, software, and access information before deployment or staging execution.

### How was SCCM involved?

SCCM was part of the enterprise software and machine management context. My work focused on WebSM application modules, APIs, database queries, workflow, production support, and performance optimization.

### How do you validate machine selection?

The backend checks that the machine exists, is active, and belongs to the selected environment.

## Scenario Questions

### Machine Does Not Appear In Dropdown

Check environment selection, machine active status, machine-environment mapping, API response, and Angular binding.

### Request Targets Wrong Environment

Add backend validation that machine and environment match, and review stored request data.

### Server Access Is Pending

Check server access request status, assigned workflow responsibility, Windows user information, and logs.

## Final Interview Script

> A key WebSM difference was its focus on machines and environments. The application managed software requests across development, testing, and staging environments, with machine configuration and server access as part of the workflow. Angular loaded environment-specific machine data through ASP.NET Core APIs, and the backend validated that the selected machine belonged to the target environment. SCCM was part of the enterprise software and machine management context, while my work focused on the WebSM application, APIs, SQL Server, workflow, production support, and query optimization.

## Chapter Summary

WebSM-specific infrastructure-domain topics are:

- Development, testing, and staging environments.
- Machine configuration.
- Environment provisioning.
- Server access.
- SCCM enterprise context.
