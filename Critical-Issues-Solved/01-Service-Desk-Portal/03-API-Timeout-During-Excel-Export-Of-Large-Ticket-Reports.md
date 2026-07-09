# Issue 03 - API Timeout During Excel Export Of Large Ticket Reports

## Application

| Field | Details |
|---|---|
| Application | Service Desk Portal |
| Module | Ticket reports and Excel export |
| Area | ASP.NET Core Web API, EF Core, SQL Server, report generation |
| Severity | High |
| Technology | Angular 16, ASP.NET Core Web API, EF Core, SQL Server, Excel export |

## Issue Summary

The ticket list page already used server-side pagination and worked normally. The issue was specifically with Excel export of large ticket reports. When users exported reports for a large date range, the export API sometimes timed out because it tried to query and generate the full Excel file synchronously in one HTTP request.

This was not a grid pagination issue. Pagination solved screen loading, but export required all matching records for the selected report filter.

## Business Impact

- Managers could not download large ticket reports reliably.
- Monthly or date-range reports failed during peak usage.
- Users repeatedly clicked Export, increasing API load.
- Support teams had to retry exports or ask for manual help.
- The report feature looked unstable even though the ticket list screen was fast.

## Initial Assumptions

We first considered:

- SQL query might be slow.
- Excel generation might be consuming too much memory.
- API timeout might be caused by reverse proxy/IIS timeout.
- User might be exporting too large a date range.
- Existing server-side pagination might not be applied to export.

The confirmed issue was a combination of large dataset export and synchronous request processing.

## Investigation And Evidence

Browser Network tab showed:

```text
GET /api/reports/tickets/export?fromDate=2026-01-01&toDate=2026-06-30
Status: 504 Gateway Timeout
Duration: 120000 ms
```

API logs showed:

```text
Information Ticket export started UserId=108 CorrelationId=exp-901
Information Export query returned Rows=85000 ElapsedMs=18500 CorrelationId=exp-901
Warning Excel generation still running ElapsedMs=95000 CorrelationId=exp-901
Error Request timed out Path=/api/reports/tickets/export CorrelationId=exp-901
```

SQL and application observations:

- Ticket list grid API was fast because it used `Skip` and `Take`.
- Export API intentionally fetched all matching rows.
- Large exports used more memory because the full Excel file was generated before returning the response.
- Users retried after timeout, which started another heavy export request.

Confirmed root cause:

- Export was implemented as a synchronous HTTP download for large datasets.
- Server-side pagination existed for the grid, but the export path needed all matching data.
- Large Excel generation could exceed request timeout and memory expectations.
- Retrying the export created duplicate heavy work.

## Flow Before The Fix

```text
Angular Reports Component
        |
        v
User clicks Export
        |
        v
Angular Report Service calls export API
        |
        v
ASP.NET Core ReportsController
        |
        v
Report Service queries all matching records
        |
        v
Entity Framework Core loads large result
        |
        v
Excel file generated inside same HTTP request
        |
        v
Request times out before file is returned
        |
        v
User retries and creates more load
```

Failure point:

The export was long-running but was handled like a normal quick API response.

## Final Implemented Solution

The implemented fix was to convert large report export into an asynchronous export job.

The user starts an export request. The API creates a report job record and returns a `reportId` immediately. A background worker processes the export using the selected filters, stores the generated file, and updates the job status. Angular polls the status API and enables download after the report is ready.

This approach keeps normal grid pagination unchanged and handles full export separately.

## API Contract

### Start Export API

| Item | Value |
|---|---|
| Method | `POST` |
| Endpoint | `/api/reports/tickets/export-jobs` |
| Purpose | Start an Excel export job |

Request headers:

```http
Content-Type: application/json
Authorization: Bearer access-token
X-Correlation-Id: exp-901
```

Request body:

```json
{
  "fromDate": "2026-01-01",
  "toDate": "2026-06-30",
  "status": "Resolved",
  "priority": "High"
}
```

Success response:

```http
HTTP/1.1 202 Accepted
```

```json
{
  "reportId": "RPT-20260709-0001",
  "status": "Queued",
  "message": "Report generation started."
}
```

Validation response:

```http
HTTP/1.1 400 Bad Request
```

```json
{
  "message": "Date range is required."
}
```

Conflict response:

```http
HTTP/1.1 409 Conflict
```

```json
{
  "message": "A similar export is already in progress."
}
```

### Export Status API

| Item | Value |
|---|---|
| Method | `GET` |
| Endpoint | `/api/reports/tickets/export-jobs/{reportId}` |
| Purpose | Check report generation status |

Success response:

```json
{
  "reportId": "RPT-20260709-0001",
  "status": "Completed",
  "downloadUrl": "/api/reports/tickets/export-jobs/RPT-20260709-0001/download",
  "createdDate": "2026-07-09T10:00:00Z",
  "completedDate": "2026-07-09T10:01:20Z"
}
```

Failure status response:

```json
{
  "reportId": "RPT-20260709-0001",
  "status": "Failed",
  "message": "Report generation failed. Please try again or reduce the date range."
}
```

### Download API

| Item | Value |
|---|---|
| Method | `GET` |
| Endpoint | `/api/reports/tickets/export-jobs/{reportId}/download` |
| Purpose | Download completed Excel file |

Success response:

```http
HTTP/1.1 200 OK
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename=ticket-report.xlsx
```

Not ready response:

```http
HTTP/1.1 409 Conflict
```

```json
{
  "message": "Report is not ready for download."
}
```

Not found response:

```http
HTTP/1.1 404 Not Found
```

```json
{
  "message": "Report was not found or has expired."
}
```

## Key Code

### Angular Component

```ts
exportTickets(): void {
  if (this.isExporting) {
    return;
  }

  this.isExporting = true;

  this.reportService
    .startTicketExport(this.filterForm.value)
    .subscribe({
      next: response => {
        this.reportId = response.reportId;
        this.pollExportStatus(response.reportId);
      },
      error: () => {
        this.isExporting = false;
        this.notificationService.showError('Export could not be started.');
      }
    });
}

private pollExportStatus(reportId: string): void {
  timer(0, 5000)
    .pipe(
      switchMap(() => this.reportService.getExportStatus(reportId)),
      takeWhile(status => status.status === 'Queued' || status.status === 'Processing', true)
    )
    .subscribe(status => {
      if (status.status === 'Completed') {
        this.isExporting = false;
        this.downloadUrl = status.downloadUrl;
      }

      if (status.status === 'Failed') {
        this.isExporting = false;
        this.notificationService.showError(status.message);
      }
    });
}
```

Execution walkthrough:

- `exportTickets` starts when user clicks Export.
- `isExporting` prevents repeated export clicks.
- API returns `reportId` quickly with `202 Accepted`.
- Angular starts polling status every five seconds.
- When status becomes `Completed`, the UI enables download.
- If status becomes `Failed`, the UI shows a failure message.

### ASP.NET Core Controller

```csharp
[HttpPost("tickets/export-jobs")]
public async Task<ActionResult<StartExportResponse>> StartTicketExport(
    [FromBody] TicketExportRequest request,
    CancellationToken cancellationToken)
{
    var result = await _ticketReportService.StartExportAsync(
        request,
        cancellationToken);

    return Accepted(result);
}

[HttpGet("tickets/export-jobs/{reportId}")]
public async Task<ActionResult<ExportStatusResponse>> GetExportStatus(
    string reportId,
    CancellationToken cancellationToken)
{
    var status = await _ticketReportService.GetStatusAsync(
        reportId,
        cancellationToken);

    if (status == null)
    {
        return NotFound(new { message = "Report was not found." });
    }

    return Ok(status);
}
```

Execution walkthrough:

- `StartTicketExport` validates and stores the export job.
- It does not generate Excel inside the HTTP request.
- It returns `202 Accepted` with a report ID.
- `GetExportStatus` lets Angular check whether the job is queued, processing, completed, or failed.

### Export Job Service

```csharp
public async Task<StartExportResponse> StartExportAsync(
    TicketExportRequest request,
    CancellationToken cancellationToken)
{
    var reportId = _reportIdGenerator.Create();

    var job = new ExportJob
    {
        ReportId = reportId,
        ReportType = "TicketReport",
        Status = "Queued",
        RequestedByUserId = _currentUser.UserId,
        FilterJson = JsonSerializer.Serialize(request),
        CreatedDate = DateTime.UtcNow
    };

    _dbContext.ExportJobs.Add(job);
    await _dbContext.SaveChangesAsync(cancellationToken);

    return new StartExportResponse
    {
        ReportId = reportId,
        Status = "Queued",
        Message = "Report generation started."
    };
}
```

Execution walkthrough:

- A unique report ID is created.
- The selected filters are stored with the job.
- Job status starts as `Queued`.
- API returns quickly without loading report rows.
- Background worker later picks up queued jobs.

### Background Worker Processing

```csharp
public async Task ProcessTicketExportAsync(
    ExportJob job,
    CancellationToken cancellationToken)
{
    job.Status = "Processing";
    job.StartedDate = DateTime.UtcNow;
    await _dbContext.SaveChangesAsync(cancellationToken);

    try
    {
        var filter = JsonSerializer.Deserialize<TicketExportRequest>(
            job.FilterJson);

        var rows = await _dbContext.Tickets
            .AsNoTracking()
            .Where(x => x.CreatedDate >= filter.FromDate)
            .Where(x => x.CreatedDate <= filter.ToDate)
            .Select(x => new TicketExportRow
            {
                TicketNumber = x.TicketNumber,
                Title = x.Title,
                Status = x.Status,
                Priority = x.Priority,
                CreatedDate = x.CreatedDate
            })
            .ToListAsync(cancellationToken);

        var filePath = await _excelWriter.WriteTicketReportAsync(
            rows,
            job.ReportId,
            cancellationToken);

        job.Status = "Completed";
        job.FilePath = filePath;
        job.CompletedDate = DateTime.UtcNow;
    }
    catch (Exception ex)
    {
        _logger.LogError(
            ex,
            "Ticket export failed. ReportId={ReportId}",
            job.ReportId);

        job.Status = "Failed";
        job.ErrorMessage = "Report generation failed.";
    }

    await _dbContext.SaveChangesAsync(cancellationToken);
}
```

Execution walkthrough:

- Worker marks the job as `Processing`.
- It reads the saved filter.
- It queries only the required columns using projection.
- It generates Excel outside the original HTTP request.
- On success, job becomes `Completed` and stores file path.
- On failure, job becomes `Failed` and the error is logged with report ID.

## Production Configuration

Sample configuration:

```json
{
  "ReportExport": {
    "MaxRows": 100000,
    "JobPollIntervalSeconds": 30,
    "ReportExpiryHours": 24,
    "OutputFolder": "secure-report-output"
  }
}
```

Environment notes:

- Development can use a local output folder.
- QA/UAT can use test storage and shorter expiry.
- Production should use secured storage and approved retention.
- Report limits should be business-approved, not hard-coded inside controller code.

## Edge Cases

| Edge case | Handling |
|---|---|
| User clicks Export multiple times | UI blocks repeated click while job is starting |
| User exports very large date range | API can validate range or row limit before queueing |
| Export contains no records | Completed report can contain headers and no data rows |
| User closes browser | Job continues; user can check/download later if UI supports it |
| Report generation fails | Job marked `Failed`; user sees message |
| Download before completion | API returns `409 Conflict` |
| Report expired | API returns `404 Not Found` |
| User retries after timeout | No long-running HTTP request is kept open |

## Failure Scenarios

| Failure | Handling |
|---|---|
| SQL query fails | Job marked `Failed`, error logged |
| Excel generation fails | Job marked `Failed`, error logged |
| File storage fails | Job marked `Failed`; no partial download exposed |
| Application restarts | Queued or processing jobs can be picked up again depending on worker design |
| Network fails while polling | Angular can retry status polling |
| User loses connection during download | User can start download again while report exists |

## Observability

Useful logs:

```text
Information Export job queued ReportId=RPT-20260709-0001 UserId=108
Information Export job processing ReportId=RPT-20260709-0001
Information Export job completed ReportId=RPT-20260709-0001 Rows=85000 ElapsedMs=80200
Error Export job failed ReportId=RPT-20260709-0001
```

Useful metrics:

- Export jobs queued.
- Export jobs completed.
- Export jobs failed.
- Average export generation time.
- Average exported row count.
- Download count.

Do not log:

- Full ticket descriptions.
- Sensitive ticket data.
- JWT tokens.
- Refresh tokens.
- Passwords.

## Scalability And Multiple Application Instances

If the API runs on multiple servers:

- Export job state should be stored in SQL Server.
- More than one worker should not process the same job at the same time.
- A database status update or locking approach should claim one queued job.
- Generated files should be stored in shared secure storage if downloads can hit any server.

For interview explanation, keep it practical:

- The main implemented fix was moving long-running export generation out of the HTTP request.
- Distributed worker coordination is a production scaling concern and can be explained as team-level design.

## Testing And Validation

- Exported a small report and confirmed it completed.
- Exported a large report date range and confirmed API returned `202 Accepted`.
- Verified status changed from `Queued` to `Processing` to `Completed`.
- Downloaded the generated Excel file successfully.
- Tested empty report output.
- Tested invalid date range.
- Simulated Excel generation failure and confirmed job status became `Failed`.
- Confirmed ticket list pagination still worked normally.

## Result

Large Excel exports no longer depended on one long HTTP request. Users could start an export, continue working, and download the report after generation completed.

## Interview Explanation

The ticket list already used server-side pagination, so normal screen loading was fine. The production issue was with Excel export because export needed all matching records, not just one page. For large date ranges, the API tried to query records and generate Excel inside one HTTP request, which caused timeout.

I helped fix it by changing the export flow to an asynchronous job. The API immediately created an export job and returned a report ID. A background process generated the Excel file and updated job status. Angular polled the status and enabled download once the report was completed. We also used projection in the query so only required report columns were loaded.

## Resume Bullet

- Improved large ticket report export reliability by moving Excel generation from a synchronous API request to an asynchronous report-job flow.

## What Not To Say

| Avoid saying | Safer alternative |
|---|---|
| "Pagination fixed export timeout." | "Pagination fixed the grid; export needed a separate async flow." |
| "I increased API timeout and solved it." | "We avoided depending on a long-running HTTP request." |
| "I built the full background infrastructure alone." | "I worked on the API/export flow and supported the team implementation." |
| "We exported unlimited data." | "We applied practical filters, limits, and async processing." |

## Final Revision Sheet

Problem: large Excel export timed out.

User impact: managers could not download large ticket reports reliably.

Root cause: export generated the full Excel file synchronously inside one HTTP request.

Evidence: Network tab showed timeout; logs showed large row count and long generation time.

Final solution: asynchronous export job with status polling and download after completion.

Important code: start export API, status API, background worker, projection query, Excel writer.

Important concept: grid pagination and export processing are different problems.

Testing: small export, large export, empty export, failed job, expired download, grid regression.

Result: large exports became reliable without affecting normal ticket list pagination.

Five interviewer questions:

1. Why did server-side pagination not solve export timeout?
2. Why use `202 Accepted` for export start?
3. What happens if the export job fails?
4. How do you avoid multiple workers processing the same export?
5. What data should not be logged during report generation?

