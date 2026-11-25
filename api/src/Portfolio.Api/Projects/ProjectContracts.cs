using Portfolio.Api.Domain;

namespace Portfolio.Api.Projects;

public sealed record ProjectUpsertRequest(
    string? Title,
    string? Slug,
    string? Summary,
    string? ContentMarkdown,
    IReadOnlyList<string>? TechStack,
    IReadOnlyList<string>? Highlights,
    string? Role,
    string? RepoUrl,
    string? LiveUrl,
    string? CoverImageUrl,
    bool Featured,
    int SortOrder,
    ContentStatus Status);

public sealed record ProjectSummaryDto(
    Guid Id,
    string Title,
    string Slug,
    string Summary,
    IReadOnlyList<string> TechStack,
    IReadOnlyList<string> Highlights,
    string? Role,
    string? RepoUrl,
    string? LiveUrl,
    string? CoverImageUrl,
    bool Featured,
    DateTime? PublishedAt);

public sealed record ProjectDto(
    Guid Id,
    string Title,
    string Slug,
    string Summary,
    string ContentMarkdown,
    IReadOnlyList<string> TechStack,
    IReadOnlyList<string> Highlights,
    string? Role,
    string? RepoUrl,
    string? LiveUrl,
    string? CoverImageUrl,
    bool Featured,
    DateTime? PublishedAt,
    DateTime UpdatedAt,
    string CanonicalUrl);

public sealed record AdminProjectListItemDto(
    Guid Id,
    string Title,
    string Slug,
    ContentStatus Status,
    bool Featured,
    int SortOrder,
    DateTime UpdatedAt);

public sealed record AdminProjectDto(
    Guid Id,
    string Title,
    string Slug,
    string Summary,
    string ContentMarkdown,
    IReadOnlyList<string> TechStack,
    IReadOnlyList<string> Highlights,
    string? Role,
    string? RepoUrl,
    string? LiveUrl,
    string? CoverImageUrl,
    bool Featured,
    int SortOrder,
    ContentStatus Status,
    DateTime? PublishedAt,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    string CanonicalUrl);
