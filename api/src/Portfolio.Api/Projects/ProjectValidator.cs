using Portfolio.Api.Common;
using Portfolio.Api.Infrastructure;

namespace Portfolio.Api.Projects;

public static class ProjectValidator
{
    private const int MaxTechStack = 15;
    private const int MaxHighlights = 5;
    private const int HighlightLength = 200;

    public static Dictionary<string, string[]> Validate(ProjectUpsertRequest request)
    {
        var errors = new ValidationErrors();

        errors.RequireText(nameof(request.Title), request.Title, FieldLimits.Title);
        errors.RequireText(nameof(request.Summary), request.Summary, FieldLimits.Summary);
        errors.RequireText(nameof(request.ContentMarkdown), request.ContentMarkdown, maxLength: null);
        errors.OptionalSlug(nameof(request.Slug), request.Slug);
        errors.OptionalUrl(nameof(request.RepoUrl), request.RepoUrl);
        errors.OptionalUrl(nameof(request.LiveUrl), request.LiveUrl);
        errors.OptionalUrl(nameof(request.CoverImageUrl), request.CoverImageUrl);

        if (request.Role is { Length: > FieldLimits.Title })
            errors.Add(nameof(request.Role), $"Role must have at most {FieldLimits.Title} characters.");

        var stack = request.TechStack ?? [];
        if (stack.Count > MaxTechStack || stack.Any(t => string.IsNullOrWhiteSpace(t) || t.Length > FieldLimits.TagLength))
            errors.Add(nameof(request.TechStack), $"Use up to {MaxTechStack} technologies, each with at most {FieldLimits.TagLength} characters.");

        var highlights = request.Highlights ?? [];
        if (highlights.Count > MaxHighlights || highlights.Any(h => string.IsNullOrWhiteSpace(h) || h.Length > HighlightLength))
            errors.Add(nameof(request.Highlights), $"Use up to {MaxHighlights} highlights, each with at most {HighlightLength} characters.");

        return errors.ToDictionary();
    }
}
