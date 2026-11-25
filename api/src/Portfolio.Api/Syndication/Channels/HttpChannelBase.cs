using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Portfolio.Api.Syndication.Channels;

public abstract class HttpChannelBase(HttpClient http)
{
    protected HttpClient Http { get; } = http;

    protected abstract string PlatformName { get; }

    protected async Task<JsonElement> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        using var response = await SendCheckedAsync(request, cancellationToken);

        if (response.StatusCode == HttpStatusCode.NoContent || response.Content.Headers.ContentLength == 0)
        {
            return default;
        }

        return await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken);
    }

    /// <summary>Sends the request and turns failures into <see cref="SyndicationException"/>. The caller disposes the response.</summary>
    protected async Task<HttpResponseMessage> SendCheckedAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        HttpResponseMessage response;
        try
        {
            response = await Http.SendAsync(request, cancellationToken);
        }
        catch (HttpRequestException ex)
        {
            throw new SyndicationException($"{PlatformName} is unreachable: {ex.Message}", isTransient: true, ex);
        }

        if (!response.IsSuccessStatusCode)
        {
            using (response)
            {
                var body = await response.Content.ReadAsStringAsync(cancellationToken);
                throw new SyndicationException(
                    $"{PlatformName} returned {(int)response.StatusCode} {response.ReasonPhrase}: {Shorten(body)}",
                    IsTransient(response.StatusCode));
            }
        }

        return response;
    }

    private static bool IsTransient(HttpStatusCode status) =>
        status is HttpStatusCode.RequestTimeout or HttpStatusCode.TooManyRequests || (int)status >= 500;

    private static string Shorten(string body) => body.Length <= 300 ? body : body[..300] + "…";
}
