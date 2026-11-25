using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Time.Testing;
using Portfolio.Api.Auth;
using Portfolio.Api.Syndication;

namespace Portfolio.Api.Tests.Infrastructure;

/// <summary>
/// Real HTTP pipeline + real EF Core (SQLite file per test) with fake external platforms and a controllable clock.
/// The background worker is disabled; tests drive the outbox explicitly through <see cref="ProcessJobsAsync"/>.
/// </summary>
public sealed class PortfolioApiFactory : WebApplicationFactory<Program>
{
    public const string AdminEmail = "admin@portfolio.test";
    public const string AdminPassword = "correct-horse-battery-staple";
    public const string PublicUrl = "https://portfolio.test";

    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly string _databasePath = Path.Combine(Path.GetTempPath(), $"portfolio-tests-{Guid.NewGuid():N}.db");

    public FakeChannel DevTo { get; } = new(ChannelNames.DevTo, "DEV Community", supportsUpdate: true, supportsUnpublish: true);
    public FakeChannel Medium { get; } = new(ChannelNames.Medium, "Medium", supportsUpdate: false, supportsUnpublish: false) { IsConfigured = false };
    public FakeSiteRebuildTrigger SiteRebuild { get; } = new();
    public FakeTimeProvider Time { get; } = new(DateTimeOffset.UtcNow);

    /// <summary>Extra per-test service overrides, applied after the defaults below.</summary>
    public Action<IServiceCollection>? ConfigureServices { get; set; }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureAppConfiguration(config => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Database:Provider"] = "Sqlite",
            ["ConnectionStrings:Portfolio"] = $"Data Source={_databasePath}",
            ["Site:PublicUrl"] = PublicUrl,
            ["Site:RebuildDelaySeconds"] = "0",
            ["Auth:AdminEmail"] = AdminEmail,
            ["Auth:AdminPasswordHash"] = AdminPasswordHasher.Hash(AdminPassword),
            ["Auth:JwtSigningKey"] = "integration-tests-signing-key-0123456789-abcdef",
            ["Syndication:WorkerEnabled"] = "false",
            ["Syndication:MaxAttempts"] = "3"
        }));

        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<ISyndicationChannel>();
            services.AddSingleton<ISyndicationChannel>(DevTo);
            services.AddSingleton<ISyndicationChannel>(Medium);
            services.RemoveAll<ISiteRebuildTrigger>();
            services.AddSingleton<ISiteRebuildTrigger>(SiteRebuild);
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(Time);
            ConfigureServices?.Invoke(services);
        });
    }

    public async Task<HttpClient> CreateAdminClientAsync()
    {
        var client = CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/login", new { email = AdminEmail, password = AdminPassword });
        response.EnsureSuccessStatusCode();
        var login = await response.Content.ReadFromJsonAsync<AuthSetup.LoginResponse>(Json);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login!.AccessToken);
        return client;
    }

    public async Task<int> ProcessJobsAsync()
    {
        await using var scope = Services.CreateAsyncScope();
        var processor = scope.ServiceProvider.GetRequiredService<PublishingJobProcessor>();
        return await processor.ProcessDueJobsAsync(CancellationToken.None);
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        SqliteConnection.ClearAllPools();
        File.Delete(_databasePath);
    }
}

public sealed class FakeChannel(string name, string displayName, bool supportsUpdate, bool supportsUnpublish) : ISyndicationChannel
{
    private int _nextId = 1000;

    public string Name => name;
    public string DisplayName => displayName;
    public bool IsConfigured { get; set; } = true;
    public ChannelCapabilities Capabilities { get; } = new(supportsUpdate, supportsUnpublish);
    public string? ManualImportUrl => name == ChannelNames.Medium ? "https://medium.com/p/import" : null;

    public List<string> Calls { get; } = [];
    public SyndicationContent? LastContent { get; private set; }
    public Queue<Exception> FailNextCallsWith { get; } = new();

    public Task<SyndicatedPost> CreateAsync(SyndicationContent content, CancellationToken cancellationToken)
    {
        ThrowIfFailureScheduled();
        LastContent = content;
        var id = (++_nextId).ToString();
        Calls.Add($"create:{id}");
        return Task.FromResult(new SyndicatedPost(id, $"https://{name}.test/posts/{id}"));
    }

    public Task<SyndicatedPost> UpdateAsync(string externalId, SyndicationContent content, CancellationToken cancellationToken)
    {
        ThrowIfFailureScheduled();
        LastContent = content;
        Calls.Add($"update:{externalId}");
        return Task.FromResult(new SyndicatedPost(externalId, $"https://{name}.test/posts/{externalId}"));
    }

    public Task UnpublishAsync(string externalId, CancellationToken cancellationToken)
    {
        ThrowIfFailureScheduled();
        Calls.Add($"unpublish:{externalId}");
        return Task.CompletedTask;
    }

    private void ThrowIfFailureScheduled()
    {
        if (FailNextCallsWith.TryDequeue(out var error))
        {
            throw error;
        }
    }
}

public sealed class FakeSiteRebuildTrigger : ISiteRebuildTrigger
{
    public int Count { get; private set; }
    public bool IsConfigured => true;

    public Task TriggerAsync(CancellationToken cancellationToken)
    {
        Count++;
        return Task.CompletedTask;
    }
}
