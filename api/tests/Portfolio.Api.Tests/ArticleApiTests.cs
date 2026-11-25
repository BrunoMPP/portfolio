using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Portfolio.Api.Articles;
using Portfolio.Api.Domain;
using Portfolio.Api.Syndication;
using Portfolio.Api.Tests.Infrastructure;

namespace Portfolio.Api.Tests;

public class ArticleApiTests
{
    private static object NewArticle(
        string title = "Entendendo o Outbox Pattern em C#",
        ContentStatus status = ContentStatus.Published,
        string content = "## Por que outbox?\n\nPorque a rede falha.",
        string[]? channels = null) => new
    {
        title,
        summary = "Como garantir que eventos não se percam entre o banco e APIs externas.",
        contentMarkdown = content,
        tags = new[] { "dotnet", "architecture" },
        status,
        channels = channels ?? [ChannelNames.DevTo, ChannelNames.Medium]
    };

    private static async Task<AdminArticleDto> CreateAsync(HttpClient admin, object request)
    {
        var response = await admin.PostAsJsonAsync("/api/admin/articles", request, PortfolioApiFactory.Json);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<AdminArticleDto>(PortfolioApiFactory.Json))!;
    }

    private static async Task<AdminArticleDto> UpdateAsync(HttpClient admin, Guid id, object request)
    {
        var response = await admin.PutAsJsonAsync($"/api/admin/articles/{id}", request, PortfolioApiFactory.Json);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<AdminArticleDto>(PortfolioApiFactory.Json))!;
    }

    private static async Task<AdminArticleDto> GetAsync(HttpClient admin, Guid id) =>
        (await admin.GetFromJsonAsync<AdminArticleDto>($"/api/admin/articles/{id}", PortfolioApiFactory.Json))!;

    private static SyndicationDto Syndication(AdminArticleDto article, string channel) =>
        Assert.Single(article.Syndications, s => s.Channel == channel);

    [Fact]
    public async Task Login_with_wrong_password_is_rejected()
    {
        await using var api = new PortfolioApiFactory();
        var response = await api.CreateClient().PostAsJsonAsync("/api/auth/login",
            new { email = PortfolioApiFactory.AdminEmail, password = "wrong" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("GET", "/api/admin/articles")]
    [InlineData("POST", "/api/admin/articles")]
    [InlineData("GET", "/api/admin/channels")]
    public async Task Admin_endpoints_require_a_token(string method, string url)
    {
        await using var api = new PortfolioApiFactory();
        var response = await api.CreateClient().SendAsync(new HttpRequestMessage(new HttpMethod(method), url));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Publishing_cross_posts_to_devto_and_guides_manual_medium_import()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();

        var created = await CreateAsync(admin, NewArticle());

        Assert.Equal("entendendo-o-outbox-pattern-em-csharp", created.Slug);
        Assert.Equal($"{PortfolioApiFactory.PublicUrl}/blog/{created.Slug}", created.CanonicalUrl);
        Assert.Equal(SyndicationStatus.Pending, Syndication(created, ChannelNames.DevTo).Status);
        var medium = Syndication(created, ChannelNames.Medium);
        Assert.Equal(SyndicationStatus.ManualActionRequired, medium.Status);
        Assert.Contains("medium.com/p/import", medium.Message);

        var publicArticle = await api.CreateClient().GetFromJsonAsync<ArticleDto>($"/api/articles/{created.Slug}", PortfolioApiFactory.Json);
        Assert.Equal(created.Title, publicArticle!.Title);

        await api.ProcessJobsAsync();

        Assert.Equal(["create:1001"], api.DevTo.Calls);
        Assert.Equal(created.CanonicalUrl, api.DevTo.LastContent!.CanonicalUrl);
        Assert.Contains($"Originally published at [{created.CanonicalUrl}]", api.DevTo.LastContent.Markdown);
        Assert.Equal(1, api.SiteRebuild.Count);

        var devTo = Syndication(await GetAsync(admin, created.Id), ChannelNames.DevTo);
        Assert.Equal(SyndicationStatus.Synced, devTo.Status);
        Assert.Equal("https://devto.test/posts/1001", devTo.ExternalUrl);
    }

    [Fact]
    public async Task Drafts_are_private_and_cross_posted_only_when_published()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();

        var draft = await CreateAsync(admin, NewArticle(status: ContentStatus.Draft, channels: [ChannelNames.DevTo]));

        Assert.Equal(HttpStatusCode.NotFound, (await api.CreateClient().GetAsync($"/api/articles/{draft.Slug}")).StatusCode);
        Assert.Equal(SyndicationStatus.WaitingForPublish, Syndication(draft, ChannelNames.DevTo).Status);
        await api.ProcessJobsAsync();
        Assert.Empty(api.DevTo.Calls);
        Assert.Equal(0, api.SiteRebuild.Count);

        await UpdateAsync(admin, draft.Id, NewArticle(status: ContentStatus.Published, channels: [ChannelNames.DevTo]));
        await api.ProcessJobsAsync();

        Assert.Equal(["create:1001"], api.DevTo.Calls);
        Assert.Equal(1, api.SiteRebuild.Count);
    }

    [Fact]
    public async Task Editing_updates_the_copy_and_unpublishing_reverts_it_to_draft()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();
        var article = await CreateAsync(admin, NewArticle(channels: [ChannelNames.DevTo]));
        await api.ProcessJobsAsync();

        await UpdateAsync(admin, article.Id, NewArticle(content: "Conteúdo revisado.", channels: [ChannelNames.DevTo]));
        await api.ProcessJobsAsync();
        Assert.Equal(["create:1001", "update:1001"], api.DevTo.Calls);

        await UpdateAsync(admin, article.Id, NewArticle(status: ContentStatus.Draft, content: "Conteúdo revisado.", channels: [ChannelNames.DevTo]));
        await api.ProcessJobsAsync();

        Assert.Equal(["create:1001", "update:1001", "unpublish:1001"], api.DevTo.Calls);
        Assert.Equal(SyndicationStatus.Unpublished, Syndication(await GetAsync(admin, article.Id), ChannelNames.DevTo).Status);
    }

    [Fact]
    public async Task Saving_without_changes_does_not_hit_external_apis_again()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();
        var article = await CreateAsync(admin, NewArticle(channels: [ChannelNames.DevTo]));
        await api.ProcessJobsAsync();

        await UpdateAsync(admin, article.Id, NewArticle(channels: [ChannelNames.DevTo]));
        await api.ProcessJobsAsync();

        Assert.Equal(["create:1001"], api.DevTo.Calls);
    }

    [Fact]
    public async Task Deleting_unpublishes_the_copy_and_removes_the_public_page()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();
        var article = await CreateAsync(admin, NewArticle(channels: [ChannelNames.DevTo]));
        await api.ProcessJobsAsync();

        var response = await admin.DeleteAsync($"/api/admin/articles/{article.Id}");
        await api.ProcessJobsAsync();

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(["create:1001", "unpublish:1001"], api.DevTo.Calls);
        Assert.Equal(HttpStatusCode.NotFound, (await api.CreateClient().GetAsync($"/api/articles/{article.Slug}")).StatusCode);
    }

    [Fact]
    public async Task Transient_failures_are_retried_with_backoff()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();
        api.DevTo.FailNextCallsWith.Enqueue(new SyndicationException("dev.to returned 503", isTransient: true));

        var article = await CreateAsync(admin, NewArticle(channels: [ChannelNames.DevTo]));
        await api.ProcessJobsAsync();

        var pending = Syndication(await GetAsync(admin, article.Id), ChannelNames.DevTo);
        Assert.Equal(SyndicationStatus.Pending, pending.Status);
        Assert.Contains("Attempt 1 failed", pending.Message);

        await api.ProcessJobsAsync(); // Not due yet: backoff is 30s.
        Assert.Empty(api.DevTo.Calls);

        api.Time.Advance(TimeSpan.FromSeconds(31));
        await api.ProcessJobsAsync();

        Assert.Equal(["create:1001"], api.DevTo.Calls);
        Assert.Equal(SyndicationStatus.Synced, Syndication(await GetAsync(admin, article.Id), ChannelNames.DevTo).Status);
    }

    [Fact]
    public async Task Permanent_failures_stop_retrying_until_the_author_asks_again()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();
        api.DevTo.FailNextCallsWith.Enqueue(new SyndicationException("dev.to returned 401 Unauthorized", isTransient: false));

        var article = await CreateAsync(admin, NewArticle(channels: [ChannelNames.DevTo]));
        await api.ProcessJobsAsync();
        Assert.Equal(SyndicationStatus.Failed, Syndication(await GetAsync(admin, article.Id), ChannelNames.DevTo).Status);

        var retry = await admin.PostAsync($"/api/admin/articles/{article.Id}/syndications/devto/retry", null);
        Assert.Equal(HttpStatusCode.OK, retry.StatusCode);
        await api.ProcessJobsAsync();

        Assert.Equal(["create:1001"], api.DevTo.Calls);
        Assert.Equal(SyndicationStatus.Synced, Syndication(await GetAsync(admin, article.Id), ChannelNames.DevTo).Status);
    }

    [Fact]
    public async Task Several_edits_in_a_row_trigger_a_single_site_rebuild()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();

        await CreateAsync(admin, NewArticle(title: "Primeiro", channels: []));
        await CreateAsync(admin, NewArticle(title: "Segundo", channels: []));
        await api.ProcessJobsAsync();

        Assert.Equal(1, api.SiteRebuild.Count);
    }

    [Fact]
    public async Task Timestamps_are_returned_as_utc()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();
        var created = await CreateAsync(admin, NewArticle(channels: []));

        using var json = System.Text.Json.JsonDocument.Parse(await admin.GetStringAsync($"/api/admin/articles/{created.Id}"));

        Assert.EndsWith("Z", json.RootElement.GetProperty("updatedAt").GetString());
        Assert.EndsWith("Z", json.RootElement.GetProperty("publishedAt").GetString());
    }

    [Fact]
    public async Task Duplicate_titles_get_unique_slugs()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();

        var first = await CreateAsync(admin, NewArticle(title: "Clean Architecture", channels: []));
        var second = await CreateAsync(admin, NewArticle(title: "Clean Architecture", channels: []));

        Assert.Equal("clean-architecture", first.Slug);
        Assert.Equal("clean-architecture-2", second.Slug);
    }

    [Fact]
    public async Task Invalid_articles_return_validation_problems()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();

        var response = await admin.PostAsJsonAsync("/api/admin/articles", new
        {
            title = "",
            summary = "ok",
            contentMarkdown = "ok",
            status = "Published",
            channels = new[] { "myspace" }
        }, PortfolioApiFactory.Json);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>(PortfolioApiFactory.Json);
        Assert.Contains("title", problem!.Errors.Keys);
        Assert.Contains("channels", problem.Errors.Keys);
    }

    [Fact]
    public async Task Public_listing_shows_only_published_articles_filtered_by_tag()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();
        await CreateAsync(admin, NewArticle(title: "Publicado", channels: []));
        await CreateAsync(admin, NewArticle(title: "Rascunho", status: ContentStatus.Draft, channels: []));

        var all = await api.CreateClient().GetFromJsonAsync<PagedResult<ArticleSummaryDto>>("/api/articles", PortfolioApiFactory.Json);
        var byTag = await api.CreateClient().GetFromJsonAsync<PagedResult<ArticleSummaryDto>>("/api/articles?tag=dotnet", PortfolioApiFactory.Json);
        var otherTag = await api.CreateClient().GetFromJsonAsync<PagedResult<ArticleSummaryDto>>("/api/articles?tag=python", PortfolioApiFactory.Json);

        Assert.Equal("Publicado", Assert.Single(all!.Items).Title);
        Assert.Single(byTag!.Items);
        Assert.Empty(otherTag!.Items);
    }
}
