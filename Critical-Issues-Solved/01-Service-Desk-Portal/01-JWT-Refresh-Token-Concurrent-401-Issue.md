# Issue 01 - JWT Refresh Token Concurrent 401 Issue

## Application

| Field | Details |
|---|---|
| Application | Service Desk Portal |
| Module | Angular authentication and API security |
| Area | JWT access token, refresh token, HTTP interceptor |
| Severity | High |
| Technology | Angular 16, TypeScript, RxJS, ASP.NET Core Web API, .NET 6, JWT |

## Assumptions

The resume confirms JWT authentication, refresh tokens, Angular, ASP.NET Core Web API, RBAC, Serilog, and production support work. Exact token lifetime, endpoint naming, class names, and log formats are not provided in the resume, so this document uses realistic enterprise names and values for interview explanation.

The implemented fix described here is a frontend interceptor synchronization fix. Backend token generation, cookie flags, and deployment configuration are shown for clarity, but they should be explained as team-owned backend/security configuration unless personally worked on.

## Problem Reported

Users reported that the Service Desk Portal sometimes redirected them to the login page while they were actively using the application. The issue was mostly seen on screens that loaded multiple APIs together, such as dashboard, ticket list, approval count, notifications, and user profile summary.

The first report was not "refresh token race condition." The user-visible problem was:

- "I was working on tickets and suddenly got logged out."
- "Dashboard loaded partially and then moved to login."
- "It happens sometimes, not every time."

## Business Impact

- Support agents were interrupted while updating incidents or service requests.
- Managers could lose dashboard context while reviewing SLA or approval information.
- Users had to log in again even when their refresh session was still valid.
- Authentication looked unreliable, even though the backend token validation was working correctly.
- The issue reduced confidence in the portal during active support hours.

## Complete Investigation Journey

### 1. Initial Assumptions

At the beginning, we considered multiple possibilities:

- The JWT access token may have been expiring too early.
- The refresh token cookie may not have been sent by the browser.
- The backend refresh API may have been failing.
- The Angular interceptor may not have been attaching the new access token correctly.
- The user may have had multiple tabs open and one tab may have logged out.

These were only assumptions. We did not directly conclude that the interceptor had a race condition.

### 2. Investigation

We reproduced the issue in a lower environment by shortening the access token lifetime and opening the dashboard screen. That screen triggered multiple API calls almost together.

The investigation focused on:

- Browser Network tab.
- Request and response headers.
- API status codes.
- Timing of parallel requests.
- Serilog entries using correlation IDs.
- Whether the refresh token cookie was sent.
- Whether more than one refresh request was executed.

### 3. Evidence Collected

Browser Network tab showed a pattern like this:

```text
10:15:30.120 GET /api/dashboard/summary       401
10:15:30.126 GET /api/tickets?page=1          401
10:15:30.131 GET /api/approvals/pending-count 401
10:15:30.139 GET /api/notifications/unread    401

10:15:30.180 POST /api/auth/refresh           200
10:15:30.186 POST /api/auth/refresh           401
10:15:30.191 POST /api/auth/refresh           401
```

Example response detail:

```text
Request: GET /api/tickets?pageNumber=1&pageSize=20
Status: 401 Unauthorized
Response body: { "message": "Access token expired" }
CorrelationId: 7f4b9c1d2a934b84
```

Example refresh request:

```text
Request: POST /api/auth/refresh
Status: 200 OK
Cookie sent: yes
Response body: { "accessToken": "hidden in logs" }
CorrelationId: 7f4b9c1d2a934b84
```

Important observation: the browser sent multiple refresh requests very close together. One refresh request succeeded and returned a new access token. Other refresh requests sometimes failed or caused the Angular client to clear the token and redirect to login.

### 4. Serilog Evidence

Example structured log pattern:

```text
Information  AuthController.RefreshToken started
CorrelationId=7f4b9c1d2a934b84 UserId=108

Information  Refresh token validated successfully
CorrelationId=7f4b9c1d2a934b84 UserId=108

Warning      Access token expired for protected API
CorrelationId=0a4f6619c34e4b9d Path=/api/tickets

Warning      Multiple refresh requests received within same second
UserId=108 Count=3 TimeWindowMs=80
```

The logs did not include JWT tokens, refresh tokens, passwords, or sensitive ticket data.

### 5. Issue Reproduced

Steps used to reproduce:

1. Login to the Service Desk Portal.
2. Keep the dashboard open until the short-lived access token expires.
3. Trigger a dashboard reload or navigate to ticket list.
4. Observe multiple APIs receiving `401 Unauthorized`.
5. Observe multiple `/api/auth/refresh` calls.
6. Observe one request succeeding and another path redirecting the user to `/login`.

### 6. Confirmed Root Cause

Initial assumption:

- The token itself may be invalid or the cookie may be missing.

Investigation finding:

- The refresh token cookie was being sent correctly.
- The backend refresh endpoint could successfully return a new access token.
- The issue appeared when multiple protected APIs failed with `401` at the same time.

Confirmed root cause:

- The Angular HTTP interceptor did not synchronize concurrent `401` responses.
- Every failed request attempted its own refresh operation.
- The access token state became inconsistent when multiple refresh flows ran at the same time.
- Some retry requests used an old or missing token, and one failure path cleared the access token and redirected to login.

This was a client-side race condition in the refresh-token retry flow.

## Request-To-Response Execution Flow Before The Fix

```text
Angular Dashboard Component
        |
        v
Dashboard / Ticket / Approval Angular Services
        |
        v
HTTP Interceptor attaches existing access token
        |
        v
ASP.NET Core Controllers
        |
        v
JWT validation fails because access token expired
        |
        v
API Response: 401 Unauthorized
        |
        v
Each failed request independently calls refresh API
        |
        v
Multiple refresh calls update or clear token state
        |
        v
Some original requests retry incorrectly
        |
        v
Angular UI redirects to login
```

Failure point:

The failure occurred inside the Angular HTTP interceptor after multiple APIs returned `401`. The backend correctly rejected the expired access token. The frontend retry handling was not coordinated.

## Request-To-Response Execution Flow After The Fix

```text
Angular Dashboard Component
        |
        v
Dashboard / Ticket / Approval Angular Services
        |
        v
HTTP Interceptor attaches existing access token
        |
        v
ASP.NET Core Controllers
        |
        v
JWT validation fails because access token expired
        |
        v
API Response: 401 Unauthorized
        |
        v
First failed request starts refresh API
        |
        v
Other failed requests wait on BehaviorSubject
        |
        v
Refresh API returns new access token
        |
        v
Waiting requests retry with new token
        |
        v
Angular UI continues without forced login
```

Corrected behavior:

Only one refresh-token request runs at a time in the browser tab. Other failed requests wait until the new access token is available.

## Final Implemented Solution

The implemented fix was to synchronize the refresh-token flow inside the Angular HTTP interceptor.

Key decisions:

- Use `isRefreshing` to allow only one refresh request at a time.
- Use `BehaviorSubject<string | null>` to notify waiting requests when the new access token is available.
- Store the access token only in Angular memory.
- Keep the refresh token in an `HttpOnly` secure cookie.
- Exclude login and refresh endpoints from refresh retry logic to avoid infinite loops.
- Redirect to login only when refresh token validation fails.

## API Contract

### Login API

| Item | Value |
|---|---|
| Method | `POST` |
| Endpoint | `/api/auth/login` |
| Purpose | Validate credentials, issue access token, set refresh token cookie |

Request headers:

```http
Content-Type: application/json
X-Correlation-Id: 7f4b9c1d2a934b84
```

Request body:

```json
{
  "email": "agent@example.com",
  "password": "Password hidden"
}
```

Success response:

```http
HTTP/1.1 200 OK
Set-Cookie: refreshToken=secure-cookie-value; HttpOnly; Secure; SameSite=None
```

```json
{
  "accessToken": "jwt-access-token",
  "expiresInMinutes": 15,
  "user": {
    "userId": 108,
    "displayName": "Support Agent",
    "roles": ["SupportAgent"]
  }
}
```

Validation response:

```http
HTTP/1.1 400 Bad Request
```

```json
{
  "message": "Email and password are required."
}
```

Unauthorized response:

```http
HTTP/1.1 401 Unauthorized
```

```json
{
  "message": "Invalid email or password."
}
```

### Refresh API

| Item | Value |
|---|---|
| Method | `POST` |
| Endpoint | `/api/auth/refresh` |
| Purpose | Validate refresh cookie and return a new access token |

Request headers:

```http
Content-Type: application/json
Cookie: refreshToken=secure-cookie-value
X-Correlation-Id: 7f4b9c1d2a934b84
```

Request body:

```json
{}
```

Success response:

```http
HTTP/1.1 200 OK
```

```json
{
  "accessToken": "new-jwt-access-token",
  "expiresInMinutes": 15
}
```

Unauthorized response:

```http
HTTP/1.1 401 Unauthorized
```

```json
{
  "message": "Refresh token is invalid or expired."
}
```

Conflict response, if token rotation detects reuse:

```http
HTTP/1.1 409 Conflict
```

```json
{
  "message": "Refresh token reuse detected. Please login again."
}
```

Failure response:

```http
HTTP/1.1 500 Internal Server Error
```

```json
{
  "message": "An unexpected error occurred.",
  "correlationId": "7f4b9c1d2a934b84"
}
```

### Protected Ticket API

| Item | Value |
|---|---|
| Method | `GET` |
| Endpoint | `/api/tickets?pageNumber=1&pageSize=20` |
| Purpose | Return ticket list for the logged-in user |

Request headers:

```http
Authorization: Bearer jwt-access-token
X-Correlation-Id: 7f4b9c1d2a934b84
```

Success response:

```http
HTTP/1.1 200 OK
```

```json
{
  "items": [
    {
      "ticketId": 5012,
      "ticketNumber": "INC-5012",
      "title": "VPN access issue",
      "status": "Assigned",
      "priority": "High"
    }
  ],
  "totalCount": 1
}
```

Unauthorized response:

```http
HTTP/1.1 401 Unauthorized
```

```json
{
  "message": "Access token expired."
}
```

Failure response:

```http
HTTP/1.1 500 Internal Server Error
```

```json
{
  "message": "An unexpected error occurred.",
  "correlationId": "7f4b9c1d2a934b84"
}
```

## Key Code

### Auth Interceptor

```ts
import { Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest
} from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import {
  catchError,
  filter,
  finalize,
  switchMap,
  take
} from 'rxjs/operators';
import { AuthService } from './auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  private isRefreshing = false;
  private refreshTokenSubject = new BehaviorSubject<string | null>(null);

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  intercept(
    request: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    const accessToken = this.authService.getAccessToken();

    if (accessToken) {
      request = this.addToken(request, accessToken);
    }

    return next.handle(request).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401 && !this.isAuthRequest(request)) {
          return this.handle401Error(request, next);
        }

        return throwError(() => error);
      })
    );
  }

  private handle401Error(
    request: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    if (!this.isRefreshing) {
      this.isRefreshing = true;
      this.refreshTokenSubject.next(null);

      return this.authService.refreshToken().pipe(
        switchMap(response => {
          this.authService.setAccessToken(response.accessToken);
          this.refreshTokenSubject.next(response.accessToken);

          return next.handle(
            this.addToken(request, response.accessToken)
          );
        }),
        catchError(error => {
          this.refreshTokenSubject.next(null);
          this.authService.clearAccessToken();
          this.router.navigate(['/login']);

          return throwError(() => error);
        }),
        finalize(() => {
          this.isRefreshing = false;
        })
      );
    }

    return this.refreshTokenSubject.pipe(
      filter((token): token is string => token !== null),
      take(1),
      switchMap(token => next.handle(this.addToken(request, token)))
    );
  }

  private addToken(
    request: HttpRequest<any>,
    token: string
  ): HttpRequest<any> {
    return request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }

  private isAuthRequest(request: HttpRequest<any>): boolean {
    return (
      request.url.includes('/auth/login') ||
      request.url.includes('/auth/refresh')
    );
  }
}
```

### Code Execution Walkthrough - Auth Interceptor

The `intercept` method executes first for every outgoing Angular HTTP request.

Runtime behavior:

- `request` contains the original API request, such as `GET /api/tickets`.
- `next` represents the next handler in Angular's HTTP pipeline.
- `accessToken` contains the current in-memory access token, or `null` if the user is not authenticated.
- If `accessToken` exists, `addToken` clones the request and adds the `Authorization` header.
- `next.handle(request)` sends the request and returns `Observable<HttpEvent<any>>`.

Success flow:

- API returns `200 OK`.
- The Observable emits the HTTP response.
- The Angular component receives data normally.

Failure flow:

- API returns `401 Unauthorized`.
- `catchError` checks whether the failed request is not `/auth/login` or `/auth/refresh`.
- If it is a protected API, `handle401Error` executes.
- If it is a login or refresh API, the error is returned without another refresh attempt.

Concurrent behavior:

- First `401` enters `handle401Error` while `isRefreshing` is `false`.
- It sets `isRefreshing` to `true`.
- It pushes `null` into `refreshTokenSubject`, meaning "refresh is in progress."
- It calls `authService.refreshToken()`.
- Other `401` requests enter while `isRefreshing` is `true`.
- They subscribe to `refreshTokenSubject`, ignore `null`, wait for a real token, and retry only once using `take(1)`.

Important variables:

| Variable | Runtime meaning |
|---|---|
| `isRefreshing` | Prevents duplicate refresh API calls in the same browser tab |
| `refreshTokenSubject` | Publishes the new access token to waiting requests |
| `request` | Original failed request that needs retry |
| `response.accessToken` | New token returned by `/api/auth/refresh` |

### Auth Service

```ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface RefreshTokenResponse {
  accessToken: string;
  expiresInMinutes: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly apiUrl = `${environment.apiUrl}/auth`;
  private accessToken: string | null = null;

  constructor(private http: HttpClient) {}

  getAccessToken(): string | null {
    return this.accessToken;
  }

  setAccessToken(token: string): void {
    this.accessToken = token;
  }

  clearAccessToken(): void {
    this.accessToken = null;
  }

  refreshToken(): Observable<RefreshTokenResponse> {
    return this.http.post<RefreshTokenResponse>(
      `${this.apiUrl}/refresh`,
      {},
      {
        withCredentials: true
      }
    );
  }

  logout(): Observable<void> {
    return this.http.post<void>(
      `${this.apiUrl}/logout`,
      {},
      {
        withCredentials: true
      }
    );
  }
}
```

### Code Execution Walkthrough - Auth Service

`AuthService` is called by the interceptor. It does not decide when refresh is needed; it only exposes token operations.

Runtime behavior:

- `getAccessToken()` returns the current in-memory token.
- `setAccessToken(token)` replaces the old access token with the new one.
- `clearAccessToken()` removes the token after refresh failure or logout.
- `refreshToken()` calls `POST /api/auth/refresh`.
- `withCredentials: true` tells the browser to include the refresh token cookie.

Success flow:

- Backend validates the refresh cookie.
- Backend returns a new access token.
- The Observable emits `RefreshTokenResponse`.
- The interceptor saves the token and retries failed requests.

Failure flow:

- Backend returns `401` if the refresh cookie is invalid or expired.
- The Observable errors.
- The interceptor clears the access token and redirects to login.

Important variable:

| Variable | Runtime meaning |
|---|---|
| `accessToken` | Stored only in browser memory for the active Angular session |

### Interceptor Registration

```ts
import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { AuthInterceptor } from './core/interceptors/auth.interceptor';

providers: [
  {
    provide: HTTP_INTERCEPTORS,
    useClass: AuthInterceptor,
    multi: true
  }
]
```

### Code Execution Walkthrough - Registration

Angular reads the provider configuration during application startup.

Runtime behavior:

- `HTTP_INTERCEPTORS` tells Angular to include `AuthInterceptor` in the HTTP pipeline.
- `multi: true` keeps other interceptors active instead of replacing them.
- Every `HttpClient` request passes through this interceptor.

### ASP.NET Core Refresh API Example

This backend code is included to explain the API contract. In an interview, it is safer to say the frontend synchronization fix was your main contribution if that matches your actual work.

```csharp
using Microsoft.AspNetCore.Mvc;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        IAuthService authService,
        ILogger<AuthController> logger)
    {
        _authService = authService;
        _logger = logger;
    }

    [HttpPost("refresh")]
    public async Task<ActionResult<RefreshTokenResponse>> RefreshToken(
        CancellationToken cancellationToken)
    {
        var refreshToken = Request.Cookies["refreshToken"];

        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return Unauthorized(new
            {
                message = "Refresh token is missing."
            });
        }

        var result = await _authService.RefreshTokenAsync(
            refreshToken,
            cancellationToken);

        if (!result.IsSuccess)
        {
            _logger.LogWarning(
                "Refresh token validation failed. Reason={Reason}",
                result.ErrorCode);

            return Unauthorized(new
            {
                message = "Refresh token is invalid or expired."
            });
        }

        return Ok(new RefreshTokenResponse
        {
            AccessToken = result.AccessToken,
            ExpiresInMinutes = result.ExpiresInMinutes
        });
    }
}

public sealed class RefreshTokenResponse
{
    public string AccessToken { get; set; } = string.Empty;
    public int ExpiresInMinutes { get; set; }
}
```

### Code Execution Walkthrough - Refresh API

`RefreshToken` executes when Angular calls `POST /api/auth/refresh`.

Runtime behavior:

- `Request.Cookies["refreshToken"]` reads the refresh token cookie.
- If the cookie is missing, API returns `401 Unauthorized`.
- `_authService.RefreshTokenAsync` validates the token and returns a result object.
- `CancellationToken` allows request cancellation if the client disconnects.
- On success, API returns a new access token.

Success flow:

- Cookie exists.
- Refresh token is valid and not expired.
- API returns `200 OK`.
- Angular receives `accessToken`.

Failure flow:

- Cookie is missing, invalid, expired, or revoked.
- API returns `401 Unauthorized`.
- Angular clears memory token and navigates to login.

Security note:

Do not log the raw refresh token or access token. Log only reason codes, request path, user id if available, and correlation id.

## Production Configuration

These are sample values for explanation. Real production values should be stored securely and differ by environment.

### Angular Environment

```ts
export const environment = {
  production: false,
  apiUrl: 'https://localhost:5001/api'
};
```

Production should use the real API base URL, normally provided through environment build configuration.

### JWT Configuration

```json
{
  "Jwt": {
    "Issuer": "ServiceDeskPortal",
    "Audience": "ServiceDeskPortalClient",
    "AccessTokenMinutes": 15,
    "RefreshTokenDays": 7,
    "ClockSkewMinutes": 1
  }
}
```

Environment differences:

| Setting | Development | QA/UAT | Production |
|---|---|---|---|
| `AccessTokenMinutes` | Short for testing | Similar to production | Business/security approved value |
| `RefreshTokenDays` | Shorter is acceptable | Similar to production | Security approved value |
| Signing key | Local secret | Environment secret | Secret manager or secured config |
| Cookie `Secure` | May be false locally | True | True |
| Cookie `SameSite` | Depends on local setup | `None` if cross-site | `None` if cross-site |

### Serilog Configuration

```json
{
  "Serilog": {
    "MinimumLevel": {
      "Default": "Information",
      "Override": {
        "Microsoft": "Warning",
        "Microsoft.AspNetCore.Authentication": "Information"
      }
    },
    "Enrich": [
      "FromLogContext"
    ],
    "Properties": {
      "Application": "ServiceDeskPortal"
    }
  }
}
```

Do not log JWT tokens, refresh tokens, passwords, sensitive ticket text, or personally identifiable information.

### CORS And Cookie Configuration

```json
{
  "Cors": {
    "AllowedOrigins": [
      "https://servicedesk.example.com"
    ],
    "AllowCredentials": true
  }
}
```

For refresh cookies to work in a cross-site frontend/backend deployment, the browser must be allowed to send credentials. Production origin values should not be hard-coded in application logic.

## Observability

Production observability should make the issue diagnosable without exposing secrets.

Useful fields:

- `CorrelationId`
- `RequestId`
- `UserId`, only if safe and available
- `Path`
- `StatusCode`
- `ElapsedMilliseconds`
- `RefreshAttemptResult`
- `ClientApp`
- `Environment`

Useful metrics:

- Count of `401` responses by endpoint.
- Count of `/api/auth/refresh` calls.
- Refresh success rate.
- Refresh failure rate.
- Login redirect count after refresh failure.
- Average refresh API duration.

Example safe logs:

```text
Information Refresh token request completed
CorrelationId=7f4b9c1d2a934b84 UserId=108 StatusCode=200 ElapsedMs=42

Warning Refresh token validation failed
CorrelationId=51fa781d21be4d01 Reason=Expired StatusCode=401
```

Alert example:

- Alert if refresh failure rate increases suddenly.
- Alert if `401` responses spike after deployment.
- Alert if `/api/auth/refresh` average duration crosses the normal threshold.

## Edge Cases

| Edge case | Final behavior |
|---|---|
| Multiple requests execute simultaneously | First request refreshes, others wait on `BehaviorSubject` |
| User clicks refresh button multiple times | Same browser tab still allows only one token refresh at a time |
| Network becomes slow during refresh | Waiting requests remain subscribed until refresh succeeds or fails |
| Refresh API returns `401` | Access token is cleared and user is redirected to login |
| Access token and refresh token both expire | Refresh fails and user must log in again |
| User refreshes browser page | In-memory access token is lost; app may need refresh call or login depending on startup flow |
| Login API returns `401` | Interceptor does not call refresh again because auth endpoints are excluded |
| Refresh API itself returns `401` | Interceptor does not recursively call refresh |
| Original API fails with `403 Forbidden` | User is not authorized; refresh is not attempted |
| Original API fails with `500` | Error is returned; refresh is not attempted |
| Browser blocks cookie | Refresh fails; user is redirected to login |
| User has multiple browser tabs | This implementation synchronizes per tab; cross-tab synchronization is an optional improvement |

## Failure Scenarios In The Final Solution

| Failure scenario | Handling |
|---|---|
| Token-refresh failure | Clear access token, redirect to login, return error Observable |
| Network failure during refresh | Refresh Observable errors; user is redirected to login after failure handling |
| Backend database failure during refresh validation | Backend returns failure response; frontend treats refresh as failed |
| Application restart during refresh | In-memory access token may be lost; refresh cookie can be used again if still valid |
| Temporary storage failure | Not directly applicable to frontend memory token; backend should fail safely |
| External API failure | Not relevant to this issue unless auth service depends on an external identity provider |
| Background-job failure | Not relevant to this issue |
| File-generation failure | Not relevant to this issue |

## Scalability And Multiple Application Instances

Frontend behavior:

- `isRefreshing` and `BehaviorSubject` are in-memory per browser tab.
- This is enough for synchronizing concurrent API calls inside the same Angular runtime.
- It does not synchronize across browser tabs.

Backend behavior:

- The refresh API should work behind a load balancer if all API instances share the same JWT signing configuration.
- If refresh tokens are stored in a database, all API instances can validate them consistently.
- If refresh token rotation is used, the token state should be persisted in a shared database, not only in server memory.

No distributed locking was required for the Angular interceptor fix because the race condition was inside one browser application instance.

Optional improvement:

- Use browser storage events or a shared authentication service strategy to coordinate logout/refresh across multiple tabs.
- This was not required for the implemented fix and should be presented as a future enhancement.

## Security Decisions

| Decision | Reason |
|---|---|
| Access token stored in memory | Reduces long-term exposure compared with local storage |
| Refresh token stored in HttpOnly cookie | JavaScript cannot read it |
| `withCredentials: true` used for refresh | Browser sends refresh cookie |
| Auth endpoints excluded from retry | Prevents infinite refresh loop |
| Tokens not logged | Prevents credential leakage in logs |

## Code Quality Review

| Area | Review |
|---|---|
| Separation of concerns | Interceptor handles request retry; AuthService handles token operations |
| Dependency injection | `AuthService`, `Router`, and backend services are injected |
| Async handling | Angular uses Observables; backend refresh example uses async `Task` |
| CancellationToken | Backend example supports request cancellation |
| Exception handling | Refresh failure is caught and routed to login |
| Resource disposal | No unmanaged resource is created in interceptor |
| Thread safety | Browser JavaScript is single-threaded, but async request ordering still caused race behavior; `isRefreshing` coordinates it |
| Race conditions | Main race condition is solved for one browser tab |
| Null handling | Waiting requests filter out `null` token values |
| Security | Refresh token remains in HttpOnly cookie; tokens are not logged |
| Performance | Prevents duplicate refresh calls and repeated failed retries |
| Testability | Interceptor can be tested with mocked `HttpHandler` and `AuthService` |

Intentional simplification:

- The code focuses on the frontend race-condition fix. Full backend token rotation, refresh-token reuse detection, and distributed session management are not expanded as implemented personal work.

## Validation

### Manual Testing

- Logged in successfully.
- Opened dashboard with multiple widgets.
- Waited until access token expired.
- Triggered dashboard refresh and ticket list calls together.
- Confirmed only one `/api/auth/refresh` call was sent from the browser tab.
- Confirmed waiting APIs retried with the new access token.
- Confirmed user stayed on the same screen after successful refresh.
- Confirmed expired refresh token redirected to `/login`.
- Confirmed login and refresh APIs did not trigger infinite loops.

### Regression Testing

- Login with valid credentials.
- Login with invalid credentials.
- Logout flow.
- Access denied flow for unauthorized role.
- Ticket list API after token refresh.
- Dashboard APIs after token refresh.
- Browser refresh behavior.

### Evidence After Fix

Expected Network tab pattern:

```text
10:45:10.120 GET /api/dashboard/summary       401
10:45:10.126 GET /api/tickets?page=1          401
10:45:10.131 GET /api/approvals/pending-count 401

10:45:10.170 POST /api/auth/refresh           200

10:45:10.225 GET /api/dashboard/summary       200
10:45:10.231 GET /api/tickets?page=1          200
10:45:10.238 GET /api/approvals/pending-count 200
```

Confirmed result:

- Multiple protected APIs can fail with `401`.
- Only one refresh call is made.
- Original APIs retry successfully.
- User is not unnecessarily redirected to login.

## Deployment And Production Validation

Deployment was handled through the normal team deployment process.

My developer contribution:

- Updated the Angular interceptor logic.
- Validated the behavior in lower environment.
- Shared reproduction steps and evidence.
- Supported QA validation.
- Monitored post-deployment behavior with the team.

Production validation:

- Checked that random logout reports reduced after deployment.
- Checked browser/network behavior during validation.
- Checked logs for refresh success and failure patterns.
- Confirmed no token values were logged.

Do not claim individual ownership of infrastructure, security approval, or production deployment if those were team responsibilities.

## Result

After the fix, expired access tokens no longer caused random logout during active sessions in the affected flow. Parallel API calls waited for a single refresh operation and then retried with the latest access token.

The result was a more stable authentication experience and fewer unnecessary login interruptions.

## Resume Bullet

- Resolved an intermittent JWT session logout issue by synchronizing concurrent Angular `401` retry handling with a single refresh-token flow, improving authentication stability for active users.

## Interview Consistency Check

| Check | Status |
|---|---|
| Business problem matches technical solution | Yes, random logout was caused by unsynchronized refresh retry |
| Root cause matches evidence | Yes, multiple concurrent refresh calls were observed |
| Code matches explanation | Yes, `isRefreshing` and `BehaviorSubject` coordinate requests |
| Test cases validate actual fix | Yes, tests focus on concurrent `401` behavior |
| Claimed result is realistic | Yes, no invented percentage is used |
| Suitable for 3 years experience | Yes, frontend interceptor fix and RCA support are realistic |
| No incorrect DevOps/DBA/QA ownership | Yes, deployment and QA are described as team processes |
| Names are consistent | Yes, `/api/auth/refresh`, `AuthInterceptor`, and `AuthService` are consistent |

## Interview Answer Variations

### 30-Second Answer

In the Service Desk Portal, users were sometimes redirected to login when their access token expired during active work. I investigated the browser Network tab and logs and found that multiple APIs were receiving `401` together and each one was calling the refresh endpoint separately. I fixed it in the Angular interceptor by allowing only one refresh call at a time and making other failed requests wait using a `BehaviorSubject`. After the new token arrived, the waiting requests retried successfully.

### Two-Minute Answer

We had an intermittent production issue where users were redirected to login even though their session should still be valid. It happened mostly on screens like dashboard and ticket list because those screens call multiple APIs together.

Initially, we checked whether the refresh token cookie was missing or whether the backend refresh API was failing. In the browser Network tab, we saw multiple APIs returning `401` at almost the same time. Then we noticed multiple `/api/auth/refresh` calls being fired within milliseconds. One refresh call succeeded, but another failure path could clear the access token and redirect the user to login.

The confirmed root cause was a race condition in the Angular HTTP interceptor. Each failed request was independently trying to refresh the token.

I fixed it by adding an `isRefreshing` flag and a `BehaviorSubject`. The first failed request starts the refresh call. Other failed requests wait until the subject receives the new access token. Once refresh succeeds, all waiting requests retry with the latest token. If refresh fails, the token is cleared and the user is redirected to login.

This made the session refresh flow stable without changing the whole authentication architecture.

### Five-Minute Technical Explanation

The issue started as a user complaint about random logout. We did not assume the root cause immediately. We first checked the token lifetime, cookie behavior, backend refresh endpoint, and browser request sequence.

When we reproduced it, the key pattern was visible in the Network tab. Dashboard loaded several APIs together. After the access token expired, each protected API returned `401 Unauthorized`. The Angular interceptor caught each `401`, but because the refresh flow was not synchronized, each failed request started its own `/api/auth/refresh` call. These calls executed within milliseconds of each other.

The backend was not the main problem because one refresh request could return a valid new access token. The problem was the frontend state. Multiple async refresh flows were updating or clearing the same access token state. So one request could set the new token while another failed path could clear it and navigate to login.

The fix was inside the interceptor. I used an `isRefreshing` boolean and a `BehaviorSubject<string | null>`. When the first `401` happens, `isRefreshing` is false, so the interceptor sets it to true, emits `null` to show refresh is in progress, and calls `authService.refreshToken()`. If other requests receive `401` during this time, they do not call refresh again. They subscribe to the subject, filter out `null`, take the first valid token, and retry their original request.

When refresh succeeds, the interceptor stores the new access token in memory, emits it through the subject, and retries the first failed request. All waiting requests then retry with the same new token. In `finalize`, `isRefreshing` becomes false again. If refresh fails, the access token is cleared and the user is redirected to login.

We also excluded login and refresh endpoints from this retry logic to avoid an infinite loop. The refresh token stayed in an HttpOnly cookie and Angular only kept the access token in memory.

For validation, we shortened token lifetime in lower environment, triggered multiple dashboard APIs together, verified that only one refresh request was sent, and confirmed all failed APIs retried successfully with the new token.

### STAR Answer

Situation: Users were sometimes redirected to login while actively using the Service Desk Portal.

Task: I had to help identify why valid sessions were failing and make the token refresh flow stable.

Action: I reproduced the issue by letting the access token expire on a screen with multiple API calls. Browser Network tab and logs showed that several APIs received `401` together and multiple refresh calls were triggered. I updated the Angular interceptor so only one refresh call runs at a time, while other failed requests wait through a `BehaviorSubject` and retry after the new token is available.

Result: The random logout behavior stopped for that flow, and users could continue working after access token refresh without unnecessary login redirects.

### Simple Manager-Friendly Answer

Users were getting logged out even though their session should still continue. We found that when several background API calls failed at the same time, the application tried to renew the session multiple times in parallel. I changed the frontend logic so it renews the session only once and makes the other requests wait. After renewal succeeds, the screen continues normally.

## What Not To Say During The Interview

| Avoid saying | Why to avoid it | Safer alternative |
|---|---|---|
| "I designed the entire security architecture alone." | Unrealistic for enterprise auth work | "I worked on the Angular refresh-token handling and supported validation." |
| "We stored refresh tokens in local storage." | Security red flag | "Refresh token was handled through an HttpOnly cookie." |
| "JWT refresh happens automatically inside the browser." | Technically incorrect | "Angular calls the refresh API when protected APIs return `401`." |
| "I fixed it by increasing token expiry." | Does not solve the race condition | "We kept short-lived access tokens and fixed the retry synchronization." |
| "I logged tokens to debug." | Serious security issue | "We used correlation IDs and status codes without logging tokens." |
| "All tabs are fully synchronized." | Current implementation is per tab | "The fix synchronizes concurrent requests within the same Angular runtime; cross-tab sync is optional." |
| "I handled production deployment alone." | Usually DevOps/team responsibility | "I prepared the code change and supported deployment validation with the team." |

## Optional Future Improvements

These are not required for the implemented fix, but can be discussed if asked:

- Cross-tab token refresh coordination using browser storage events.
- Refresh-token rotation with reuse detection if not already implemented.
- Better global session-expiry notification UI.
- More dashboard metrics for refresh success/failure trends.
- Automated interceptor unit tests for concurrent `401` scenarios.

## Final Revision Sheet

Problem:

- Users were randomly redirected to login after access token expiry.

User impact:

- Active ticket and dashboard work was interrupted.

Root cause:

- Angular interceptor allowed multiple concurrent refresh-token calls after parallel `401` responses.

Evidence:

- Browser Network tab showed several protected APIs returning `401` together.
- Multiple `/api/auth/refresh` calls occurred within milliseconds.
- One refresh succeeded, but another failure path cleared token state.
- Correlation IDs and logs confirmed timing and request behavior.

Final solution:

- Use `isRefreshing` to allow one refresh call.
- Use `BehaviorSubject` to queue waiting requests.
- Retry original requests after the new access token is available.
- Redirect to login only if refresh fails.

Important code:

- `AuthInterceptor.intercept`
- `AuthInterceptor.handle401Error`
- `AuthService.refreshToken`
- `isAuthRequest`

Important concepts:

- JWT access token expiry
- Refresh token
- Angular HTTP interceptor
- RxJS `BehaviorSubject`
- Race condition
- Concurrent API calls
- HttpOnly cookie

Testing:

- Expired access token with multiple dashboard APIs.
- Successful refresh and retry.
- Expired refresh token.
- Login and refresh endpoint exclusion.
- Unauthorized role response.

Result:

- Active users were no longer unnecessarily redirected to login in the concurrent `401` scenario.

My contribution:

- Investigated the issue from frontend/network evidence.
- Updated the Angular interceptor refresh flow.
- Helped validate the fix with QA/team.

Five difficult interviewer questions:

1. Why did you use `BehaviorSubject` instead of a normal `Subject`?
2. What happens if the refresh API also returns `401`?
3. Why should the refresh token not be stored in local storage?
4. Does this solution work across multiple browser tabs?
5. How did you prove the backend refresh API was not the main root cause?

