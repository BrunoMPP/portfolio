namespace Portfolio.Api.Domain;

public enum SyndicationStatus
{
    /// <summary>The article is a draft; the channel will be synced once it is published.</summary>
    WaitingForPublish,
    /// <summary>A publishing job is queued for this channel.</summary>
    Pending,
    Synced,
    Failed,
    /// <summary>The channel API cannot perform the operation; the author must act on the platform itself.</summary>
    ManualActionRequired,
    Unpublished
}

/// <summary>Tracks the copy of an article on an external platform (dev.to, Medium...).</summary>
public sealed class ArticleSyndication
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public Guid ArticleId { get; init; }
    public required string Channel { get; init; }
    public string? ExternalId { get; set; }
    public string? ExternalUrl { get; set; }
    public SyndicationStatus Status { get; set; }
    public string? Message { get; set; }
    public DateTime? LastSyncedAt { get; set; }
}
