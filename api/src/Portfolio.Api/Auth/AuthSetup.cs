using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Portfolio.Api.Auth;

public static class AuthSetup
{
    public const string LoginRateLimitPolicy = "login";

    public static IServiceCollection AddAdminAuthentication(this IServiceCollection services)
    {
        services.AddOptions<AuthOptions>()
            .BindConfiguration(AuthOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddSingleton<TokenService>();

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<AuthOptions>>((jwt, auth) =>
            {
                jwt.MapInboundClaims = false;
                jwt.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidIssuer = auth.Value.Issuer,
                    ValidAudience = auth.Value.Audience,
                    IssuerSigningKey = TokenService.CreateKey(auth.Value.JwtSigningKey),
                    ClockSkew = TimeSpan.FromMinutes(1)
                };
            });

        services.AddAuthorization();

        // Brute-force protection: 5 login attempts per minute per client IP.
        services.AddRateLimiter(limiter =>
        {
            limiter.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            limiter.AddPolicy(LoginRateLimitPolicy, context =>
                RateLimitPartition.GetFixedWindowLimiter(
                    context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(1) }));
        });

        return services;
    }

    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/auth/login", Login)
            .RequireRateLimiting(LoginRateLimitPolicy)
            .WithTags("Auth");
        return app;
    }

    public sealed record LoginRequest(string? Email, string? Password);
    public sealed record LoginResponse(string AccessToken, DateTime ExpiresAt);

    private static Results<Ok<LoginResponse>, UnauthorizedHttpResult> Login(
        LoginRequest request, IOptions<AuthOptions> options, TokenService tokens)
    {
        var auth = options.Value;
        var emailMatches = string.Equals(request.Email?.Trim(), auth.AdminEmail, StringComparison.OrdinalIgnoreCase);
        // Always run the hash, even for an unknown e-mail, so response time does not reveal which part was wrong.
        var passwordMatches = AdminPasswordHasher.Verify(request.Password ?? "", auth.AdminPasswordHash);

        if (!(emailMatches & passwordMatches))
        {
            return TypedResults.Unauthorized();
        }

        var (token, expiresAt) = tokens.CreateAdminToken(auth.AdminEmail);
        return TypedResults.Ok(new LoginResponse(token, expiresAt));
    }
}

public sealed class TokenService(IOptions<AuthOptions> options, TimeProvider time)
{
    private readonly JsonWebTokenHandler _handler = new();

    public static SymmetricSecurityKey CreateKey(string secret) => new(Encoding.UTF8.GetBytes(secret));

    public (string Token, DateTime ExpiresAt) CreateAdminToken(string email)
    {
        var auth = options.Value;
        var now = time.GetUtcNow().UtcDateTime;
        var expiresAt = now.AddHours(auth.TokenLifetimeHours);

        var token = _handler.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = auth.Issuer,
            Audience = auth.Audience,
            Subject = new ClaimsIdentity([new Claim(JwtRegisteredClaimNames.Sub, email)]),
            IssuedAt = now,
            NotBefore = now,
            Expires = expiresAt,
            SigningCredentials = new SigningCredentials(CreateKey(auth.JwtSigningKey), SecurityAlgorithms.HmacSha256)
        });

        return (token, expiresAt);
    }
}
