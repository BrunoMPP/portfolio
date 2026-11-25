namespace Portfolio.Api.Domain;

public enum PublishingJobKind
{
    SyncArticle,
    UnpublishArticle,
    RebuildSite
}

public enum PublishingJobStatus
{
    Pending,
    Completed,
    Failed
}

/// <summary>
/// Transactional outbox entry. Jobs are written in the same SaveChanges as the article change,
/// so a crash between "save article" and "call dev.to" can never lose the publication.
/// </summary>
public sealed class PublishingJob
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public PublishingJobKind Kind { get; init; }
    public string? Channel { get; init; }
    public Guid? ArticleId { get; init; }

    /// <summary>Captured at enqueue time so unpublish still works after the article row is deleted.</summary>
    public string? ExternalId { get; init; }

    public PublishingJobStatus Status { get; set; } = PublishingJobStatus.Pending;
    public int Attempts { get; set; }
    public DateTime NextAttemptAt { get; set; }
    public DateTime CreatedAt { get; init; }
    public DateTime? CompletedAt { get; set; }
    public string? LastError { get; set; }
}
