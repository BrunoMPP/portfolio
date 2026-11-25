using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Portfolio.Api.Domain;
using Portfolio.Api.Infrastructure;

namespace Portfolio.Api.Syndication;

/// <summary>
/// Decides, after an article change, what must happen on each external platform and writes the
/// corresponding outbox jobs into the same unit of work. Nothing here talks to the network.
/// </summary>
public sealed class SyndicationPlanner(
    PortfolioDbContext db,
    SyndicationChannelRegistry channels,
    SiteRebuildQueue siteRebuild,
    IOptions<SiteOptions> site,
    TimeProvider time)
{
    public void PlanAfterSave(Article article, IReadOnlyCollection<string> requestedChannels, bool wasPublished, bool contentChanged)
    {
        foreach (var removed in article.Syndications.Where(s => !requestedChannels.Contains(s.Channel, StringComparer.OrdinalIgnoreCase)).ToList())
        {
            if (removed.ExternalId is not null && channels.Find(removed.Channel) is { IsConfigured: true, Capabilities.SupportsUnpublish: true })
            {
                Enqueue(PublishingJobKind.UnpublishArticle, removed.Channel, article.Id, removed.ExternalId);
            }
            article.Syndications.Remove(removed);
            db.Syndications.Remove(removed);
        }

        foreach (var channelName in requestedChannels)
        {
            var syndication = article.Syndications.FirstOrDefault(s => s.Channel.Equals(channelName, StringComparison.OrdinalIgnoreCase));
            if (syndication is null)
            {
                syndication = new ArticleSyndication { ArticleId = article.Id, Channel = channelName.ToLowerInvariant() };
                article.Syndications.Add(syndication);
            }

            Plan(article, syndication, wasPublished, contentChanged);
        }
    }

    public void PlanDeletion(Article article)
    {
        foreach (var syndication in article.Syndications.Where(s => s.ExternalId is not null))
        {
            if (channels.Find(syndication.Channel) is { IsConfigured: true, Capabilities.SupportsUnpublish: true })
            {
                Enqueue(PublishingJobKind.UnpublishArticle, syndication.Channel, article.Id, syndication.ExternalId);
            }
        }
    }

    /// <summary>Forces a new attempt for a failed (or manual) channel.</summary>
    public void Retry(Article article, ArticleSyndication syndication) =>
        Plan(article, syndication, wasPublished: article.Status == ContentStatus.Published, contentChanged: true);

    public Task EnqueueSiteRebuildAsync(CancellationToken cancellationToken) =>
        siteRebuild.EnqueueAsync(cancellationToken);

    private void Plan(Article article, ArticleSyndication syndication, bool wasPublished, bool contentChanged)
    {
        var channel = channels.Find(syndication.Channel)
            ?? throw new InvalidOperationException($"Unknown channel '{syndication.Channel}'.");
        var isPublished = article.Status == ContentStatus.Published;

        if (!isPublished)
        {
            if (wasPublished && syndication.ExternalId is not null)
            {
                if (channel is { IsConfigured: true, Capabilities.SupportsUnpublish: true })
                {
                    Set(syndication, SyndicationStatus.Pending, "Unpublishing…");
                    Enqueue(PublishingJobKind.UnpublishArticle, channel.Name, article.Id, syndication.ExternalId);
                }
                else
                {
                    Set(syndication, SyndicationStatus.ManualActionRequired,
                        $"{channel.DisplayName} cannot unpublish through its API. Unpublish it manually: {syndication.ExternalUrl}");
                }
            }
            else if (syndication.ExternalId is null)
            {
                Set(syndication, SyndicationStatus.WaitingForPublish, "Will be cross-posted when the article is published.");
            }
            return;
        }

        if (!channel.IsConfigured)
        {
            Set(syndication, SyndicationStatus.ManualActionRequired, channel.Name switch
            {
                ChannelNames.Medium => $"Medium no longer issues API tokens. Import it at {channel.ManualImportUrl} using {site.Value.CanonicalUrlFor(article.Slug)} (the canonical link is set automatically).",
                ChannelNames.LinkedIn => "LinkedIn is not connected. Connect it in Settings, or use \"Copy post & open LinkedIn\".",
                _ => $"{channel.DisplayName} is not configured. Add its API key to the server settings."
            });
            return;
        }

        if (syndication.ExternalId is null)
        {
            Set(syndication, SyndicationStatus.Pending, "Queued for publishing.");
            Enqueue(PublishingJobKind.SyncArticle, channel.Name, article.Id);
            return;
        }

        if (!contentChanged && wasPublished && syndication.Status == SyndicationStatus.Synced)
        {
            return;
        }

        if (channel.Capabilities.SupportsUpdate)
        {
            Set(syndication, SyndicationStatus.Pending, "Queued for update.");
            Enqueue(PublishingJobKind.SyncArticle, channel.Name, article.Id);
        }
        else
        {
            Set(syndication, SyndicationStatus.ManualActionRequired,
                $"{channel.DisplayName} cannot edit posts through its API. Update it manually: {syndication.ExternalUrl}");
        }
    }

    private static void Set(ArticleSyndication syndication, SyndicationStatus status, string message)
    {
        syndication.Status = status;
        syndication.Message = FieldLimits.Truncate(message, FieldLimits.Message);
    }

    private void Enqueue(PublishingJobKind kind, string? channel, Guid? articleId, string? externalId = null, TimeSpan delay = default)
    {
        var now = time.GetUtcNow().UtcDateTime;
        db.PublishingJobs.Add(new PublishingJob
        {
            Kind = kind,
            Channel = channel,
            ArticleId = articleId,
            ExternalId = externalId,
            CreatedAt = now,
            NextAttemptAt = now + delay
        });
    }
}
