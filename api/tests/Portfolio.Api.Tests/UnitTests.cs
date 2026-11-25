using Portfolio.Api.Articles;
using Portfolio.Api.Auth;
using Portfolio.Api.Common;
using Portfolio.Api.Syndication.Channels;

namespace Portfolio.Api.Tests;

public class SlugGeneratorTests
{
    [Theory]
    [InlineData("Entendendo o Outbox Pattern em C#", "entendendo-o-outbox-pattern-em-csharp")]
    [InlineData("Migrando para .NET 10: lições aprendidas", "migrando-para-dotnet-10-licoes-aprendidas")]
    [InlineData("  Angular Signals & RxJS!!  ", "angular-signals-rxjs")]
    [InlineData("ASP.NET Core", "asp-net-core")]
    [InlineData("???", "artigo")]
    public void Creates_url_friendly_slugs(string title, string expected) =>
        Assert.Equal(expected, SlugGenerator.From(title));

    [Fact]
    public void Limits_slug_length() =>
        Assert.True(SlugGenerator.From(new string('a', 300)).Length <= 100);
}

public class AdminPasswordHasherTests
{
    [Fact]
    public void Verifies_the_original_password_only()
    {
        var hash = AdminPasswordHasher.Hash("s3cret!");

        Assert.True(AdminPasswordHasher.Verify("s3cret!", hash));
        Assert.False(AdminPasswordHasher.Verify("S3cret!", hash));
    }

    [Fact]
    public void Uses_a_random_salt() =>
        Assert.NotEqual(AdminPasswordHasher.Hash("same"), AdminPasswordHasher.Hash("same"));

    [Theory]
    [InlineData("")]
    [InlineData("plain-text")]
    [InlineData("pbkdf2-sha256.abc.###.###")]
    public void Rejects_malformed_hashes(string hash) =>
        Assert.False(AdminPasswordHasher.Verify("anything", hash));
}

public class DevToChannelTests
{
    [Fact]
    public void Normalizes_tags_to_devto_rules() =>
        Assert.Equal(["dotnet", "aspnetcore", "csharp", "architecture"],
            DevToChannel.NormalizeTags(["dotnet", "ASP.NET Core", "c#", "dotnet", "architecture", "extra"]));
}

public class PostgresConnectionStringTests
{
    [Fact]
    public void Converts_neon_uris_to_npgsql_format()
    {
        var normalized = Portfolio.Api.Infrastructure.PostgresConnectionString.Normalize(
            "postgresql://neondb_owner:p%40ss@ep-cool-river-123456.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require");

        var builder = new Npgsql.NpgsqlConnectionStringBuilder(normalized);
        Assert.Equal("ep-cool-river-123456.eu-central-1.aws.neon.tech", builder.Host);
        Assert.Equal(5432, builder.Port);
        Assert.Equal("neondb", builder.Database);
        Assert.Equal("neondb_owner", builder.Username);
        Assert.Equal("p@ss", builder.Password);
        Assert.Equal(Npgsql.SslMode.Require, builder.SslMode);
        Assert.Equal(Npgsql.ChannelBinding.Require, builder.ChannelBinding);
    }

    [Fact]
    public void Keeps_keyword_connection_strings_untouched()
    {
        const string keywords = "Host=localhost;Database=portfolio;Username=postgres;Password=postgres";

        Assert.Equal(keywords, Portfolio.Api.Infrastructure.PostgresConnectionString.Normalize(keywords));
    }
}

public class ReadingTimeTests
{
    [Theory]
    [InlineData("one", 1)]
    [InlineData(null, 1)]
    public void Has_a_minimum_of_one_minute(string? text, int expected) =>
        Assert.Equal(expected, ArticleService.EstimateReadingTime(text ?? ""));

    [Fact]
    public void Uses_200_words_per_minute() =>
        Assert.Equal(3, ArticleService.EstimateReadingTime(string.Join(' ', Enumerable.Repeat("word", 401))));
}
