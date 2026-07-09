# Issue 01 - JWT Refresh Token Concurrent 401 Issue

## Application

| Field | Details |
|---|---|
| Application | Service Desk Portal |
| Module | Angular authentication and API security |
| Area | JWT access token, refresh token, HTTP interceptor |
| Severity | High |
| Technology | Angular 16, TypeScript, RxJS, ASP.NET Core Web API, JWT |

## Issue Summary

In the Service Desk Portal, users were sometimes redirected to the login page even when their session was still valid. This mainly happened when the access token expired and multiple API calls were triggered at the same time from dashboard, ticket list, approval count, or notification APIs.

The issue was caused by multiple failed API requests receiving `401 Unauthorized` together and each request trying to call the refresh token API independently. This created duplicate refresh calls and inconsistent token state on the Angular side.

## Business Impact

- Users were interrupted while working on tickets or approvals.
- Dashboard and ticket screens sometimes failed after token expiry.
- Users had to log in again even though the refresh token was still valid.
- Support agents lost time during active ticket handling.
- The authentication flow looked unreliable from a user experience point of view.

## Symptoms Noticed

- Browser network tab showed multiple APIs returning `401 Unauthorized`.
- Multiple `/auth/refresh` calls were fired at almost the same time.
- Some failed requests retried with an old or missing access token.
- In a few cases, the user was redirected to `/login` even though the refresh token cookie was valid.
- The issue was intermittent because it depended on timing and parallel API calls.

## Root Cause

The access token had a shorter lifetime for security. When it expired, Angular correctly received `401 Unauthorized`.

The problem was in the client-side retry flow:

- Multiple API requests failed at the same time.
- Every failed request tried to refresh the token separately.
- The refresh token flow was not synchronized.
- One refresh request could update the access token while another request was still using an old state.
- Waiting requests were not queued until the new access token was available.

This was a race condition in the Angular HTTP interceptor.

## Technical Solution

The fix was to allow only one refresh-token API call at a time.

When the first API received `401`, the interceptor started the refresh process. Other failed API calls waited using an RxJS `BehaviorSubject`. Once the new access token was received, all waiting requests continued with the updated token.

The refresh token itself was not stored in Angular local storage. It was handled by the browser as an `HttpOnly` cookie. Angular only stored the short-lived access token in memory.

## Final Flow

```text
Access token expires
        |
        v
Multiple API calls receive 401
        |
        v
First failed request starts refresh token API
        |
        v
Other failed requests wait
        |
        v
Refresh API returns new access token
        |
        v
Access token is saved in memory
        |
        v
Waiting requests retry with new token
        |
        v
User continues without forced login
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

### Auth Service

```ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface RefreshTokenResponse {
  accessToken: string;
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

## Why BehaviorSubject Was Used

`BehaviorSubject` was useful because waiting API calls needed to subscribe and continue only after the new access token was available.

The interceptor first pushes `null` to show that refresh is in progress. After the refresh API succeeds, it pushes the new access token. Waiting requests filter out `null`, take the first real token, and retry the original request.

## Important Security Decision

The refresh token was not stored in local storage or session storage.

| Token | Storage | Reason |
|---|---|---|
| Access token | Angular memory | Short-lived token used in Authorization header |
| Refresh token | HttpOnly secure cookie | Not readable from JavaScript, reduces token theft risk |

The refresh API was called with `withCredentials: true` so the browser included the cookie with the request.

## Validation

The fix was validated with these checks:

- Logged in and opened dashboard with multiple API calls.
- Waited until the access token expired.
- Triggered dashboard refresh and ticket list API calls together.
- Confirmed that only one `/auth/refresh` request was sent.
- Confirmed waiting APIs retried with the new access token.
- Confirmed invalid refresh token redirected the user to `/login`.
- Confirmed login and refresh endpoints did not trigger infinite interceptor loops.

## Result

After the fix, expired access tokens no longer caused random logout during active sessions. Parallel API calls waited for a single refresh operation and then retried with the latest access token.

This improved session reliability and reduced unnecessary login interruptions for users.

## Interview Explanation

In the Service Desk Portal, we faced an intermittent logout issue when the JWT access token expired. The dashboard had multiple parallel API calls, so several requests received `401` at the same time. Initially, each failed request tried to call the refresh token API separately, which created a race condition and inconsistent token state.

I fixed it in the Angular HTTP interceptor by allowing only one refresh-token request at a time. I used an `isRefreshing` flag and a `BehaviorSubject` so other failed requests waited until the new access token was available. Once refresh succeeded, the waiting requests retried with the new token. The refresh token was kept in an `HttpOnly` cookie, and Angular only kept the access token in memory.

This made the authentication flow stable and prevented users from being redirected to login unnecessarily.

