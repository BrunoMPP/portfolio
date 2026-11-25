using System.Text.RegularExpressions;
using Portfolio.Api.Infrastructure;

namespace Portfolio.Api.Common;

/// <summary>Collects field errors and returns them in the shape expected by ValidationProblem (camelCase keys).</summary>
public sealed partial class ValidationErrors
{
    private readonly Dictionary<string, List<string>> _errors = new();

    public void Add(string field, string message)
    {
        if (!_errors.TryGetValue(field, out var messages))
        {
            _errors[field] = messages = [];
        }
        messages.Add(message);
    }

    public void RequireText(string field, string? value, int? maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
            Add(field, $"{Humanize(field)} is required.");
        else if (maxLength is { } max && value.Trim().Length > max)
            Add(field, $"{Humanize(field)} must have at most {max} characters.");
    }

    public void OptionalSlug(string field, string? value)
    {
        if (!string.IsNullOrWhiteSpace(value) && (value.Length > FieldLimits.Slug || !SlugFormat().IsMatch(value)))
            Add(field, "Slug must contain only lowercase letters, digits and single hyphens.");
    }

    public void OptionalUrl(string field, string? value)
    {
        if (!string.IsNullOrWhiteSpace(value)
            && (value.Length > FieldLimits.Url
                || !Uri.TryCreate(value, UriKind.Absolute, out var uri)
                || uri.Scheme is not ("https" or "http")))
            Add(field, $"{Humanize(field)} must be an absolute http(s) URL.");
    }

    public Dictionary<string, string[]> ToDictionary() =>
        _errors.ToDictionary(e => char.ToLowerInvariant(e.Key[0]) + e.Key[1..], e => e.Value.ToArray());

    private static string Humanize(string field) => CamelWords().Replace(field, " $1").Trim();

    [GeneratedRegex("^[a-z0-9]+(?:-[a-z0-9]+)*$")]
    private static partial Regex SlugFormat();

    [GeneratedRegex("(?<=[a-z])([A-Z])")]
    private static partial Regex CamelWords();
}
