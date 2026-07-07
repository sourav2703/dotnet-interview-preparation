# 05 - API Design

## Introduction

The REST API exposes deployment resources and business actions to Angular. Good API design makes workflow intent explicit, validates untrusted input, authorizes every action, and returns predictable errors.

## Resource Model

| Resource | Base route |
|---|---|
| Deployment requests | `/api/deployment-requests` |
| Approval work queue | `/api/approvals` |
| Releases | `/api/releases` |
| Environments | `/api/environments` |
| Status history | `/api/deployment-requests/{id}/history` |

## Endpoint Catalogue

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/deployment-requests` | Filtered, paged list |
| `GET` | `/api/deployment-requests/{id}` | Request details |
| `POST` | `/api/deployment-requests` | Create draft |
| `PUT` | `/api/deployment-requests/{id}` | Update editable draft |
| `POST` | `/api/deployment-requests/{id}/submit` | Submit for approval |
| `POST` | `/api/deployment-requests/{id}/approvals/current/approve` | Approve current step |
| `POST` | `/api/deployment-requests/{id}/approvals/current/reject` | Reject current step |
| `POST` | `/api/deployment-requests/{id}/start` | Start execution |
| `POST` | `/api/deployment-requests/{id}/complete` | Record success |
| `POST` | `/api/deployment-requests/{id}/fail` | Record failure |
| `GET` | `/api/approvals/my-pending` | Current user's queue |
| `GET` | `/api/environments?activeOnly=true` | Environment lookup |

## Create Request

```http
POST /api/deployment-requests
Content-Type: application/json
Authorization: Bearer {access-token}
```

```json
{
  "releaseId": 128,
  "environmentId": 3,
  "plannedStartUtc": "2026-07-12T18:30:00Z",
  "implementationPlan": "Deploy approved package and verify health checks.",
  "rollbackPlan": "Restore the previous approved package."
}
```

```http
HTTP/1.1 201 Created
Location: /api/deployment-requests/4821
```

```json
{
  "id": 4821,
  "requestNumber": "DEP-2026-004821",
  "status": "Draft",
  "rowVersion": "AAAAAAAAB9E="
}
```

## Search And Pagination

```http
GET /api/deployment-requests?status=PendingApproval&environmentId=3&page=1&pageSize=25&sort=-createdUtc
```

```json
{
  "items": [
    {
      "id": 4821,
      "requestNumber": "DEP-2026-004821",
      "releaseName": "Customer Portal 2026.07",
      "environmentName": "Staging",
      "status": "PendingApproval",
      "plannedStartUtc": "2026-07-12T18:30:00Z"
    }
  ],
  "page": 1,
  "pageSize": 25,
  "totalCount": 1
}
```

Limit `pageSize` on the server to prevent expensive unbounded queries.

## Approval Request

```http
POST /api/deployment-requests/4821/approvals/current/approve
Content-Type: application/json
Authorization: Bearer {access-token}
If-Match: "AAAAAAAAB9E="
```

```json
{
  "comments": "Release evidence reviewed and approved."
}
```

The actor identity must come from the authenticated principal, never from an `approvedBy` property in the body.

## Controller Example

```csharp
[ApiController]
[Route("api/deployment-requests")]
public sealed class DeploymentRequestsController : ControllerBase
{
    private readonly IDeploymentRequestService _service;

    public DeploymentRequestsController(IDeploymentRequestService service)
        => _service = service;

    [HttpPost]
    public async Task<ActionResult<DeploymentRequestCreatedResponse>> Create(
        CreateDeploymentRequestRequest request,
        CancellationToken cancellationToken)
    {
        var actor = User.Identity?.Name
            ?? throw new UnauthorizedAccessException();

        var result = await _service.CreateAsync(request, actor, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<DeploymentRequestDetailsDto>> GetById(
        int id,
        CancellationToken cancellationToken)
        => Ok(await _service.GetByIdAsync(id, cancellationToken));

    [HttpPost("{id:int}/submit")]
    public async Task<ActionResult<DeploymentRequestStateDto>> Submit(
        int id,
        CancellationToken cancellationToken)
        => Ok(await _service.SubmitAsync(id, User.Identity!.Name!, cancellationToken));
}
```

Controllers translate HTTP; application services own workflow.

## Validation

```csharp
public sealed class CreateDeploymentRequestRequest
{
    [Range(1, int.MaxValue)]
    public int ReleaseId { get; init; }

    [Range(1, int.MaxValue)]
    public int EnvironmentId { get; init; }

    public DateTimeOffset PlannedStartUtc { get; init; }

    [Required, StringLength(4000, MinimumLength = 10)]
    public string ImplementationPlan { get; init; } = string.Empty;

    [Required, StringLength(4000, MinimumLength = 10)]
    public string RollbackPlan { get; init; } = string.Empty;
}
```

Data annotations validate shape. Application rules still verify environment activity, valid dates, permissions, and current state.

## Status Codes

| Code | Meaning in this portal |
|---|---|
| `200 OK` | Successful query or workflow action with response |
| `201 Created` | Draft created |
| `204 No Content` | Update completed without response body |
| `400 Bad Request` | Invalid syntax or validation |
| `401 Unauthorized` | Missing or invalid authentication |
| `403 Forbidden` | Authenticated but not allowed |
| `404 Not Found` | Resource does not exist or is not visible |
| `409 Conflict` | Stale row version, duplicate, or invalid current state |
| `500 Internal Server Error` | Unexpected failure with no internal detail exposed |

## Problem Details

```json
{
  "type": "https://deployment-portal/errors/concurrency-conflict",
  "title": "The request was changed by another user.",
  "status": 409,
  "detail": "Reload the latest request before trying again.",
  "instance": "/api/deployment-requests/4821/approvals/current/approve",
  "traceId": "00-4bf92f3577b34da6-00f067aa0ba902b7-00"
}
```

## Swagger / OpenAPI Example

```csharp
[ProducesResponseType(typeof(DeploymentRequestCreatedResponse), StatusCodes.Status201Created)]
[ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public async Task<ActionResult<DeploymentRequestCreatedResponse>> Create(...)
```

Swagger is useful as a design and testing aid, but it is not listed specifically for this project in the resume. Present it as a standard implementation example unless confirmed.

## Authorization Rules

| Action | Example rule |
|---|---|
| Edit draft | Request owner or authorized coordinator |
| Submit | Request owner with complete required data |
| Approve | Assigned active approver at current level |
| Reject | Assigned active approver at current level |
| Start | Authorized deployment/coordinator role and Ready status |
| Complete/fail | Authorized execution role and InProgress status |

## Versioning And Compatibility

For a controlled internal client, additive DTO evolution may be enough. Introduce explicit API versioning when multiple clients or breaking changes require parallel contracts. Never silently repurpose an existing field.

## Security Considerations

- Enforce HTTPS.
- validate and constrain every input.
- derive actor identity from trusted authentication.
- apply object-level authorization.
- do not expose stack traces or connection details.
- avoid logging tokens and sensitive plans.
- configure CORS only for known frontend origins.

## Common Mistakes

- One endpoint that accepts any status.
- returning `200 OK` for every failure.
- trusting `approvedBy` from the browser.
- exposing EF Core entities.
- returning all rows to let Angular paginate.
- no cancellation token for async database work.
- documenting Swagger as a project fact without evidence.

## Interview Questions

### Why use action endpoints for approval?

Approval is a domain command with rules, authorization, and side effects. `/approve` expresses intent more clearly than a generic status update.

### How do you distinguish `401` and `403`?

`401` means valid authentication is missing. `403` means identity is known but the user lacks permission for that action.

### How do you prevent over-posting?

Accept purpose-specific request DTOs containing only editable fields, then map them through an application use case. Never bind a persistence entity directly.

### Why return `409 Conflict`?

It communicates that the request was structurally valid but conflicts with current server state, such as stale concurrency data or an already-completed approval.

## Scenario Question

**Angular retries an approval after a timeout, but the first call succeeded.**

The second call must not create a second decision. The domain checks that the step is still pending, and the API can support an idempotency key for robust retry behavior. It returns the current result or a clear conflict rather than repeating side effects.

## Chapter Summary

The API exposes resources for reading and explicit commands for workflow changes. It combines request validation, trusted identity, server-side authorization, concurrency handling, meaningful status codes, and consistent problem responses.
