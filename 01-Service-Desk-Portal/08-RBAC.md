# 08 - RBAC

## Introduction

RBAC stands for Role-Based Access Control. In the Service Desk Portal, RBAC controls what each user can see and what actions they can perform after authentication. The resume explicitly mentions JWT Authentication, Refresh Token, Role-Based Access Control, Angular, ASP.NET Core Web API, SQL Server, Clean Architecture, Repository Pattern, and secure API access.

JWT answers who the user is. RBAC answers what the user is allowed to do.

This chapter explains RBAC in the Service Desk Portal from the frontend, backend, database, and interview perspective. It also explains a crucial production-grade security point: Angular can improve user experience by hiding screens or buttons, but the backend API must enforce the real authorization rules.

> Resume boundary: The resume confirms RBAC but does not list exact role names. The role examples below are realistic for the described Service Desk Portal: Employee, SupportAgent, SupportLead, Approver, Manager, and Admin.

## Why RBAC Exists

The Service Desk Portal is used by different types of users:

- Employees who raise incidents and service requests.
- Support agents who work on assigned tickets.
- Support leads who assign and monitor team work.
- Approvers who approve or reject workflow requests.
- Managers who monitor SLA dashboards.
- Admins who manage configuration and master data.

These users should not have the same permissions. An employee should not assign tickets. A support agent should not approve a request unless they are also an approver. A manager may view SLA dashboards but should not automatically have admin configuration rights.

RBAC exists to enforce these boundaries.

## Business Problem

Without RBAC, the Service Desk Portal would have serious business and security risks:

| Risk | Example |
|---|---|
| Unauthorized access | Employee views another employee's ticket |
| Unauthorized action | Employee assigns a ticket to a support group |
| Approval bypass | Request is executed without approver decision |
| Data leakage | User sees internal support comments |
| Poor auditability | Cannot prove who performed restricted actions |
| Compliance issue | Sensitive support operations are exposed |

RBAC protects business workflow and enterprise data.

## Authentication vs Authorization

| Concept | Question | Example |
|---|---|---|
| Authentication | Who are you? | User logs in and receives JWT |
| Authorization | What can you do? | Only SupportLead/Admin can assign tickets |

JWT authentication must happen first. RBAC authorization happens after the API knows who the user is.

## RBAC Architecture

```mermaid
flowchart TD
    A[User logs in] --> B[API validates credentials]
    B --> C[API loads user roles]
    C --> D[JWT generated with role claims]
    D --> E[Angular stores token]
    E --> F[Angular interceptor sends token]
    F --> G[API validates JWT]
    G --> H[ASP.NET Core reads role claims]
    H --> I{Role allowed?}
    I -- Yes --> J[Execute action]
    I -- No --> K[Return 403 Forbidden]
```

## ASCII Authorization Flow

```text
API Request
   |
   v
JWT Valid?
   |
   +-- No  --> 401 Unauthorized
   |
   +-- Yes
        |
        v
Role Allowed?
        |
        +-- No  --> 403 Forbidden
        |
        +-- Yes
             |
             v
Ownership Allowed?
             |
             +-- No  --> 403 Forbidden or 404 Not Found
             |
             +-- Yes --> Execute business action
```

## Role Definitions

| Role | Description |
|---|---|
| Employee | Creates tickets and views own tickets |
| SupportAgent | Works on assigned or team tickets |
| SupportLead | Assigns tickets, monitors team queues, handles escalation |
| Approver | Approves or rejects workflow-driven service requests |
| Manager | Views SLA dashboard and operational summaries |
| Admin | Manages broader system access and configuration |

## Permission Matrix

| Action | Employee | SupportAgent | SupportLead | Approver | Manager | Admin |
|---|---:|---:|---:|---:|---:|---:|
| Login | Yes | Yes | Yes | Yes | Yes | Yes |
| Create ticket | Yes | Yes | Yes | Yes | Yes | Yes |
| View own ticket | Yes | Yes | Yes | Yes | Yes | Yes |
| View all tickets | No | Limited | Limited | No | Limited | Yes |
| View team queue | No | Yes | Yes | No | Yes | Yes |
| Add public comment | Yes | Yes | Yes | Yes | Yes | Yes |
| Add internal comment | No | Yes | Yes | No | No | Yes |
| Update ticket status | No | Yes | Yes | No | No | Yes |
| Assign ticket | No | No | Yes | No | No | Yes |
| Approve request | No | No | No | Yes | No | Yes |
| Reject request | No | No | No | Yes | No | Yes |
| View SLA dashboard | No | Limited | Yes | No | Yes | Yes |
| Manage master data | No | No | No | No | No | Yes |

## Database Design For RBAC

RBAC usually requires user and role tables.

```mermaid
erDiagram
    Users ||--o{ UserRoles : has
    Roles ||--o{ UserRoles : contains
    Users ||--o{ Tickets : raises
```

### Users Table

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
```

### Roles Table

```sql
CREATE TABLE dbo.Roles
(
    RoleId              INT IDENTITY(1,1) PRIMARY KEY,
    RoleName            NVARCHAR(50) NOT NULL UNIQUE,
    Description         NVARCHAR(250) NULL,
    IsActive            BIT NOT NULL DEFAULT 1
);
```

### UserRoles Table

```sql
CREATE TABLE dbo.UserRoles
(
    UserId              INT NOT NULL,
    RoleId              INT NOT NULL,
    AssignedOnUtc       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_UserRoles PRIMARY KEY (UserId, RoleId),
    CONSTRAINT FK_UserRoles_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
    CONSTRAINT FK_UserRoles_Roles FOREIGN KEY (RoleId) REFERENCES dbo.Roles(RoleId)
);
```

## Loading Roles During Login

When the user logs in, the API validates the user and loads roles from SQL Server.

```csharp
var roles = await _dbContext.UserRoles
    .Where(ur => ur.UserId == user.UserId)
    .Select(ur => ur.Role.RoleName)
    .ToListAsync(cancellationToken);
```

The roles are then added as JWT claims.

```csharp
foreach (var role in roles)
{
    claims.Add(new Claim(ClaimTypes.Role, role));
}
```

## JWT Role Claims

Example token payload:

```json
{
  "sub": "101",
  "name": "Sourav Kumar",
  "email": "sourav.kumar@example.com",
  "role": ["Employee", "SupportAgent"],
  "exp": 1783413000
}
```

ASP.NET Core reads role claims and can enforce them through `[Authorize(Roles = "...")]`.

## ASP.NET Core Role Authorization

### Assign Ticket Endpoint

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

### Approval Endpoint

```csharp
[Authorize(Roles = "Approver,Admin")]
[HttpPost("{approvalRequestId:long}/approve")]
public async Task<IActionResult> Approve(
    long approvalRequestId,
    ApprovalActionRequest request,
    CancellationToken cancellationToken)
{
    await _approvalService.ApproveAsync(
        approvalRequestId,
        request,
        cancellationToken);

    return Ok(new { message = "Request approved successfully." });
}
```

### SLA Dashboard Endpoint

```csharp
[Authorize(Roles = "SupportLead,Manager,Admin")]
[HttpGet("sla-summary")]
public async Task<ActionResult<SlaDashboardSummaryDto>> GetSlaSummary(
    CancellationToken cancellationToken)
{
    var result = await _dashboardService.GetSlaSummaryAsync(cancellationToken);
    return Ok(result);
}
```

## Role Checks vs Ownership Checks

Role checks answer whether a user has permission to perform a type of action. Ownership checks answer whether the user can access a specific record.

Example:

- Employee role allows viewing tickets.
- Ownership check ensures the employee views only their own tickets.

### Ownership Filter Example

```csharp
public IQueryable<Ticket> ApplyTicketVisibility(
    IQueryable<Ticket> query,
    CurrentUser currentUser)
{
    if (currentUser.Roles.Contains("Admin"))
    {
        return query;
    }

    if (currentUser.Roles.Contains("SupportAgent") ||
        currentUser.Roles.Contains("SupportLead") ||
        currentUser.Roles.Contains("Manager"))
    {
        return query.Where(t => t.SupportGroupId == currentUser.SupportGroupId);
    }

    return query.Where(t => t.RequesterUserId == currentUser.UserId);
}
```

> Important: The `SupportGroupId` claim is an example of a realistic enterprise design. If the actual project did not store support group in claims, the API could load it from the database.

## Ticket Visibility Matrix

| User type | Ticket visibility |
|---|---|
| Employee | Own tickets only |
| SupportAgent | Assigned tickets or support group queue |
| SupportLead | Support group queue and escalations |
| Approver | Approval requests assigned to them |
| Manager | SLA and operational dashboard data |
| Admin | Broad system visibility |

## API Response For Unauthorized Access

### Missing Or Invalid Token

```http
HTTP/1.1 401 Unauthorized
```

```json
{
  "errorCode": "UNAUTHORIZED",
  "message": "Authentication is required."
}
```

### Authenticated But Not Allowed

```http
HTTP/1.1 403 Forbidden
```

```json
{
  "errorCode": "FORBIDDEN",
  "message": "You do not have permission to perform this action."
}
```

## Angular RBAC

Angular RBAC improves user experience by controlling route visibility and UI actions.

Angular can:

- Hide menu items.
- Prevent route navigation.
- Hide restricted buttons.
- Show unauthorized page.
- Display role-specific dashboard sections.

But Angular cannot be the only security layer because users can call APIs directly.

## Angular Role Guard

```typescript
canActivate(route: ActivatedRouteSnapshot): boolean {
  const allowedRoles = route.data['roles'] as string[];
  const userRoles = this.currentUserService.getRoles();

  const hasRequiredRole = allowedRoles.some(role => userRoles.includes(role));

  if (!hasRequiredRole) {
    this.router.navigate(['/unauthorized']);
    return false;
  }

  return true;
}
```

## Angular Route Configuration

```typescript
const routes: Routes = [
  {
    path: 'approvals',
    component: ApprovalListComponent,
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['Approver', 'Admin'] }
  },
  {
    path: 'dashboard/sla',
    component: SlaDashboardComponent,
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['SupportLead', 'Manager', 'Admin'] }
  },
  {
    path: 'tickets/create',
    component: TicketCreateComponent,
    canActivate: [AuthGuard]
  }
];
```

## Conditional Button Display

```html
<button
  pButton
  label="Assign"
  *ngIf="hasAnyRole(['SupportLead', 'Admin'])"
  (click)="openAssignDialog(ticket)">
</button>

<button
  pButton
  label="Approve"
  *ngIf="hasAnyRole(['Approver', 'Admin'])"
  (click)="approve(ticket)">
</button>
```

## Current User Service

```typescript
@Injectable({ providedIn: 'root' })
export class CurrentUserService {
  private currentUser: AuthenticatedUser | null = null;

  setUser(user: AuthenticatedUser): void {
    this.currentUser = user;
  }

  getRoles(): string[] {
    return this.currentUser?.roles ?? [];
  }

  hasAnyRole(roles: string[]): boolean {
    return roles.some(role => this.getRoles().includes(role));
  }
}
```

## RBAC In Clean Architecture

RBAC logic can appear in multiple layers, but each layer has a different responsibility.

| Layer | RBAC responsibility |
|---|---|
| Angular | Hide routes/buttons and improve UX |
| API Controller | Apply `[Authorize]` role restrictions |
| Application Service | Enforce business authorization rules |
| Repository Query | Filter records by user visibility |
| Database | Store users, roles, role mappings |

## Where To Put Authorization Rules

Simple endpoint-level role checks can be placed on controllers:

```csharp
[Authorize(Roles = "SupportLead,Admin")]
```

Record-specific rules should be in services or query filters:

```csharp
if (!await _ticketAuthorizationService.CanViewAsync(ticketId, currentUser))
{
    throw new ForbiddenException("You cannot view this ticket.");
}
```

## Authorization Service Example

```csharp
public sealed class TicketAuthorizationService : ITicketAuthorizationService
{
    public bool CanAssign(CurrentUser currentUser)
    {
        return currentUser.Roles.Contains("SupportLead") ||
               currentUser.Roles.Contains("Admin");
    }

    public bool CanApprove(CurrentUser currentUser)
    {
        return currentUser.Roles.Contains("Approver") ||
               currentUser.Roles.Contains("Admin");
    }

    public bool CanViewTicket(Ticket ticket, CurrentUser currentUser)
    {
        if (currentUser.Roles.Contains("Admin"))
        {
            return true;
        }

        if (ticket.RequesterUserId == currentUser.UserId)
        {
            return true;
        }

        if (currentUser.Roles.Contains("SupportAgent") &&
            ticket.CurrentOwnerUserId == currentUser.UserId)
        {
            return true;
        }

        return false;
    }
}
```

## RBAC And Audit Logs

RBAC controls who can perform an action. Audit logs record who actually performed it.

Important actions to audit:

- Ticket assigned.
- Ticket status changed.
- Approval approved.
- Approval rejected.
- Internal comment added.
- Priority changed.
- Ticket reopened.
- Master data updated.

```sql
INSERT INTO dbo.TicketAuditLogs
(
    TicketId,
    ActionName,
    OldValue,
    NewValue,
    PerformedByUserId,
    PerformedOnUtc
)
VALUES
(
    @TicketId,
    'TicketAssigned',
    @OldOwner,
    @NewOwner,
    @PerformedByUserId,
    SYSUTCDATETIME()
);
```

## RBAC And Serilog

Structured logs help investigate authorization issues.

```csharp
_logger.LogWarning(
    "User {UserId} attempted unauthorized action {ActionName} on ticket {TicketId}",
    currentUser.UserId,
    "AssignTicket",
    ticketId);
```

Do not log raw JWT tokens or refresh tokens.

## RBAC And Swagger

Swagger helps test role-restricted APIs by allowing a Bearer token to be entered. During development and testing, different role tokens can verify:

- Employee cannot assign tickets.
- Approver can approve requests.
- Support lead can assign tickets.
- Manager can view SLA dashboard.
- Unauthorized user receives correct status code.

## SQL Queries For RBAC

### Load User Roles

```sql
SELECT r.RoleName
FROM dbo.UserRoles ur
INNER JOIN dbo.Roles r ON ur.RoleId = r.RoleId
WHERE ur.UserId = @UserId
  AND r.IsActive = 1;
```

### Employee Ticket Filter

```sql
SELECT
    TicketId,
    TicketNumber,
    Title,
    StatusId,
    CreatedOnUtc
FROM dbo.Tickets
WHERE RequesterUserId = @CurrentUserId
ORDER BY CreatedOnUtc DESC;
```

### Approver Queue

```sql
SELECT
    ar.ApprovalRequestId,
    t.TicketId,
    t.TicketNumber,
    t.Title,
    ar.RequestedOnUtc
FROM dbo.ApprovalRequests ar
INNER JOIN dbo.Tickets t ON ar.TicketId = t.TicketId
WHERE ar.ApproverUserId = @CurrentUserId
  AND ar.ApprovalStatus = 'Pending'
ORDER BY ar.RequestedOnUtc DESC;
```

## Production Considerations

| Area | Consideration |
|---|---|
| Role changes | User may need new token after role update |
| Token claims | Do not store sensitive data in JWT |
| Backend enforcement | Always enforce roles on API |
| Ownership filtering | Apply per-record authorization |
| Audit logs | Record restricted actions |
| Error codes | Use 401 for unauthenticated and 403 for forbidden |
| Testing | Test with multiple roles |
| Least privilege | Give users only required roles |

## Best Practices

- Use JWT for identity and role claims.
- Store roles in SQL Server.
- Enforce role checks in ASP.NET Core APIs.
- Enforce ownership checks for ticket data.
- Use Angular guards only for navigation experience.
- Hide unauthorized UI actions but still secure backend.
- Return proper `401` and `403` status codes.
- Audit important restricted actions.
- Avoid putting too much authorization logic in Angular.
- Use least privilege when assigning roles.

## Common Mistakes

- Relying only on Angular to hide buttons.
- Allowing authenticated users to access all tickets.
- Confusing authentication with authorization.
- Returning `401` when the user is authenticated but lacks permission.
- Adding roles to the UI but not backend API.
- Forgetting ownership checks.
- Not auditing approval or assignment actions.
- Putting sensitive data in JWT claims.
- Not updating role claims after user role changes.
- Giving Admin role too broadly.

## Interview Questions And Answers

### What is RBAC?

RBAC means Role-Based Access Control. It restricts application actions based on user roles. In the Service Desk Portal, roles such as Employee, SupportAgent, SupportLead, Approver, Manager, and Admin controlled access to ticket creation, assignment, approval, status update, SLA dashboards, and master data.

### How is RBAC different from JWT?

JWT is used for authentication and carries identity information such as user id and role claims. RBAC uses those role claims to decide whether the user is allowed to perform an action. JWT answers who the user is; RBAC answers what the user can do.

### How did you implement RBAC in ASP.NET Core?

Role claims were included in the JWT after login. ASP.NET Core APIs used `[Authorize]` and `[Authorize(Roles = "...")]` to protect endpoints. For ticket-specific access, the application also used ownership checks and role-aware query filtering.

### How did Angular handle RBAC?

Angular used route guards and conditional rendering to hide restricted routes and buttons. For example, approval routes were visible only to Approver or Admin roles. However, backend APIs still enforced authorization because Angular can be bypassed.

### Why is hiding a button not enough security?

Because users can call APIs directly using tools like Postman or browser developer tools. Security must be enforced in the backend API. Angular hiding improves user experience, but it is not the security boundary.

### How do you prevent users from seeing others' tickets?

The backend reads the user id and roles from JWT claims. If the user is an employee, the ticket query filters by `RequesterUserId`. Support roles can view assigned or team tickets based on business rules. Admin can have broader access.

### What status code should be returned for unauthorized access?

If the token is missing or invalid, return `401 Unauthorized`. If the token is valid but the user lacks permission, return `403 Forbidden`.

### How do you test RBAC?

I would test APIs with users from different roles. For example, Employee should not assign tickets, Approver should approve assigned approvals, SupportLead should assign tickets, and Manager should access SLA dashboard. I would verify both UI behavior and backend response codes.

## Follow-Up Questions

| Follow-up | Strong answer |
|---|---|
| Can one user have multiple roles? | Yes, through `UserRoles` mapping |
| Should roles be stored in JWT? | Role claims can be included, but role changes may require new token |
| Where is the real security enforced? | Backend API and database query filtering |
| What is least privilege? | Give only the permissions required for the user's job |
| How do you secure ticket details? | Role check plus ownership check |
| Can Angular guards be bypassed? | Yes, so backend authorization is mandatory |
| What if a user's role changes? | New token should reflect updated roles |
| Why audit restricted actions? | For traceability and production investigation |

## Scenario Questions

### Scenario 1: Employee calls assign ticket API directly.

The API should return `403 Forbidden` because assignment is allowed only for SupportLead or Admin. The frontend may hide the Assign button, but the backend must enforce this rule.

### Scenario 2: Approver can see approvals but cannot approve.

I would check whether the JWT contains the Approver role, whether the endpoint has the correct `[Authorize(Roles = "Approver,Admin")]` attribute, and whether the approval request is assigned to that approver.

### Scenario 3: Employee can see all tickets in dashboard.

This is a serious authorization bug. I would check the backend dashboard query and ensure it filters by `RequesterUserId` for employee users. I would not fix this only in Angular.

### Scenario 4: Manager needs SLA dashboard but not admin access.

I would create or use a Manager role that allows SLA dashboard access without granting Admin permissions. This follows least privilege.

### Scenario 5: Role was updated but user still sees old menu.

If roles are stored in JWT or frontend current user state, the user may need to log in again or refresh token to receive updated claims. The frontend menu should be built from current role data.

## Real-World Example

An employee creates a ticket and later opens the My Tickets page. Angular route guard confirms the user is logged in. The API reads the JWT and sees the Employee role. The ticket query filters by `RequesterUserId`, so only that employee's tickets are returned. If the same employee tries to call the assign-ticket API directly, ASP.NET Core role authorization rejects the request with `403 Forbidden`.

## Final Interview Script

> In the Service Desk Portal, RBAC was used to control access based on roles such as Employee, SupportAgent, SupportLead, Approver, Manager, and Admin. JWT authentication identified the user and included role claims. ASP.NET Core APIs used `[Authorize]` and role-based authorization to restrict endpoints like ticket assignment, approval, and SLA dashboard access. Angular used guards and conditional UI rendering to improve user experience, but backend APIs enforced the real security. For ticket data, we also applied ownership checks, so employees could view only their own tickets while support roles could view assigned or team queues based on business rules.

## Chapter Summary

RBAC is one of the most important security concepts in the Service Desk Portal.

Key points:

- JWT authenticates the user.
- RBAC authorizes actions based on roles.
- ASP.NET Core APIs must enforce authorization.
- Angular guards and hidden buttons are not enough.
- Employees should see only their own tickets.
- Support roles should see only allowed queues.
- Approvers should approve only assigned requests.
- `401` means unauthenticated; `403` means forbidden.
- Audit logs and Serilog help trace restricted actions.

This chapter prepares you for RBAC, authorization, JWT claims, Angular guards, API security, ownership filtering, and enterprise security interview questions.
