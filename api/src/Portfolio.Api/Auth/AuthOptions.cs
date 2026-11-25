using System.ComponentModel.DataAnnotations;

namespace Portfolio.Api.Auth;

public sealed class AuthOptions
{
    public const string SectionName = "Auth";

    [Required, EmailAddress]
    public string AdminEmail { get; set; } = "";

    [Required]
    public string AdminPasswordHash { get; set; } = "";

    [Required, MinLength(32)]
    public string JwtSigningKey { get; set; } = "";

    public string Issuer { get; set; } = "portfolio-api";
    public string Audience { get; set; } = "portfolio-admin";

    [Range(1, 72)]
    public int TokenLifetimeHours { get; set; } = 8;
}
