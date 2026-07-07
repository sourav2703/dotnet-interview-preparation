# 06 - Angular Frontend

## Introduction

The Angular frontend is the user-facing part of the Service Desk Portal. It allows employees to create incidents and service requests, support agents to work on ticket dashboards, approvers to approve or reject workflow requests, and managers to monitor SLA status.

The resume mentions Angular 16, PrimeNG, Bootstrap, HTML5, CSS3, TypeScript, reactive forms, incident creation, service requests, ticket dashboards, approval workflows, SLA monitoring, API integration, JWT authentication, RBAC, server-side pagination, and optimized API responses. This chapter explains how the frontend can be designed and discussed in interviews.

> Resume boundary: The resume does not provide exact Angular component names or folder names. The structure and code examples below are realistic enterprise Angular implementations based on the listed project features.

## Why The Angular Frontend Exists

The frontend exists to make the service desk workflow usable. The business logic may live in the backend, but users experience the system through Angular screens.

The frontend must help users:

- Create tickets quickly.
- Validate forms before submission.
- Search and filter tickets.
- View dashboard data with pagination.
- Track ticket status and SLA.
- Add comments.
- Approve or reject requests.
- See only the screens and actions allowed for their role.
- Handle API errors gracefully.

In interviews, do not describe Angular only as "I created pages." Explain how the UI supports business workflow and communicates with secured backend APIs.

## Business Problem

The Service Desk Portal is used by multiple user types, each with different needs.

| User | Frontend need |
|---|---|
| Employee | Create incident/service request, track own tickets |
| Support Agent | View assigned tickets, update status, add comments |
| Support Lead | Assign tickets, monitor support queue |
| Approver | View pending approvals, approve or reject requests |
| Manager | Monitor SLA dashboard and ticket summary |
| Admin | Manage master data and configuration, if enabled |

The frontend must be responsive, role-aware, fast, and easy to maintain.

## Angular Architecture

```text
Angular 16 Application
|
|-- Core
|   |-- Authentication services
|   |-- Route guards
|   |-- HTTP interceptors
|   |-- Common app-level services
|
|-- Shared
|   |-- Reusable components
|   |-- Pipes
|   |-- Directives
|   |-- Shared models
|
|-- Features
|   |-- Tickets
|   |-- Approvals
|   |-- Dashboard
|   |-- Master Data
|
|-- Layouts
    |-- Header
    |-- Sidebar
    |-- Main shell
```

## Recommended Folder Structure

```text
src/app/
|-- core/
|   |-- guards/
|   |   |-- auth.guard.ts
|   |   |-- role.guard.ts
|   |
|   |-- interceptors/
|   |   |-- auth.interceptor.ts
|   |   |-- error.interceptor.ts
|   |
|   |-- services/
|   |   |-- auth.service.ts
|   |   |-- token.service.ts
|   |   |-- current-user.service.ts
|   |
|   |-- models/
|       |-- authenticated-user.model.ts
|
|-- shared/
|   |-- components/
|   |   |-- page-header/
|   |   |-- confirmation-dialog/
|   |   |-- empty-state/
|   |
|   |-- models/
|   |   |-- paged-result.model.ts
|   |   |-- lookup.model.ts
|   |
|   |-- pipes/
|
|-- features/
|   |-- tickets/
|   |   |-- ticket-create/
|   |   |-- ticket-list/
|   |   |-- ticket-detail/
|   |   |-- ticket-comments/
|   |   |-- ticket-assignment/
|   |   |-- ticket.service.ts
|   |   |-- ticket-routing.module.ts
|   |
|   |-- approvals/
|   |   |-- approval-list/
|   |   |-- approval-action/
|   |   |-- approval.service.ts
|   |
|   |-- dashboard/
|   |   |-- sla-dashboard/
|   |   |-- ticket-summary/
|   |   |-- dashboard.service.ts
|   |
|   |-- master-data/
|       |-- master-data.service.ts
|
|-- layouts/
|   |-- shell/
|   |-- header/
|   |-- sidebar/
|
|-- app-routing.module.ts
|-- app.module.ts
```

## Why Feature-Based Structure Helps

Feature-based structure keeps related files together. For example, ticket components, ticket models, and ticket API calls stay in the `tickets` feature area.

| Structure style | Problem or benefit |
|---|---|
| Flat structure | Becomes difficult to maintain as screens grow |
| Type-based only | All components in one folder, all services in another; business context is scattered |
| Feature-based | Easier to understand, test, and extend by business module |

## Frontend Workflow

```mermaid
flowchart TD
    A[User opens Angular screen] --> B[Route guard checks login]
    B --> C[Component loads required data]
    C --> D[Service calls API]
    D --> E[Interceptor adds JWT]
    E --> F[ASP.NET Core API]
    F --> G[API returns response]
    G --> H[Component updates UI]
    H --> I[User submits action]
    I --> J[Reactive form validation]
    J --> K[API request]
    K --> L[Toast or validation message]
```

## Main Angular Modules

| Module | Responsibility |
|---|---|
| Tickets | Ticket creation, list, details, comments, assignment |
| Approvals | Pending approvals, approve, reject |
| Dashboard | SLA dashboard, ticket summary |
| Master Data | Load categories, priorities, statuses, support groups |
| Auth | Login, token handling, current user |
| Layout | Header, sidebar, navigation shell |

## Ticket Creation Component

Ticket creation is one of the most important Angular screens because it connects reactive forms, validation, master data APIs, and ticket creation APIs.

### UI Responsibilities

- Load categories and priorities.
- Build reactive form.
- Validate title, description, category, priority, and request type.
- Submit request to backend.
- Show success message with ticket number.
- Show validation or API error messages.

### Reactive Form Example

```typescript
export class TicketCreateComponent implements OnInit {
  ticketForm!: FormGroup;
  categories: Lookup[] = [];
  priorities: Lookup[] = [];
  isSubmitting = false;

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly ticketService: TicketService,
    private readonly masterDataService: MasterDataService,
    private readonly router: Router,
    private readonly messageService: MessageService
  ) {}

  ngOnInit(): void {
    this.ticketForm = this.formBuilder.group({
      title: ['', [Validators.required, Validators.maxLength(200)]],
      description: ['', [Validators.required, Validators.minLength(10)]],
      categoryId: [null, Validators.required],
      priorityId: [null, Validators.required],
      requestType: ['Incident', Validators.required]
    });

    this.loadMasterData();
  }

  submit(): void {
    if (this.ticketForm.invalid) {
      this.ticketForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;

    this.ticketService.createTicket(this.ticketForm.value)
      .pipe(finalize(() => this.isSubmitting = false))
      .subscribe({
        next: response => {
          this.messageService.add({
            severity: 'success',
            summary: 'Ticket Created',
            detail: `Ticket ${response.ticketNumber} created successfully.`
          });

          this.router.navigate(['/tickets', response.ticketId]);
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Unable to create ticket. Please try again.'
          });
        }
      });
  }

  private loadMasterData(): void {
    forkJoin({
      categories: this.masterDataService.getTicketCategories(),
      priorities: this.masterDataService.getPriorities()
    }).subscribe(result => {
      this.categories = result.categories;
      this.priorities = result.priorities;
    });
  }
}
```

## PrimeNG Form Example

PrimeNG helps build enterprise UI controls such as dropdowns, data tables, dialogs, calendars, and toast messages.

```html
<form [formGroup]="ticketForm" (ngSubmit)="submit()" class="container">
  <div class="row g-3">
    <div class="col-md-6">
      <label for="title" class="form-label">Title</label>
      <input
        id="title"
        type="text"
        pInputText
        class="form-control"
        formControlName="title" />
      <small class="text-danger" *ngIf="ticketForm.get('title')?.touched && ticketForm.get('title')?.invalid">
        Title is required and must be within 200 characters.
      </small>
    </div>

    <div class="col-md-3">
      <label class="form-label">Category</label>
      <p-dropdown
        [options]="categories"
        optionLabel="name"
        optionValue="id"
        formControlName="categoryId"
        placeholder="Select category">
      </p-dropdown>
    </div>

    <div class="col-md-3">
      <label class="form-label">Priority</label>
      <p-dropdown
        [options]="priorities"
        optionLabel="name"
        optionValue="id"
        formControlName="priorityId"
        placeholder="Select priority">
      </p-dropdown>
    </div>

    <div class="col-12">
      <label for="description" class="form-label">Description</label>
      <textarea
        id="description"
        pInputTextarea
        rows="5"
        class="form-control"
        formControlName="description">
      </textarea>
    </div>

    <div class="col-12">
      <button
        pButton
        type="submit"
        label="Create Ticket"
        [disabled]="isSubmitting">
      </button>
    </div>
  </div>
</form>
```

## Ticket Dashboard

The ticket dashboard is performance-sensitive. The resume mentions server-side pagination and optimized API responses that reduced page load time by 50 percent.

### Dashboard Responsibilities

- Display tickets by role.
- Support filters such as status, priority, category, date range, and support group.
- Use server-side pagination.
- Use sorting.
- Avoid loading unnecessary data.
- Show SLA breach indicators.

### PrimeNG Table With Server-Side Pagination

```html
<p-table
  [value]="tickets"
  [lazy]="true"
  [paginator]="true"
  [rows]="pageSize"
  [totalRecords]="totalRecords"
  [loading]="isLoading"
  (onLazyLoad)="loadTickets($event)">

  <ng-template pTemplate="header">
    <tr>
      <th>Ticket Number</th>
      <th>Title</th>
      <th>Priority</th>
      <th>Status</th>
      <th>Created On</th>
      <th>SLA</th>
    </tr>
  </ng-template>

  <ng-template pTemplate="body" let-ticket>
    <tr>
      <td>{{ ticket.ticketNumber }}</td>
      <td>{{ ticket.title }}</td>
      <td>{{ ticket.priorityName }}</td>
      <td>{{ ticket.statusName }}</td>
      <td>{{ ticket.createdOnUtc | date: 'short' }}</td>
      <td>
        <span class="badge bg-danger" *ngIf="ticket.isSlaBreached">Breached</span>
        <span class="badge bg-success" *ngIf="!ticket.isSlaBreached">Within SLA</span>
      </td>
    </tr>
  </ng-template>
</p-table>
```

### Dashboard Component Logic

```typescript
loadTickets(event: LazyLoadEvent): void {
  const pageNumber = Math.floor((event.first ?? 0) / (event.rows ?? this.pageSize)) + 1;
  const pageSize = event.rows ?? this.pageSize;

  const query: TicketSearchQuery = {
    pageNumber,
    pageSize,
    statusId: this.filters.statusId,
    priorityId: this.filters.priorityId,
    sortBy: event.sortField ?? 'createdOnUtc',
    sortDirection: event.sortOrder === 1 ? 'asc' : 'desc'
  };

  this.isLoading = true;

  this.ticketService.searchTickets(query)
    .pipe(finalize(() => this.isLoading = false))
    .subscribe(result => {
      this.tickets = result.items;
      this.totalRecords = result.totalRecords;
      this.pageSize = result.pageSize;
    });
}
```

## Angular Service Layer

Services isolate API calls from components.

```typescript
@Injectable({ providedIn: 'root' })
export class TicketService {
  private readonly baseUrl = environment.apiBaseUrl;

  constructor(private readonly http: HttpClient) {}

  createTicket(request: CreateTicketRequest): Observable<CreateTicketResponse> {
    return this.http.post<CreateTicketResponse>(
      `${this.baseUrl}/api/tickets`,
      request
    );
  }

  searchTickets(query: TicketSearchQuery): Observable<PagedResult<TicketListItem>> {
    let params = new HttpParams()
      .set('pageNumber', query.pageNumber)
      .set('pageSize', query.pageSize);

    if (query.statusId) {
      params = params.set('statusId', query.statusId);
    }

    if (query.priorityId) {
      params = params.set('priorityId', query.priorityId);
    }

    if (query.sortBy) {
      params = params.set('sortBy', query.sortBy);
    }

    if (query.sortDirection) {
      params = params.set('sortDirection', query.sortDirection);
    }

    return this.http.get<PagedResult<TicketListItem>>(
      `${this.baseUrl}/api/tickets`,
      { params }
    );
  }

  getTicketById(ticketId: number): Observable<TicketDetails> {
    return this.http.get<TicketDetails>(
      `${this.baseUrl}/api/tickets/${ticketId}`
    );
  }
}
```

## Models

Typed models improve maintainability and reduce mistakes.

```typescript
export interface CreateTicketRequest {
  title: string;
  description: string;
  categoryId: number;
  priorityId: number;
  requestType: 'Incident' | 'ServiceRequest';
}

export interface CreateTicketResponse {
  ticketId: number;
  ticketNumber: string;
  status: string;
  message: string;
}

export interface TicketListItem {
  ticketId: number;
  ticketNumber: string;
  title: string;
  categoryName: string;
  priorityName: string;
  statusName: string;
  createdOnUtc: string;
  dueOnUtc?: string;
  isSlaBreached: boolean;
}

export interface PagedResult<T> {
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  items: T[];
}
```

## Routing

Routing maps URLs to feature components.

```typescript
const routes: Routes = [
  {
    path: 'tickets',
    canActivate: [AuthGuard],
    children: [
      { path: '', component: TicketListComponent },
      { path: 'create', component: TicketCreateComponent },
      { path: ':id', component: TicketDetailComponent }
    ]
  },
  {
    path: 'approvals',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['Approver', 'Admin'] },
    component: ApprovalListComponent
  },
  {
    path: 'dashboard/sla',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['SupportLead', 'Manager', 'Admin'] },
    component: SlaDashboardComponent
  }
];
```

## Route Guards

Route guards improve user experience by preventing unauthorized navigation. They do not replace backend authorization.

### Auth Guard

```typescript
canActivate(): boolean {
  if (this.authService.isAuthenticated()) {
    return true;
  }

  this.router.navigate(['/login']);
  return false;
}
```

### Role Guard

```typescript
canActivate(route: ActivatedRouteSnapshot): boolean {
  const allowedRoles = route.data['roles'] as string[];
  const userRoles = this.currentUserService.getRoles();

  const hasRole = allowedRoles.some(role => userRoles.includes(role));

  if (!hasRole) {
    this.router.navigate(['/unauthorized']);
    return false;
  }

  return true;
}
```

## HTTP Interceptors

Interceptors handle cross-cutting HTTP concerns.

### Auth Interceptor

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

### Error Interceptor

```typescript
intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
  return next.handle(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        this.authService.logout();
        this.router.navigate(['/login']);
      }

      if (error.status === 403) {
        this.router.navigate(['/unauthorized']);
      }

      return throwError(() => error);
    })
  );
}
```

## Approval Workflow UI

Approval screens support the workflow-driven service request process.

### Approval List Responsibilities

- Load pending approvals for current approver.
- Show ticket number, title, requester, requested date.
- Allow approve or reject action.
- Require remarks for rejection.
- Refresh list after action.

### Approval Service Example

```typescript
approve(approvalRequestId: number, remarks: string): Observable<ActionResponse> {
  return this.http.post<ActionResponse>(
    `${this.baseUrl}/api/approvals/${approvalRequestId}/approve`,
    { remarks }
  );
}

reject(approvalRequestId: number, remarks: string): Observable<ActionResponse> {
  return this.http.post<ActionResponse>(
    `${this.baseUrl}/api/approvals/${approvalRequestId}/reject`,
    { remarks }
  );
}
```

## SLA Dashboard UI

The SLA dashboard shows operational status for support teams and managers.

### SLA Dashboard Data

```typescript
export interface SlaDashboardSummary {
  totalOpenTickets: number;
  breachedTickets: number;
  nearBreachTickets: number;
  highPriorityOpenTickets: number;
}
```

### SLA Dashboard Template

```html
<div class="row g-3">
  <div class="col-md-3">
    <div class="card p-3">
      <span class="text-muted">Open Tickets</span>
      <h3>{{ summary.totalOpenTickets }}</h3>
    </div>
  </div>

  <div class="col-md-3">
    <div class="card p-3">
      <span class="text-muted">Breached</span>
      <h3 class="text-danger">{{ summary.breachedTickets }}</h3>
    </div>
  </div>

  <div class="col-md-3">
    <div class="card p-3">
      <span class="text-muted">Near Breach</span>
      <h3 class="text-warning">{{ summary.nearBreachTickets }}</h3>
    </div>
  </div>

  <div class="col-md-3">
    <div class="card p-3">
      <span class="text-muted">High Priority</span>
      <h3>{{ summary.highPriorityOpenTickets }}</h3>
    </div>
  </div>
</div>
```

## Master Data Integration

Master data includes categories, priorities, statuses, and support groups. These values are frequently loaded by Angular screens and cached on the backend using Memory Cache.

```typescript
@Injectable({ providedIn: 'root' })
export class MasterDataService {
  private readonly baseUrl = environment.apiBaseUrl;

  constructor(private readonly http: HttpClient) {}

  getTicketCategories(): Observable<Lookup[]> {
    return this.http.get<Lookup[]>(`${this.baseUrl}/api/master-data/ticket-categories`);
  }

  getPriorities(): Observable<Lookup[]> {
    return this.http.get<Lookup[]>(`${this.baseUrl}/api/master-data/priorities`);
  }

  getStatuses(): Observable<Lookup[]> {
    return this.http.get<Lookup[]>(`${this.baseUrl}/api/master-data/statuses`);
  }
}
```

## Frontend Performance Optimization

The resume mentions reduced page load time by 50 percent through server-side pagination and optimized API responses.

### Frontend Performance Techniques

| Technique | Benefit |
|---|---|
| Server-side pagination | Angular renders only visible records |
| Smaller list DTOs | Reduces network and rendering cost |
| Lazy loading table data | Loads data only when needed |
| Avoiding unnecessary nested data | Faster JSON parsing and UI rendering |
| Loading master data once per screen | Avoids duplicate API calls |
| Using typed services | Reduces runtime mistakes |
| Showing loading states | Improves perceived performance |

### Bad Approach

```typescript
this.ticketService.getAllTickets().subscribe(tickets => {
  this.tickets = tickets.filter(x => x.statusId === this.statusId);
});
```

Problems:

- Loads all tickets.
- Filters on client.
- Slow with large data volume.
- More memory usage in browser.

### Better Approach

```typescript
this.ticketService.searchTickets({
  pageNumber: 1,
  pageSize: 20,
  statusId: this.statusId,
  priorityId: this.priorityId
}).subscribe(result => {
  this.tickets = result.items;
  this.totalRecords = result.totalRecords;
});
```

## Error Handling UX

Frontend error handling should be user-friendly but not expose technical details.

| Error | Frontend behavior |
|---|---|
| `400 Bad Request` | Show validation messages |
| `401 Unauthorized` | Redirect to login or refresh token |
| `403 Forbidden` | Show unauthorized page |
| `404 Not Found` | Show not found message |
| `409 Conflict` | Ask user to reload data |
| `500 Internal Server Error` | Show generic error and ask user to retry |

## Bootstrap Usage

Bootstrap helps with responsive layout.

Common uses:

- Grid system.
- Spacing utilities.
- Buttons.
- Badges.
- Cards.
- Responsive containers.

PrimeNG handles richer enterprise widgets, while Bootstrap helps with layout and simple styling.

## Production Considerations

| Area | Frontend consideration |
|---|---|
| Token storage | Avoid exposing tokens unnecessarily |
| Error handling | Handle 401, 403, validation, and server errors |
| Role-based UI | Hide actions user cannot perform, but still rely on backend |
| Performance | Use pagination and small DTOs |
| Forms | Validate before API call |
| Accessibility | Use labels and meaningful messages |
| Maintainability | Feature-based modules and typed models |
| API changes | Keep models aligned with backend DTOs |

## Best Practices

- Use feature-based folder structure.
- Keep components focused on UI logic.
- Put API calls in services.
- Use reactive forms for complex forms.
- Use route guards for navigation control.
- Use interceptors for JWT and common error handling.
- Use server-side pagination for large tables.
- Use typed interfaces for request and response models.
- Show loading states and user-friendly messages.
- Do not rely on frontend authorization as the only security layer.

## Common Mistakes

- Calling APIs directly from templates.
- Putting complex business rules in Angular components.
- Loading all records and filtering in browser.
- Duplicating API calls in multiple components instead of using services.
- Trusting hidden buttons as security.
- Not unsubscribing or managing long-running subscriptions where needed.
- Ignoring API error responses.
- Not using typed models.
- Returning full detail DTOs for list screens.
- Mixing layout, API, and business logic in one component.

## Interview Questions And Answers

### What did you do in Angular for the Service Desk Portal?

I developed responsive Angular 16 user interfaces for incident creation, service requests, ticket dashboards, approval workflows, and SLA monitoring. I used reactive forms for validation, services for API integration, PrimeNG and Bootstrap for UI, guards for route protection, and interceptors for JWT handling and common HTTP behavior.

### How did Angular communicate with ASP.NET Core Web API?

Angular used `HttpClient` services to call REST APIs. The auth interceptor added the JWT token to API requests. Components subscribed to service methods and updated UI state based on API responses.

### How did you implement ticket creation?

I used a reactive form with fields such as title, description, category, priority, and request type. Angular validated the form, loaded categories and priorities from master data APIs, and submitted the request to the backend using a ticket service. On success, the UI displayed the ticket number and navigated to the ticket details page.

### How did you improve dashboard performance?

The dashboard used server-side pagination instead of loading all tickets into Angular. PrimeNG table lazy loading sent page number, page size, filters, and sorting to the API. The backend returned only the required page with optimized DTOs. This helped reduce page load time by around 50 percent.

### What are guards in Angular?

Guards control route navigation. An auth guard checks whether the user is logged in. A role guard checks whether the user has required roles for a route. However, guards are for user experience; backend APIs must still enforce authorization.

### What are interceptors in Angular?

Interceptors handle common HTTP behavior. In this project, an auth interceptor added the JWT token to outgoing requests, and an error interceptor handled common errors like 401 and 403.

### Why use reactive forms?

Reactive forms are suitable for enterprise forms because they provide strong control over validation, form state, dynamic fields, and testability. They work well for ticket creation and approval forms.

### Why use PrimeNG?

PrimeNG provides enterprise UI components such as data tables, dropdowns, dialogs, calendars, input controls, and toast messages. It helps build professional Angular screens faster and consistently.

## Follow-Up Questions

| Follow-up | Strong answer |
|---|---|
| Why not validate only in Angular? | Angular can be bypassed; backend validation is mandatory |
| Why use services? | To centralize API calls and keep components clean |
| How do you handle token expiry? | Interceptor handles 401 and refresh token flow if implemented |
| How do you restrict UI by role? | Guards, route data, and conditional rendering |
| Is hiding a button enough security? | No, backend authorization is required |
| How do you handle API errors? | Error interceptor and user-friendly messages |
| Why server-side pagination? | Better performance for large datasets |
| How do you avoid duplicate master data calls? | Load once per screen or use shared service patterns |

## Scenario Questions

### Scenario 1: Dashboard takes too long to load.

I would check whether Angular is loading all tickets or using server-side pagination. I would verify PrimeNG lazy loading, API query parameters, payload size, and whether the backend returns only required list fields. I would also check if unnecessary API calls are made during page load.

### Scenario 2: User sees an Assign button but gets 403 from API.

That means the frontend role logic may be showing the button incorrectly, but the backend is correctly enforcing authorization. I would fix the role-based display logic in Angular while keeping backend authorization unchanged.

### Scenario 3: Ticket form submits invalid data.

I would check reactive form validators and mark controls as touched before submit. I would also rely on backend FluentValidation because frontend validation alone is not sufficient.

### Scenario 4: User is redirected to login while working.

I would check token expiry, refresh token behavior, and error interceptor handling for 401 responses. If refresh token flow is available, the interceptor can renew the token before redirecting.

### Scenario 5: Dropdowns load slowly on every screen.

I would check master data API calls. Since master data is cached on the backend using Memory Cache, I would also avoid duplicate frontend calls where possible and load lookup values only when required.

## Real-World Example

An employee opens the ticket creation screen. Angular route guard verifies the user is logged in. The component loads ticket categories and priorities from master data APIs. The user enters ticket details, and reactive form validation checks required fields. When the user submits, the ticket service calls `POST /api/tickets`. The auth interceptor attaches the JWT token. The backend creates the ticket and returns a ticket number. Angular shows a success toast and navigates to the ticket detail page.

This example connects Angular, API integration, JWT, validation, master data, and user workflow in one answer.

## Final Interview Script

> In the Service Desk Portal, I worked on Angular 16 screens for incident creation, service requests, ticket dashboards, approval workflows, and SLA monitoring. I used a feature-based structure with components, services, models, guards, and interceptors. Reactive forms handled form validation, PrimeNG provided enterprise UI controls like tables and dropdowns, and Bootstrap supported responsive layout. Angular services consumed ASP.NET Core Web APIs, and an auth interceptor added JWT tokens to requests. For dashboard performance, we used server-side pagination and optimized API responses so Angular rendered only the required page of data, which helped reduce page load time by around 50 percent.

## Chapter Summary

The Angular frontend is the user's entry point into the Service Desk Portal. It connects business workflow to backend APIs through structured components, services, forms, guards, interceptors, and typed models.

Key points:

- Angular 16 was used for responsive enterprise UI.
- PrimeNG and Bootstrap supported UI controls and layout.
- Reactive forms handled ticket and approval forms.
- Services handled API communication.
- Interceptors handled JWT and common errors.
- Guards handled route access.
- Server-side pagination improved dashboard performance.
- Backend APIs remained responsible for actual security and validation.

This chapter prepares you for Angular, frontend architecture, API integration, reactive forms, guards, interceptors, PrimeNG, Bootstrap, and performance interview questions.
