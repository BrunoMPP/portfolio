using Portfolio.Api.Domain;

namespace Portfolio.Api.Articles;

public sealed record ArticleUpsertRequest(
    string? Title,
    string? Slug,
    string? Summary,
    string? ContentMarkdown,
    IReadOnlyList<string>? Tags,
    string? CoverImageUrl,
    ContentStatus Status,
    IReadOnlyList<string>? Channels,
    string? LinkedInText = null);

public sealed record ArticleSummaryDto(
    Guid Id,
    string Title,
    string Slug,
    string Summary,
    IReadOnlyList<string> Tags,
    string? CoverImageUrl,
    DateTime? PublishedAt,
    int ReadingTimeMinutes);

public sealed record ArticleDto(
    Guid Id,
    string Title,
    string Slug,
    string Summary,
    string ContentMarkdown,
    IReadOnlyList<string> Tags,
    string? CoverImageUrl,
    DateTime? PublishedAt,
    DateTime UpdatedAt,
    int ReadingTimeMinutes,
    string CanonicalUrl);

public sealed record SyndicationDto(
    string Channel,
    SyndicationStatus Status,
    string? ExternalUrl,
    string? Message,
    DateTime? LastSyncedAt);

public sealed record AdminArticleListItemDto(
    Guid Id,
    string Title,
    string Slug,
    ContentStatus Status,
    DateTime? PublishedAt,
    DateTime UpdatedAt,
    IReadOnlyList<SyndicationDto> Syndications);

public sealed record AdminArticleDto(
    Guid Id,
    string Title,
    string Slug,
    string Summary,
    string ContentMarkdown,
    IReadOnlyList<string> Tags,
    string? CoverImageUrl,
    ContentStatus Status,
    DateTime? PublishedAt,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    int ReadingTimeMinutes,
    string CanonicalUrl,
    IReadOnlyList<SyndicationDto> Syndications,
    string? LinkedInText);

public sealed record ChannelDto(
    string Name,
    string DisplayName,
    bool IsConfigured,
    bool SupportsUpdate,
    bool SupportsUnpublish,
    string? ManualImportUrl);

public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount);
