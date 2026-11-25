namespace Portfolio.Api.Domain;

/// <summary>A portfolio case study: what was built, why, how and with what results.</summary>
public sealed class Project
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public required string Title { get; set; }
    public required string Slug { get; set; }
    public required string Summary { get; set; }

    /// <summary>The case study itself (problem, architecture, decisions, results), in Markdown.</summary>
    public required string ContentMarkdown { get; set; }

    public List<string> TechStack { get; set; } = [];

    /// <summary>Three to five one-line highlights shown on the project card.</summary>
    public List<string> Highlights { get; set; } = [];

    /// <summary>For example "Solo project — architecture, backend, frontend and CI/CD".</summary>
    public string? Role { get; set; }

    public string? RepoUrl { get; set; }
    public string? LiveUrl { get; set; }
    public string? CoverImageUrl { get; set; }
    public bool Featured { get; set; }
    public int SortOrder { get; set; }
    public ContentStatus Status { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; set; }
}
