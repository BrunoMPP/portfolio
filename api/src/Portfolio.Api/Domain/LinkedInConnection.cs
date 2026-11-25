namespace Portfolio.Api.Domain;

/// <summary>The author's LinkedIn authorization. Single row; the access token is encrypted with ASP.NET Data Protection.</summary>
public sealed class LinkedInConnection
{
    public const int SingletonId = 1;

    public int Id { get; init; } = SingletonId;

    /// <summary>urn:li:person:{sub} — the author of posts.</summary>
    public required string MemberUrn { get; set; }

    public required string MemberName { get; set; }
    public required string ProtectedAccessToken { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime ConnectedAt { get; set; }
}
