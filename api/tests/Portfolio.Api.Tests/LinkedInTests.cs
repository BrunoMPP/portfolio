using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Portfolio.Api.Syndication;
using Portfolio.Api.Syndication.LinkedIn;
using Portfolio.Api.Tests.Infrastructure;

namespace Portfolio.Api.Tests;

public class LittleTextTests
{
    [Fact]
    public void Escapes_reserved_characters_but_keeps_hashtags()
    {
        var escaped = LittleText.Escape("Outbox (pattern) in C# @ scale_v2 #dotnet #csharp");

        Assert.Equal(@"Outbox \(pattern\) in C\# \@ scale\_v2 #dotnet #csharp", escaped);
    }

    [Theory]
    [InlineData(new[] { "dotnet", "C#", "ASP.NET Core", "dotnet" }, "#dotnet #csharp #AspNetCore")]
    [InlineData(new[] { "event-driven", "sql server" }, "#EventDriven #SqlServer")]
    [InlineData(new string[0], "")]
    public void Builds_hashtags_from_tags(string[] tags, string expected) =>
        Assert.Equal(expected, LittleText.Hashtags(tags));

    [Fact]
    public void Default_post_has_summary_link_and_hashtags()
    {
        var content = new SyndicationContent("Title", "Short summary.", "md", ["dotnet"], null, "https://site.dev/blog/x");

        Assert.Equal("Short summary.\n\nhttps://site.dev/blog/x\n\n#dotnet", LittleText.DefaultPost(content));
    }
}

public class LinkedInEndpointTests
{
    [Fact]
    public async Task Status_reports_not_configured_and_not_connected_by_default()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();

        var status = await admin.GetFromJsonAsync<LinkedInStatusDto>("/api/admin/linkedin/status", PortfolioApiFactory.Json);

        Assert.False(status!.AppConfigured);
        Assert.False(status.Connected);
    }

    [Fact]
    public async Task Connect_returns_an_authorization_url_with_signed_state_when_configured()
    {
        await using var api = new PortfolioApiFactory().WithWebHostBuilder(builder =>
            builder.ConfigureAppConfiguration(config => config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["LinkedIn:ClientId"] = "client-123",
                ["LinkedIn:ClientSecret"] = "secret",
                ["LinkedIn:RedirectUri"] = "https://api.test/api/linkedin/callback"
            })));
        var admin = await LoginAsync(api);

        var response = await admin.PostAsync("/api/admin/linkedin/connect", null);
        var body = await response.Content.ReadFromJsonAsync<LinkedInConnectDto>(PortfolioApiFactory.Json);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.StartsWith("https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=client-123", body!.AuthorizationUrl);
        Assert.Contains("state=", body.AuthorizationUrl);
        Assert.Contains("w_member_social", body.AuthorizationUrl);
    }

    [Fact]
    public async Task Callback_with_a_forged_state_is_rejected()
    {
        await using var api = new PortfolioApiFactory();
        var client = api.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync("/api/linkedin/callback?code=abc&state=forged");

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.EndsWith("/admin/settings?linkedin=error&reason=invalid_state", response.Headers.Location!.ToString());
    }

    private static async Task<HttpClient> LoginAsync(WebApplicationFactory<Program> api)
    {
        var client = api.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login",
            new { email = PortfolioApiFactory.AdminEmail, password = PortfolioApiFactory.AdminPassword });
        var token = (await login.Content.ReadFromJsonAsync<Portfolio.Api.Auth.AuthSetup.LoginResponse>(PortfolioApiFactory.Json))!.AccessToken;
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
        return client;
    }
}
