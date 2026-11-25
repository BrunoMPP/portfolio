using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace Portfolio.Api.Syndication.Channels;

/// <summary>
/// Medium's legacy REST API. It only supports creating posts (no update, no delete) and Medium no longer
/// issues new integration tokens. Without a token the admin UI falls back to Medium's "Import a story" tool,
/// which also sets the canonical link automatically.
/// </summary>
public sealed class MediumChannel(HttpClient http, IOptions<SyndicationOptions> options) : HttpChannelBase(http), ISyndicationChannel
{
    public const string BaseAddress = "https://api.medium.com/v1/";
    private const int MaxTags = 3;
    private const int MaxTagLength = 25;

    public string Name => ChannelNames.Medium;
    public string DisplayName => "Medium";
    public bool IsConfigured => !string.IsNullOrWhiteSpace(options.Value.MediumIntegrationToken);
    public ChannelCapabilities Capabilities { get; } = new(SupportsUpdate: false, SupportsUnpublish: false);
    public string? ManualImportUrl => "https://medium.com/p/import";

    protected override string PlatformName => "Medium";

    public async Task<SyndicatedPost> CreateAsync(SyndicationContent content, CancellationToken cancellationToken)
    {
        using var meRequest = CreateRequest(HttpMethod.Get, "me");
        var me = await SendAsync(meRequest, cancellationToken);
        var authorId = me.GetProperty("data").GetProperty("id").GetString();

        using var request = CreateRequest(HttpMethod.Post, $"users/{authorId}/posts");
        request.Content = JsonContent.Create(new
        {
            title = content.Title,
            contentFormat = "markdown",
            content = BuildBody(content),
            canonicalUrl = content.CanonicalUrl,
            tags = content.Tags.Where(t => t.Length <= MaxTagLength).Take(MaxTags).ToArray(),
            publishStatus = "public"
        });

        var data = (await SendAsync(request, cancellationToken)).GetProperty("data");
        return new SyndicatedPost(data.GetProperty("id").GetString() ?? "", data.GetProperty("url").GetString() ?? "");
    }

    public Task<SyndicatedPost> UpdateAsync(string externalId, SyndicationContent content, CancellationToken cancellationToken) =>
        throw new SyndicationException("Medium's API does not support editing posts.", isTransient: false);

    public Task UnpublishAsync(string externalId, CancellationToken cancellationToken) =>
        throw new SyndicationException("Medium's API does not support unpublishing posts.", isTransient: false);

    private HttpRequestMessage CreateRequest(HttpMethod method, string path)
    {
        var request = new HttpRequestMessage(method, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", options.Value.MediumIntegrationToken);
        return request;
    }

    /// <summary>Medium does not render the title from the payload, so it goes into the body as H1.</summary>
    private static string BuildBody(SyndicationContent content)
    {
        var body = new StringBuilder();
        body.Append("# ").AppendLine(content.Title).AppendLine();
        if (!string.IsNullOrWhiteSpace(content.CoverImageUrl))
        {
            body.Append("![](").Append(content.CoverImageUrl).AppendLine(")").AppendLine();
        }
        body.Append(content.Markdown);
        return body.ToString();
    }
}
