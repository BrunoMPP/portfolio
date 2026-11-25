namespace Portfolio.Api.Domain;

public sealed class Article
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public required string Title { get; set; }
    public required string Slug { get; set; }
    public required string Summary { get; set; }
    public required string ContentMarkdown { get; set; }
    public List<string> Tags { get; set; } = [];
    public string? CoverImageUrl { get; set; }
    public int ReadingTimeMinutes { get; set; }

    /// <summary>Custom LinkedIn post text; null uses the default (summary + link + hashtags).</summary>
    public string? LinkedInText { get; set; }
    public ContentStatus Status { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; set; }
    public List<ArticleSyndication> Syndications { get; init; } = [];
}
