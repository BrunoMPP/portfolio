using Microsoft.AspNetCore.Http.HttpResults;

namespace Portfolio.Api.Projects;

public static class ProjectEndpoints
{
    public static IEndpointRouteBuilder MapProjectEndpoints(this IEndpointRouteBuilder app)
    {
        var publicApi = app.MapGroup("/api/projects").WithTags("Projects");

        publicApi.MapGet("/", async (ProjectService service, CancellationToken ct) =>
            TypedResults.Ok(await service.ListPublishedAsync(ct)));

        publicApi.MapGet("/export", async (ProjectService service, CancellationToken ct) =>
            TypedResults.Ok(await service.ExportPublishedAsync(ct)));

        publicApi.MapGet("/{slug}", async Task<Results<Ok<ProjectDto>, NotFound>> (string slug, ProjectService service, CancellationToken ct) =>
            await service.GetPublishedBySlugAsync(slug, ct) is { } project ? TypedResults.Ok(project) : TypedResults.NotFound());

        var admin = app.MapGroup("/api/admin/projects").RequireAuthorization().WithTags("Admin");

        admin.MapGet("/", async (ProjectService service, CancellationToken ct) =>
            TypedResults.Ok(await service.ListAllAsync(ct)));

        admin.MapGet("/{id:guid}", async Task<Results<Ok<AdminProjectDto>, NotFound>> (Guid id, ProjectService service, CancellationToken ct) =>
            await service.GetAsync(id, ct) is { } project ? TypedResults.Ok(project) : TypedResults.NotFound());

        admin.MapPost("/", async Task<Results<Created<AdminProjectDto>, ValidationProblem>> (ProjectUpsertRequest request, ProjectService service, CancellationToken ct) =>
        {
            var errors = ProjectValidator.Validate(request);
            if (errors.Count > 0)
            {
                return TypedResults.ValidationProblem(errors);
            }

            var result = await service.CreateAsync(request, ct);
            return result.Errors is { } conflict
                ? TypedResults.ValidationProblem(conflict)
                : TypedResults.Created($"/api/admin/projects/{result.Project!.Id}", result.Project);
        });

        admin.MapPut("/{id:guid}", async Task<Results<Ok<AdminProjectDto>, ValidationProblem, NotFound>> (Guid id, ProjectUpsertRequest request, ProjectService service, CancellationToken ct) =>
        {
            var errors = ProjectValidator.Validate(request);
            if (errors.Count > 0)
            {
                return TypedResults.ValidationProblem(errors);
            }

            var result = await service.UpdateAsync(id, request, ct);
            if (result is null)
            {
                return TypedResults.NotFound();
            }
            return result.Errors is { } conflict ? TypedResults.ValidationProblem(conflict) : TypedResults.Ok(result.Project!);
        });

        admin.MapDelete("/{id:guid}", async Task<Results<NoContent, NotFound>> (Guid id, ProjectService service, CancellationToken ct) =>
            await service.DeleteAsync(id, ct) ? TypedResults.NoContent() : TypedResults.NotFound());

        return app;
    }
}
