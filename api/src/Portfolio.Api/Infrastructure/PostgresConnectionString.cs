using Npgsql;

namespace Portfolio.Api.Infrastructure;

/// <summary>
/// Neon, Supabase and most hosts hand out "postgresql://user:pass@host/db?sslmode=require" URIs,
/// which Npgsql does not accept. Converts them to Npgsql's keyword format; anything else passes through.
/// </summary>
public static class PostgresConnectionString
{
    public static string Normalize(string connectionString)
    {
        var value = connectionString.Trim();
        if (!value.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase)
            && !value.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
        {
            return value;
        }

        var uri = new Uri(value);
        var credentials = uri.UserInfo.Split(':', 2);
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Database = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
            Username = Uri.UnescapeDataString(credentials[0]),
            Password = credentials.Length > 1 ? Uri.UnescapeDataString(credentials[1]) : null,
            SslMode = SslMode.Require
        };

        foreach (var pair in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var parts = pair.Split('=', 2);
            var key = Uri.UnescapeDataString(parts[0]).ToLowerInvariant();
            var setting = parts.Length > 1 ? Uri.UnescapeDataString(parts[1]) : "";

            switch (key)
            {
                case "sslmode" when Enum.TryParse<SslMode>(setting.Replace("-", ""), ignoreCase: true, out var sslMode):
                    builder.SslMode = sslMode;
                    break;
                case "channel_binding" when Enum.TryParse<ChannelBinding>(setting, ignoreCase: true, out var binding):
                    builder.ChannelBinding = binding;
                    break;
            }
        }

        return builder.ConnectionString;
    }
}
