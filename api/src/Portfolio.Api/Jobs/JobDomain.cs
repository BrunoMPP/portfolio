namespace Portfolio.Api.Jobs;

public enum JobStatus
{
    New,
    Saved,
    Applied,
    Interviewing,
    Offer,
    Rejected,
    Dismissed
}

/// <summary>A job found on a public job board, scored against the author's profile.</summary>
public sealed class JobPosting
{
    public Guid Id { get; init; } = Guid.CreateVersion7();

    /// <summary>Feed it came from: remoteok, remotive, himalayas, jobicy, greenhouse:stone, ashby:deel…</summary>
    public required string Source { get; init; }
    public required string ExternalId { get; init; }

    public required string Title { get; set; }
    public required string Company { get; set; }
    public string Location { get; set; } = "";
    public required string Url { get; set; }
    public string Description { get; set; } = "";
    public List<string> Tags { get; set; } = [];
    public string? Salary { get; set; }
    public DateTime? PostedAt { get; set; }

    public int Score { get; set; }
    public List<string> MatchedKeywords { get; set; } = [];
    public List<string> Reasons { get; set; } = [];

    public JobStatus Status { get; set; } = JobStatus.New;
    public string? Notes { get; set; }
    public DateTime FirstSeenAt { get; init; }
    public DateTime LastSeenAt { get; set; }
    public DateTime StatusChangedAt { get; set; }
}

/// <summary>What "a good job for me" means. Single row, editable in the admin.</summary>
public sealed class JobSearchSettings
{
    public const int SingletonId = 1;

    public int Id { get; init; } = SingletonId;

    /// <summary>At least one must appear for a job to be considered.</summary>
    public List<string> PrimaryKeywords { get; set; } = [".net", "dotnet", "c#", "csharp", "asp.net", "angular"];

    public List<string> BonusKeywords { get; set; } =
    [
        "sql server", "azure", "microservices", "rabbitmq", "kafka", "redis", "docker", "kubernetes",
        "typescript", "entity framework", "fintech", "payments", "e-commerce"
    ];

    /// <summary>Checked against the job title only ("mentor junior engineers" in a description is fine).</summary>
    public List<string> ExcludeKeywords { get; set; } = ["junior", "jr", "intern", "internship", "trainee", "estagio", "estagiario"];

    public List<string> EligibleLocations { get; set; } =
    [
        "worldwide", "anywhere", "global", "latam", "latin america", "south america", "americas", "brazil", "brasil", "sao paulo"
    ];

    /// <summary>Company career boards: greenhouse:{token}, lever:{company}, ashby:{org}.</summary>
    public List<string> Companies { get; set; } =
    [
        "greenhouse:stone", "greenhouse:ebanx", "greenhouse:vtex", "greenhouse:wildlifestudios", "greenhouse:nubank",
        "greenhouse:gitlab", "greenhouse:remotecom", "greenhouse:automatticcareers", "ashby:deel", "ashby:ramp"
    ];

    /// <summary>Aggregators to query, plus "companies" for the boards above.</summary>
    public List<string> EnabledSources { get; set; } = ["remoteok", "remotive", "himalayas", "jobicy", "companies"];

    public int MinScore { get; set; } = 45;
    public DateTime? LastRefreshAt { get; set; }
}

/// <summary>A normalized job as read from a feed, before scoring.</summary>
public sealed record JobCandidate(
    string Source,
    string ExternalId,
    string Title,
    string Company,
    string Location,
    string Url,
    string Description,
    IReadOnlyList<string> Tags,
    string? Salary,
    DateTime? PostedAt);
