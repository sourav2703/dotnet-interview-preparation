# 07 - JWT Authentication

## Introduction

JWT authentication is the security mechanism used by the Service Desk Portal to protect ASP.NET Core Web API endpoints consumed by Angular. The resume explicitly mentions JWT Authentication, Refresh Token, Role-Based Access Control, Angular, ASP.NET Core Web API, .NET 6, Swagger, and secure API access.

This chapter explains how JWT authentication works in the Service Desk Portal, how Angular sends tokens, how ASP.NET Core validates them, how refresh tokens improve usability, and how to answer interview questions around authentication.

> Resume boundary: The resume confirms JWT authentication and refresh tokens, but does not provide exact token lifetime, storage strategy, or claim names. The examples below use realistic enterprise implementation patterns.

## Why JWT Authentication Exists

The Service Desk Portal contains sensitive enterprise data:

- Employee tickets.
- Support team queues.
- Approval requests.
- SLA dashboards.
- Assignment history.
- Comments and audit logs.

These APIs cannot be public. The system must know who the user is before allowing access.

JWT authentication exists to:

- Authenticate API users.
- Allow stateless API security.
- Carry identity claims such as user id and roles.
- Protect ticket, approval, and dashboard endpoints.
- Support Angular and ASP.NET Core API communication.
- Work with RBAC to authorize role-specific actions.

## Business Problem

Different users have different access requirements:

| User | Authentication need |
|---|---|
| Employee | Create and view own tickets |
| Support Agent | View assigned tickets and update status |
| Support Lead | Assign tickets and monitor team queue |
| Approver | Approve or reject requests |
| Manager | View SLA dashboard |
| Admin | Manage wider system actions |

Authentication answers "Who are you?" Authorization answers "What are you allowed to do?"

JWT is part of authentication. RBAC is part of authorization.

## Authentication Flow

```mermaid
sequenceDiagram
    participant User
    participant Angular
    participant API
    participant Database

    User->>Angular: Enter login credentials
    Angular->>API: POST /api/auth/login
    API->>Database: Validate user and roles
    API-->>Angular: Access token + refresh token
    Angular->>API: GET /api/tickets with Bearer token
    API->>API: Validate JWT signature and expiry
    API-->>Angular: Protected ticket data
```

## ASCII Flow

```text
Login Screen
    |
    v
POST /api/auth/login
    |
    v
ASP.NET Core validates user
    |
    v
Create JWT access token
    |
    v
Create refresh token
    |
    v
Angular stores token information
    |
    v
Interceptor adds Authorization header
    |
    v
Protected API validates JWT
```

## JWT Structure

A JWT has three parts:

```text
header.payload.signature
```

| Part | Purpose |
|---|---|
| Header | Token type and signing algorithm |
| Payload | Claims such as user id, name, email, and roles |
| Signature | Proves token was issued by trusted server and not modified |

Example payload:

```json
{
  "sub": "101",
  "name": "Sourav Kumar",
  "email": "sourav.kumar@example.com",
  "role": ["Employee", "SupportAgent"],
  "exp": 1783413000,
  "iss": "ServiceDeskPortal",
  "aud": "ServiceDeskPortal.Client"
}
```

## Access Token vs Refresh Token

| Token | Purpose | Lifetime | Stored in database? |
|---|---|---|---|
| Access token | Used to call protected APIs | Short-lived | Usually no |
| Refresh token | Used to get new access token | Longer-lived | Yes, preferably hashed |

Access tokens should be short-lived to reduce risk if stolen. Refresh tokens improve user experience by allowing Angular to request a new access token without forcing the user to log in repeatedly.

## Login API

### Request

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json
```

```json
{
  "username": "sourav.kumar",
  "password": "********"
}
```

### Response

```json
{
  "accessToken": "eyJhbGciOi...",
  "refreshToken": "7f2c0b...",
  "expiresInSeconds": 900,
  "user": {
    "userId": 101,
    "fullName": "Sourav Kumar",
    "email": "sourav.kumar@example.com",
    "roles": ["Employee", "SupportAgent"]
  }
}
```

## Refresh Token API

### Request

```http
POST /api/auth/refresh-token HTTP/1.1
Content-Type: application/json
```

```json
{
  "accessToken": "expired-or-near-expiry-token",
  "refreshToken": "7f2c0b..."
}
```

### Response

```json
{
  "accessToken": "eyJhbGciOi...",
  "refreshToken": "new-refresh-token",
  "expiresInSeconds": 900
}
```

## Refresh Token Table

```sql
CREATE TABLE dbo.RefreshTokens
(
    RefreshTokenId      BIGINT IDENTITY(1,1) PRIMARY KEY,
    UserId              INT NOT NULL,
    TokenHash           NVARCHAR(512) NOT NULL,
    ExpiresOnUtc        DATETIME2 NOT NULL,
    RevokedOnUtc        DATETIME2 NULL,
    CreatedOnUtc        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT FK_RefreshTokens_Users FOREIGN KEY (UserId)
        REFERENCES dbo.Users(UserId)
);
```

## Why Store Refresh Token Hash

Refresh tokens are sensitive. If the database stores raw refresh tokens and the database is exposed, an attacker could use them. Storing a hash reduces risk because the original token is not directly available.

## ASP.NET Core JWT Configuration

```csharp
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:SecretKey"]))
        };
    });

builder.Services.AddAuthorization();
```

## Middleware Order

Middleware order matters in ASP.NET Core.

```csharp
app.UseRouting();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
```

Authentication must run before authorization. Otherwise, the authorization layer does not know who the user is.

## Token Generation Example

```csharp
public string GenerateAccessToken(User user, IReadOnlyCollection<string> roles)
{
    var claims = new List<Claim>
    {
        new Claim(JwtRegisteredClaimNames.Sub, user.UserId.ToString()),
        new Claim(ClaimTypes.NameIdentifier, user.UserId.ToString()),
        new Claim(ClaimTypes.Name, user.FullName),
        new Claim(ClaimTypes.Email, user.Email)
    };

    foreach (var role in roles)
    {
        claims.Add(new Claim(ClaimTypes.Role, role));
    }

    var key = new SymmetricSecurityKey(
        Encoding.UTF8.GetBytes(_jwtOptions.SecretKey));

    var credentials = new SigningCredentials(
        key,
        SecurityAlgorithms.HmacSha256);

    var token = new JwtSecurityToken(
        issuer: _jwtOptions.Issuer,
        audience: _jwtOptions.Audience,
        claims: claims,
        expires: DateTime.UtcNow.AddMinutes(_jwtOptions.AccessTokenMinutes),
        signingCredentials: credentials);

    return new JwtSecurityTokenHandler().WriteToken(token);
}
```

## Angular Token Service

Angular needs a service to store and retrieve token information.

```typescript
@Injectable({ providedIn: 'root' })
export class TokenService {
  private readonly accessTokenKey = 'access_token';
  private readonly refreshTokenKey = 'refresh_token';

  setTokens(accessToken: string, refreshToken: string): void {
    localStorage.setItem(this.accessTokenKey, accessToken);
    localStorage.setItem(this.refreshTokenKey, refreshToken);
  }

  getAccessToken(): string | null {
    return localStorage.getItem(this.accessTokenKey);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(this.refreshTokenKey);
  }

  clear(): void {
    localStorage.removeItem(this.accessTokenKey);
    localStorage.removeItem(this.refreshTokenKey);
  }
}
```

> Security note: Token storage strategy depends on enterprise security policy. The main interview point is to avoid exposing tokens unnecessarily and never log them.

## Angular Auth Interceptor

The interceptor adds the JWT access token to outgoing API requests.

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

## Authorization Header

```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6...
```

ASP.NET Core reads this header, validates the token, and creates `User.Claims` for the request.

## Reading Claims In ASP.NET Core

```csharp
public sealed class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public int UserId
    {
        get
        {
            var value = _httpContextAccessor.HttpContext?.User
                .FindFirstValue(ClaimTypes.NameIdentifier);

            return int.Parse(value!);
        }
    }

    public IReadOnlyCollection<string> Roles
    {
        get
        {
            return _httpContextAccessor.HttpContext?.User
                .FindAll(ClaimTypes.Role)
                .Select(x => x.Value)
                .ToList() ?? new List<string>();
        }
    }
}
```

## Protecting APIs

### Authenticated Endpoint

```csharp
[Authorize]
[HttpPost]
public async Task<ActionResult<CreateTicketResponse>> Create(
    CreateTicketRequest request,
    CancellationToken cancellationToken)
{
    var response = await _ticketService.CreateAsync(request, cancellationToken);
    return CreatedAtAction(nameof(GetById), new { id = response.TicketId }, response);
}
```

### Role-Protected Endpoint

```csharp
[Authorize(Roles = "SupportLead,Admin")]
[HttpPost("{ticketId:long}/assign")]
public async Task<IActionResult> Assign(
    long ticketId,
    AssignTicketRequest request,
    CancellationToken cancellationToken)
{
    await _ticketService.AssignAsync(ticketId, request, cancellationToken);
    return Ok(new { message = "Ticket assigned successfully." });
}
```

## Authentication vs Authorization

| Concept | Question answered | Example |
|---|---|---|
| Authentication | Who are you? | User logs in and receives JWT |
| Authorization | What can you do? | Only Lead/Admin can assign tickets |

JWT mainly supports authentication by carrying identity claims. RBAC uses those claims for authorization.

## Refresh Token Flow

```mermaid
sequenceDiagram
    participant Angular
    participant API
    participant DB

    Angular->>API: Request with expired access token
    API-->>Angular: 401 Unauthorized
    Angular->>API: POST /api/auth/refresh-token
    API->>DB: Validate refresh token hash and expiry
    API->>DB: Revoke old refresh token
    API->>DB: Save new refresh token hash
    API-->>Angular: New access token + refresh token
    Angular->>API: Retry original request
    API-->>Angular: Success
```

## Angular 401 Handling

```typescript
return next.handle(authRequest).pipe(
  catchError((error: HttpErrorResponse) => {
    if (error.status === 401) {
      return this.authService.refreshToken().pipe(
        switchMap(() => {
          const newToken = this.tokenService.getAccessToken();
          const retryRequest = req.clone({
            setHeaders: {
              Authorization: `Bearer ${newToken}`
            }
          });

          return next.handle(retryRequest);
        }),
        catchError(refreshError => {
          this.authService.logout();
          this.router.navigate(['/login']);
          return throwError(() => refreshError);
        })
      );
    }

    return throwError(() => error);
  })
);
```

## Login Service Example

```typescript
login(request: LoginRequest): Observable<LoginResponse> {
  return this.http.post<LoginResponse>(
    `${this.baseUrl}/api/auth/login`,
    request
  ).pipe(
    tap(response => {
      this.tokenService.setTokens(
        response.accessToken,
        response.refreshToken
      );
      this.currentUserService.setUser(response.user);
    })
  );
}
```

## Swagger Authentication

Swagger can be configured to accept a Bearer token for testing protected endpoints.

```csharp
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter JWT Bearer token"
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});
```

## Token Expiry

Access tokens should expire. If tokens never expire, stolen tokens remain valid indefinitely.

Common approach:

- Access token: short lifetime.
- Refresh token: longer lifetime.
- Refresh token stored in database.
- Refresh token can be revoked on logout.
- Old refresh token can be rotated after refresh.

## Logout Flow

```mermaid
flowchart TD
    A[User clicks logout] --> B[Angular calls logout API]
    B --> C[API revokes refresh token]
    C --> D[Angular clears token storage]
    D --> E[User redirected to login]
```

## Security Considerations

| Risk | Mitigation |
|---|---|
| Token theft | Short-lived access token, refresh token rotation |
| Token logged accidentally | Never log access or refresh tokens |
| Expired token used | Validate token lifetime |
| Modified token | Validate signature |
| Wrong issuer or audience | Validate issuer and audience |
| Unauthorized role access | RBAC on backend |
| User viewing others' tickets | Ownership checks in queries |
| Refresh token replay | Store hash, expiry, revocation, rotation |

## Production Considerations

- Keep JWT signing key secure.
- Use strong token secrets.
- Validate issuer, audience, signature, and expiry.
- Use UTC for token expiry.
- Revoke refresh tokens during logout.
- Avoid logging tokens.
- Return `401` for invalid or expired token.
- Return `403` for valid token without permission.
- Use backend authorization even if Angular hides UI actions.

## Best Practices

- Keep access tokens short-lived.
- Use refresh tokens for better user experience.
- Store refresh token hash, not raw token.
- Include only required claims in JWT.
- Do not put sensitive business data in JWT payload.
- Use `[Authorize]` on protected APIs.
- Use role authorization for restricted actions.
- Use ownership checks for ticket-level security.
- Configure Swagger for Bearer token testing.
- Handle token expiry in Angular interceptor.

## Common Mistakes

- Using JWT without validating expiry.
- Putting passwords or sensitive data in token claims.
- Logging JWT tokens.
- Storing refresh tokens in plain text.
- Relying only on Angular guards for security.
- Returning `200 OK` when token is invalid.
- Not distinguishing `401` and `403`.
- Forgetting `UseAuthentication()` before `UseAuthorization()`.
- Not rotating refresh tokens.
- Not revoking refresh tokens on logout.

## Interview Questions And Answers

### What is JWT authentication?

JWT authentication uses a signed token to identify the user when calling APIs. After login, the server issues a JWT access token. Angular sends the token in the `Authorization` header. ASP.NET Core validates the token signature, expiry, issuer, and audience before allowing access to protected APIs.

### How did you use JWT in the Service Desk Portal?

The Service Desk Portal used JWT authentication to secure ASP.NET Core Web APIs. After login, Angular received an access token and refresh token. Angular sent the access token with API requests using an HTTP interceptor. The backend used `[Authorize]` and role-based authorization to protect APIs such as ticket assignment, approval, and dashboard access.

### What is a refresh token?

A refresh token is a longer-lived token used to obtain a new access token when the access token expires. It improves user experience because users do not need to log in every time the short-lived access token expires.

### Why not keep access tokens valid for a long time?

Long-lived access tokens are risky. If stolen, they can be used for a long time. Short-lived access tokens reduce the damage window, and refresh tokens allow controlled renewal.

### Where are roles stored?

Roles can be stored in the database and added as claims when generating the JWT. ASP.NET Core can then use role claims for `[Authorize(Roles = "...")]`.

### What is the difference between 401 and 403?

`401 Unauthorized` means the user is not authenticated or the token is invalid or expired. `403 Forbidden` means the user is authenticated but does not have permission for the action.

### How does Angular send JWT to the API?

Angular uses an HTTP interceptor to attach the token to outgoing requests using the `Authorization: Bearer <token>` header.

### How do you protect against users accessing other tickets?

JWT identifies the user, but the backend must also apply ownership checks. For employee users, ticket queries should filter by `RequesterUserId` from the token claims unless the user has a support or admin role.

## Follow-Up Questions

| Follow-up | Strong answer |
|---|---|
| Can JWT be modified by client? | It can be edited, but signature validation fails |
| Should sensitive data be stored in JWT? | No, JWT payload is encoded, not encrypted by default |
| Why validate issuer and audience? | To ensure token came from expected issuer and is for expected API |
| What happens when token expires? | API returns 401; Angular can call refresh endpoint |
| Should backend still check roles? | Yes, backend is the security boundary |
| What happens on logout? | Revoke refresh token and clear frontend token storage |
| Why hash refresh tokens? | To reduce impact if database is exposed |
| What middleware order is required? | `UseAuthentication()` before `UseAuthorization()` |

## Scenario Questions

### Scenario 1: User gets 401 while using dashboard.

The access token may have expired. Angular should use the refresh token flow to request a new access token. If refresh succeeds, retry the original request. If refresh fails, log out the user and redirect to login.

### Scenario 2: Employee calls approval API directly.

If the employee does not have Approver or Admin role, the backend should return `403 Forbidden`. Angular route guards may hide the approval page, but backend authorization must enforce the rule.

### Scenario 3: Token works even after logout.

Access tokens are stateless and may remain valid until expiry. Logout should revoke refresh tokens so no new access token can be generated. Short access token lifetime reduces remaining risk.

### Scenario 4: API accepts expired token.

That indicates token lifetime validation is disabled or misconfigured. `ValidateLifetime` should be true in JWT validation parameters.

### Scenario 5: User can see another employee's ticket.

JWT authentication only identifies the user. The ticket API must also enforce authorization and ownership filtering based on user id and roles.

## Real-World Example

An employee logs into the Service Desk Portal. The API validates credentials and returns an access token and refresh token. Angular stores token information and uses an interceptor to attach the access token to `POST /api/tickets`. The API validates the JWT, extracts the user id, creates the ticket for that requester, and returns the ticket number. Later, if the access token expires, Angular calls the refresh token API and receives a new access token.

## Final Interview Script

> In the Service Desk Portal, JWT authentication was used to secure ASP.NET Core Web APIs consumed by Angular. After login, the API generated an access token with user identity and role claims, along with a refresh token. Angular used an HTTP interceptor to attach the access token in the Authorization header for API requests. ASP.NET Core validated the token signature, issuer, audience, and expiry. Protected APIs used `[Authorize]`, and role-specific APIs used RBAC. Refresh tokens helped renew access tokens without forcing frequent login, and backend ownership checks ensured users could access only allowed ticket data.

## Chapter Summary

JWT authentication secures the Service Desk Portal APIs by identifying users and carrying role claims.

Key points:

- Angular sends JWT in the `Authorization` header.
- ASP.NET Core validates token signature, issuer, audience, and expiry.
- Refresh tokens help renew access tokens.
- RBAC uses role claims for authorization.
- Ownership checks are required for ticket-level data access.
- `401` means unauthenticated; `403` means authenticated but not allowed.
- Tokens should not contain sensitive data or be logged.
- Refresh tokens should be revocable and preferably stored as hashes.

This chapter prepares you for JWT, refresh token, Angular interceptor, ASP.NET Core authentication, RBAC, and security interview questions.
