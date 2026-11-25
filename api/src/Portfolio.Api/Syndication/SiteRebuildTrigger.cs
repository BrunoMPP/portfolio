using Microsoft.Extensions.Options;

namespace Portfolio.Api.Syndication;

public interface ISiteRebuildTrigger
{
    bool IsConfigured { get; }
    Task TriggerAsync(CancellationToken cancellationToken);
}

/// <summary>
/// The public site is statically prerendered, so new content only appears after a rebuild.
/// Cloudflare Pages, Vercel and Netlify all expose a "deploy hook" URL that starts one with a POST.
/// </summary>
public sealed class DeployHookSiteRebuildTrigger(HttpClient http, IOptions<SiteOptions> site) : ISiteRebuildTrigger
{
    public bool IsConfigured => !string.IsNullOrWhiteSpace(site.Value.DeployHookUrl);

    public async Task TriggerAsync(CancellationToken cancellationToken)
    {
        if (!IsConfigured)
        {
            return;
        }

        using var response = await http.PostAsync(site.Value.DeployHookUrl, content: null, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            throw new SyndicationException(
                $"Deploy hook returned {(int)response.StatusCode} {response.ReasonPhrase}.",
                isTransient: (int)response.StatusCode >= 500);
        }
    }
}
