using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Portfolio.Api.Infrastructure;

public static class DatabaseExtensions
{
    /// <summary>
    /// Postgres in production (with migrations); SQLite for a zero-setup local run and for tests (EnsureCreated).
    /// Configuration is read when the DbContext is resolved, so test overrides are always honored.
    /// </summary>
    public static IServiceCollection AddPortfolioDatabase(this IServiceCollection services)
    {
        services.AddDbContext<PortfolioDbContext>((serviceProvider, options) =>
        {
            var configuration = serviceProvider.GetRequiredService<IConfiguration>();
            var provider = configuration["Database:Provider"] ?? "Sqlite";
            var connectionString = configuration.GetConnectionString("Portfolio")
                ?? throw new InvalidOperationException("Configure 'ConnectionStrings:Portfolio'.");

            if (provider.Equals("Postgres", StringComparison.OrdinalIgnoreCase))
            {
                options.UseNpgsql(PostgresConnectionString.Normalize(connectionString), npgsql => npgsql.EnableRetryOnFailure());
            }
            else if (provider.Equals("Sqlite", StringComparison.OrdinalIgnoreCase))
            {
                options.UseSqlite(connectionString);
            }
            else
            {
                throw new InvalidOperationException($"Unsupported Database:Provider '{provider}'. Use 'Postgres' or 'Sqlite'.");
            }
        });

        return services;
    }

    public static async Task InitializeDatabaseAsync(this WebApplication app)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PortfolioDbContext>();

        if (db.Database.IsNpgsql())
        {
            await db.Database.MigrateAsync();
        }
        else
        {
            await db.Database.EnsureCreatedAsync();
        }
    }
}

/// <summary>Used only by `dotnet ef migrations add`; migrations target Postgres.</summary>
public sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<PortfolioDbContext>
{
    public PortfolioDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<PortfolioDbContext>()
            .UseNpgsql("Host=localhost;Database=portfolio;Username=postgres;Password=postgres")
            .Options);
}
