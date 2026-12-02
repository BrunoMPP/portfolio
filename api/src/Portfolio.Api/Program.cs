using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Options;
using Portfolio.Api.Articles;
using Portfolio.Api.Auth;
using Portfolio.Api.Infrastructure;
using Portfolio.Api.Jobs;
using Portfolio.Api.Projects;
using Portfolio.Api.Syndication;
using Portfolio.Api.Syndication.LinkedIn;

// Admin password hash for Auth__AdminPasswordHash:
//   dotnet run --project src/Portfolio.Api -- hash-password    (asks for the password without echoing it)
if (args is ["hash-password", ..])
{
    var password = args.Length > 1 ? args[1] : PasswordPrompt.ReadTwice();
    if (password is null)
    {
        return;
    }
    Console.WriteLine();
    Console.WriteLine("Auth__AdminPasswordHash:");
    Console.WriteLine(AdminPasswordHasher.Hash(password));
    return;
}

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks();
builder.Services.ConfigureHttpJsonOptions(json =>
    json.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// Render, Azure Container Apps and most PaaS terminate TLS in a proxy in front of the container.
builder.Services.Configure<ForwardedHeadersOptions>(forwarded =>
{
    forwarded.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    forwarded.KnownIPNetworks.Clear();
    forwarded.KnownProxies.Clear();
});

builder.Services.AddCors();
builder.Services.AddOptions<CorsOptions>()
    .Configure<IOptions<SiteOptions>>((cors, site) => cors.AddDefaultPolicy(policy => policy
        .WithOrigins(site.Value.AllowedOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()));

builder.Services.AddPortfolioDatabase();
builder.Services.AddAdminAuthentication();
builder.Services.AddSyndication();
builder.Services.AddScoped<ArticleService>();
builder.Services.AddScoped<ProjectService>();
builder.Services.AddJobFinder();

var app = builder.Build();

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapHealthChecks("/health");
app.MapAuthEndpoints();
app.MapArticleEndpoints();
app.MapProjectEndpoints();
app.MapLinkedInEndpoints();
app.MapJobEndpoints();

await app.InitializeDatabaseAsync();
await app.RunAsync();

public partial class Program;
