# 17 - Scenario Based Questions

## Introduction

Scenario-based questions test whether you can apply your project experience to real situations. For the Service Desk Portal, these questions usually focus on Angular, ASP.NET Core Web API, EF Core, SQL Server, JWT, RBAC, Memory Cache, Serilog, exception handling, production support, and performance optimization.

Use these answers as interview patterns. Do not memorize word-for-word. Understand the reasoning.

## Scenario 1: Dashboard Is Slow

### Question

The ticket dashboard is taking 3 seconds to load. How will you troubleshoot and fix it?

### Answer

I would first identify whether the delay is in Angular, API, or SQL Server. I would check Serilog request logs for endpoint response time. Then I would inspect the ticket search API and verify that server-side pagination is applied before materializing data. I would check LINQ query shape, avoid unnecessary `Include`, use `AsNoTracking`, project into DTOs, and verify indexes on status, priority, support group, requester, and created date. I would also check response payload size and Angular rendering.

### Follow-Up

If API is fast but UI is slow, check Angular table rendering, number of rows, duplicate API calls, and client-side filtering.

## Scenario 2: Employee Can See Another Employee's Ticket

### Answer

This is a security issue. I would check backend authorization and query filters. For Employee role, the API should filter tickets by `RequesterUserId` from JWT claims. I would not fix this only in Angular because users can call APIs directly. I would add or verify tests for employee visibility.

## Scenario 3: User Gets 403 On Assignment

### Answer

I would check the user's JWT role claims and endpoint authorization. Ticket assignment should be allowed only for SupportLead or Admin. If the user is not in those roles, `403 Forbidden` is correct. If the user should have access, I would check role mapping in SQL Server and whether the token has updated claims.

## Scenario 4: Token Expires During Work

### Answer

The API returns `401 Unauthorized` when the access token expires. Angular interceptor can call the refresh token API to get a new access token and retry the request. If refresh fails, Angular should clear tokens and redirect to login.

## Scenario 5: Dropdown Shows Old Priority

### Answer

Since master data is cached using Memory Cache, stale data may remain after an admin update. I would remove the cache key after updating priority data or use an appropriate expiration policy.

## Scenario 6: Ticket Creation Fails

### Answer

I would check Angular form validation, API validation errors, Serilog logs, and database insert behavior. If validation fails, API should return `400 Bad Request`. If there is an unexpected issue, middleware should return a safe `500` response and log details.

## Scenario 7: Approval Not Visible To Approver

### Answer

I would check whether the approval record exists, whether `ApproverUserId` is correct, whether approval status is Pending, whether the approver has the correct role, and whether the approval API query filters correctly.

## Scenario 8: SLA Count Is Wrong

### Answer

I would compare the SLA dashboard query and ticket list query. I would check due dates, terminal statuses, support group filters, UTC handling, and breach calculation logic.

## Scenario 9: API Returns Stack Trace To Angular

### Answer

That is a security issue. Global Exception Handling Middleware should log internal exception details using Serilog and return a safe response with error code, message, and trace id.

## Scenario 10: Two Agents Update Same Ticket

### Answer

This can cause concurrency conflict. If `RowVersion` is used, EF Core can detect concurrent updates and return `409 Conflict`. The UI should ask the user to reload.

## Scenario 11: Page Load Time Increased After New Filter

### Answer

I would inspect the new filter query. The filter may not be indexed or may cause inefficient SQL. I would check generated SQL, execution plan, index usage, and whether filtering happens before pagination.

## Scenario 12: Master Data API Is Called Too Often

### Answer

I would cache stable master data on the backend using Memory Cache. Angular should also avoid duplicate calls where possible, but SQL Server remains the source of truth.

## Scenario 13: Employee Calls Approval API Directly

### Answer

The backend should return `403 Forbidden` because approval requires Approver or Admin role. Angular hiding the approval screen is not enough.

## Scenario 14: Production Error With Trace Id

### Answer

I would use the trace id to search Serilog logs, identify endpoint, exception, user, and request context. Then I would reproduce, identify root cause, fix, test, review, deploy, and monitor.

## Scenario 15: Ticket Dashboard Payload Is Too Large

### Answer

Use list DTOs instead of full ticket details. Do not return comments, audit logs, or full description on list screen unless required. Use detail API for full ticket data.

## Scenario 16: User Role Changed But UI Still Shows Old Menu

### Answer

If roles are stored in JWT or frontend state, the user may need a refreshed token or re-login. Backend should still enforce correct authorization.

## Scenario 17: Query Uses Too Many Includes

### Answer

For dashboard list APIs, avoid unnecessary `Include`. Use projection into DTOs so EF Core generates SQL for only required fields.

## Scenario 18: Refresh Token Misuse

### Answer

Refresh tokens should be stored securely, preferably as hashes, with expiry and revocation. On logout, refresh token should be revoked. Access tokens should remain short-lived.

## Scenario 19: User Says Ticket Status Changed Automatically

### Answer

I would check `TicketAuditLogs` for status changes and Serilog logs for the related endpoint. Audit logs should show old status, new status, user, and timestamp.

## Scenario 20: API Returns 200 For Validation Error

### Answer

That is not ideal. Validation errors should return `400 Bad Request` with field-level errors. Correct HTTP status codes help Angular and API consumers handle errors properly.

## Scenario 21: Support Agent Cannot See Assigned Ticket

### Answer

Check assignment record, current owner, support group, dashboard filters, role claims, and backend visibility query.

## Scenario 22: SQL Server CPU High During Business Hours

### Answer

Check slow queries, dashboard endpoints, missing indexes, repeated master data queries, large scans, and whether pagination is applied. Memory Cache can reduce repeated lookup queries.

## Scenario 23: Angular Form Allows Invalid Submission

### Answer

Fix reactive form validators and mark controls as touched before submit. Backend FluentValidation must still reject invalid data.

## Scenario 24: Approval Was Rejected By Mistake

### Answer

Check approval audit trail and remarks. Whether reversal is allowed depends on business rules. If supported, create a controlled workflow such as reopening or resubmitting approval.

## Scenario 25: New Deployment Breaks Login

### Answer

Check JWT configuration, issuer, audience, signing key, API configuration, Angular API base URL, and logs.

## Scenario 26: User Cannot Access SLA Dashboard

### Answer

Check whether user has SupportLead, Manager, or Admin role, whether Angular route guard is configured correctly, and whether API authorization allows the role.

## Scenario 27: Cache Improves One API But Dashboard Still Slow

### Answer

Memory Cache helps master data APIs, not necessarily dashboard queries. Dashboard performance depends on pagination, indexes, query optimization, and payload size.

## Scenario 28: Ticket Number Duplicate Error

### Answer

Ensure unique constraint on `TicketNumber` and review ticket number generation under concurrent requests.

## Scenario 29: Swagger API Works But Angular Fails

### Answer

Check Angular request payload, headers, JWT interceptor, API base URL, route, CORS if applicable, and error response.

## Scenario 30: Production Fix Needed Quickly

### Answer

Even for urgent fixes, I would identify root cause, make minimal safe change, test in lower environment if possible, get review, deploy with coordination, and monitor logs after release.

## Final Scenario Answer Pattern

Use this structure:

1. Clarify symptom.
2. Identify affected layer.
3. Check logs and data.
4. Reproduce.
5. Find root cause.
6. Fix safely.
7. Test and review.
8. Deploy and monitor.

## Chapter Summary

Scenario questions test practical engineering. Strong answers connect business flow, Angular, API, SQL Server, security, performance, logging, and production support.
