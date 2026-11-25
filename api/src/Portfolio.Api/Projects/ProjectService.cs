using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Portfolio.Api.Common;
using Portfolio.Api.Domain;
using Portfolio.Api.Infrastructure;
using Portfolio.Api.Syndication;

namespace Portfolio.Api.Projects;

public sealed record ProjectUpsertResult(AdminProjectDto? Project, Dictionary<string, string[]>? Errors = null);

public sealed class ProjectService(
    PortfolioDbContext db,
    SiteRebuildQueue siteRebuild,
    PublishingSignal signal,
    IOptions<SiteOptions> site,
    TimeProvider time)
{
    /// <summary>Featured first, then the author's manual order, then the most recent.</summary>
    private static IQueryable<Project> Ordered(IQueryable<Project> query) =>
        query.OrderByDescending(p => p.Featured).ThenBy(p => p.SortOrder).ThenByDescending(p => p.PublishedAt);

    public async Task<IReadOnlyList<ProjectSummaryDto>> ListPublishedAsync(CancellationToken cancellationToken)
    {
        var projects = await Ordered(db.Projects.AsNoTracking().Where(p => p.Status == ContentStatus.Published))
            .ToListAsync(cancellationToken);
        return projects.Select(ToSummary).ToList();
    }

    public async Task<ProjectDto?> GetPublishedBySlugAsync(string slug, CancellationToken cancellationToken)
    {
        var project = await db.Projects.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Slug == slug && p.Status == ContentStatus.Published, cancellationToken);
        return project is null ? null : ToPublic(project);
    }

    public async Task<IReadOnlyList<ProjectDto>> ExportPublishedAsync(CancellationToken cancellationToken)
    {
        var projects = await Ordered(db.Projects.AsNoTracking().Where(p => p.Status == ContentStatus.Published))
            .ToListAsync(cancellationToken);
        return projects.Select(ToPublic).ToList();
    }

    public async Task<IReadOnlyList<AdminProjectListItemDto>> ListAllAsync(CancellationToken cancellationToken) =>
        await Ordered(db.Projects.AsNoTracking())
            .Select(p => new AdminProjectListItemDto(p.Id, p.Title, p.Slug, p.Status, p.Featured, p.SortOrder, p.UpdatedAt))
            .ToListAsync(cancellationToken);

    public async Task<AdminProjectDto?> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var project = await db.Projects.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        return project is null ? null : ToAdmin(project);
    }

    public async Task<ProjectUpsertResult> CreateAsync(ProjectUpsertRequest request, CancellationToken cancellationToken)
    {
        var slug = await ResolveSlugAsync(request, existing: null, cancellationToken);
        if (slug is null)
        {
            return SlugTaken();
        }

        var now = Now();
        var project = new Project
        {
            Title = request.Title!.Trim(),
            Slug = slug,
            Summary = request.Summary!.Trim(),
            ContentMarkdown = request.ContentMarkdown!,
            CreatedAt = now
        };
        Apply(project, request, now);
        db.Projects.Add(project);

        if (project.Status == ContentStatus.Published)
        {
            await siteRebuild.EnqueueAsync(cancellationToken);
        }

        await db.SaveChangesAsync(cancellationToken);
        signal.Notify();
        return new ProjectUpsertResult(ToAdmin(project));
    }

    public async Task<ProjectUpsertResult?> UpdateAsync(Guid id, ProjectUpsertRequest request, CancellationToken cancellationToken)
    {
        var project = await db.Projects.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (project is null)
        {
            return null;
        }

        var slug = await ResolveSlugAsync(request, project, cancellationToken);
        if (slug is null)
        {
            return SlugTaken();
        }

        var wasPublished = project.Status == ContentStatus.Published;
        project.Title = request.Title!.Trim();
        project.Slug = slug;
        project.Summary = request.Summary!.Trim();
        project.ContentMarkdown = request.ContentMarkdown!;
        Apply(project, request, Now());

        if (wasPublished || project.Status == ContentStatus.Published)
        {
            await siteRebuild.EnqueueAsync(cancellationToken);
        }

        await db.SaveChangesAsync(cancellationToken);
        signal.Notify();
        return new ProjectUpsertResult(ToAdmin(project));
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var project = await db.Projects.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (project is null)
        {
            return false;
        }

        if (project.Status == ContentStatus.Published)
        {
            await siteRebuild.EnqueueAsync(cancellationToken);
        }

        db.Projects.Remove(project);
        await db.SaveChangesAsync(cancellationToken);
        signal.Notify();
        return true;
    }

    private static void Apply(Project project, ProjectUpsertRequest request, DateTime now)
    {
        project.TechStack = Clean(request.TechStack);
        project.Highlights = Clean(request.Highlights);
        project.Role = NullIfBlank(request.Role);
        project.RepoUrl = NullIfBlank(request.RepoUrl);
        project.LiveUrl = NullIfBlank(request.LiveUrl);
        project.CoverImageUrl = NullIfBlank(request.CoverImageUrl);
        project.Featured = request.Featured;
        project.SortOrder = request.SortOrder;
        project.Status = request.Status;
        project.UpdatedAt = now;
        if (request.Status == ContentStatus.Published && project.PublishedAt is null)
        {
            project.PublishedAt = now;
        }
    }

    /// <summary>Returns null when an explicitly requested slug belongs to another project.</summary>
    private async Task<string?> ResolveSlugAsync(ProjectUpsertRequest request, Project? existing, CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(request.Slug))
        {
            var requested = request.Slug.Trim();
            Guid? excludeId = existing?.Id;
            var taken = await db.Projects.AnyAsync(p => p.Slug == requested && p.Id != excludeId, cancellationToken);
            return taken ? null : requested;
        }

        return existing?.Slug
            ?? await SlugGenerator.UniqueAsync(db.Projects.Select(p => p.Slug), request.Title!, cancellationToken);
    }

    private static ProjectUpsertResult SlugTaken() =>
        new(null, new Dictionary<string, string[]> { ["slug"] = ["Another project already uses this slug."] });

    private static List<string> Clean(IEnumerable<string>? values) =>
        (values ?? []).Select(v => v.Trim()).Where(v => v.Length > 0).Distinct().ToList();

    private static string? NullIfBlank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static ProjectSummaryDto ToSummary(Project p) => new(
        p.Id, p.Title, p.Slug, p.Summary, p.TechStack, p.Highlights, p.Role, p.RepoUrl, p.LiveUrl,
        p.CoverImageUrl, p.Featured, p.PublishedAt);

    private ProjectDto ToPublic(Project p) => new(
        p.Id, p.Title, p.Slug, p.Summary, p.ContentMarkdown, p.TechStack, p.Highlights, p.Role, p.RepoUrl,
        p.LiveUrl, p.CoverImageUrl, p.Featured, p.PublishedAt, p.UpdatedAt, site.Value.ProjectUrlFor(p.Slug));

    private AdminProjectDto ToAdmin(Project p) => new(
        p.Id, p.Title, p.Slug, p.Summary, p.ContentMarkdown, p.TechStack, p.Highlights, p.Role, p.RepoUrl,
        p.LiveUrl, p.CoverImageUrl, p.Featured, p.SortOrder, p.Status, p.PublishedAt, p.CreatedAt, p.UpdatedAt,
        site.Value.ProjectUrlFor(p.Slug));

    private DateTime Now() => time.GetUtcNow().UtcDateTime;
}
