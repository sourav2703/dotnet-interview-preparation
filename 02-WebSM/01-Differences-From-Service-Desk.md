# 01 - Differences From Service Desk Portal

## Introduction

This file exists because WebSM should not be explained as a copy of the Service Desk Portal. Both are enterprise applications using Angular, ASP.NET Core Web API, EF Core, SQL Server, REST APIs, PrimeNG, Bootstrap, HTML5, CSS3, and TypeScript, but their business domains are different.

The Service Desk Portal is an IT ticketing and support application. WebSM is an enterprise Web Staging Management application for software deployment requests, machine configuration, environment provisioning, server access, and deployment workflows across development, testing, and staging environments.

## Quick Difference

If an interviewer asks how WebSM is different, answer:

> Service Desk Portal was focused on incidents, service requests, SLA tracking, ticket dashboards, JWT authentication, and RBAC. WebSM was focused on staging and deployment operations: software deployment requests, machine configuration, environment provisioning, server access, multi-level approval, execution, and status tracking. WebSM used Windows Authentication and Windows Active Directory, and the database work involved optimized LINQ queries, stored procedures, and views for data retrieval performance.

## Difference Matrix

| Topic | Service Desk Portal | WebSM |
|---|---|---|
| Business domain | IT support and ticketing | Web staging and deployment management |
| Request type | Incident, service request, problem, change request | Software deployment request, server access, machine/environment request |
| Main lifecycle | Create, assign, work, resolve, close | Create, approve, execute, track status |
| Approval | Ticket/service approval | Multi-level deployment approval |
| Dashboard | Ticket and SLA dashboard | Deployment request and execution dashboard |
| Environment focus | General IT support | Development, testing, staging environments |
| Machine focus | Not central | Machine configuration is central |
| Authentication | JWT and refresh token | Windows Authentication and Windows Active Directory |
| Angular version | Angular 16 | Angular 14 |
| Database emphasis | Ticket schema, SLA, audit, caching | Stored procedures, views, joins, machine/environment data |
| Enterprise context | Service desk operations | SCCM and staging/deployment operations |

## Business Flow Difference

### Service Desk Portal Flow

```text
Employee creates ticket
   |
   v
Ticket assigned
   |
   v
Support team works
   |
   v
SLA tracked
   |
   v
Resolved and closed
```

### WebSM Flow

```text
Requester creates software/staging request
   |
   v
Environment and machine details validated
   |
   v
Multi-level approval
   |
   v
Execution or deployment activity
   |
   v
Status tracking
   |
   v
Completed or failed with RCA
```

## Authentication Difference

Do not say WebSM used JWT unless you actually did. The resume says:

- Windows Authentication.
- Windows Active Directory.

Strong interview answer:

> WebSM used Windows Authentication and Active Directory, which is common in enterprise internal applications. The application could identify the logged-in domain user and use that identity for request and approval workflows.

## API Difference

WebSM APIs should be explained with deployment/staging terminology:

```text
POST /api/software-requests
GET  /api/software-requests
GET  /api/software-requests/{id}
POST /api/software-requests/{id}/approve
POST /api/software-requests/{id}/execute
GET  /api/machines
GET  /api/environments
POST /api/server-access-requests
```

## Database Difference

WebSM database examples should focus on:

- Software requests.
- Environments.
- Machines.
- Server access.
- Approvals.
- Execution status.
- Stored procedures.
- Views.

Do not over-focus on Service Desk concepts like ticket SLA unless comparing domains.

## Performance Difference

Service Desk performance was strongly tied to ticket dashboard pagination, cache, and API response size.

WebSM performance should be explained as:

- Optimized LINQ queries.
- SQL Server stored procedures.
- SQL Server views.
- Joins across request, machine, environment, and approval data.
- Faster data retrieval for dashboards and status tracking.

## SCCM Difference

SCCM appears in the WebSM tech stack, not in Service Desk Portal.

Safe interview wording:

> WebSM worked in an enterprise environment where SCCM was part of software and machine management context. My development work was around Angular modules, ASP.NET Core Web APIs, EF Core, SQL Server stored procedures, views, workflow, production support, and performance optimization.

## Production Support Difference

WebSM support issues may involve:

- Software request not submitted.
- Machine configuration mismatch.
- Environment data not loading.
- Approval level stuck.
- Execution status not updated.
- Stored procedure returning wrong data.
- Performance issue in request dashboard.
- RCA for deployment workflow failure.

## Interview Questions

### What is WebSM?

WebSM is an enterprise Web Staging Management application used to manage software deployment requests, machine configuration, environment provisioning, server access, and deployment workflows across development, testing, and staging environments.

### What technologies were used?

Angular 14, PrimeNG, Bootstrap, ASP.NET Core Web API, Entity Framework Core, SQL Server, Stored Procedures, REST APIs, Windows Authentication, Windows Active Directory, SCCM, HTML5, CSS3, and TypeScript.

### How is it different from Service Desk Portal?

Service Desk Portal is ticketing and SLA-focused. WebSM is staging and deployment workflow-focused. WebSM also uses Windows Authentication and Active Directory, while Service Desk Portal uses JWT and refresh token.

### What database work did you do?

I worked with EF Core, LINQ queries, SQL Server stored procedures, and views to improve data retrieval performance for software requests, machine configuration, approval workflow, and status tracking.

### What production support did you do?

I worked on bug fixing, production support, root cause analysis, and performance optimization. For issues, I checked API behavior, database data, stored procedures/views, workflow state, and user/request details.

## Final Interview Script

> WebSM was different from the Service Desk Portal because it was not mainly an incident ticketing system. It was a Web Staging Management application for software deployment requests, machine configuration, environment provisioning, server access, and deployment workflows across development, testing, and staging environments. I worked on Angular 14 modules, ASP.NET Core Web APIs, EF Core, SQL Server stored procedures and views, REST APIs, Windows Authentication, Active Directory, and SCCM-related enterprise context. The workflow included request creation, multi-level approval, execution, and status tracking. I also worked on bug fixing, root cause analysis, production support, and performance optimization.

## Chapter Summary

For WebSM interviews, focus only on what is different:

- Deployment/staging workflow instead of service desk ticketing.
- Windows Authentication and Active Directory instead of JWT.
- Software requests, machines, environments, server access, approvals, execution.
- Stored procedures and views as a stronger database topic.
- SCCM context.
- Production support and RCA for staging/deployment workflows.
