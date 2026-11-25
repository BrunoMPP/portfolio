using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Infrastructure;

namespace Portfolio.Api.Jobs;

public sealed record FeedResult(string Feed, int Fetched, int Matched, string? Error);
public sealed record RefreshSummary(DateTime RefreshedAt, int New, int Updated, IReadOnlyList<FeedResult> Feeds);

public sealed record JobDto(
    Guid Id, string Source, string Title, string Company, string Location, string Url, string Description,
    IReadOnlyList<string> Tags, string? Salary, DateTime? PostedAt, int Score, IReadOnlyList<string> MatchedKeywords,
    IReadOnlyList<string> Reasons, JobStatus Status, string? Notes, DateTime FirstSeenAt);

public sealed record JobUpdateRequest(JobStatus? Status, string? Notes);

public sealed record JobSettingsDto(
    IReadOnlyList<string> PrimaryKeywords, IReadOnlyList<string> BonusKeywords, IReadOnlyList<string> ExcludeKeywords,
    IReadOnlyList<string> EligibleLocations, IReadOnlyList<string> Companies, IReadOnlyList<string> EnabledSources,
    int MinScore, DateTime? LastRefreshAt);

public sealed class JobFinderService(PortfolioDbContext db, IJobFeedClient feeds, TimeProvider time, ILogger<JobFinderService> logger)
{
    public static readonly string[] Aggregators = ["remoteok", "remotive", "himalayas", "jobicy"];
    private const int MaxDescriptionStored = 1500;
    private static readonly TimeSpan FeedTimeout = TimeSpan.FromSeconds(45);

    public async Task<JobSearchSettings> GetSettingsAsync(CancellationToken cancellationToken)
    {
        var settings = await db.JobSearchSettings.FirstOrDefaultAsync(cancellationToken);
        if (settings is null)
        {
            settings = new JobSearchSettings();
            db.JobSearchSettings.Add(settings);
            await db.SaveChangesAsync(cancellationToken);
        }
        return settings;
    }

    public async Task<JobSettingsDto> UpdateSettingsAsync(JobSettingsDto request, CancellationToken cancellationToken)
    {
        var settings = await GetSettingsAsync(cancellationToken);
        settings.PrimaryKeywords = Clean(request.PrimaryKeywords);
        settings.BonusKeywords = Clean(request.BonusKeywords);
        settings.ExcludeKeywords = Clean(request.ExcludeKeywords);
        settings.EligibleLocations = Clean(request.EligibleLocations);
        settings.Companies = Clean(request.Companies);
        settings.EnabledSources = Clean(request.EnabledSources);
        settings.MinScore = Math.Clamp(request.MinScore, 0, 100);
        await db.SaveChangesAsync(cancellationToken);
        return ToDto(settings);
    }

    /// <summary>Queries every enabled feed, scores the jobs and upserts the good ones. One failing feed never stops the others.</summary>
    public async Task<RefreshSummary> RefreshAsync(CancellationToken cancellationToken)
    {
        var settings = await GetSettingsAsync(cancellationToken);
        var now = time.GetUtcNow().UtcDateTime;
        var feedNames = settings.EnabledSources.Where(s => Aggregators.Contains(s)).ToList();
        if (settings.EnabledSources.Contains("companies"))
        {
            feedNames.AddRange(settings.Companies);
        }

        var results = new List<FeedResult>();
        var matches = new Dictionary<(string Source, string ExternalId), (JobCandidate Job, JobMatch Match)>();

        foreach (var feed in feedNames)
        {
            try
            {
                using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                timeout.CancelAfter(FeedTimeout);
                var candidates = await feeds.FetchAsync(feed, timeout.Token);
                var matched = 0;
                foreach (var candidate in candidates.Where(c => c.ExternalId.Length > 0 && c.Url.Length > 0))
                {
                    var match = JobMatcher.Score(candidate, settings, now);
                    if (match.Score >= settings.MinScore && matches.TryAdd((candidate.Source, candidate.ExternalId), (candidate, match)))
                    {
                        matched++;
                    }
                }
                results.Add(new FeedResult(feed, candidates.Count, matched, null));
            }
            catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "Job feed {Feed} failed", feed);
                results.Add(new FeedResult(feed, 0, 0, ex is OperationCanceledException ? "Timed out." : ex.Message));
            }
        }

        var sources = matches.Keys.Select(k => k.Source).Distinct().ToList();
        var existing = await db.JobPostings
            .Where(j => sources.Contains(j.Source))
            .ToDictionaryAsync(j => (j.Source, j.ExternalId), cancellationToken);

        int created = 0, updated = 0;
        foreach (var ((source, externalId), (job, match)) in matches)
        {
            if (existing.TryGetValue((source, externalId), out var posting))
            {
                Apply(posting, job, match);
                posting.LastSeenAt = now;
                updated++;
            }
            else
            {
                posting = new JobPosting
                {
                    Source = source,
                    ExternalId = Truncate(externalId, 200)!,
                    Title = job.Title,
                    Company = job.Company,
                    Url = job.Url,
                    FirstSeenAt = now,
                    LastSeenAt = now,
                    StatusChangedAt = now
                };
                Apply(posting, job, match);
                db.JobPostings.Add(posting);
                created++;
            }
        }

        settings.LastRefreshAt = now;
        await db.SaveChangesAsync(cancellationToken);
        return new RefreshSummary(now, created, updated, results);
    }

    public async Task<IReadOnlyList<JobDto>> ListAsync(JobStatus? status, int minScore, string? search, CancellationToken cancellationToken)
    {
        var query = db.JobPostings.AsNoTracking().Where(j => j.Score >= minScore);
        query = status is { } s ? query.Where(j => j.Status == s) : query.Where(j => j.Status != JobStatus.Dismissed);

        var jobs = await query
            .OrderByDescending(j => j.Score)
            .ThenByDescending(j => j.PostedAt)
            .Take(300)
            .ToListAsync(cancellationToken);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = JobMatcher.Normalize(search.Trim());
            jobs = jobs.Where(j => JobMatcher.Normalize($"{j.Title} {j.Company} {j.Location}").Contains(term, StringComparison.Ordinal)).ToList();
        }

        return jobs.Select(ToDto).ToList();
    }

    public async Task<Dictionary<JobStatus, int>> CountByStatusAsync(CancellationToken cancellationToken) =>
        await db.JobPostings.GroupBy(j => j.Status).Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, cancellationToken);

    public async Task<JobDto?> UpdateAsync(Guid id, JobUpdateRequest request, CancellationToken cancellationToken)
    {
        var job = await db.JobPostings.FirstOrDefaultAsync(j => j.Id == id, cancellationToken);
        if (job is null)
        {
            return null;
        }

        if (request.Status is { } status && status != job.Status)
        {
            job.Status = status;
            job.StatusChangedAt = time.GetUtcNow().UtcDateTime;
        }
        if (request.Notes is not null)
        {
            job.Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : Truncate(request.Notes.Trim(), 2000);
        }

        await db.SaveChangesAsync(cancellationToken);
        return ToDto(job);
    }

    private static void Apply(JobPosting posting, JobCandidate job, JobMatch match)
    {
        posting.Title = Truncate(job.Title, 300)!;
        posting.Company = Truncate(job.Company, 200)!;
        posting.Location = Truncate(job.Location, 300) ?? "";
        posting.Url = Truncate(job.Url, 1000)!;
        posting.Description = Truncate(job.Description, MaxDescriptionStored) ?? "";
        posting.Tags = job.Tags.Take(15).Select(t => Truncate(t, 50)!).ToList();
        posting.Salary = Truncate(job.Salary, 100);
        posting.PostedAt = job.PostedAt;
        posting.Score = match.Score;
        posting.MatchedKeywords = match.Matched.ToList();
        posting.Reasons = match.Reasons.ToList();
    }

    public static JobSettingsDto ToDto(JobSearchSettings s) => new(
        s.PrimaryKeywords, s.BonusKeywords, s.ExcludeKeywords, s.EligibleLocations, s.Companies, s.EnabledSources, s.MinScore, s.LastRefreshAt);

    private static JobDto ToDto(JobPosting j) => new(
        j.Id, j.Source, j.Title, j.Company, j.Location, j.Url, j.Description, j.Tags, j.Salary, j.PostedAt, j.Score,
        j.MatchedKeywords, j.Reasons, j.Status, j.Notes, j.FirstSeenAt);

    private static List<string> Clean(IEnumerable<string>? values) =>
        (values ?? []).Select(v => v.Trim()).Where(v => v.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).Take(60).ToList();

    private static string? Truncate(string? value, int max) =>
        value is null ? null : value.Length <= max ? value : value[..max];
}
