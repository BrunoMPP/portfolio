using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Portfolio.Api.Domain;
using Portfolio.Api.Infrastructure;

namespace Portfolio.Api.Syndication;

/// <summary>
/// Queues a static-site rebuild in the outbox, in the same unit of work as the content change.
/// Debounced: several edits in a row produce a single rebuild.
/// </summary>
public sealed class SiteRebuildQueue(
    PortfolioDbContext db,
    ISiteRebuildTrigger trigger,
    IOptions<SiteOptions> site,
    TimeProvider time)
{
    public async Task EnqueueAsync(CancellationToken cancellationToken)
    {
        if (!trigger.IsConfigured)
        {
            return;
        }

        var alreadyQueued = db.PublishingJobs.Local.Any(IsQueuedRebuild)
            || await db.PublishingJobs.AnyAsync(j => j.Kind == PublishingJobKind.RebuildSite
                && j.Status == PublishingJobStatus.Pending && j.Attempts == 0, cancellationToken);
        if (alreadyQueued)
        {
            return;
        }

        var now = time.GetUtcNow().UtcDateTime;
        db.PublishingJobs.Add(new PublishingJob
        {
            Kind = PublishingJobKind.RebuildSite,
            CreatedAt = now,
            NextAttemptAt = now + TimeSpan.FromSeconds(site.Value.RebuildDelaySeconds)
        });
    }

    private static bool IsQueuedRebuild(PublishingJob job) =>
        job is { Kind: PublishingJobKind.RebuildSite, Status: PublishingJobStatus.Pending, Attempts: 0 };
}
