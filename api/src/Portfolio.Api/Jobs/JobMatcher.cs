using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Portfolio.Api.Jobs;

public sealed record JobMatch(int Score, IReadOnlyList<string> Matched, IReadOnlyList<string> Reasons);

/// <summary>
/// Explainable, rule-based fit score (0–100). Every point comes with a human-readable reason,
/// so the admin can see why a job ranks where it does and tune the keywords.
/// </summary>
public static partial class JobMatcher
{
    private static readonly string[] SeniorTitles = ["senior", "sr", "lead", "staff", "principal", "specialist", "tech lead"];
    private static readonly string[] MidTitles = ["mid", "pleno", "intermediate"];
    private static readonly string[] UsOnlyPatterns =
    [
        "us only", "usa only", "u.s. only", "united states only", "must reside in the us", "must be located in the us",
        "us citizens", "u.s. citizens", "us-based only", "only us"
    ];
    private static readonly string[] UsLocations = ["united states", "usa", "us", "u.s."];

    /// <summary>"Remote" without a country: neither a bonus nor a penalty.</summary>
    private static readonly string[] NeutralLocations = ["remote", "remoto", "hybrid", "hibrido", "multiple locations"];

    private static readonly string[] NonEngineeringTitles =
    [
        "designer", "ux", "ui", "product manager", "product owner", "recruiter", "talent", "sales", "marketing",
        "account executive", "customer success", "support specialist", "copywriter"
    ];

    public static JobMatch Score(JobCandidate job, JobSearchSettings settings, DateTime now)
    {
        var title = Normalize(job.Title);
        var location = Normalize(job.Location);
        var text = Normalize($"{job.Title} {string.Join(' ', job.Tags)} {job.Description}");
        var reasons = new List<string>();
        var matched = new List<string>();
        var score = 0;

        var primaryInTitle = settings.PrimaryKeywords.Where(k => Contains(title, k)).ToList();
        var primaryInText = settings.PrimaryKeywords.Where(k => Contains(text, k)).ToList();
        if (primaryInText.Count == 0)
        {
            return new JobMatch(0, [], ["None of your main technologies are mentioned."]);
        }
        matched.AddRange(primaryInText);

        // The title is the strongest signal: "React developer — .NET is a plus" is not a .NET job.
        var inTitle = primaryInTitle.Count > 0;
        if (inTitle)
        {
            score += 40 + Math.Min(10, 5 * (primaryInTitle.Count - 1));
            reasons.Add($"Title mentions {string.Join(", ", primaryInTitle)}.");
        }
        else
        {
            score += 8 + Math.Min(6, 3 * (primaryInText.Count - 1));
            reasons.Add($"Only the description mentions {string.Join(", ", primaryInText)}.");
        }

        if (NonEngineeringTitles.Any(t => Contains(title, t)))
        {
            score -= 30;
            reasons.Add("Not an engineering role.");
        }

        var bonus = settings.BonusKeywords.Where(k => Contains(text, k)).ToList();
        if (bonus.Count > 0)
        {
            score += Math.Min(15, 3 * bonus.Count);
            matched.AddRange(bonus);
            reasons.Add($"Also asks for {string.Join(", ", bonus.Take(5))}.");
        }

        if (SeniorTitles.Any(s => Contains(title, s)))
        {
            score += inTitle ? 15 : 5;
            reasons.Add("Senior-level role.");
        }
        else if (MidTitles.Any(s => Contains(title, s)))
        {
            score += 5;
            reasons.Add("Mid-level role.");
        }

        var excluded = settings.ExcludeKeywords.Where(k => Contains(title, k)).ToList();
        if (excluded.Count > 0)
        {
            score -= 40;
            reasons.Add($"Title says {string.Join(", ", excluded)}.");
        }

        var locationText = $"{location} {text}";
        var eligible = settings.EligibleLocations.Where(l => Contains(location, l)).ToList();
        var usOnly = UsOnlyPatterns.Any(p => locationText.Contains(p, StringComparison.Ordinal))
            || UsLocations.Any(l => location.Trim() == l);

        if (eligible.Count > 0)
        {
            score += 15;
            reasons.Add($"Open to {string.Join(", ", eligible)}.");
        }
        else if (usOnly)
        {
            score -= 20;
            reasons.Add("Looks restricted to the US.");
        }
        else if (location.Length > 0 && !NeutralLocations.Any(l => Contains(location, l)))
        {
            score -= 15;
            reasons.Add($"Location restricted to {Shorten(job.Location, 60)}.");
        }

        if (job.PostedAt is { } posted)
        {
            var age = now - posted;
            if (age <= TimeSpan.FromDays(7))
            {
                score += 5;
                reasons.Add("Posted this week.");
            }
            else if (age > TimeSpan.FromDays(45))
            {
                score -= 10;
                reasons.Add("Posted more than 45 days ago.");
            }
        }

        return new JobMatch(Math.Clamp(score, 0, 100), matched.Distinct().ToList(), reasons);
    }

    private static string Shorten(string text, int max) => text.Length <= max ? text : text[..max].TrimEnd() + "…";

    /// <summary>Lowercase, accents removed ("São Paulo" → "sao paulo"), whitespace collapsed.</summary>
    public static string Normalize(string text)
    {
        var decomposed = text.ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var builder = new StringBuilder(decomposed.Length);
        foreach (var c in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
            {
                builder.Append(c);
            }
        }
        return Whitespace().Replace(builder.ToString(), " ");
    }

    /// <summary>Keyword match with "word" boundaries that also work for ".net" and "c#".</summary>
    private static bool Contains(string normalizedText, string keyword)
    {
        var k = Normalize(keyword).Trim();
        if (k.Length == 0)
        {
            return false;
        }

        var index = 0;
        while ((index = normalizedText.IndexOf(k, index, StringComparison.Ordinal)) >= 0)
        {
            var before = index == 0 ? ' ' : normalizedText[index - 1];
            var afterIndex = index + k.Length;
            var after = afterIndex >= normalizedText.Length ? ' ' : normalizedText[afterIndex];
            if (!char.IsLetterOrDigit(before) && !char.IsLetterOrDigit(after))
            {
                return true;
            }
            index++;
        }
        return false;
    }

    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();
}
