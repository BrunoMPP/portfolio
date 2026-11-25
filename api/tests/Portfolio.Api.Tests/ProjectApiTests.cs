using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Portfolio.Api.Domain;
using Portfolio.Api.Projects;
using Portfolio.Api.Tests.Infrastructure;

namespace Portfolio.Api.Tests;

public class ProjectApiTests
{
    private static object NewProject(
        string title = "Payments Ledger API",
        ContentStatus status = ContentStatus.Published,
        bool featured = false,
        int sortOrder = 0,
        string? slug = null) => new
    {
        title,
        slug,
        summary = "Double-entry ledger with idempotent transfers and an outbox.",
        contentMarkdown = "## Problem\n\nMoney must never be created or lost.",
        techStack = new[] { ".NET 10", "SQL Server", "RabbitMQ" },
        highlights = new[] { "Idempotency keys on every write", "Outbox + RabbitMQ" },
        role = "Solo project",
        repoUrl = "https://github.com/example/ledger",
        liveUrl = (string?)null,
        coverImageUrl = (string?)null,
        featured,
        sortOrder,
        status
    };

    private static async Task<AdminProjectDto> CreateAsync(HttpClient admin, object request)
    {
        var response = await admin.PostAsJsonAsync("/api/admin/projects", request, PortfolioApiFactory.Json);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<AdminProjectDto>(PortfolioApiFactory.Json))!;
    }

    [Fact]
    public async Task Admin_project_endpoints_require_a_token()
    {
        await using var api = new PortfolioApiFactory();

        var response = await api.CreateClient().GetAsync("/api/admin/projects");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Published_projects_get_a_public_case_study_page_and_trigger_a_rebuild()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();

        var created = await CreateAsync(admin, NewProject());
        await api.ProcessJobsAsync();

        Assert.Equal("payments-ledger-api", created.Slug);
        Assert.Equal($"{PortfolioApiFactory.PublicUrl}/projects/payments-ledger-api", created.CanonicalUrl);
        var page = await api.CreateClient().GetFromJsonAsync<ProjectDto>("/api/projects/payments-ledger-api", PortfolioApiFactory.Json);
        Assert.Equal(["Idempotency keys on every write", "Outbox + RabbitMQ"], page!.Highlights);
        Assert.Equal(1, api.SiteRebuild.Count);
    }

    [Fact]
    public async Task Drafts_are_hidden_from_the_public_api()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();

        var draft = await CreateAsync(admin, NewProject(status: ContentStatus.Draft));
        await api.ProcessJobsAsync();

        Assert.Equal(HttpStatusCode.NotFound, (await api.CreateClient().GetAsync($"/api/projects/{draft.Slug}")).StatusCode);
        Assert.Empty((await api.CreateClient().GetFromJsonAsync<List<ProjectSummaryDto>>("/api/projects", PortfolioApiFactory.Json))!);
        Assert.Equal(0, api.SiteRebuild.Count);
    }

    [Fact]
    public async Task Featured_projects_come_first_then_manual_order()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();
        await CreateAsync(admin, NewProject(title: "Third", sortOrder: 2));
        await CreateAsync(admin, NewProject(title: "Second", sortOrder: 1));
        await CreateAsync(admin, NewProject(title: "First", featured: true, sortOrder: 9));

        var list = await api.CreateClient().GetFromJsonAsync<List<ProjectSummaryDto>>("/api/projects", PortfolioApiFactory.Json);

        Assert.Equal(["First", "Second", "Third"], list!.Select(p => p.Title));
    }

    [Fact]
    public async Task Updating_and_deleting_a_project()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();
        var project = await CreateAsync(admin, NewProject());

        var update = await admin.PutAsJsonAsync($"/api/admin/projects/{project.Id}", NewProject(title: "Payments Ledger API v2"), PortfolioApiFactory.Json);
        var updated = await update.Content.ReadFromJsonAsync<AdminProjectDto>(PortfolioApiFactory.Json);
        var delete = await admin.DeleteAsync($"/api/admin/projects/{project.Id}");

        Assert.Equal("Payments Ledger API v2", updated!.Title);
        Assert.Equal(project.Slug, updated.Slug); // URLs stay stable when the title changes
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await api.CreateClient().GetAsync($"/api/projects/{project.Slug}")).StatusCode);
    }

    [Fact]
    public async Task Explicit_slug_conflicts_and_invalid_urls_are_rejected()
    {
        await using var api = new PortfolioApiFactory();
        var admin = await api.CreateAdminClientAsync();
        await CreateAsync(admin, NewProject(slug: "ledger"));

        var conflict = await admin.PostAsJsonAsync("/api/admin/projects", NewProject(slug: "ledger"), PortfolioApiFactory.Json);
        var invalid = await admin.PostAsJsonAsync("/api/admin/projects", new { title = "", summary = "s", contentMarkdown = "c", repoUrl = "ftp://x", status = "Draft" }, PortfolioApiFactory.Json);

        Assert.Equal(HttpStatusCode.BadRequest, conflict.StatusCode);
        Assert.Contains("slug", (await conflict.Content.ReadFromJsonAsync<ValidationProblemDetails>(PortfolioApiFactory.Json))!.Errors.Keys);
        var errors = (await invalid.Content.ReadFromJsonAsync<ValidationProblemDetails>(PortfolioApiFactory.Json))!.Errors;
        Assert.Contains("title", errors.Keys);
        Assert.Contains("repoUrl", errors.Keys);
    }
}
