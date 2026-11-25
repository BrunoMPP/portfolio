using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace Portfolio.Api.Syndication.Channels;

/// <summary>
/// Forem API v1 (https://developers.forem.com/api/v1). Supports create, update and unpublish
/// (Forem has no delete endpoint: setting published=false turns the post back into a draft).
/// </summary>
public sealed class DevToChannel(HttpClient http, IOptions<SyndicationOptions> options) : HttpChannelBase(http), ISyndicationChannel
{
    public const string BaseAddress = "https://dev.to/api/";
    private const int MaxTags = 4;

    public string Name => ChannelNames.DevTo;
    public string DisplayName => "DEV Community (dev.to)";
    public bool IsConfigured => !string.IsNullOrWhiteSpace(options.Value.DevToApiKey);
    public ChannelCapabilities Capabilities { get; } = new(SupportsUpdate: true, SupportsUnpublish: true);
    public string? ManualImportUrl => "https://dev.to/settings/extensions";

    protected override string PlatformName => "dev.to";

    public async Task<SyndicatedPost> CreateAsync(SyndicationContent content, CancellationToken cancellationToken)
    {
        using var request = CreateRequest(HttpMethod.Post, "articles", ToPayload(content));
        return ReadPost(await SendAsync(request, cancellationToken));
    }

    public async Task<SyndicatedPost> UpdateAsync(string externalId, SyndicationContent content, CancellationToken cancellationToken)
    {
        using var request = CreateRequest(HttpMethod.Put, $"articles/{externalId}", ToPayload(content));
        return ReadPost(await SendAsync(request, cancellationToken));
    }

    public async Task UnpublishAsync(string externalId, CancellationToken cancellationToken)
    {
        using var request = CreateRequest(HttpMethod.Put, $"articles/{externalId}", new { article = new { published = false } });
        await SendAsync(request, cancellationToken);
    }

    private HttpRequestMessage CreateRequest(HttpMethod method, string path, object payload)
    {
        var request = new HttpRequestMessage(method, path) { Content = JsonContent.Create(payload) };
        request.Headers.Add("api-key", options.Value.DevToApiKey);
        return request;
    }

    private static object ToPayload(SyndicationContent content) => new
    {
        article = new
        {
            title = content.Title,
            body_markdown = content.Markdown,
            published = true,
            description = content.Summary,
            canonical_url = content.CanonicalUrl,
            main_image = content.CoverImageUrl,
            tags = NormalizeTags(content.Tags)
        }
    };

    /// <summary>dev.to accepts at most 4 lowercase alphanumeric tags.</summary>
    public static string[] NormalizeTags(IEnumerable<string> tags) =>
        tags.Select(t => t.Trim().ToLowerInvariant() is ".net" ? "dotnet" : t.ToLowerInvariant().Replace("c#", "csharp").Replace("f#", "fsharp"))
            .Select(t => new string(t.Where(char.IsAsciiLetterOrDigit).ToArray()))
            .Where(t => t.Length > 0)
            .Distinct()
            .Take(MaxTags)
            .ToArray();

    private static SyndicatedPost ReadPost(JsonElement json)
    {
        var id = json.GetProperty("id") switch
        {
            { ValueKind: JsonValueKind.Number } n => n.GetInt64().ToString(CultureInfo.InvariantCulture),
            var other => other.ToString()
        };
        return new SyndicatedPost(id, json.GetProperty("url").GetString() ?? "");
    }
}
