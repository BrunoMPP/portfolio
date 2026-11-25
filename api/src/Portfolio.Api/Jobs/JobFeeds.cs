using System.Globalization;
using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Portfolio.Api.Jobs;

/// <summary>Fetches one feed: an aggregator ("remoteok", "remotive", "himalayas", "jobicy") or a company board ("greenhouse:stone").</summary>
public interface IJobFeedClient
{
    Task<IReadOnlyList<JobCandidate>> FetchAsync(string feed, CancellationToken cancellationToken);
}

/// <summary>
/// Public, documented job-board APIs only — no scraping. Each source asks for attribution:
/// the admin always links to the original posting and shows where it came from.
/// </summary>
public sealed class HttpJobFeedClient(HttpClient http) : IJobFeedClient
{
    private static readonly string[] Searches = [".net", "c#", "angular"];

    public async Task<IReadOnlyList<JobCandidate>> FetchAsync(string feed, CancellationToken cancellationToken)
    {
        var (kind, board) = Split(feed);
        return kind switch
        {
            "remoteok" => JobFeedParsers.RemoteOk(await GetAsync("https://remoteok.com/api", cancellationToken)),
            "remotive" => await SearchAllAsync(q => $"https://remotive.com/api/remote-jobs?category=software-dev&search={q}", JobFeedParsers.Remotive, cancellationToken),
            "himalayas" => await SearchAllAsync(q => $"https://himalayas.app/jobs/api/search?q={q}", JobFeedParsers.Himalayas, cancellationToken),
            "jobicy" => JobFeedParsers.Jobicy(await GetAsync("https://jobicy.com/api/v2/remote-jobs?count=100&industry=dev", cancellationToken)),
            "greenhouse" => JobFeedParsers.Greenhouse(await GetAsync($"https://boards-api.greenhouse.io/v1/boards/{board}/jobs?content=true", cancellationToken), board!),
            "lever" => JobFeedParsers.Lever(await GetAsync($"https://api.lever.co/v0/postings/{board}?mode=json", cancellationToken), board!),
            "ashby" => JobFeedParsers.Ashby(await GetAsync($"https://api.ashbyhq.com/posting-api/job-board/{board}", cancellationToken), board!),
            _ => throw new ArgumentException($"Unknown job feed '{feed}'.")
        };
    }

    private async Task<IReadOnlyList<JobCandidate>> SearchAllAsync(
        Func<string, string> url, Func<JsonElement, IReadOnlyList<JobCandidate>> parse, CancellationToken cancellationToken)
    {
        var all = new List<JobCandidate>();
        foreach (var query in Searches)
        {
            all.AddRange(parse(await GetAsync(url(Uri.EscapeDataString(query)), cancellationToken)));
        }
        return all.DistinctBy(j => j.ExternalId).ToList();
    }

    private async Task<JsonElement> GetAsync(string url, CancellationToken cancellationToken)
    {
        using var response = await http.GetAsync(url, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            throw new HttpRequestException($"{(int)response.StatusCode} {response.ReasonPhrase} from {new Uri(url).Host}");
        }
        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        using var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
        return document.RootElement.Clone();
    }

    public static (string Kind, string? Board) Split(string feed)
    {
        var separator = feed.IndexOf(':');
        return separator < 0 ? (feed.ToLowerInvariant(), null) : (feed[..separator].ToLowerInvariant(), feed[(separator + 1)..]);
    }
}

/// <summary>Pure functions from each provider's JSON to <see cref="JobCandidate"/>. Unit-tested with sample payloads.</summary>
public static partial class JobFeedParsers
{
    private const int MaxDescription = 4000;

    public static IReadOnlyList<JobCandidate> RemoteOk(JsonElement root) =>
        root.ValueKind != JsonValueKind.Array
            ? []
            : root.EnumerateArray()
                .Where(j => j.TryGetProperty("id", out _) && j.TryGetProperty("position", out _))
                .Select(j => new JobCandidate(
                    "remoteok",
                    Str(j, "id"),
                    Str(j, "position"),
                    Str(j, "company"),
                    Str(j, "location") is { Length: > 0 } location ? location : "Remote",
                    Str(j, "url"),
                    Text(Str(j, "description")),
                    Strings(j, "tags"),
                    Salary(Num(j, "salary_min"), Num(j, "salary_max"), "USD"),
                    Date(j, "date")))
                .ToList();

    public static IReadOnlyList<JobCandidate> Remotive(JsonElement root) =>
        Items(root, "jobs").Select(j => new JobCandidate(
            "remotive",
            Str(j, "id"),
            Str(j, "title"),
            Str(j, "company_name"),
            Str(j, "candidate_required_location"),
            Str(j, "url"),
            Text(Str(j, "description")),
            Strings(j, "tags"),
            NullIfEmpty(Str(j, "salary")),
            Date(j, "publication_date"))).ToList();

    public static IReadOnlyList<JobCandidate> Himalayas(JsonElement root) =>
        Items(root, "jobs").Select(j => new JobCandidate(
            "himalayas",
            Str(j, "guid") is { Length: > 0 } guid ? guid : Str(j, "applicationLink"),
            Str(j, "title"),
            Str(j, "companyName"),
            Strings(j, "locationRestrictions") is { Count: > 0 } places ? string.Join(", ", places) : "Worldwide",
            Str(j, "applicationLink"),
            Text(Str(j, "description") is { Length: > 0 } d ? d : Str(j, "excerpt")),
            Strings(j, "categories"),
            Salary(Num(j, "minSalary"), Num(j, "maxSalary"), Str(j, "currency")),
            UnixSeconds(j, "pubDate"))).ToList();

    public static IReadOnlyList<JobCandidate> Jobicy(JsonElement root) =>
        Items(root, "jobs").Select(j => new JobCandidate(
            "jobicy",
            Str(j, "id"),
            Str(j, "jobTitle"),
            Str(j, "companyName"),
            Str(j, "jobGeo"),
            Str(j, "url"),
            Text(Str(j, "jobDescription") is { Length: > 0 } d ? d : Str(j, "jobExcerpt")),
            Strings(j, "jobIndustry"),
            Salary(Num(j, "annualSalaryMin"), Num(j, "annualSalaryMax"), Str(j, "salaryCurrency")),
            Date(j, "pubDate"))).ToList();

    public static IReadOnlyList<JobCandidate> Greenhouse(JsonElement root, string board) =>
        Items(root, "jobs").Select(j => new JobCandidate(
            $"greenhouse:{board}",
            Str(j, "id"),
            Str(j, "title"),
            Str(j, "company_name") is { Length: > 0 } company ? company : board,
            j.TryGetProperty("location", out var location) ? Str(location, "name") : "",
            Str(j, "absolute_url"),
            Text(WebUtility.HtmlDecode(Str(j, "content"))),
            [],
            null,
            Date(j, "first_published") ?? Date(j, "updated_at"))).ToList();

    public static IReadOnlyList<JobCandidate> Lever(JsonElement root, string company) =>
        root.ValueKind != JsonValueKind.Array
            ? []
            : root.EnumerateArray().Select(j =>
            {
                var categories = j.TryGetProperty("categories", out var c) ? c : default;
                var location = categories.ValueKind == JsonValueKind.Object ? Str(categories, "location") : "";
                var workplace = Str(j, "workplaceType");
                return new JobCandidate(
                    $"lever:{company}",
                    Str(j, "id"),
                    Str(j, "text"),
                    company,
                    workplace == "remote" && !location.Contains("remote", StringComparison.OrdinalIgnoreCase) ? $"{location} (remote)".Trim() : location,
                    Str(j, "hostedUrl"),
                    Text(Str(j, "descriptionPlain")),
                    categories.ValueKind == JsonValueKind.Object ? new[] { Str(categories, "team"), Str(categories, "commitment") }.Where(t => t.Length > 0).ToList() : [],
                    null,
                    UnixMilliseconds(j, "createdAt"));
            }).ToList();

    public static IReadOnlyList<JobCandidate> Ashby(JsonElement root, string org) =>
        Items(root, "jobs")
            .Where(j => !j.TryGetProperty("isListed", out var listed) || listed.ValueKind != JsonValueKind.False)
            .Select(j =>
            {
                var location = Str(j, "location");
                if (j.TryGetProperty("isRemote", out var remote) && remote.ValueKind == JsonValueKind.True
                    && !location.Contains("remote", StringComparison.OrdinalIgnoreCase))
                {
                    location = $"{location} (remote)".Trim();
                }
                return new JobCandidate(
                    $"ashby:{org}",
                    Str(j, "id"),
                    Str(j, "title"),
                    org,
                    location,
                    Str(j, "jobUrl"),
                    Text(Str(j, "descriptionPlain")),
                    new[] { Str(j, "department"), Str(j, "team") }.Where(t => t.Length > 0).ToList(),
                    null,
                    Date(j, "publishedAt"));
            }).ToList();

    private static IEnumerable<JsonElement> Items(JsonElement root, string property) =>
        root.ValueKind == JsonValueKind.Object && root.TryGetProperty(property, out var items) && items.ValueKind == JsonValueKind.Array
            ? items.EnumerateArray()
            : [];

    private static string Str(JsonElement element, string property) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty(property, out var value)
            ? value.ValueKind switch
            {
                JsonValueKind.String => value.GetString() ?? "",
                JsonValueKind.Number => value.GetRawText(),
                _ => ""
            }
            : "";

    private static decimal? Num(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var n) && n > 0
            ? n
            : null;

    private static List<string> Strings(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.Array
            ? value.EnumerateArray().Where(v => v.ValueKind == JsonValueKind.String).Select(v => v.GetString()!).Where(s => s.Length > 0).ToList()
            : value.ValueKind == JsonValueKind.String && value.GetString() is { Length: > 0 } single ? [single] : [];

    private static DateTime? Date(JsonElement element, string property) =>
        DateTimeOffset.TryParse(Str(element, property), CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var date)
            ? date.UtcDateTime
            : null;

    private static DateTime? UnixSeconds(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.TryGetInt64(out var seconds)
            ? DateTimeOffset.FromUnixTimeSeconds(seconds).UtcDateTime
            : null;

    private static DateTime? UnixMilliseconds(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.TryGetInt64(out var ms)
            ? DateTimeOffset.FromUnixTimeMilliseconds(ms).UtcDateTime
            : null;

    private static string? Salary(decimal? min, decimal? max, string currency) =>
        (min, max) switch
        {
            (null, null) => null,
            ({ } a, { } b) => $"{Format(a)}–{Format(b)} {currency}".Trim(),
            ({ } a, null) => $"from {Format(a)} {currency}".Trim(),
            (null, { } b) => $"up to {Format(b)} {currency}".Trim()
        };

    private static string Format(decimal value) => value >= 1000 ? $"{value / 1000:0.#}k" : value.ToString("0", CultureInfo.InvariantCulture);

    private static string? NullIfEmpty(string value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    /// <summary>HTML → plain text, trimmed to a size that is plenty for keyword matching and a preview.</summary>
    public static string Text(string html)
    {
        var text = WebUtility.HtmlDecode(Tags().Replace(html, " "));
        text = Spaces().Replace(text, " ").Trim();
        return text.Length <= MaxDescription ? text : text[..MaxDescription];
    }

    [GeneratedRegex("<[^>]+>")]
    private static partial Regex Tags();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
