using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Extensions.Options;

namespace Portfolio.Api.Syndication.LinkedIn;

public sealed record LinkedInStatusDto(bool AppConfigured, bool Connected, string? MemberName, DateTime? ExpiresAt);
public sealed record LinkedInConnectDto(string AuthorizationUrl);

/// <summary>
/// OAuth 2.0 authorization-code flow. The admin (JWT) asks for an authorization URL carrying a signed, time-limited
/// state; LinkedIn redirects the browser to the anonymous callback, which only accepts that state.
/// </summary>
public static class LinkedInEndpoints
{
    private const string StatePurpose = "LinkedIn.OAuthState";
    private const string Scopes = "openid profile w_member_social";

    public static IEndpointRouteBuilder MapLinkedInEndpoints(this IEndpointRouteBuilder app)
    {
        var admin = app.MapGroup("/api/admin/linkedin").RequireAuthorization().WithTags("LinkedIn");

        admin.MapGet("/status", async (LinkedInConnectionStore store, IOptions<LinkedInOptions> options, CancellationToken ct) =>
        {
            var raw = await store.GetRawAsync(ct);
            var active = store.GetActive();
            return TypedResults.Ok(new LinkedInStatusDto(options.Value.IsConfigured, active is not null, raw?.MemberName, raw?.ExpiresAt));
        });

        admin.MapPost("/connect", Results<Ok<LinkedInConnectDto>, ProblemHttpResult> (IOptions<LinkedInOptions> options, IDataProtectionProvider protection, TimeProvider time) =>
        {
            var o = options.Value;
            if (!o.IsConfigured)
            {
                return TypedResults.Problem(
                    "Set LinkedIn__ClientId, LinkedIn__ClientSecret and LinkedIn__RedirectUri on the API first.",
                    statusCode: StatusCodes.Status409Conflict, title: "LinkedIn app not configured");
            }

            var state = protection.CreateProtector(StatePurpose).ToTimeLimitedDataProtector()
                .Protect(Convert.ToHexString(RandomNumberGenerator.GetBytes(16)), time.GetUtcNow().AddMinutes(10));

            var url = "https://www.linkedin.com/oauth/v2/authorization"
                + $"?response_type=code&client_id={Uri.EscapeDataString(o.ClientId!)}"
                + $"&redirect_uri={Uri.EscapeDataString(o.RedirectUri!)}"
                + $"&state={Uri.EscapeDataString(state)}"
                + $"&scope={Uri.EscapeDataString(Scopes)}";
            return TypedResults.Ok(new LinkedInConnectDto(url));
        });

        admin.MapDelete("/", async (LinkedInConnectionStore store, CancellationToken ct) =>
        {
            await store.DeleteAsync(ct);
            return TypedResults.NoContent();
        });

        app.MapGet("/api/linkedin/callback", CallbackAsync).WithTags("LinkedIn").ExcludeFromDescription();

        return app;
    }

    private static async Task<RedirectHttpResult> CallbackAsync(
        string? code,
        string? state,
        string? error,
        IDataProtectionProvider protection,
        LinkedInOAuthClient oauth,
        LinkedInConnectionStore store,
        IOptions<SiteOptions> site,
        ILoggerFactory loggers,
        CancellationToken ct)
    {
        var settingsUrl = $"{site.Value.PublicUrl.TrimEnd('/')}/admin/settings";

        if (!string.IsNullOrEmpty(error) || string.IsNullOrEmpty(code) || !IsValidState(protection, state))
        {
            return TypedResults.Redirect($"{settingsUrl}?linkedin=error&reason={Uri.EscapeDataString(error ?? "invalid_state")}");
        }

        try
        {
            var token = await oauth.ExchangeCodeAsync(code, ct);
            var member = await oauth.GetMemberAsync(token.AccessToken, ct);
            await store.SaveAsync($"urn:li:person:{member.Sub}", member.Name, token.AccessToken, TimeSpan.FromSeconds(token.ExpiresIn), ct);
            return TypedResults.Redirect($"{settingsUrl}?linkedin=connected");
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or KeyNotFoundException)
        {
            loggers.CreateLogger("LinkedIn").LogError(ex, "LinkedIn OAuth callback failed");
            return TypedResults.Redirect($"{settingsUrl}?linkedin=error&reason=token_exchange_failed");
        }
    }

    private static bool IsValidState(IDataProtectionProvider protection, string? state)
    {
        if (string.IsNullOrEmpty(state))
        {
            return false;
        }

        try
        {
            protection.CreateProtector(StatePurpose).ToTimeLimitedDataProtector().Unprotect(state);
            return true;
        }
        catch (CryptographicException)
        {
            return false; // Tampered with or expired (older than 10 minutes).
        }
    }
}

public sealed record LinkedInToken(string AccessToken, int ExpiresIn);
public sealed record LinkedInMember(string Sub, string Name);

public sealed class LinkedInOAuthClient(HttpClient http, IOptions<LinkedInOptions> options)
{
    public async Task<LinkedInToken> ExchangeCodeAsync(string code, CancellationToken cancellationToken)
    {
        var o = options.Value;
        using var response = await http.PostAsync("https://www.linkedin.com/oauth/v2/accessToken", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["grant_type"] = "authorization_code",
            ["code"] = code,
            ["redirect_uri"] = o.RedirectUri!,
            ["client_id"] = o.ClientId!,
            ["client_secret"] = o.ClientSecret!
        }), cancellationToken);
        response.EnsureSuccessStatusCode();

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        return new LinkedInToken(
            json.RootElement.GetProperty("access_token").GetString()!,
            json.RootElement.GetProperty("expires_in").GetInt32());
    }

    public async Task<LinkedInMember> GetMemberAsync(string accessToken, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "https://api.linkedin.com/v2/userinfo");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        using var response = await http.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        var root = json.RootElement;
        return new LinkedInMember(
            root.GetProperty("sub").GetString()!,
            root.TryGetProperty("name", out var name) ? name.GetString() ?? "LinkedIn member" : "LinkedIn member");
    }
}
