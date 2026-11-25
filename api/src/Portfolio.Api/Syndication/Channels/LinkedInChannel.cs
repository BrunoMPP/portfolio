using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.Options;
using Portfolio.Api.Syndication.LinkedIn;

namespace Portfolio.Api.Syndication.Channels;

/// <summary>
/// Shares the article on the author's LinkedIn feed through the Posts API (Share on LinkedIn product, w_member_social).
/// A LinkedIn post is an announcement: editing the article does not edit the post; deleting or unpublishing the
/// article deletes the post so it never points to a missing page.
/// </summary>
public sealed class LinkedInChannel(
    HttpClient http,
    LinkedInConnectionStore connections,
    IOptions<LinkedInOptions> options) : HttpChannelBase(http), ISyndicationChannel
{
    public const string BaseAddress = "https://api.linkedin.com/rest/";

    public string Name => ChannelNames.LinkedIn;
    public string DisplayName => "LinkedIn";
    public bool IsConfigured => options.Value.IsConfigured && connections.GetActive() is not null;
    public ChannelCapabilities Capabilities { get; } = new(SupportsUpdate: true, SupportsUnpublish: true);
    public string? ManualImportUrl => "https://www.linkedin.com/feed/?shareActive=true";

    protected override string PlatformName => "LinkedIn";

    public async Task<SyndicatedPost> CreateAsync(SyndicationContent content, CancellationToken cancellationToken)
    {
        var connection = RequireConnection();
        using var request = CreateRequest(HttpMethod.Post, "posts", connection);
        request.Content = JsonContent.Create(new
        {
            author = connection.MemberUrn,
            commentary = LittleText.Escape(string.IsNullOrWhiteSpace(content.SocialText) ? LittleText.DefaultPost(content) : content.SocialText),
            visibility = "PUBLIC",
            distribution = new { feedDistribution = "MAIN_FEED", targetEntities = Array.Empty<object>(), thirdPartyDistributionChannels = Array.Empty<object>() },
            content = new { article = new { source = content.CanonicalUrl, title = content.Title, description = content.Summary } },
            lifecycleState = "PUBLISHED",
            isReshareDisabledByAuthor = false
        });

        using var response = await SendCheckedAsync(request, cancellationToken);
        var urn = response.Headers.TryGetValues("x-restli-id", out var values) ? values.FirstOrDefault() : null;
        if (string.IsNullOrEmpty(urn))
        {
            throw new SyndicationException("LinkedIn did not return the post id (x-restli-id).", isTransient: false);
        }
        return new SyndicatedPost(urn, PostUrl(urn));
    }

    /// <summary>The post is an announcement of the article; later article edits intentionally leave it untouched.</summary>
    public Task<SyndicatedPost> UpdateAsync(string externalId, SyndicationContent content, CancellationToken cancellationToken) =>
        Task.FromResult(new SyndicatedPost(externalId, PostUrl(externalId)));

    public async Task UnpublishAsync(string externalId, CancellationToken cancellationToken)
    {
        var connection = RequireConnection();
        using var request = CreateRequest(HttpMethod.Delete, $"posts/{Uri.EscapeDataString(externalId)}", connection);
        request.Headers.Add("X-RestLi-Method", "DELETE");
        using var _ = await SendCheckedAsync(request, cancellationToken);
    }

    private ActiveLinkedInConnection RequireConnection() =>
        connections.GetActive()
        ?? throw new SyndicationException("LinkedIn is not connected or the token expired. Reconnect it in Settings.", isTransient: false);

    private HttpRequestMessage CreateRequest(HttpMethod method, string path, ActiveLinkedInConnection connection)
    {
        var request = new HttpRequestMessage(method, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", connection.AccessToken);
        request.Headers.Add("Linkedin-Version", options.Value.ApiVersion);
        request.Headers.Add("X-Restli-Protocol-Version", "2.0.0");
        return request;
    }

    private static string PostUrl(string urn) => $"https://www.linkedin.com/feed/update/{urn}/";
}
