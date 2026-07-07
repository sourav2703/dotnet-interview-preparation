# 07 - WebSM Interview Questions

## Introduction

This chapter contains only WebSM-specific interview questions. General Angular, ASP.NET Core, EF Core, SQL Server, and REST questions are already covered in the Service Desk Portal documentation.

## Project Questions

### What is WebSM?

WebSM, or Web Staging Manager, is an enterprise application used to manage software deployment requests, machine configuration, environment provisioning, server access, and deployment workflows across development, testing, and staging environments.

### What was your role?

I developed and enhanced Angular and ASP.NET Core modules, designed and consumed REST APIs, optimized EF Core LINQ queries, stored procedures, and views, worked on multi-level approval, execution, status tracking, bug fixing, production support, RCA, and performance optimization.

### What was the technology stack?

Angular 14, PrimeNG, Bootstrap, ASP.NET Core Web API, Entity Framework Core, SQL Server, Stored Procedures, REST APIs, Windows Authentication, Windows Active Directory, SCCM, HTML5, CSS3, and TypeScript.

## Difference Questions

### How is WebSM different from Service Desk Portal?

Service Desk Portal is focused on incidents, service requests, ticket assignment, SLA tracking, JWT, and RBAC. WebSM is focused on staging and deployment workflows, software requests, machine configuration, environments, server access, multi-level approval, execution, and status tracking. WebSM uses Windows Authentication and Active Directory.

### Why does WebSM use Windows Authentication?

It is an internal enterprise application, so Windows Authentication can identify the logged-in domain user and connect requests and approvals to enterprise identity.

## Workflow Questions

### Explain the WebSM workflow.

The requester creates a software or deployment request with environment, machine, server access, and business details. The request passes through multi-level approval. After approval, it moves to execution. The execution team performs the activity and updates status to completed or failed.

### What is multi-level approval?

It means the request must be approved by more than one approval level before execution. The backend must prevent execution until all required approvals are complete.

### How do you validate workflow transitions?

The backend checks current status, approval completion, authenticated user, and requested target status before updating the request.

## Windows Authentication Questions

### How do you get current Windows user in ASP.NET Core?

The authenticated user can be read from `User.Identity.Name`, typically in `DOMAIN\username` format, or through a current-user service using `IHttpContextAccessor`.

### Is Windows Authentication the same as authorization?

No. Windows Authentication identifies the user. The application still decides whether the user can approve, execute, or view a specific request.

### How do you secure an approval action?

The backend checks that the current Windows user matches the assigned approver and that the request is at the correct approval level.

## Database Questions

### What tables are important in WebSM?

Software requests, environments, machines, server access requests, deployment approvals, deployment executions, and request status history.

### Why use stored procedures?

Stored procedures are useful for complex reusable dashboard, approval, and reporting queries where explicit SQL control helps performance and consistency.

### Why use views?

Views centralize repeated joins across software requests, environments, and machines and provide a consistent read model.

### How did you optimize queries?

I used optimized LINQ, `AsNoTracking`, projection, pagination, stored procedure/view tuning, indexes, and returned only required columns.

## Machine And Environment Questions

### How do you validate a machine belongs to an environment?

The backend checks that the machine exists, is active, and has the selected `EnvironmentId`.

### What environments did WebSM manage?

The resume describes development, testing, and staging environments.

### What is server access workflow?

It tracks access required for a machine or server before the deployment or staging activity can proceed.

## SCCM Questions

### How was SCCM involved?

SCCM was part of the enterprise software and machine management context. My work focused on the WebSM application modules, APIs, database queries, workflow, production support, and performance optimization.

### Did you administer SCCM?

Answer based on actual experience. Do not claim administration if your role was application development around the WebSM workflow.

## Production Support Questions

### How do you investigate a stuck approval?

Check request status, approval records, approval level, assigned approver, Windows identity, API logs, and whether previous approval completed.

### How do you investigate a slow dashboard?

Check API elapsed time, stored procedure/view or LINQ query, indexes, filters, pagination, payload size, and Angular rendering.

### How do you perform RCA?

Collect request number, user, environment, machine, status, error, and time. Check logs, API, database, workflow, stored procedure/view, identify root cause, fix, test, review, deploy, and monitor.

## Scenario Questions

### Request Is Approved But Cannot Execute

Check all approval levels, request status, execution permission, machine/environment readiness, and server access status.

### Wrong Machine Appears In Dropdown

Check environment filter, machine mapping, active status, API response, and Angular dependent dropdown logic.

### Stored Procedure Is Fast But API Is Slow

Check EF Core mapping, additional queries, response transformation, serialization, and payload size.

### API Works But Angular Shows No Data

Check DTO property names, TypeScript model, subscription handling, table binding, and filters.

### User Is Authenticated But Cannot Approve

Check application authorization, assigned approver, approval level, and request state.

## Rapid-Fire Comparison

| Question | WebSM answer |
|---|---|
| Angular version | Angular 14 |
| Authentication | Windows Authentication |
| Enterprise identity | Windows Active Directory |
| Main workflow | Request, multi-level approval, execution, status |
| Main data | Software, environments, machines, access, approvals |
| SQL emphasis | Stored procedures and views |
| Enterprise context | SCCM |
| Support work | Bug fixing, RCA, performance optimization |

## Final WebSM Pitch

> WebSM was an enterprise Web Staging Management application used to manage software deployment requests, machine configuration, environment provisioning, server access, and deployment workflows across development, testing, and staging environments. I worked on Angular 14, ASP.NET Core Web API, EF Core, SQL Server stored procedures and views, REST APIs, Windows Authentication, Active Directory, and SCCM-related enterprise context. I developed and enhanced modules for software requests, machine configuration, approval workflow, execution, and status tracking. I also worked on optimized LINQ queries, bug fixing, production support, root cause analysis, and performance optimization.

## Chapter Summary

For WebSM, emphasize only the differences:

- Deployment and staging domain.
- Windows Authentication and Active Directory.
- Multi-level approval.
- Machines, environments, server access.
- Stored procedures and views.
- SCCM context.
- Execution status and RCA.
