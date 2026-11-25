using System.ComponentModel.DataAnnotations;

namespace Portfolio.Api.Syndication;

public static class ChannelNames
{
    public const string DevTo = "devto";
    public const string Medium = "medium";
    public const string LinkedIn = "linkedin";
}

public sealed record ChannelCapabilities(bool SupportsUpdate, bool SupportsUnpublish);

public sealed record SyndicatedPost(string ExternalId, string ExternalUrl);

public sealed record SyndicationContent(
    string Title,
    string Summary,
    string Markdown,
    IReadOnlyList<string> Tags,
    string? CoverImageUrl,
    string CanonicalUrl,
    string? SocialText = null); // LinkedIn post text; null means "use the default template".

/// <summary>An external blogging platform the portfolio can cross-post to.</summary>
public interface ISyndicationChannel
{
    string Name { get; }
    string DisplayName { get; }
    bool IsConfigured { get; }
    ChannelCapabilities Capabilities { get; }

    /// <summary>Where the author can import the article by hand when the API is not available.</summary>
    string? ManualImportUrl { get; }

    Task<SyndicatedPost> CreateAsync(SyndicationContent content, CancellationToken cancellationToken);
    Task<SyndicatedPost> UpdateAsync(string externalId, SyndicationContent content, CancellationToken cancellationToken);
    Task UnpublishAsync(string externalId, CancellationToken cancellationToken);
}

public sealed class SyndicationException(string message, bool isTransient, Exception? inner = null)
    : Exception(message, inner)
{
    /// <summary>False for errors that will not fix themselves (bad API key, validation error): no retry.</summary>
    public bool IsTransient { get; } = isTransient;
}

public sealed class SyndicationOptions
{
    public const string SectionName = "Syndication";

    public string? DevToApiKey { get; set; }

    /// <summary>Medium stopped issuing new integration tokens; only pre-existing tokens still work.</summary>
    public string? MediumIntegrationToken { get; set; }

    public bool WorkerEnabled { get; set; } = true;

    [Range(1, 20)]
    public int MaxAttempts { get; set; } = 6;

    /// <summary>Appended to cross-posted copies. {url} is replaced by the canonical URL.</summary>
    public string Footer { get; set; } = "*Originally published at [{url}]({url}).*";
}

public sealed class SiteOptions
{
    public const string SectionName = "Site";

    /// <summary>Public URL of the portfolio, used to build canonical links (https://yourname.dev).</summary>
    [Required, Url]
    public string PublicUrl { get; set; } = "";

    /// <summary>Optional deploy hook (Cloudflare Pages, Vercel, Netlify) called to rebuild the static site.</summary>
    public string? DeployHookUrl { get; set; }

    public string[] AllowedOrigins { get; set; } = [];

    [Range(0, 600)]
    public int RebuildDelaySeconds { get; set; } = 30;

    public string CanonicalUrlFor(string slug) => $"{PublicUrl.TrimEnd('/')}/blog/{slug}";

    public string ProjectUrlFor(string slug) => $"{PublicUrl.TrimEnd('/')}/projects/{slug}";
}

public sealed class SyndicationChannelRegistry(IEnumerable<ISyndicationChannel> channels)
{
    private readonly Dictionary<string, ISyndicationChannel> _byName =
        channels.ToDictionary(c => c.Name, StringComparer.OrdinalIgnoreCase);

    public IReadOnlyCollection<ISyndicationChannel> All => _byName.Values;

    public ISyndicationChannel? Find(string name) => _byName.GetValueOrDefault(name);
}
