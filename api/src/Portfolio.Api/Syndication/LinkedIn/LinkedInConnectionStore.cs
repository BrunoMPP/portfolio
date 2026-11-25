using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Portfolio.Api.Domain;
using Portfolio.Api.Infrastructure;

namespace Portfolio.Api.Syndication.LinkedIn;

public sealed class LinkedInOptions
{
    public const string SectionName = "LinkedIn";

    /// <summary>From the LinkedIn developer app (products: "Sign In with LinkedIn using OpenID Connect" and "Share on LinkedIn").</summary>
    public string? ClientId { get; set; }
    public string? ClientSecret { get; set; }

    /// <summary>Must match the redirect URL registered in the app, e.g. https://api.yourname.dev/api/linkedin/callback.</summary>
    public string? RedirectUri { get; set; }

    /// <summary>Linkedin-Version header (YYYYMM). LinkedIn sunsets versions after about a year.</summary>
    [RegularExpression(@"^\d{6}$")]
    public string ApiVersion { get; set; } = "202610";

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(ClientId) && !string.IsNullOrWhiteSpace(ClientSecret) && !string.IsNullOrWhiteSpace(RedirectUri);
}

public sealed record ActiveLinkedInConnection(string MemberUrn, string MemberName, string AccessToken, DateTime ExpiresAt);

/// <summary>Reads and writes the encrypted LinkedIn token. Cached per request scope.</summary>
public sealed class LinkedInConnectionStore(PortfolioDbContext db, IDataProtectionProvider dataProtection, TimeProvider time)
{
    private readonly IDataProtector _protector = dataProtection.CreateProtector("LinkedIn.AccessToken");
    private ActiveLinkedInConnection? _cached;
    private bool _loaded;

    /// <summary>Synchronous on purpose: channel capability checks are synchronous. One small query per request at most.</summary>
    public ActiveLinkedInConnection? GetActive()
    {
        if (!_loaded)
        {
            _cached = ToActive(db.LinkedInConnections.AsNoTracking().FirstOrDefault());
            _loaded = true;
        }
        return _cached is not null && _cached.ExpiresAt > time.GetUtcNow().UtcDateTime ? _cached : null;
    }

    public async Task<LinkedInConnection?> GetRawAsync(CancellationToken cancellationToken) =>
        await db.LinkedInConnections.AsNoTracking().FirstOrDefaultAsync(cancellationToken);

    public async Task SaveAsync(string memberUrn, string memberName, string accessToken, TimeSpan lifetime, CancellationToken cancellationToken)
    {
        var now = time.GetUtcNow().UtcDateTime;
        var connection = await db.LinkedInConnections.FirstOrDefaultAsync(cancellationToken);
        if (connection is null)
        {
            connection = new LinkedInConnection { MemberUrn = memberUrn, MemberName = memberName, ProtectedAccessToken = "" };
            db.LinkedInConnections.Add(connection);
        }

        connection.MemberUrn = memberUrn;
        connection.MemberName = memberName;
        connection.ProtectedAccessToken = _protector.Protect(accessToken);
        connection.ExpiresAt = now + lifetime;
        connection.ConnectedAt = now;
        await db.SaveChangesAsync(cancellationToken);
        _loaded = false;
    }

    public async Task DeleteAsync(CancellationToken cancellationToken)
    {
        await db.LinkedInConnections.ExecuteDeleteAsync(cancellationToken);
        _loaded = false;
    }

    private ActiveLinkedInConnection? ToActive(LinkedInConnection? connection)
    {
        if (connection is null)
        {
            return null;
        }

        try
        {
            return new ActiveLinkedInConnection(connection.MemberUrn, connection.MemberName,
                _protector.Unprotect(connection.ProtectedAccessToken), connection.ExpiresAt);
        }
        catch (System.Security.Cryptography.CryptographicException)
        {
            return null; // Keys rotated or lost: the author must reconnect.
        }
    }
}
