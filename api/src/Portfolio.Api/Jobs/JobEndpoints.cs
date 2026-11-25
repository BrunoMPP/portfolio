using Microsoft.AspNetCore.Http.HttpResults;

namespace Portfolio.Api.Jobs;

public static class JobEndpoints
{
    public static IServiceCollection AddJobFinder(this IServiceCollection services)
    {
        services.AddHttpClient<IJobFeedClient, HttpJobFeedClient>(client =>
        {
            client.DefaultRequestHeaders.UserAgent.ParseAdd("portfolio-job-finder/1.0 (personal job search)");
            client.DefaultRequestHeaders.Accept.ParseAdd("application/json");
            client.Timeout = TimeSpan.FromSeconds(60);
        });
        services.AddScoped<JobFinderService>();
        return services;
    }

    public static IEndpointRouteBuilder MapJobEndpoints(this IEndpointRouteBuilder app)
    {
        var jobs = app.MapGroup("/api/admin/jobs").RequireAuthorization().WithTags("Jobs");

        jobs.MapGet("/", async (JobFinderService service, JobStatus? status, int? minScore, string? search, CancellationToken ct) =>
            TypedResults.Ok(await service.ListAsync(status, minScore ?? 0, search, ct)));

        jobs.MapGet("/stats", async (JobFinderService service, CancellationToken ct) =>
            TypedResults.Ok(await service.CountByStatusAsync(ct)));

        jobs.MapPost("/refresh", async (JobFinderService service, CancellationToken ct) =>
            TypedResults.Ok(await service.RefreshAsync(ct)));

        jobs.MapPatch("/{id:guid}", async Task<Results<Ok<JobDto>, NotFound>> (Guid id, JobUpdateRequest request, JobFinderService service, CancellationToken ct) =>
            await service.UpdateAsync(id, request, ct) is { } job ? TypedResults.Ok(job) : TypedResults.NotFound());

        jobs.MapGet("/settings", async (JobFinderService service, CancellationToken ct) =>
            TypedResults.Ok(JobFinderService.ToDto(await service.GetSettingsAsync(ct))));

        jobs.MapPut("/settings", async (JobSettingsDto request, JobFinderService service, CancellationToken ct) =>
            TypedResults.Ok(await service.UpdateSettingsAsync(request, ct)));

        return app;
    }
}
