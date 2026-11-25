using System.Text.RegularExpressions;
using Portfolio.Api.Infrastructure;

namespace Portfolio.Api.Articles;

public static partial class ArticleValidator
{
    public static Dictionary<string, string[]> Validate(ArticleUpsertRequest request, IReadOnlyCollection<string> knownChannels)
    {
        var errors = new Dictionary<string, List<string>>();

        void Add(string field, string message)
        {
            if (!errors.TryGetValue(field, out var list))
            {
                errors[field] = list = [];
            }
            list.Add(message);
        }

        if (string.IsNullOrWhiteSpace(request.Title))
            Add(nameof(request.Title), "Title is required.");
        else if (request.Title.Trim().Length > FieldLimits.Title)
            Add(nameof(request.Title), $"Title must have at most {FieldLimits.Title} characters.");

        if (string.IsNullOrWhiteSpace(request.Summary))
            Add(nameof(request.Summary), "Summary is required (it is used as the SEO description).");
        else if (request.Summary.Trim().Length > FieldLimits.Summary)
            Add(nameof(request.Summary), $"Summary must have at most {FieldLimits.Summary} characters.");

        if (string.IsNullOrWhiteSpace(request.ContentMarkdown))
            Add(nameof(request.ContentMarkdown), "Content is required.");

        if (!string.IsNullOrWhiteSpace(request.Slug)
            && (request.Slug.Length > FieldLimits.Slug || !SlugFormat().IsMatch(request.Slug)))
            Add(nameof(request.Slug), "Slug must contain only lowercase letters, digits and single hyphens.");

        var tags = request.Tags ?? [];
        if (tags.Count > FieldLimits.MaxTags)
            Add(nameof(request.Tags), $"Use at most {FieldLimits.MaxTags} tags.");
        if (tags.Any(t => string.IsNullOrWhiteSpace(t) || t.Trim().Length > FieldLimits.TagLength))
            Add(nameof(request.Tags), $"Tags cannot be empty or longer than {FieldLimits.TagLength} characters.");

        if (!string.IsNullOrWhiteSpace(request.CoverImageUrl)
            && (request.CoverImageUrl.Length > FieldLimits.Url
                || !Uri.TryCreate(request.CoverImageUrl, UriKind.Absolute, out var uri)
                || uri.Scheme is not ("https" or "http")))
            Add(nameof(request.CoverImageUrl), "Cover image must be an absolute http(s) URL.");

        if (request.LinkedInText is { Length: > FieldLimits.LinkedInPost })
            Add(nameof(request.LinkedInText), $"LinkedIn posts have at most {FieldLimits.LinkedInPost} characters.");

        foreach (var channel in request.Channels ?? [])
        {
            if (!knownChannels.Contains(channel, StringComparer.OrdinalIgnoreCase))
                Add(nameof(request.Channels), $"Unknown channel '{channel}'.");
        }

        return errors.ToDictionary(e => ToCamelCase(e.Key), e => e.Value.ToArray());
    }

    private static string ToCamelCase(string name) => char.ToLowerInvariant(name[0]) + name[1..];

    [GeneratedRegex("^[a-z0-9]+(?:-[a-z0-9]+)*$")]
    private static partial Regex SlugFormat();
}
