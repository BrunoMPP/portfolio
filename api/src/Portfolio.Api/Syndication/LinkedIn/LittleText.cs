using System.Text;

namespace Portfolio.Api.Syndication.LinkedIn;

/// <summary>
/// LinkedIn's "little" text format for post commentary. Reserved characters must be backslash-escaped,
/// otherwise LinkedIn may truncate the post (a classic bug with parentheses). "#word" stays a hashtag.
/// https://learn.microsoft.com/linkedin/marketing/community-management/shares/little-text-format
/// </summary>
public static class LittleText
{
    private const string Reserved = @"\|{}@[]()<>#*_~";
    private const int MaxHashtags = 5;

    public static string Escape(string text)
    {
        var builder = new StringBuilder(text.Length + 16);
        for (var i = 0; i < text.Length; i++)
        {
            var c = text[i];
            var isHashtag = c == '#' && i + 1 < text.Length && char.IsLetterOrDigit(text[i + 1])
                && (i == 0 || char.IsWhiteSpace(text[i - 1]));

            if (Reserved.Contains(c) && !isHashtag)
            {
                builder.Append('\\');
            }
            builder.Append(c);
        }
        return builder.ToString();
    }

    /// <summary>"ASP.NET Core", "c#" → "#AspNetCore", "#csharp".</summary>
    public static string Hashtags(IEnumerable<string> tags) =>
        string.Join(' ', tags
            .Select(ToHashtag)
            .Where(tag => tag.Length > 1)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(MaxHashtags));

    private static string ToHashtag(string tag)
    {
        var normalized = tag.Trim().ToLowerInvariant() switch
        {
            "c#" => "csharp",
            "f#" => "fsharp",
            ".net" => "dotnet",
            var other => other
        };

        var words = normalized.Split([' ', '-', '.', '_', '/'], StringSplitOptions.RemoveEmptyEntries)
            .Select(w => new string(w.Where(char.IsLetterOrDigit).ToArray()))
            .Where(w => w.Length > 0)
            .ToArray();

        // Single words keep their case as typed; multi-word tags become PascalCase for readability.
        var body = words.Length == 1
            ? words[0]
            : string.Concat(words.Select(w => char.ToUpperInvariant(w[0]) + w[1..]));
        return "#" + body;
    }

    /// <summary>Default post text when the author did not write one.</summary>
    public static string DefaultPost(SyndicationContent content) =>
        $"{content.Summary}\n\n{content.CanonicalUrl}\n\n{Hashtags(content.Tags)}".TrimEnd();
}
