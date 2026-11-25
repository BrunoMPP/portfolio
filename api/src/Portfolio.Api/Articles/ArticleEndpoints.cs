using Microsoft.AspNetCore.Http.HttpResults;
using Portfolio.Api.Syndication;

namespace Portfolio.Api.Articles;

public static class ArticleEndpoints
{
    public static IEndpointRouteBuilder MapArticleEndpoints(this IEndpointRouteBuilder app)
    {
        var publicApi = app.MapGroup("/api/articles").WithTags("Articles");

        publicApi.MapGet("/", async (ArticleService service, int? page, int? pageSize, string? tag, CancellationToken ct) =>
            TypedResults.Ok(await service.ListPublishedAsync(page ?? 1, pageSize ?? 10, tag, ct)));

        publicApi.MapGet("/export", async (ArticleService service, CancellationToken ct) =>
            TypedResults.Ok(await service.ExportPublishedAsync(ct)));

        publicApi.MapGet("/{slug}", async Task<Results<Ok<ArticleDto>, NotFound>> (string slug, ArticleService service, CancellationToken ct) =>
            await service.GetPublishedBySlugAsync(slug, ct) is { } article ? TypedResults.Ok(article) : TypedResults.NotFound());

        var admin = app.MapGroup("/api/admin").RequireAuthorization().WithTags("Admin");

        admin.MapGet("/articles", async (ArticleService service, CancellationToken ct) =>
            TypedResults.Ok(await service.ListAllAsync(ct)));

        admin.MapGet("/articles/{id:guid}", async Task<Results<Ok<AdminArticleDto>, NotFound>> (Guid id, ArticleService service, CancellationToken ct) =>
            await service.GetAsync(id, ct) is { } article ? TypedResults.Ok(article) : TypedResults.NotFound());

        admin.MapPost("/articles", CreateAsync);
        admin.MapPut("/articles/{id:guid}", UpdateAsync);

        admin.MapDelete("/articles/{id:guid}", async Task<Results<NoContent, NotFound>> (Guid id, ArticleService service, CancellationToken ct) =>
            await service.DeleteAsync(id, ct) ? TypedResults.NoContent() : TypedResults.NotFound());

        admin.MapPost("/articles/{id:guid}/syndications/{channel}/retry",
            async Task<Results<Ok<AdminArticleDto>, NotFound>> (Guid id, string channel, ArticleService service, CancellationToken ct) =>
                await service.RetrySyndicationAsync(id, channel, ct) is { } article ? TypedResults.Ok(article) : TypedResults.NotFound());

        admin.MapGet("/channels", (SyndicationChannelRegistry channels) =>
            TypedResults.Ok(channels.All
                .OrderBy(c => c.Name)
                .Select(c => new ChannelDto(c.Name, c.DisplayName, c.IsConfigured,
                    c.Capabilities.SupportsUpdate, c.Capabilities.SupportsUnpublish, c.ManualImportUrl))
                .ToList()));

        admin.MapPost("/site/rebuild", async (ArticleService service, CancellationToken ct) =>
        {
            await service.RequestSiteRebuildAsync(ct);
            return TypedResults.Accepted((string?)null);
        });

        return app;
    }

    private static async Task<Results<Created<AdminArticleDto>, ValidationProblem>> CreateAsync(
        ArticleUpsertRequest request, ArticleService service, CancellationToken ct)
    {
        var errors = ArticleValidator.Validate(request, service.ChannelNames);
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var result = await service.CreateAsync(request, ct);
        return result.Errors is { } conflict
            ? TypedResults.ValidationProblem(conflict)
            : TypedResults.Created($"/api/admin/articles/{result.Article!.Id}", result.Article);
    }

    private static async Task<Results<Ok<AdminArticleDto>, ValidationProblem, NotFound>> UpdateAsync(
        Guid id, ArticleUpsertRequest request, ArticleService service, CancellationToken ct)
    {
        var errors = ArticleValidator.Validate(request, service.ChannelNames);
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var result = await service.UpdateAsync(id, request, ct);
        if (result is null)
        {
            return TypedResults.NotFound();
        }
        return result.Errors is { } conflict ? TypedResults.ValidationProblem(conflict) : TypedResults.Ok(result.Article!);
    }
}
