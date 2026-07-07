# 03 - Windows Authentication And Active Directory

## Introduction

Windows Authentication and Windows Active Directory are major WebSM differences. The Service Desk Portal used JWT authentication and refresh tokens, while the WebSM resume stack lists Windows Authentication and Windows Active Directory.

WebSM is an internal enterprise application. Windows Authentication allows the application to identify the currently logged-in domain user without implementing the same login/token flow used by an external-style API application.

> Resume boundary: The resume confirms Windows Authentication and Windows Active Directory. It does not specify the exact hosting configuration, directory lookup library, group names, or authorization implementation. The examples below explain common enterprise patterns without claiming a specific infrastructure setup.

## Authentication Difference

| Service Desk Portal | WebSM |
|---|---|
| User logs in through application | User is identified through enterprise Windows identity |
| JWT access token | Windows authenticated principal |
| Refresh token | Not the primary authentication pattern |
| Role claims in JWT | Application can map domain identity/groups to permissions |

## Why Windows Authentication Exists

WebSM is designed for users inside an enterprise environment. Windows Authentication can:

- Reuse enterprise identity.
- Avoid separate application passwords.
- Identify the domain user.
- Support internal access control.
- Connect request and approval actions to enterprise usernames.

## Authentication Flow

```mermaid
sequenceDiagram
    participant User
    participant Browser
    participant WebSM
    participant Application

    User->>Browser: Open WebSM
    Browser->>WebSM: Send Windows identity
    WebSM->>WebSM: Authenticate domain user
    WebSM->>Application: Provide authenticated principal
    Application->>Application: Map identity to permissions
    Application-->>Browser: Return authorized screen/data
```

## ASCII Flow

```text
Enterprise user signs in to workstation
        |
        v
User opens WebSM
        |
        v
Windows Authentication identifies DOMAIN\username
        |
        v
ASP.NET Core accesses User.Identity
        |
        v
Application checks user mapping or permissions
        |
        v
Request/approval/execution API is allowed or denied
```

## Reading Windows Identity

```csharp
[Authorize]
[HttpGet("current-user")]
public IActionResult GetCurrentUser()
{
    var userName = User.Identity?.Name;

    return Ok(new
    {
        userName,
        isAuthenticated = User.Identity?.IsAuthenticated == true
    });
}
```

Typical identity format:

```text
DOMAIN\username
```

## Current User Service

```csharp
public interface ICurrentWindowsUserService
{
    string UserName { get; }
    bool IsAuthenticated { get; }
}

public sealed class CurrentWindowsUserService : ICurrentWindowsUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentWindowsUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public string UserName =>
        _httpContextAccessor.HttpContext?.User.Identity?.Name
        ?? throw new UnauthorizedAccessException("Windows user is not available.");

    public bool IsAuthenticated =>
        _httpContextAccessor.HttpContext?.User.Identity?.IsAuthenticated == true;
}
```

## Application User Mapping

Windows Authentication identifies the user. The application may still need its own mapping for workflow responsibilities.

Example:

```sql
CREATE TABLE dbo.ApplicationUsers
(
    ApplicationUserId   INT IDENTITY(1,1) PRIMARY KEY,
    DomainUserName      NVARCHAR(150) NOT NULL UNIQUE,
    DisplayName         NVARCHAR(150) NOT NULL,
    Email               NVARCHAR(200) NULL,
    IsApprover          BIT NOT NULL DEFAULT 0,
    IsExecutionUser     BIT NOT NULL DEFAULT 0,
    IsActive            BIT NOT NULL DEFAULT 1
);
```

This table is an inferred application mapping example, not a claim about the exact production schema.

## Authentication vs Workflow Authorization

Windows Authentication answers:

> Which enterprise user is making the request?

The application still needs to answer:

- Can this user create software requests?
- Is this user the assigned approver?
- Can this user execute the request?
- Can this user edit machine configuration?
- Can this user view the selected environment?

## Approval Authorization

```csharp
var currentUserName = _currentUser.UserName;

var approval = await _dbContext.DeploymentApprovals
    .FirstOrDefaultAsync(
        x => x.DeploymentApprovalId == approvalId,
        cancellationToken);

if (approval == null)
{
    throw new NotFoundException("Approval request was not found.");
}

if (!string.Equals(
    approval.ApproverUserName,
    currentUserName,
    StringComparison.OrdinalIgnoreCase))
{
    throw new ForbiddenException(
        "You are not authorized to act on this approval.");
}
```

## Angular Difference

With Windows Authentication, Angular may call the API using the current enterprise session rather than adding a JWT Bearer token.

```typescript
getCurrentUser(): Observable<CurrentUser> {
  return this.http.get<CurrentUser>(
    `${this.baseUrl}/api/users/current`,
    { withCredentials: true }
  );
}
```

Whether `withCredentials` is required depends on hosting and browser configuration. Explain it as an implementation consideration, not an absolute claim about the project.

## API Example

```http
GET /api/software-requests HTTP/1.1
```

The server identifies the Windows-authenticated user and applies application authorization rules.

## Active Directory Context

Active Directory provides enterprise identity information. WebSM may use the domain identity to:

- Identify requester.
- Identify approver.
- Record who executed an action.
- Display enterprise username.
- Map user to application permissions.

Do not claim detailed Active Directory administration unless it was part of your actual responsibilities.

## Windows Authentication And Logging

```csharp
_logger.LogInformation(
    "Software request {RequestNumber} submitted by Windows user {UserName}",
    request.RequestNumber,
    currentUser.UserName);
```

Never log passwords or sensitive authentication headers.

## Windows Authentication And Audit

```sql
CREATE TABLE dbo.RequestStatusHistory
(
    RequestStatusHistoryId BIGINT IDENTITY(1,1) PRIMARY KEY,
    SoftwareRequestId      BIGINT NOT NULL,
    OldStatus              NVARCHAR(50) NULL,
    NewStatus              NVARCHAR(50) NOT NULL,
    ChangedByDomainUser    NVARCHAR(150) NOT NULL,
    ChangedOnUtc           DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
```

## Production Issues

| Issue | Investigation |
|---|---|
| User appears unauthenticated | Check enterprise access/hosting configuration and browser context |
| Wrong user name | Check domain identity formatting |
| Approver receives 403 | Check application approver mapping and current request level |
| Role change not reflected | Check application mapping or directory/group information |
| Angular API call fails | Check credentials behavior, API access, and server logs |

## Best Practices

- Use enterprise identity instead of separate passwords for internal applications where appropriate.
- Treat authentication and application authorization separately.
- Record domain username for request, approval, and execution actions.
- Compare usernames consistently.
- Do not trust Angular-only authorization.
- Do not expose directory or authentication details in error responses.
- Keep application-specific permissions explicit.

## Common Mistakes

- Saying Windows Authentication is the same as JWT.
- Assuming authenticated users can perform every action.
- Not validating that the current user is the assigned approver.
- Storing or logging sensitive authentication information.
- Claiming deep Active Directory administration without actual experience.

## Interview Questions

### How did authentication work in WebSM?

WebSM used Windows Authentication and Windows Active Directory. The application identified the logged-in enterprise domain user and used that identity for request, approval, and execution workflows.

### How is it different from JWT?

JWT authentication issues a token that Angular sends to APIs. Windows Authentication uses the enterprise Windows identity and authenticated principal. WebSM used Windows Authentication, while the Service Desk Portal used JWT and refresh tokens.

### Is Windows Authentication enough for authorization?

No. It identifies the user, but the application still needs to check whether that user is allowed to approve, execute, or view a particular request.

### How did you identify the current user in ASP.NET Core?

The current Windows identity can be read from `User.Identity.Name` or through a current-user service using `IHttpContextAccessor`.

## Scenario Questions

### Approver Gets Forbidden

Check the authenticated domain user, assigned approver username, approval level, request status, and application permission mapping.

### Current User Is Empty

Check whether Windows Authentication is enabled in the environment, whether the request is authenticated, and whether the browser/API communication sends enterprise credentials correctly.

### User Can View Unauthorized Environment

Authentication succeeded, but authorization filtering is missing. Add backend environment/request visibility rules.

## Final Interview Script

> WebSM used Windows Authentication and Windows Active Directory because it was an internal enterprise application. The backend could identify the logged-in domain user through the authenticated principal. That identity was used to record request creation, approval, and execution actions. Authentication identified the user, while application-level checks controlled whether the user could approve or execute a specific request. This was different from the Service Desk Portal, which used JWT authentication and refresh tokens.

## Chapter Summary

The key WebSM security difference is Windows Authentication with Active Directory:

- Enterprise domain identity.
- No Service Desk-style JWT flow.
- Application authorization still required.
- Domain username used for request and approval traceability.
- Backend checks remain the security boundary.
