using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

namespace Portfolio.Api.Common;

public static partial class SlugGenerator
{
    private const int MaxLength = 100;

    /// <summary>"Entendendo o Outbox Pattern em C#" → "entendendo-o-outbox-pattern-em-csharp".</summary>
    public static string From(string text)
    {
        var lower = text.Trim().ToLowerInvariant();
        lower = CSharp().Replace(lower, "csharp");
        lower = FSharp().Replace(lower, "fsharp");
        lower = DotNet().Replace(lower, "dotnet");

        var decomposed = lower.Normalize(NormalizationForm.FormD);
        var builder = new StringBuilder(decomposed.Length);
        foreach (var c in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
            {
                builder.Append(c);
            }
        }

        var slug = NonAlphanumeric().Replace(builder.ToString(), "-").Trim('-');
        if (slug.Length > MaxLength)
        {
            slug = slug[..MaxLength].TrimEnd('-');
        }

        return slug.Length == 0 ? "artigo" : slug;
    }

    /// <summary>Slug from the title, suffixed with -2, -3… when already taken in <paramref name="existingSlugs"/>.</summary>
    public static async Task<string> UniqueAsync(IQueryable<string> existingSlugs, string title, CancellationToken cancellationToken)
    {
        var baseSlug = From(title);
        var taken = await existingSlugs
            .Where(s => s == baseSlug || s.StartsWith(baseSlug + "-"))
            .ToListAsync(cancellationToken);

        if (!taken.Contains(baseSlug))
        {
            return baseSlug;
        }

        var suffix = 2;
        while (taken.Contains($"{baseSlug}-{suffix}"))
        {
            suffix++;
        }
        return $"{baseSlug}-{suffix}";
    }

    [GeneratedRegex(@"c#")]
    private static partial Regex CSharp();

    [GeneratedRegex(@"f#")]
    private static partial Regex FSharp();

    [GeneratedRegex(@"(?<![a-z0-9])\.net\b")]
    private static partial Regex DotNet();

    [GeneratedRegex(@"[^a-z0-9]+")]
    private static partial Regex NonAlphanumeric();
}
