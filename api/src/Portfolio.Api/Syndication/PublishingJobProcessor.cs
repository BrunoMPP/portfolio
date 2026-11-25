using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Portfolio.Api.Domain;
using Portfolio.Api.Infrastructure;

namespace Portfolio.Api.Syndication;

/// <summary>Executes due outbox jobs with exponential backoff. Designed for a single API instance.</summary>
public sealed class PublishingJobProcessor(
    PortfolioDbContext db,
    SyndicationChannelRegistry channels,
    ISiteRebuildTrigger siteRebuild,
    IOptions<SiteOptions> site,
    IOptions<SyndicationOptions> options,
    TimeProvider time,
    ILogger<PublishingJobProcessor> logger)
{
    private const int BatchSize = 20;
    private static readonly TimeSpan BaseBackoff = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan MaxBackoff = TimeSpan.FromMinutes(30);

    public async Task<int> ProcessDueJobsAsync(CancellationToken cancellationToken)
    {
        var now = time.GetUtcNow().UtcDateTime;
        var jobs = await db.PublishingJobs
            .Where(j => j.Status == PublishingJobStatus.Pending && j.NextAttemptAt <= now)
            .OrderBy(j => j.CreatedAt)
            .Take(BatchSize)
            .ToListAsync(cancellationToken);

        foreach (var job in jobs)
        {
            await ProcessAsync(job, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
        }

        return jobs.Count;
    }

    public Task<DateTime?> GetNextDueAtAsync(CancellationToken cancellationToken) =>
        db.PublishingJobs
            .Where(j => j.Status == PublishingJobStatus.Pending)
            .MinAsync(j => (DateTime?)j.NextAttemptAt, cancellationToken);

    private async Task ProcessAsync(PublishingJob job, CancellationToken cancellationToken)
    {
        var syndication = job.ArticleId is { } articleId && job.Channel is { } channelName
            ? await db.Syndications.FirstOrDefaultAsync(s => s.ArticleId == articleId && s.Channel == channelName, cancellationToken)
            : null;

        try
        {
            switch (job.Kind)
            {
                case PublishingJobKind.SyncArticle:
                    await SyncAsync(job, syndication, cancellationToken);
                    break;
                case PublishingJobKind.UnpublishArticle:
                    await GetChannel(job).UnpublishAsync(job.ExternalId!, cancellationToken);
                    if (syndication is not null)
                    {
                        syndication.Status = SyndicationStatus.Unpublished;
                        syndication.Message = "Unpublished (kept as a draft on the platform).";
                        syndication.LastSyncedAt = Now();
                    }
                    break;
                case PublishingJobKind.RebuildSite:
                    await siteRebuild.TriggerAsync(cancellationToken);
                    break;
            }

            job.Status = PublishingJobStatus.Completed;
            job.CompletedAt = Now();
            job.LastError = null;
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            job.Attempts++;
            job.LastError = FieldLimits.Truncate(ex.Message, FieldLimits.Message);
            var permanent = ex is SyndicationException { IsTransient: false };

            if (permanent || job.Attempts >= options.Value.MaxAttempts)
            {
                job.Status = PublishingJobStatus.Failed;
                Update(syndication, SyndicationStatus.Failed, $"Failed after {job.Attempts} attempt(s): {ex.Message}");
                logger.LogError(ex, "Publishing job {JobId} ({Kind}/{Channel}) failed permanently", job.Id, job.Kind, job.Channel);
            }
            else
            {
                var backoff = TimeSpan.FromTicks(Math.Min(MaxBackoff.Ticks, BaseBackoff.Ticks * (1L << (job.Attempts - 1))));
                job.NextAttemptAt = Now() + backoff;
                Update(syndication, SyndicationStatus.Pending, $"Attempt {job.Attempts} failed, retrying at {job.NextAttemptAt:HH:mm:ss} UTC: {ex.Message}");
                logger.LogWarning(ex, "Publishing job {JobId} ({Kind}/{Channel}) failed, retry in {Backoff}", job.Id, job.Kind, job.Channel, backoff);
            }
        }
    }

    private async Task SyncAsync(PublishingJob job, ArticleSyndication? syndication, CancellationToken cancellationToken)
    {
        var article = await db.Articles.AsNoTracking().FirstOrDefaultAsync(a => a.Id == job.ArticleId, cancellationToken);
        if (article is null || syndication is null || article.Status != ContentStatus.Published)
        {
            return; // Article deleted, channel removed or unpublished after the job was queued: nothing to do.
        }

        var channel = GetChannel(job);
        var content = BuildContent(article);
        var post = syndication.ExternalId is null
            ? await channel.CreateAsync(content, cancellationToken)
            : await channel.UpdateAsync(syndication.ExternalId, content, cancellationToken);

        syndication.ExternalId = post.ExternalId;
        syndication.ExternalUrl = FieldLimits.Truncate(post.ExternalUrl, FieldLimits.Url);
        syndication.Status = SyndicationStatus.Synced;
        syndication.Message = null;
        syndication.LastSyncedAt = Now();
    }

    private SyndicationContent BuildContent(Article article)
    {
        var canonicalUrl = site.Value.CanonicalUrlFor(article.Slug);
        var footer = options.Value.Footer.Replace("{url}", canonicalUrl, StringComparison.Ordinal);
        var markdown = string.IsNullOrWhiteSpace(footer)
            ? article.ContentMarkdown
            : $"{article.ContentMarkdown.TrimEnd()}\n\n---\n\n{footer}\n";

        return new SyndicationContent(article.Title, article.Summary, markdown, article.Tags, article.CoverImageUrl, canonicalUrl,
            article.LinkedInText);
    }

    private ISyndicationChannel GetChannel(PublishingJob job) =>
        channels.Find(job.Channel ?? "")
        ?? throw new SyndicationException($"Unknown channel '{job.Channel}'.", isTransient: false);

    private static void Update(ArticleSyndication? syndication, SyndicationStatus status, string message)
    {
        if (syndication is null)
        {
            return;
        }
        syndication.Status = status;
        syndication.Message = FieldLimits.Truncate(message, FieldLimits.Message);
    }

    private DateTime Now() => time.GetUtcNow().UtcDateTime;
}
