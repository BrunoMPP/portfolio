using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Http.Resilience;
using Portfolio.Api.Infrastructure;
using Portfolio.Api.Syndication.Channels;
using Portfolio.Api.Syndication.LinkedIn;

namespace Portfolio.Api.Syndication;

public static class SyndicationSetup
{
    private const string UserAgent = "portfolio-syndication/1.0 (+https://github.com)";

    public static IServiceCollection AddSyndication(this IServiceCollection services)
    {
        services.AddOptions<SiteOptions>()
            .BindConfiguration(SiteOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();
        services.AddOptions<SyndicationOptions>()
            .BindConfiguration(SyndicationOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        // POST/PUT are not idempotent: transient-failure retries are handled by the outbox, not by Polly,
        // so a timeout after dev.to accepted the request can never create a duplicate post within one attempt.
        services.AddHttpClient<DevToChannel>(client =>
            {
                client.BaseAddress = new Uri(DevToChannel.BaseAddress);
                client.DefaultRequestHeaders.UserAgent.ParseAdd(UserAgent);
                client.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.forem.api-v1+json");
            })
            .AddStandardResilienceHandler(resilience => resilience.Retry.DisableForUnsafeHttpMethods());

        services.AddHttpClient<MediumChannel>(client =>
            {
                client.BaseAddress = new Uri(MediumChannel.BaseAddress);
                client.DefaultRequestHeaders.UserAgent.ParseAdd(UserAgent);
                client.DefaultRequestHeaders.Accept.ParseAdd("application/json");
            })
            .AddStandardResilienceHandler(resilience => resilience.Retry.DisableForUnsafeHttpMethods());

        services.AddHttpClient<LinkedInChannel>(client =>
            {
                client.BaseAddress = new Uri(LinkedInChannel.BaseAddress);
                client.DefaultRequestHeaders.UserAgent.ParseAdd(UserAgent);
            })
            .AddStandardResilienceHandler(resilience => resilience.Retry.DisableForUnsafeHttpMethods());

        services.AddHttpClient<ISiteRebuildTrigger, DeployHookSiteRebuildTrigger>()
            .AddStandardResilienceHandler();

        services.AddOptions<LinkedInOptions>()
            .BindConfiguration(LinkedInOptions.SectionName)
            .ValidateDataAnnotations();
        services.AddHttpClient<LinkedInOAuthClient>();
        services.AddScoped<LinkedInConnectionStore>();

        // OAuth state and the stored LinkedIn token are encrypted; keys live in the database so they survive redeploys.
        services.AddDataProtection()
            .SetApplicationName("portfolio-api")
            .PersistKeysToDbContext<PortfolioDbContext>();

        services.AddTransient<ISyndicationChannel>(sp => sp.GetRequiredService<DevToChannel>());
        services.AddTransient<ISyndicationChannel>(sp => sp.GetRequiredService<MediumChannel>());
        services.AddTransient<ISyndicationChannel>(sp => sp.GetRequiredService<LinkedInChannel>());

        services.AddScoped<SyndicationChannelRegistry>();
        services.AddScoped<SyndicationPlanner>();
        services.AddScoped<SiteRebuildQueue>();
        services.AddScoped<PublishingJobProcessor>();
        services.AddSingleton<PublishingSignal>();
        services.AddHostedService<PublishingWorker>();

        return services;
    }
}
