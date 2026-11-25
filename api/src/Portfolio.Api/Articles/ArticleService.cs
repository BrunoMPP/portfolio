using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Portfolio.Api.Common;
using Portfolio.Api.Domain;
using Portfolio.Api.Infrastructure;
using Portfolio.Api.Syndication;

namespace Portfolio.Api.Articles;

public sealed record UpsertResult(AdminArticleDto? Article, Dictionary<string, string[]>? Errors = null)
{
    public static UpsertResult Invalid(string field, string message) => new(null, new() { [field] = [message] });
}

public sealed partial class ArticleService(
    PortfolioDbContext db,
    SyndicationPlanner planner,
    SyndicationChannelRegistry channels,
    PublishingSignal signal,
    IOptions<SiteOptions> site,
    TimeProvider time)
{
    private const int WordsPerMinute = 200;

    public IReadOnlyCollection<string> ChannelNames => channels.All.Select(c => c.Name).ToArray();

    public async Task<PagedResult<ArticleSummaryDto>> ListPublishedAsync(int page, int pageSize, string? tag, CancellationToken cancellationToken)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var query = db.Articles.AsNoTracking().Where(a => a.Status == ContentStatus.Published);
        if (!string.IsNullOrWhiteSpace(tag))
        {
            var normalizedTag = tag.Trim().ToLowerInvariant();
            query = query.Where(a => a.Tags.Contains(normalizedTag));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(a => a.PublishedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(a => new ArticleSummaryDto(a.Id, a.Title, a.Slug, a.Summary, a.Tags, a.CoverImageUrl, a.PublishedAt, a.ReadingTimeMinutes))
            .ToListAsync(cancellationToken);

        return new PagedResult<ArticleSummaryDto>(items, page, pageSize, total);
    }

    public async Task<ArticleDto?> GetPublishedBySlugAsync(string slug, CancellationToken cancellationToken)
    {
        var article = await db.Articles.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Slug == slug && a.Status == ContentStatus.Published, cancellationToken);
        return article is null ? null : ToPublicDto(article);
    }

    /// <summary>Everything the static site build needs, in a single request.</summary>
    public async Task<IReadOnlyList<ArticleDto>> ExportPublishedAsync(CancellationToken cancellationToken)
    {
        var articles = await db.Articles.AsNoTracking()
            .Where(a => a.Status == ContentStatus.Published)
            .OrderByDescending(a => a.PublishedAt)
            .ToListAsync(cancellationToken);
        return articles.Select(ToPublicDto).ToList();
    }

    public async Task<IReadOnlyList<AdminArticleListItemDto>> ListAllAsync(CancellationToken cancellationToken)
    {
        var articles = await db.Articles.AsNoTracking()
            .Include(a => a.Syndications)
            .OrderByDescending(a => a.UpdatedAt)
            .ToListAsync(cancellationToken);

        return articles
            .Select(a => new AdminArticleListItemDto(a.Id, a.Title, a.Slug, a.Status, a.PublishedAt, a.UpdatedAt, ToDtos(a.Syndications)))
            .ToList();
    }

    public async Task<AdminArticleDto?> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var article = await db.Articles.AsNoTracking()
            .Include(a => a.Syndications)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
        return article is null ? null : ToAdminDto(article);
    }

    public async Task<UpsertResult> CreateAsync(ArticleUpsertRequest request, CancellationToken cancellationToken)
    {
        var now = Now();
        var slugResult = await ResolveSlugAsync(request, excludeId: null, cancellationToken);
        if (slugResult.Error is not null)
        {
            return slugResult.Error;
        }

        var article = new Article
        {
            Title = request.Title!.Trim(),
            Slug = slugResult.Slug!,
            Summary = request.Summary!.Trim(),
            ContentMarkdown = request.ContentMarkdown!,
            CreatedAt = now
        };
        Apply(article, request, now);
        db.Articles.Add(article);

        planner.PlanAfterSave(article, NormalizeChannels(request), wasPublished: false, contentChanged: true);
        if (article.Status == ContentStatus.Published)
        {
            await planner.EnqueueSiteRebuildAsync(cancellationToken);
        }

        await db.SaveChangesAsync(cancellationToken);
        signal.Notify();
        return new UpsertResult(ToAdminDto(article));
    }

    public async Task<UpsertResult?> UpdateAsync(Guid id, ArticleUpsertRequest request, CancellationToken cancellationToken)
    {
        var article = await db.Articles.Include(a => a.Syndications).FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
        if (article is null)
        {
            return null;
        }

        var slugResult = await ResolveSlugAsync(request, excludeId: id, cancellationToken, currentSlug: article.Slug);
        if (slugResult.Error is not null)
        {
            return slugResult.Error;
        }

        var wasPublished = article.Status == ContentStatus.Published;
        var previousSnapshot = Snapshot(article);

        article.Title = request.Title!.Trim();
        article.Slug = slugResult.Slug!;
        article.Summary = request.Summary!.Trim();
        article.ContentMarkdown = request.ContentMarkdown!;
        Apply(article, request, Now());

        var contentChanged = previousSnapshot != Snapshot(article);
        planner.PlanAfterSave(article, NormalizeChannels(request), wasPublished, contentChanged);

        if (wasPublished || article.Status == ContentStatus.Published)
        {
            await planner.EnqueueSiteRebuildAsync(cancellationToken);
        }

        await db.SaveChangesAsync(cancellationToken);
        signal.Notify();
        return new UpsertResult(ToAdminDto(article));
    }

    public async Task<bool> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var article = await db.Articles.Include(a => a.Syndications).FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
        if (article is null)
        {
            return false;
        }

        planner.PlanDeletion(article);
        if (article.Status == ContentStatus.Published)
        {
            await planner.EnqueueSiteRebuildAsync(cancellationToken);
        }

        db.Articles.Remove(article);
        await db.SaveChangesAsync(cancellationToken);
        signal.Notify();
        return true;
    }

    public async Task<AdminArticleDto?> RetrySyndicationAsync(Guid id, string channel, CancellationToken cancellationToken)
    {
        var article = await db.Articles.Include(a => a.Syndications).FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
        var syndication = article?.Syndications.FirstOrDefault(s => s.Channel.Equals(channel, StringComparison.OrdinalIgnoreCase));
        if (article is null || syndication is null)
        {
            return null;
        }

        planner.Retry(article, syndication);
        await db.SaveChangesAsync(cancellationToken);
        signal.Notify();
        return ToAdminDto(article);
    }

    public async Task RequestSiteRebuildAsync(CancellationToken cancellationToken)
    {
        await planner.EnqueueSiteRebuildAsync(cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        signal.Notify();
    }

    private static void Apply(Article article, ArticleUpsertRequest request, DateTime now)
    {
        article.Tags = (request.Tags ?? [])
            .Select(t => t.Trim().ToLowerInvariant())
            .Where(t => t.Length > 0)
            .Distinct()
            .ToList();
        article.CoverImageUrl = string.IsNullOrWhiteSpace(request.CoverImageUrl) ? null : request.CoverImageUrl.Trim();
        article.LinkedInText = string.IsNullOrWhiteSpace(request.LinkedInText) ? null : request.LinkedInText.Trim();
        article.ReadingTimeMinutes = EstimateReadingTime(article.ContentMarkdown);
        article.Status = request.Status;
        article.UpdatedAt = now;
        if (request.Status == ContentStatus.Published && article.PublishedAt is null)
        {
            article.PublishedAt = now;
        }
    }

    private async Task<(string? Slug, UpsertResult? Error)> ResolveSlugAsync(
        ArticleUpsertRequest request, Guid? excludeId, CancellationToken cancellationToken, string? currentSlug = null)
    {
        if (!string.IsNullOrWhiteSpace(request.Slug))
        {
            var requested = request.Slug.Trim();
            var taken = await db.Articles.AnyAsync(a => a.Slug == requested && a.Id != excludeId, cancellationToken);
            return taken
                ? (null, UpsertResult.Invalid("slug", "Another article already uses this slug."))
                : (requested, null);
        }

        if (currentSlug is not null)
        {
            return (currentSlug, null); // Keep URLs stable when editing without an explicit slug.
        }

        return (await SlugGenerator.UniqueAsync(db.Articles.Select(a => a.Slug), request.Title!, cancellationToken), null);
    }

    private static string[] NormalizeChannels(ArticleUpsertRequest request) =>
        (request.Channels ?? []).Select(c => c.Trim().ToLowerInvariant()).Distinct().ToArray();

    private static string Snapshot(Article a) =>
        string.Join('\u001F', a.Title, a.Slug, a.Summary, a.ContentMarkdown, string.Join(',', a.Tags), a.CoverImageUrl ?? "");

    public static int EstimateReadingTime(string markdown)
    {
        var words = Words().Count(markdown);
        return Math.Max(1, (int)Math.Ceiling(words / (double)WordsPerMinute));
    }

    private ArticleDto ToPublicDto(Article a) => new(
        a.Id, a.Title, a.Slug, a.Summary, a.ContentMarkdown, a.Tags, a.CoverImageUrl,
        a.PublishedAt, a.UpdatedAt, a.ReadingTimeMinutes, site.Value.CanonicalUrlFor(a.Slug));

    private AdminArticleDto ToAdminDto(Article a) => new(
        a.Id, a.Title, a.Slug, a.Summary, a.ContentMarkdown, a.Tags, a.CoverImageUrl, a.Status,
        a.PublishedAt, a.CreatedAt, a.UpdatedAt, a.ReadingTimeMinutes, site.Value.CanonicalUrlFor(a.Slug),
        ToDtos(a.Syndications), a.LinkedInText);

    private static List<SyndicationDto> ToDtos(IEnumerable<ArticleSyndication> syndications) =>
        syndications
            .OrderBy(s => s.Channel)
            .Select(s => new SyndicationDto(s.Channel, s.Status, s.ExternalUrl, s.Message, s.LastSyncedAt))
            .ToList();

    private DateTime Now() => time.GetUtcNow().UtcDateTime;

    [GeneratedRegex(@"\S+")]
    private static partial Regex Words();
}
