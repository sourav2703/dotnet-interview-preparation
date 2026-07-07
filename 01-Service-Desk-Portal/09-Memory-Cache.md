# 09 - Memory Cache

## Introduction

Memory Cache was used in the Service Desk Portal to improve performance by reducing repeated database calls for frequently accessed master data. The resume explicitly mentions In-Memory Caching, Memory Cache, ASP.NET Core Web API, EF Core, SQL Server, optimized API responses, and reducing API response time from approximately 1.8 seconds to under 800 milliseconds.

This chapter explains how Memory Cache fits into the Service Desk Portal, what data is safe to cache, what data should not be cached casually, how to implement caching in ASP.NET Core, and how to explain caching in interviews.

> Resume boundary: This chapter focuses on ASP.NET Core Memory Cache because the resume mentions Memory Cache. It does not claim distributed caching or external cache infrastructure.

## Why Memory Cache Exists

Many screens in the Service Desk Portal repeatedly need the same lookup data:

- Ticket categories.
- Priorities.
- Ticket statuses.
- Support groups.
- Request types.
- SLA policy lookups.

Without caching, every dropdown load, dashboard filter, and ticket creation screen may call SQL Server for the same stable data. This increases database load and slows API responses.

Memory Cache exists to store frequently accessed, low-change data in application memory so that repeated requests can be served faster.

## Business Problem

The Service Desk Portal has multiple users using common screens throughout the day. If every user opening the ticket creation page triggers database queries for categories and priorities, the database performs unnecessary repeated work.

| Business need | Cache benefit |
|---|---|
| Fast ticket creation form | Categories and priorities load quickly |
| Fast dashboard filters | Status and priority dropdowns avoid repeated DB calls |
| Reduced SQL Server load | Master data is read from memory |
| Better API response time | Less repeated database access |
| Better user experience | Screens feel faster |

## What To Cache

The safest cache candidates are stable lookup values.

| Data | Cache? | Reason |
|---|---|---|
| Ticket categories | Yes | Used frequently and changes rarely |
| Ticket priorities | Yes | Used in forms, filters, and SLA logic |
| Ticket statuses | Yes | Used in filters and status screens |
| Support groups | Yes | Used in assignment screens |
| SLA policy lookup | Sometimes | Useful if rules change infrequently |
| Ticket dashboard list | Usually no | Changes frequently and is user/role-specific |
| Ticket details | Usually no | Can change due to comments/status updates |
| User permissions | Be careful | Role changes must be reflected correctly |

## Cache Architecture

```mermaid
flowchart LR
    Angular[Angular Screen] --> API[Master Data API]
    API --> CacheCheck{Cache Key Exists?}
    CacheCheck -- Yes --> Cached[Return Cached Data]
    CacheCheck -- No --> DB[(SQL Server)]
    DB --> Store[Store In Memory Cache]
    Store --> Cached
```

## ASCII Cache Flow

```text
GET /api/master-data/priorities
        |
        v
Check Memory Cache: master:priorities
        |
        +-- Found --> Return cached priorities
        |
        +-- Not found
              |
              v
        Query SQL Server
              |
              v
        Save result in Memory Cache
              |
              v
        Return priorities
```

## ASP.NET Core Memory Cache Registration

```csharp
builder.Services.AddMemoryCache();
builder.Services.AddScoped<IMasterDataService, MasterDataService>();
```

## Cache Service Example

```csharp
public sealed class MasterDataService : IMasterDataService
{
    private const string PriorityCacheKey = "master:ticket-priorities";
    private const string StatusCacheKey = "master:ticket-statuses";
    private const string CategoryCacheKey = "master:ticket-categories";

    private readonly IMemoryCache _cache;
    private readonly ServiceDeskDbContext _dbContext;

    public MasterDataService(
        IMemoryCache cache,
        ServiceDeskDbContext dbContext)
    {
        _cache = cache;
        _dbContext = dbContext;
    }

    public Task<IReadOnlyList<LookupDto>> GetPrioritiesAsync(
        CancellationToken cancellationToken)
    {
        return _cache.GetOrCreateAsync(PriorityCacheKey, async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(30);
            entry.SlidingExpiration = TimeSpan.FromMinutes(10);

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
        })!;
    }
}
```

## Cache Key Design

Cache keys should be clear, consistent, and specific.

| Cache key | Purpose |
|---|---|
| `master:ticket-categories` | Active ticket categories |
| `master:ticket-priorities` | Active priorities |
| `master:ticket-statuses` | Ticket statuses |
| `master:support-groups` | Active support groups |
| `sla:policies:active` | Active SLA policies |

Bad key examples:

```text
data
list
cache1
dropdown
```

These are unclear and can cause collisions or maintenance confusion.

## Expiration Strategy

Memory Cache should not keep data forever unless the invalidation strategy is very clear.

### Absolute Expiration

Absolute expiration removes the cache entry after a fixed time.

```csharp
entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(30);
```

### Sliding Expiration

Sliding expiration keeps the cache alive while it is being used, but expires it after inactivity.

```csharp
entry.SlidingExpiration = TimeSpan.FromMinutes(10);
```

### Combined Strategy

Using both can be useful:

- Sliding expiration avoids keeping unused data.
- Absolute expiration prevents data from staying forever.

## Cache Invalidation

If admin updates master data, stale cached data must be removed.

```csharp
public async Task UpdatePriorityAsync(
    UpdatePriorityRequest request,
    CancellationToken cancellationToken)
{
    var priority = await _dbContext.TicketPriorities
        .FirstOrDefaultAsync(x => x.PriorityId == request.PriorityId, cancellationToken);

    if (priority == null)
    {
        throw new NotFoundException("Priority not found.");
    }

    priority.PriorityName = request.PriorityName.Trim();
    priority.SortOrder = request.SortOrder;

    await _dbContext.SaveChangesAsync(cancellationToken);

    _cache.Remove("master:ticket-priorities");
}
```

## Master Data API With Cache

```csharp
[Authorize]
[ApiController]
[Route("api/master-data")]
public sealed class MasterDataController : ControllerBase
{
    private readonly IMasterDataService _masterDataService;

    public MasterDataController(IMasterDataService masterDataService)
    {
        _masterDataService = masterDataService;
    }

    [HttpGet("priorities")]
    public async Task<ActionResult<IReadOnlyList<LookupDto>>> GetPriorities(
        CancellationToken cancellationToken)
    {
        var priorities = await _masterDataService.GetPrioritiesAsync(cancellationToken);
        return Ok(priorities);
    }

    [HttpGet("ticket-categories")]
    public async Task<ActionResult<IReadOnlyList<LookupDto>>> GetCategories(
        CancellationToken cancellationToken)
    {
        var categories = await _masterDataService.GetCategoriesAsync(cancellationToken);
        return Ok(categories);
    }
}
```

## Angular Usage

Angular calls master data APIs for forms and filters. The backend serves cached data when available.

```typescript
forkJoin({
  categories: this.masterDataService.getTicketCategories(),
  priorities: this.masterDataService.getPriorities()
}).subscribe(result => {
  this.categories = result.categories;
  this.priorities = result.priorities;
});
```

## SQL Query Before Cache

Without cache, this query may run repeatedly:

```sql
SELECT
    PriorityId AS Id,
    PriorityName AS Name
FROM dbo.TicketPriorities
WHERE IsActive = 1
ORDER BY SortOrder;
```

After caching, SQL Server is queried only when the cache misses or expires.

## Performance Impact

Memory Cache improves performance by avoiding repeated database calls.

```text
Without cache:
100 users open create ticket page
100 database calls for priorities
100 database calls for categories

With cache:
First request loads priorities/categories from SQL Server
Next requests read from memory until expiration
```

## How Cache Helped API Response Time

The resume mentions API response improvement from around 1.8 seconds to under 800 milliseconds. Caching was one of the techniques that contributed to this improvement along with optimized LINQ queries, server-side pagination, indexing, and optimized API responses.

In interviews, do not say caching alone solved everything. Say:

> We improved performance using multiple techniques: optimized LINQ queries, server-side pagination, smaller DTO responses, SQL indexing, and Memory Cache for frequently accessed master data.

## What Not To Cache Casually

### Ticket Dashboard Lists

Ticket dashboards are user-specific, role-specific, filter-specific, and frequently changing. Caching them casually can return stale or unauthorized data.

### Ticket Details

Ticket details can change whenever comments, assignments, approvals, or status updates happen.

### User Permissions

User roles may change. If permissions are cached incorrectly, a user may retain old access longer than expected.

## Cache And RBAC

Master data like categories and priorities is generally safe to cache because it is not user-specific. Ticket data is different because it depends on user role and ownership.

| Data | User-specific? | Cache risk |
|---|---|---|
| Priorities | No | Low |
| Categories | No | Low |
| Statuses | No | Low |
| Employee's tickets | Yes | High |
| Approval queue | Yes | High |
| SLA dashboard | Role-specific | Medium to high |

## Cache And Clean Architecture

Caching should not be scattered randomly in controllers. It should be placed in services where the data is loaded.

| Layer | Cache responsibility |
|---|---|
| Controller | Calls service |
| Application service | Decides whether cached data is appropriate |
| Infrastructure | Provides database access |
| Memory Cache | Stores cached lookup data |

## Cache Wrapper Pattern

For larger applications, a helper can avoid repeated cache code.

```csharp
public sealed class CacheService : ICacheService
{
    private readonly IMemoryCache _cache;

    public CacheService(IMemoryCache cache)
    {
        _cache = cache;
    }

    public Task<T> GetOrCreateAsync<T>(
        string key,
        Func<ICacheEntry, Task<T>> factory)
    {
        return _cache.GetOrCreateAsync(key, factory)!;
    }

    public void Remove(string key)
    {
        _cache.Remove(key);
    }
}
```

Use this only if it reduces duplication. For a small number of cached lookups, direct `IMemoryCache` usage is also acceptable.

## Memory Cache Limitations

ASP.NET Core Memory Cache stores data inside the application process memory.

Important limitations:

- Cache is lost when the application restarts.
- Cache is local to the application instance.
- Large cache entries can increase memory usage.
- Stale data is possible without proper expiration or invalidation.
- It is not suitable for every type of data.

For the resume and this project, keep the explanation focused on single-application Memory Cache unless asked how caching could evolve.

## Production Considerations

| Area | Consideration |
|---|---|
| Stale data | Use expiration or invalidation |
| Memory usage | Do not cache huge objects |
| Sensitive data | Avoid caching sensitive user-specific data casually |
| Application restart | Cache will be rebuilt after restart |
| Admin updates | Remove relevant cache key after update |
| Debugging | Know whether data came from cache or database |
| Performance | Measure before and after |

## Best Practices

- Cache stable master data.
- Use descriptive cache keys.
- Use expiration policies.
- Invalidate cache after master data updates.
- Avoid caching user-specific ticket data unless carefully designed.
- Do not cache large objects unnecessarily.
- Do not use cache as the source of truth.
- Keep SQL Server as the source of truth.
- Combine caching with query optimization and pagination.
- Log cache-related issues only when useful.

## Common Mistakes

- Caching everything.
- Caching ticket lists without user-specific keys.
- Forgetting to invalidate cache after updates.
- Using unclear cache keys.
- Caching sensitive data.
- Assuming cache never expires.
- Treating cache as the database.
- Ignoring memory usage.
- Saying caching alone improved all performance.
- Not measuring performance impact.

## Interview Questions And Answers

### What did you cache in the Service Desk Portal?

I cached frequently accessed master data such as ticket categories, priorities, statuses, and support groups. These values were used in forms and dashboard filters and changed less frequently than ticket transaction data.

### Why did you use Memory Cache?

Memory Cache reduced repeated database calls for stable lookup data. This improved API response time and reduced SQL Server load. It was used along with optimized LINQ queries, server-side pagination, indexing, and smaller API responses.

### How does `IMemoryCache` work?

`IMemoryCache` stores data in the application's memory. The application checks the cache by key. If data exists, it returns cached data. If not, it queries the database, stores the result in cache, and returns it.

### What is cache expiration?

Cache expiration controls how long cached data remains valid. Absolute expiration removes data after a fixed time. Sliding expiration removes data after it has not been accessed for a specified time.

### How do you handle stale cache?

Use expiration policies and remove cache entries when master data changes. For example, after updating ticket priorities, remove the `master:ticket-priorities` cache key.

### Why not cache ticket dashboard data?

Ticket dashboard data changes frequently and is user-specific and role-specific. Caching it casually can return stale or unauthorized data. It is safer to optimize dashboard queries with pagination, indexes, and DTO projection.

### Is Memory Cache distributed?

No. ASP.NET Core Memory Cache is local to the application process. It is lost when the application restarts. In this project, the resume mentions Memory Cache, so the implementation should be explained as in-memory caching.

### How did caching help performance?

Caching reduced repeated database calls for master data. This helped improve response time for APIs used by forms and filters. It was one part of the overall performance improvement strategy.

## Follow-Up Questions

| Follow-up | Strong answer |
|---|---|
| What is a cache key? | A unique string used to identify cached data |
| What happens after app restart? | Memory cache is cleared and rebuilt on demand |
| Can stale data happen? | Yes, if expiration or invalidation is not handled |
| Is cache the source of truth? | No, SQL Server remains the source of truth |
| Can you cache user data? | Only carefully, with user-specific keys and security review |
| What data is best for cache? | Stable, frequently read, low-change data |
| How do you invalidate cache? | Remove cache key after update |
| What should you not log? | Sensitive data, tokens, private information |

## Scenario Questions

### Scenario 1: Priority dropdown shows old value after admin update.

The cache likely still contains old priorities. I would remove the `master:ticket-priorities` cache key after updating priority data or reduce expiration time depending on business needs.

### Scenario 2: Dashboard shows stale tickets.

If dashboard data is cached, that may be the problem. I would avoid caching volatile ticket lists unless there is a carefully designed user-specific and filter-specific strategy. For dashboards, I would prefer optimized SQL, indexes, DTO projection, and pagination.

### Scenario 3: API is still slow after caching master data.

Caching master data helps only lookup APIs. If dashboard APIs are slow, I would check LINQ queries, SQL indexes, pagination, payload size, and whether unnecessary data is loaded.

### Scenario 4: Application restarts and first request is slower.

Memory Cache is cleared on restart. The first request after restart may hit SQL Server and rebuild the cache. Later requests should be faster.

### Scenario 5: Support group values differ between database and UI.

I would check whether support groups are cached and whether the cache was invalidated after update. I would verify the master data API response and the database values.

## Real-World Example

When an employee opens the ticket creation screen, Angular calls master data APIs to load categories and priorities. The ASP.NET Core API checks Memory Cache. If categories and priorities are already cached, the API returns them immediately. If not, it queries SQL Server using EF Core, stores the result in Memory Cache with expiration, and returns the data. This reduces repeated database calls and improves response time.

## Final Interview Script

> In the Service Desk Portal, we used ASP.NET Core Memory Cache for frequently accessed master data such as ticket categories, priorities, statuses, and support groups. These values were used repeatedly by Angular forms and dashboard filters and did not change frequently. The API checked the cache first; if the data was missing, it queried SQL Server using EF Core, stored the result in Memory Cache, and returned it. We used expiration and cache invalidation after master data updates to avoid stale values. Caching was one part of our performance improvement strategy along with optimized LINQ queries, server-side pagination, SQL indexing, and smaller API responses.

## Chapter Summary

Memory Cache improves Service Desk Portal performance by reducing repeated SQL Server calls for stable lookup data.

Key points:

- Cache master data, not volatile ticket data by default.
- Use clear cache keys.
- Use expiration and invalidation.
- SQL Server remains the source of truth.
- Memory Cache is local to the application process.
- Caching should be combined with query optimization and pagination.
- Avoid caching user-specific data without careful security design.

This chapter prepares you for ASP.NET Core Memory Cache, performance optimization, cache invalidation, master data APIs, and production caching interview questions.
