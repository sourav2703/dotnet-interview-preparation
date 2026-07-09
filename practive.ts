@Injectable()
export class AuthInterceptor implements HttpInterceptor {

  private isRefreshing = false;

  private refreshTokenSubject =
    new BehaviorSubject<string | null>(null);

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}


  intercept(
    request: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {

    const accessToken =
      this.authService.getAccessToken();

    if (accessToken) {

      request = this.addToken(
        request,
        accessToken
      );

    }

    return next.handle(request).pipe(

      catchError(error => {

        if (
          error.status === 401 &&
          !this.isAuthRequest(request)
        ) {

          return this.handle401Error(
            request,
            next
          );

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

      return this.authService
        .refreshToken()
        .pipe(

          switchMap(response => {

            // Save only access token.
            // Refresh token is handled by
            // the browser as an HttpOnly cookie.

            this.authService.setAccessToken(
              response.accessToken
            );

            this.refreshTokenSubject.next(
              response.accessToken
            );

            return next.handle(

              this.addToken(
                request,
                response.accessToken
              )

            );

          }),

          catchError(error => {

            this.refreshTokenSubject.next(
              null
            );

            this.authService.clearAccessToken();

            this.router.navigate([
              '/login'
            ]);

            return throwError(
              () => error
            );

          }),

          finalize(() => {

            this.isRefreshing = false;

          })

        );

    }


    // Other APIs wait here while
    // refresh is running.

    return this.refreshTokenSubject.pipe(

      filter(
        (token): token is string =>
          token !== null
      ),

      take(1),

      switchMap(token =>

        next.handle(

          this.addToken(
            request,
            token
          )

        )

      )

    );

  }


  private addToken(
    request: HttpRequest<any>,
    token: string
  ): HttpRequest<any> {

    return request.clone({

      setHeaders: {

        Authorization:
          `Bearer ${token}`

      }

    });

  }


  private isAuthRequest(
    request: HttpRequest<any>
  ): boolean {

    return (

      request.url.includes(
        '/auth/login'
      )

      ||

      request.url.includes(
        '/auth/refresh'
      )

    );

  }

}


@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly apiUrl =
    `${environment.apiUrl}/auth`;

  private accessToken:
    string | null = null;


  constructor(
    private http: HttpClient
  ) {}


  getAccessToken():
    string | null {

    return this.accessToken;

  }


  setAccessToken(
    token: string
  ): void {

    this.accessToken = token;

  }


  clearAccessToken(): void {

    this.accessToken = null;

  }


  refreshToken():
    Observable<RefreshTokenResponse> {

    return this.http.post
      <RefreshTokenResponse>(

        `${this.apiUrl}/refresh`,

        {},

        {
          withCredentials: true
        }

      );

  }


  logout():
    Observable<void> {

    return this.http.post<void>(

      `${this.apiUrl}/logout`,

      {},

      {
        withCredentials: true
      }

    );

  }

}