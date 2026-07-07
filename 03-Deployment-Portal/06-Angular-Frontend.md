# 06 - Angular Frontend

## Introduction

The Deployment Portal frontend uses Angular 14, TypeScript, PrimeNG, Bootstrap, and Reactive Forms. Its purpose is to make a complex release workflow clear while keeping validation, API integration, and reusable presentation logic maintainable.

## Resume-Aligned Responsibilities

- Developed reusable Angular components.
- developed Angular services.
- built Reactive Forms.
- supported the multi-level approval workflow.
- used PrimeNG and Bootstrap for UI construction.
- integrated Angular screens with ASP.NET Core REST APIs.

## Feature Structure

```text
src/app/
|-- core/
|   |-- guards/
|   |-- interceptors/
|   |-- layout/
|   `-- services/
|-- shared/
|   |-- components/
|   |   |-- status-badge/
|   |   |-- confirmation-dialog/
|   |   `-- empty-state/
|   |-- models/
|   |-- pipes/
|   `-- validators/
|-- deployment-requests/
|   |-- pages/
|   |   |-- request-list/
|   |   |-- request-create/
|   |   `-- request-details/
|   |-- components/
|   |-- services/
|   `-- deployment-requests-routing.module.ts
|-- approvals/
|   |-- pages/approval-queue/
|   `-- components/approval-decision/
|-- environments/
`-- dashboard/
```

## Screen Responsibilities

| Screen | Responsibility |
|---|---|
| Request list | Search, filter, paginate, and navigate |
| Create/edit request | Capture release and deployment data |
| Request details | Show current state, approval chain, and history |
| Approval queue | Show decisions assigned to current user |
| Approval dialog | Capture approve/reject comments |
| Status dashboard | Summarize deployment progress by filter |

## Reactive Form

```typescript
export interface DeploymentRequestFormValue {
  releaseId: number;
  environmentId: number;
  plannedStartUtc: string;
  implementationPlan: string;
  rollbackPlan: string;
}

this.form = this.fb.nonNullable.group({
  releaseId: [0, [Validators.required, Validators.min(1)]],
  environmentId: [0, [Validators.required, Validators.min(1)]],
  plannedStartUtc: ['', Validators.required],
  implementationPlan: ['', [
    Validators.required,
    Validators.minLength(10),
    Validators.maxLength(4000)
  ]],
  rollbackPlan: ['', [
    Validators.required,
    Validators.minLength(10),
    Validators.maxLength(4000)
  ]]
});
```

Reactive Forms are useful because the form model is explicit, validators are composable, dynamic behavior is testable, and server errors can be mapped back to controls.

## Cross-Field Validator

```typescript
export const plannedWindowValidator: ValidatorFn = (
  control: AbstractControl
): ValidationErrors | null => {
  const start = control.get('plannedStartUtc')?.value;
  const end = control.get('plannedEndUtc')?.value;

  if (!start || !end) return null;
  return new Date(end) > new Date(start)
    ? null
    : { invalidPlannedWindow: true };
};
```

Client validation improves usability. The server must repeat authoritative date and workflow validation.

## API Service

```typescript
@Injectable({ providedIn: 'root' })
export class DeploymentRequestService {
  private readonly baseUrl = `${environment.apiUrl}/deployment-requests`;

  constructor(private readonly http: HttpClient) {}

  search(filter: DeploymentRequestFilter): Observable<PagedResult<DeploymentRequestSummary>> {
    let params = new HttpParams()
      .set('page', filter.page)
      .set('pageSize', filter.pageSize);

    if (filter.status) params = params.set('status', filter.status);
    if (filter.environmentId) {
      params = params.set('environmentId', filter.environmentId);
    }

    return this.http.get<PagedResult<DeploymentRequestSummary>>(
      this.baseUrl,
      { params }
    );
  }

  create(command: CreateDeploymentRequest): Observable<CreatedDeploymentRequest> {
    return this.http.post<CreatedDeploymentRequest>(this.baseUrl, command);
  }

  approve(id: number, comments: string): Observable<DeploymentRequestState> {
    return this.http.post<DeploymentRequestState>(
      `${this.baseUrl}/${id}/approvals/current/approve`,
      { comments }
    );
  }
}
```

## PrimeNG Table With Server Pagination

```html
<p-table
  [value]="requests"
  [lazy]="true"
  [paginator]="true"
  [rows]="pageSize"
  [totalRecords]="totalCount"
  [loading]="loading"
  (onLazyLoad)="loadRequests($event)">
  <ng-template pTemplate="header">
    <tr>
      <th>Request</th>
      <th>Release</th>
      <th>Environment</th>
      <th>Status</th>
      <th>Planned Start</th>
    </tr>
  </ng-template>
  <ng-template pTemplate="body" let-request>
    <tr>
      <td><a [routerLink]="[request.id]">{{ request.requestNumber }}</a></td>
      <td>{{ request.releaseName }}</td>
      <td>{{ request.environmentName }}</td>
      <td><app-status-badge [status]="request.status"></app-status-badge></td>
      <td>{{ request.plannedStartUtc | date:'medium' }}</td>
    </tr>
  </ng-template>
</p-table>
```

## Reusable Status Component

```typescript
@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [ngClass]="cssClass">{{ label }}</span>`
})
export class StatusBadgeComponent {
  @Input({ required: true }) status!: DeploymentStatus;

  get label(): string {
    return STATUS_LABELS[this.status] ?? this.status;
  }

  get cssClass(): string {
    return STATUS_CLASSES[this.status] ?? 'bg-secondary';
  }
}
```

Centralizing status labels and styles prevents different screens from representing the same state inconsistently.

## Approval Queue Flow

```mermaid
flowchart LR
    A[Open approval queue] --> B[Load assigned pending items]
    B --> C[Open request details]
    C --> D{Choose action}
    D -->|Approve| E[Enter optional comments]
    D -->|Reject| F[Enter required reason]
    E --> G[Call API]
    F --> G
    G --> H{Response}
    H -->|Success| I[Refresh queue and detail]
    H -->|409| J[Show stale-state message and reload]
    H -->|Error| K[Keep input and show error]
```

## Route Configuration

```typescript
const routes: Routes = [
  { path: '', component: RequestListComponent },
  { path: 'new', component: RequestCreateComponent, canActivate: [AuthGuard] },
  { path: ':id', component: RequestDetailsComponent, canActivate: [AuthGuard] },
  { path: ':id/edit', component: RequestEditComponent, canActivate: [AuthGuard] }
];
```

Guards improve navigation experience but are not a security boundary. The API must authorize every operation.

## HTTP Interceptor

```typescript
@Injectable()
export class ApiErrorInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 409) {
          this.messages.warn('This request changed. The latest data will be loaded.');
        }
        return throwError(() => error);
      })
    );
  }

  constructor(private readonly messages: MessageService) {}
}
```

Do not swallow errors in interceptors. Components or services may still need to preserve form state and respond contextually.

## Loading, Empty, And Error States

- Disable duplicate submit while a command is pending.
- show a table skeleton or progress indicator during fetch.
- distinguish "no records match filters" from an API error.
- preserve entered form data after recoverable server failure.
- move focus to validation summary or first invalid control.
- display a clear reload action on `409 Conflict`.

## Performance

- Use server-side pagination and filtering.
- use `trackBy` for repeated rows.
- avoid nested subscriptions; compose streams with RxJS.
- debounce free-text filters.
- lazy-load feature modules where valuable.
- unsubscribe with `async` pipe or a lifecycle pattern.
- avoid large duplicate lookup calls through a focused reference-data service.

```typescript
trackByRequestId(_: number, request: DeploymentRequestSummary): number {
  return request.id;
}
```

## Accessibility

- Associate labels and validation messages with controls.
- do not represent status using color alone.
- ensure dialog focus is managed.
- make action names explicit for screen readers.
- maintain keyboard access for tables, menus, and forms.

## Common Mistakes

- Treating hidden buttons as authorization.
- mixing API calls and complex workflow rules directly in components.
- subscribing inside another subscription.
- loading every request and paginating in the browser.
- using `any` instead of typed contracts.
- losing form values after an API error.
- combining Bootstrap and PrimeNG styles without consistent spacing rules.

## Interview Questions

### Why use Reactive Forms?

They provide an explicit form model, composable validators, observable state, and good support for dynamic enterprise forms and testing.

### How did you make components reusable?

I kept shared components focused on inputs and outputs, moved API access into services, used typed models, and centralized repeated presentation such as status badges and confirmation dialogs.

### How do you handle server validation?

Client validators give immediate feedback, but the component also maps API validation errors to controls or a summary because the server is authoritative.

### Why server-side pagination?

Deployment history can grow continuously. Server pagination reduces transferred data, browser memory, and rendering work while allowing SQL Server to use indexes.

## Scenario Question

**The approval button remains visible after another approver completes the item.**

The API still validates assignment and state. It returns `409 Conflict`; Angular shows that the request changed, refreshes details and queue data, and does not assume the stale button state was authoritative.

## Chapter Summary

The Angular frontend turns release governance into a usable workflow through typed services, Reactive Forms, reusable components, PrimeNG tables, Bootstrap layout, server pagination, and explicit loading and conflict states. Security and transition authority remain on the API.
