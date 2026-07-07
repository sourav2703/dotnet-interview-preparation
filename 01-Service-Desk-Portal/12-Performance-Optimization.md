# 12 - Performance Optimization

## Introduction

Performance optimization is one of the strongest Service Desk Portal talking points in the resume. The resume states that API response time improved from approximately 1.8 seconds to under 800 milliseconds and that page load time was reduced by 50 percent through server-side pagination and optimized API responses.

This chapter explains that improvement in interview-ready detail. It connects Angular rendering, ASP.NET Core Web API design, EF Core LINQ queries, SQL Server indexes, DTO projection, Memory Cache, and production troubleshooting into one clear performance story.

> Resume boundary: The resume confirms server-side pagination, optimized LINQ queries, indexing, Memory Cache, optimized API responses, and measurable response-time improvement. The examples below use realistic implementation patterns from that stack.

## Why Performance Optimization Exists

The Service Desk Portal contains dashboard-heavy workflows. Support agents, leads, managers, and employees may repeatedly open ticket lists, filter by status, priority, requester, support group, and SLA state, then drill into ticket details.

If the system loads too much data, every layer suffers:

- SQL Server scans more rows.
- EF Core materializes unnecessary objects.
- ASP.NET Core serializes large responses.
- Network transfer becomes heavier.
- Angular parses and renders too much data.
- Users wait longer for screens.

Performance optimization exists to make the most common workflows fast, predictable, and scalable.

## Business Problem

Slow service desk screens directly affect support productivity.

| Slow area | Business impact |
|---|---|
| Ticket dashboard | Agents wait before picking work |
| SLA dashboard | Managers cannot quickly identify breaches |
| Search filters | Users repeat actions and lose time |
| Ticket creation master data | Employees feel the system is slow |
| Large API payloads | Browser rendering becomes sluggish |

Performance is not just a technical concern. It affects SLA compliance, user satisfaction, and support-team efficiency.

## Performance Improvement Summary

| Resume result | Technical explanation |
|---|---|
| API response time improved from about 1.8 seconds to under 800 ms | Optimized LINQ, server-side pagination, DTO projection, indexing, reduced database calls |
| Page load time reduced by 50 percent | Angular rendered paged data instead of large datasets; API responses became smaller |
| Database calls reduced | Memory Cache used for frequently accessed master data |

## Performance Architecture

```mermaid
flowchart LR
    A[Angular Dashboard] --> B[Filters + Page Request]
    B --> C[ASP.NET Core API]
    C --> D[Application Service]
    D --> E[Repository LINQ Query]
    E --> F[SQL Server Indexes]
    F --> G[Paged Result]
    G --> H[Small DTO Response]
    H --> I[Angular Table Render]
```

## Before Optimization

```text
Angular requests all tickets
        |
        v
API queries large ticket table
        |
        v
EF Core loads full entities and related data
        |
        v
API serializes large JSON payload
        |
        v
Angular filters and paginates in browser
        |
        v
Slow page load and high memory usage
```

## After Optimization

```text
Angular sends page number, page size, filters, sorting
        |
        v
API applies role-aware filters
        |
        v
EF Core projects only required fields
        |
        v
SQL Server uses indexes
        |
        v
API returns one page of DTOs
        |
        v
Angular renders only visible rows
```

## Server-Side Pagination

Server-side pagination was a key optimization from the resume.

### Request Example

```http
GET /api/tickets?pageNumber=1&pageSize=20&statusId=2&priorityId=1&sortBy=createdOnUtc&sortDirection=desc
Authorization: Bearer <access-token>
```

### Response Example

```json
{
  "pageNumber": 1,
  "pageSize": 20,
  "totalRecords": 126,
  "totalPages": 7,
  "items": [
    {
      "ticketId": 10421,
      "ticketNumber": "SD-2026-010421",
      "title": "VPN access issue",
      "priorityName": "High",
      "statusName": "In Progress",
      "createdOnUtc": "2026-07-07T05:30:00Z",
      "isSlaBreached": false
    }
  ]
}
```

## LINQ Optimization

### Poor Query Pattern

```csharp
var tickets = await _dbContext.Tickets
    .Include(t => t.Comments)
    .Include(t => t.AuditLogs)
    .Include(t => t.Assignments)
    .ToListAsync(cancellationToken);

var page = tickets
    .Where(t => t.StatusId == request.StatusId)
    .Skip((request.PageNumber - 1) * request.PageSize)
    .Take(request.PageSize)
    .ToList();
```

Problems:

- Loads too much data.
- Filters after data is already in memory.
- Includes child collections not needed for dashboard.
- Slow serialization.
- Poor browser performance.

### Optimized Query Pattern

```csharp
var query = _dbContext.Tickets.AsNoTracking();

if (request.StatusId.HasValue)
{
    query = query.Where(t => t.StatusId == request.StatusId.Value);
}

if (request.PriorityId.HasValue)
{
    query = query.Where(t => t.PriorityId == request.PriorityId.Value);
}

var totalRecords = await query.CountAsync(cancellationToken);

var items = await query
    .OrderByDescending(t => t.CreatedOnUtc)
    .Skip((request.PageNumber - 1) * request.PageSize)
    .Take(request.PageSize)
    .Select(t => new TicketListItemDto
    {
        TicketId = t.TicketId,
        TicketNumber = t.TicketNumber,
        Title = t.Title,
        CategoryName = t.Category.CategoryName,
        PriorityName = t.Priority.PriorityName,
        StatusName = t.Status.StatusName,
        CreatedOnUtc = t.CreatedOnUtc,
        DueOnUtc = t.DueOnUtc
    })
    .ToListAsync(cancellationToken);
```

## Why `AsNoTracking` Helps

EF Core tracks entities by default so it can detect updates. Dashboard list data is read-only, so tracking is unnecessary.

| Query type | Use tracking? |
|---|---|
| Read-only dashboard | No, use `AsNoTracking()` |
| Ticket update | Yes, tracking may be useful |
| Projection to DTO | No, tracking is unnecessary |

## DTO Projection

DTO projection avoids returning full database entities.

```csharp
.Select(t => new TicketListItemDto
{
    TicketId = t.TicketId,
    TicketNumber = t.TicketNumber,
    Title = t.Title,
    PriorityName = t.Priority.PriorityName,
    StatusName = t.Status.StatusName
})
```

Benefits:

- Fetches only required columns.
- Reduces JSON size.
- Avoids circular references.
- Improves Angular rendering speed.
- Protects internal entity structure.

## SQL Indexing

Indexes support common dashboard filters and sorting.

```sql
CREATE INDEX IX_Tickets_Status_Priority_CreatedOn
ON dbo.Tickets (StatusId, PriorityId, CreatedOnUtc DESC)
INCLUDE (TicketNumber, Title, RequesterUserId, CurrentOwnerUserId, DueOnUtc);
```

### Why This Index Helps

Dashboard queries commonly filter by `StatusId` and `PriorityId`, then sort by `CreatedOnUtc`. The included columns reduce extra lookups for list fields.

## Memory Cache

Memory Cache was used for frequently accessed master data.

```csharp
return _cache.GetOrCreateAsync("master:ticket-priorities", async entry =>
{
    entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(30);

    return await _dbContext.TicketPriorities
        .AsNoTracking()
        .Where(x => x.IsActive)
        .OrderBy(x => x.SortOrder)
        .Select(x => new LookupDto
        {
            Id = x.PriorityId,
            Name = x.PriorityName
        })
        .ToListAsync(cancellationToken);
});
```

Cache was appropriate for:

- Categories.
- Priorities.
- Statuses.
- Support groups.

Cache was not casually applied to:

- User-specific ticket dashboards.
- Ticket details.
- Approval queues.

## Angular Performance

Angular performance improved when the UI stopped rendering unnecessary data.

### PrimeNG Lazy Loading

```typescript
loadTickets(event: LazyLoadEvent): void {
  const pageNumber = Math.floor((event.first ?? 0) / (event.rows ?? 20)) + 1;
  const pageSize = event.rows ?? 20;

  this.ticketService.searchTickets({
    pageNumber,
    pageSize,
    statusId: this.filters.statusId,
    priorityId: this.filters.priorityId
  }).subscribe(result => {
    this.tickets = result.items;
    this.totalRecords = result.totalRecords;
  });
}
```

## Measuring Performance

Performance improvements should be measured, not guessed.

Useful measurements:

- API elapsed time.
- SQL query duration.
- Number of rows returned.
- JSON response size.
- Angular render time.
- Database calls per page load.

## Serilog For Performance Diagnostics

```csharp
var stopwatch = Stopwatch.StartNew();

var result = await _ticketRepository.SearchAsync(request, currentUser, cancellationToken);

stopwatch.Stop();

_logger.LogInformation(
    "Ticket search completed in {ElapsedMs} ms for user {UserId}, page {PageNumber}, size {PageSize}",
    stopwatch.ElapsedMilliseconds,
    currentUser.UserId,
    request.PageNumber,
    request.PageSize);
```

## Production Considerations

| Area | Consideration |
|---|---|
| Database | Add indexes based on real query patterns |
| API | Return small DTOs and proper pagination metadata |
| Angular | Render only visible records |
| Cache | Cache stable master data |
| Logs | Track slow endpoints |
| Security | Keep role-aware filters while optimizing |
| Testing | Test with realistic data volume |

## Best Practices

- Apply filtering and pagination in SQL Server.
- Use `AsNoTracking()` for read-only queries.
- Project into DTOs.
- Avoid unnecessary `Include`.
- Index columns used in filters and sorting.
- Cache stable master data.
- Keep API responses small.
- Measure before and after optimization.
- Preserve authorization filters during optimization.

## Common Mistakes

- Loading all records and paginating in Angular.
- Using `Include` for list screens unnecessarily.
- Returning full entity graphs.
- Optimizing without measuring.
- Adding indexes without understanding query patterns.
- Caching user-specific ticket data carelessly.
- Removing authorization filters for speed.
- Ignoring response payload size.

## Interview Questions And Answers

### How did you improve API response time?

I optimized LINQ queries, used `AsNoTracking` for read-only queries, projected only required fields into DTOs, implemented server-side pagination, used SQL Server indexes, reduced response payload size, and cached frequently accessed master data using Memory Cache. These changes helped improve response time from around 1.8 seconds to under 800 milliseconds.

### How did server-side pagination reduce page load time?

Instead of returning all tickets to Angular, the API returned only the requested page. This reduced SQL work, API serialization, network payload, and browser rendering. That helped reduce page load time by about 50 percent.

### Why use DTO projection?

DTO projection returns only the fields needed by the screen. It improves performance, reduces payload size, avoids exposing entity structure, and prevents unnecessary related data loading.

### What would you check if dashboard becomes slow?

I would check API logs, SQL query performance, indexes, pagination, payload size, EF Core query shape, `AsNoTracking`, unnecessary includes, and Angular rendering behavior.

## Scenario Questions

### Scenario 1: Dashboard API takes 3 seconds.

I would review logs to confirm elapsed time, inspect the LINQ query, check generated SQL, verify indexes, ensure pagination is applied before materialization, and reduce payload size using DTO projection.

### Scenario 2: Angular page is slow but API is fast.

I would check browser rendering, table row count, repeated API calls, heavy client-side filtering, and whether Angular is rendering too many records.

### Scenario 3: Master data API is called repeatedly.

I would use Memory Cache on the backend for stable lookup data and avoid duplicate frontend calls where possible.

## Final Interview Script

> In the Service Desk Portal, I worked on performance optimization for ticket dashboard and API responses. We improved API response time from around 1.8 seconds to under 800 milliseconds by optimizing LINQ queries, using `AsNoTracking`, projecting into DTOs, applying server-side pagination, using SQL Server indexes, reducing payload size, and caching frequently accessed master data with Memory Cache. On the Angular side, PrimeNG table used lazy loading so the UI rendered only the current page instead of all tickets. These changes also reduced page load time by around 50 percent.

## Chapter Summary

Performance optimization in the Service Desk Portal was achieved through backend, database, cache, and frontend improvements.

Key points:

- Server-side pagination reduced data volume.
- Optimized LINQ reduced database and EF Core overhead.
- DTO projection reduced payload size.
- SQL indexes supported dashboard filters.
- Memory Cache reduced repeated master data queries.
- Angular lazy loading reduced rendering work.
- Serilog helped diagnose slow endpoints.
