using Microsoft.Extensions.Options;

namespace Portfolio.Api.Syndication;

/// <summary>Lets the API wake the worker right after it queues a job instead of waiting for the next poll.</summary>
public sealed class PublishingSignal
{
    private readonly SemaphoreSlim _semaphore = new(0, 1);

    public void Notify()
    {
        try
        {
            _semaphore.Release();
        }
        catch (SemaphoreFullException)
        {
            // Already signaled.
        }
    }

    public Task WaitAsync(TimeSpan timeout, CancellationToken cancellationToken) =>
        _semaphore.WaitAsync(timeout, cancellationToken);
}

/// <summary>
/// Sleeps until the next job is due (or until signaled), so an idle API does not keep polling
/// the database — important on serverless Postgres (Neon) that scales to zero.
/// </summary>
public sealed class PublishingWorker(
    IServiceScopeFactory scopeFactory,
    PublishingSignal signal,
    IOptions<SyndicationOptions> options,
    TimeProvider time,
    ILogger<PublishingWorker> logger) : BackgroundService
{
    private static readonly TimeSpan IdleWait = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan ErrorWait = TimeSpan.FromSeconds(30);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Value.WorkerEnabled)
        {
            logger.LogInformation("Publishing worker disabled by configuration");
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            TimeSpan wait;
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var processor = scope.ServiceProvider.GetRequiredService<PublishingJobProcessor>();
                await processor.ProcessDueJobsAsync(stoppingToken);

                var nextDueAt = await processor.GetNextDueAtAsync(stoppingToken);
                wait = nextDueAt is null
                    ? IdleWait
                    : Clamp(nextDueAt.Value - time.GetUtcNow().UtcDateTime, TimeSpan.FromSeconds(1), IdleWait);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Publishing worker iteration failed");
                wait = ErrorWait;
            }

            await signal.WaitAsync(wait, stoppingToken);
        }
    }

    private static TimeSpan Clamp(TimeSpan value, TimeSpan min, TimeSpan max) =>
        value < min ? min : value > max ? max : value;
}
