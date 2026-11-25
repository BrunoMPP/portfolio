using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Portfolio.Api.Jobs;
using Portfolio.Api.Tests.Infrastructure;

namespace Portfolio.Api.Tests;

public class JobMatcherTests
{
    private static readonly DateTime Now = new(2026, 11, 11, 12, 0, 0, DateTimeKind.Utc);

    private static JobCandidate Job(string title, string location = "Worldwide", string description = "", DateTime? posted = null) =>
        new("test", "1", title, "Acme", location, "https://acme.test/1", description, [], null, posted ?? Now.AddDays(-2));

    [Fact]
    public void Senior_dotnet_role_open_to_latam_scores_high()
    {
        var match = JobMatcher.Score(Job("Senior .NET Engineer", "LATAM", "C#, SQL Server, Azure and RabbitMQ"), new JobSearchSettings(), Now);

        Assert.True(match.Score >= 70, $"score was {match.Score}");
        Assert.Contains(".net", match.Matched);
        Assert.Contains("sql server", match.Matched);
        Assert.Contains(match.Reasons, r => r.StartsWith("Open to"));
    }

    [Fact]
    public void Jobs_without_any_main_technology_score_zero()
    {
        var match = JobMatcher.Score(Job("Senior Ruby Engineer", description: "Rails and Postgres"), new JobSearchSettings(), Now);

        Assert.Equal(0, match.Score);
    }

    [Fact]
    public void Junior_titles_and_us_only_roles_are_penalized()
    {
        var settings = new JobSearchSettings();
        var senior = JobMatcher.Score(Job("Senior C# Developer", "Worldwide"), settings, Now);
        var junior = JobMatcher.Score(Job("Junior C# Developer", "Worldwide"), settings, Now);
        var usOnly = JobMatcher.Score(Job("Senior C# Developer", "United States"), settings, Now);

        Assert.True(junior.Score < senior.Score - 30);
        Assert.True(usOnly.Score < senior.Score);
        Assert.Contains(usOnly.Reasons, r => r.Contains("US"));
    }

    [Theory]
    [InlineData("ASP.NET Core developer", true)]
    [InlineData("Backend engineer (.NET 8)", true)]
    [InlineData("Network engineer", false)] // "net" alone is not ".NET"
    [InlineData("C# / Unity developer", true)]
    public void Keyword_boundaries_work_for_dotnet_and_csharp(string title, bool expected)
    {
        var match = JobMatcher.Score(Job(title), new JobSearchSettings(), Now);

        Assert.Equal(expected, match.Score > 0);
    }

    [Fact]
    public void Description_only_mentions_and_non_engineering_titles_stay_below_the_default_threshold()
    {
        var settings = new JobSearchSettings();
        var react = JobMatcher.Score(Job("Senior React Developer", "Worldwide", "Nice to have: .NET"), settings, Now);
        var designer = JobMatcher.Score(Job("Senior UX Designer", "Worldwide", "Work with our C# team"), settings, Now);

        Assert.True(react.Score < settings.MinScore, $"react scored {react.Score}");
        Assert.True(designer.Score < settings.MinScore, $"designer scored {designer.Score}");
    }

    [Fact]
    public void Country_restricted_roles_lose_points_but_plain_remote_does_not()
    {
        var settings = new JobSearchSettings();
        var remote = JobMatcher.Score(Job("Senior .NET Engineer", "Remote"), settings, Now);
        var germany = JobMatcher.Score(Job("Senior .NET Engineer", "Germany"), settings, Now);

        Assert.Equal(15, remote.Score - germany.Score);
        Assert.Contains(germany.Reasons, r => r.Contains("Germany"));
    }

    [Fact]
    public void Accents_do_not_break_location_matching()
    {
        var match = JobMatcher.Score(Job("Desenvolvedor .NET Sênior", "São Paulo, Brasil"), new JobSearchSettings(), Now);

        Assert.Contains(match.Reasons, r => r.Contains("sao paulo"));
    }
}

public class JobFeedParserTests
{
    private static JsonElement Json(string json) => JsonDocument.Parse(json).RootElement.Clone();

    [Fact]
    public void Parses_remoteok_and_skips_the_legal_notice()
    {
        var jobs = JobFeedParsers.RemoteOk(Json("""
            [{ "legal": "Please link back" },
             { "id": "123", "position": "Senior .NET Dev", "company": "Acme", "location": "", "url": "https://remoteok.com/123",
               "description": "<p>Build <b>APIs</b></p>", "tags": ["c#"], "salary_min": 90000, "salary_max": 120000, "date": "2026-11-10T00:00:00+00:00" }]
            """));

        var job = Assert.Single(jobs);
        Assert.Equal("Remote", job.Location);
        Assert.Equal("Build APIs", job.Description);
        Assert.Equal("90k–120k USD", job.Salary);
    }

    [Fact]
    public void Parses_greenhouse_with_escaped_html()
    {
        var jobs = JobFeedParsers.Greenhouse(Json("""
            { "jobs": [{ "id": 42, "title": "Software Engineer", "company_name": "Stone", "location": { "name": "São Paulo" },
                         "absolute_url": "https://boards.greenhouse.io/stone/jobs/42", "content": "&lt;p&gt;C# &amp;amp; .NET&lt;/p&gt;",
                         "first_published": "2026-11-01T10:00:00-03:00" }] }
            """), "stone");

        var job = Assert.Single(jobs);
        Assert.Equal("greenhouse:stone", job.Source);
        Assert.Equal("42", job.ExternalId);
        Assert.Equal("C# & .NET", job.Description);
        Assert.Equal(new DateTime(2026, 11, 1, 13, 0, 0, DateTimeKind.Utc), job.PostedAt);
    }

    [Fact]
    public void Parses_himalayas_unix_dates_and_location_restrictions()
    {
        var jobs = JobFeedParsers.Himalayas(Json("""
            { "jobs": [{ "guid": "g1", "title": "Senior Angular Developer", "companyName": "Beta", "locationRestrictions": ["Brazil", "Argentina"],
                         "applicationLink": "https://himalayas.app/jobs/g1", "description": "Angular", "pubDate": 1794384000, "minSalary": 60000, "currency": "USD" }] }
            """));

        var job = Assert.Single(jobs);
        Assert.Equal("Brazil, Argentina", job.Location);
        Assert.Equal("from 60k USD", job.Salary);
        Assert.NotNull(job.PostedAt);
    }
}

public class JobFinderApiTests
{
    private sealed class FakeFeeds : IJobFeedClient
    {
        public Dictionary<string, Func<IReadOnlyList<JobCandidate>>> Feeds { get; } = new();

        public Task<IReadOnlyList<JobCandidate>> FetchAsync(string feed, CancellationToken cancellationToken) =>
            Feeds.TryGetValue(feed, out var fetch) ? Task.FromResult(fetch()) : throw new HttpRequestException($"404 from {feed}");
    }

    private static JobCandidate Candidate(string source, string id, string title, string location = "Worldwide",
        string description = "SQL Server and microservices") =>
        new(source, id, title, "Acme", location, $"https://jobs.test/{id}", description, [], null, DateTime.UtcNow.AddDays(-1));

    private static (PortfolioApiFactory Api, FakeFeeds Feeds) Create()
    {
        var feeds = new FakeFeeds();
        var api = new PortfolioApiFactory();
        api.ConfigureServices = services =>
        {
            services.RemoveAll<IJobFeedClient>();
            services.AddSingleton<IJobFeedClient>(feeds);
        };
        return (api, feeds);
    }

    [Fact]
    public async Task Refresh_keeps_good_matches_reports_failing_feeds_and_preserves_status()
    {
        var (api, feeds) = Create();
        await using var _ = api;
        var admin = await api.CreateAdminClientAsync();
        feeds.Feeds["remoteok"] = () => [Candidate("remoteok", "1", "Senior .NET Engineer"), Candidate("remoteok", "2", "Senior Go Engineer")];
        feeds.Feeds["remotive"] = () => [Candidate("remotive", "9", "Junior C# Developer", "United States")];

        var first = await (await admin.PostAsync("/api/admin/jobs/refresh", null)).Content.ReadFromJsonAsync<RefreshSummary>(PortfolioApiFactory.Json);

        Assert.Equal(1, first!.New); // Go has no .NET keywords; junior + US-only falls under the minimum score
        Assert.Contains(first.Feeds, f => f.Feed == "himalayas" && f.Error != null);
        Assert.Contains(first.Feeds, f => f.Feed == "greenhouse:stone" && f.Error != null);

        var job = Assert.Single((await admin.GetFromJsonAsync<List<JobDto>>("/api/admin/jobs", PortfolioApiFactory.Json))!);
        var patch = await admin.PatchAsJsonAsync($"/api/admin/jobs/{job.Id}", new { status = "Applied", notes = "Sent CV" }, PortfolioApiFactory.Json);
        Assert.Equal(HttpStatusCode.OK, patch.StatusCode);

        var second = await (await admin.PostAsync("/api/admin/jobs/refresh", null)).Content.ReadFromJsonAsync<RefreshSummary>(PortfolioApiFactory.Json);
        var again = Assert.Single((await admin.GetFromJsonAsync<List<JobDto>>("/api/admin/jobs", PortfolioApiFactory.Json))!);

        Assert.Equal(0, second!.New);
        Assert.Equal(1, second.Updated);
        Assert.Equal(JobStatus.Applied, again.Status);
        Assert.Equal("Sent CV", again.Notes);
    }

    [Fact]
    public async Task Settings_can_be_changed()
    {
        var (api, _) = Create();
        await using var __ = api;
        var admin = await api.CreateAdminClientAsync();
        var settings = (await admin.GetFromJsonAsync<JobSettingsDto>("/api/admin/jobs/settings", PortfolioApiFactory.Json))!;

        var updated = await admin.PutAsJsonAsync("/api/admin/jobs/settings", settings with { MinScore = 70, Companies = ["lever:acme"] }, PortfolioApiFactory.Json);
        var saved = await updated.Content.ReadFromJsonAsync<JobSettingsDto>(PortfolioApiFactory.Json);

        Assert.Equal(70, saved!.MinScore);
        Assert.Equal(["lever:acme"], saved.Companies);
    }

    [Fact]
    public async Task Job_endpoints_require_a_token()
    {
        var (api, _) = Create();
        await using var __ = api;

        Assert.Equal(HttpStatusCode.Unauthorized, (await api.CreateClient().GetAsync("/api/admin/jobs")).StatusCode);
    }
}
