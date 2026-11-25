using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Portfolio.Api.Domain;
using Portfolio.Api.Jobs;

namespace Portfolio.Api.Infrastructure;

public sealed class PortfolioDbContext(DbContextOptions<PortfolioDbContext> options)
    : DbContext(options), IDataProtectionKeyContext
{
    public DbSet<Article> Articles => Set<Article>();
    public DbSet<ArticleSyndication> Syndications => Set<ArticleSyndication>();
    public DbSet<PublishingJob> PublishingJobs => Set<PublishingJob>();
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<LinkedInConnection> LinkedInConnections => Set<LinkedInConnection>();
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();
    public DbSet<JobPosting> JobPostings => Set<JobPosting>();
    public DbSet<JobSearchSettings> JobSearchSettings => Set<JobSearchSettings>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // All timestamps are UTC. Postgres (timestamptz) returns them as UTC; SQLite would return
        // DateTimeKind.Unspecified, which serializes without "Z" and shifts times in the browser.
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Keys are Guid v7 generated in code. ValueGeneratedNever makes EF track entities added
        // through a navigation (article.Syndications.Add) as Added instead of Modified.
        modelBuilder.Entity<Article>(article =>
        {
            article.HasKey(a => a.Id);
            article.Property(a => a.Id).ValueGeneratedNever();
            article.Property(a => a.Title).HasMaxLength(FieldLimits.Title);
            article.Property(a => a.Slug).HasMaxLength(FieldLimits.Slug);
            article.HasIndex(a => a.Slug).IsUnique();
            article.Property(a => a.Summary).HasMaxLength(FieldLimits.Summary);
            article.Property(a => a.CoverImageUrl).HasMaxLength(FieldLimits.Url);
            article.Property(a => a.LinkedInText).HasMaxLength(FieldLimits.LinkedInPost);
            article.Property(a => a.Status).HasConversion<string>().HasMaxLength(20);
            article.HasIndex(a => new { a.Status, a.PublishedAt });
            article.HasMany(a => a.Syndications)
                .WithOne()
                .HasForeignKey(s => s.ArticleId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ArticleSyndication>(syndication =>
        {
            syndication.HasKey(s => s.Id);
            syndication.Property(s => s.Id).ValueGeneratedNever();
            syndication.Property(s => s.Channel).HasMaxLength(30);
            syndication.Property(s => s.ExternalId).HasMaxLength(100);
            syndication.Property(s => s.ExternalUrl).HasMaxLength(FieldLimits.Url);
            syndication.Property(s => s.Message).HasMaxLength(FieldLimits.Message);
            syndication.Property(s => s.Status).HasConversion<string>().HasMaxLength(30);
            syndication.HasIndex(s => new { s.ArticleId, s.Channel }).IsUnique();
        });

        modelBuilder.Entity<Project>(project =>
        {
            project.HasKey(p => p.Id);
            project.Property(p => p.Id).ValueGeneratedNever();
            project.Property(p => p.Title).HasMaxLength(FieldLimits.Title);
            project.Property(p => p.Slug).HasMaxLength(FieldLimits.Slug);
            project.HasIndex(p => p.Slug).IsUnique();
            project.Property(p => p.Summary).HasMaxLength(FieldLimits.Summary);
            project.Property(p => p.Role).HasMaxLength(FieldLimits.Title);
            project.Property(p => p.RepoUrl).HasMaxLength(FieldLimits.Url);
            project.Property(p => p.LiveUrl).HasMaxLength(FieldLimits.Url);
            project.Property(p => p.CoverImageUrl).HasMaxLength(FieldLimits.Url);
            project.Property(p => p.Status).HasConversion<string>().HasMaxLength(20);
            project.HasIndex(p => new { p.Status, p.Featured, p.SortOrder });
        });

        modelBuilder.Entity<JobPosting>(job =>
        {
            job.HasKey(j => j.Id);
            job.Property(j => j.Id).ValueGeneratedNever();
            job.Property(j => j.Source).HasMaxLength(100);
            job.Property(j => j.ExternalId).HasMaxLength(200);
            job.HasIndex(j => new { j.Source, j.ExternalId }).IsUnique();
            job.Property(j => j.Title).HasMaxLength(300);
            job.Property(j => j.Company).HasMaxLength(200);
            job.Property(j => j.Location).HasMaxLength(300);
            job.Property(j => j.Url).HasMaxLength(FieldLimits.Url);
            job.Property(j => j.Description).HasMaxLength(1500);
            job.Property(j => j.Salary).HasMaxLength(100);
            job.Property(j => j.Notes).HasMaxLength(2000);
            job.Property(j => j.Status).HasConversion<string>().HasMaxLength(20);
            job.HasIndex(j => new { j.Status, j.Score });
        });

        modelBuilder.Entity<JobSearchSettings>(settings =>
        {
            settings.HasKey(s => s.Id);
            settings.Property(s => s.Id).ValueGeneratedNever();
        });

        modelBuilder.Entity<LinkedInConnection>(connection =>
        {
            connection.HasKey(c => c.Id);
            connection.Property(c => c.Id).ValueGeneratedNever();
            connection.Property(c => c.MemberUrn).HasMaxLength(100);
            connection.Property(c => c.MemberName).HasMaxLength(FieldLimits.Title);
            connection.Property(c => c.ProtectedAccessToken).HasMaxLength(4000);
        });

        modelBuilder.Entity<PublishingJob>(job =>
        {
            job.HasKey(j => j.Id);
            job.Property(j => j.Id).ValueGeneratedNever();
            job.Property(j => j.Kind).HasConversion<string>().HasMaxLength(30);
            job.Property(j => j.Status).HasConversion<string>().HasMaxLength(20);
            job.Property(j => j.Channel).HasMaxLength(30);
            job.Property(j => j.ExternalId).HasMaxLength(100);
            job.Property(j => j.LastError).HasMaxLength(FieldLimits.Message);
            job.HasIndex(j => new { j.Status, j.NextAttemptAt });
        });
    }
}

public sealed class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
    value => value.Kind == DateTimeKind.Utc ? value : value.ToUniversalTime(),
    value => DateTime.SpecifyKind(value, DateTimeKind.Utc));

public static class FieldLimits
{
    public const int Title = 200;
    public const int Slug = 120;
    public const int Summary = 500;
    public const int Url = 1000;
    public const int Message = 1000;
    public const int MaxTags = 8;
    public const int LinkedInPost = 3000;
    public const int TagLength = 30;

    public static string? Truncate(string? value, int max) =>
        value is { Length: > 0 } && value.Length > max ? value[..max] : value;
}
