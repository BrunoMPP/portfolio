using System.Text;

namespace Portfolio.Api.Auth;

/// <summary>Reads the admin password from the console without echoing it (and without leaving it in shell history).</summary>
public static class PasswordPrompt
{
    private const int MinLength = 12;

    public static string? ReadTwice()
    {
        var first = Read($"Admin password (min {MinLength} characters): ");
        if (first.Length < MinLength)
        {
            Console.Error.WriteLine($"Too short: use at least {MinLength} characters.");
            return null;
        }

        var second = Read("Repeat the password: ");
        if (first != second)
        {
            Console.Error.WriteLine("The passwords do not match.");
            return null;
        }
        return first;
    }

    private static string Read(string label)
    {
        Console.Write(label);
        var builder = new StringBuilder();
        while (true)
        {
            var key = Console.ReadKey(intercept: true);
            if (key.Key == ConsoleKey.Enter)
            {
                Console.WriteLine();
                return builder.ToString();
            }
            if (key.Key == ConsoleKey.Backspace)
            {
                if (builder.Length > 0)
                {
                    builder.Length--;
                    Console.Write("\b \b");
                }
                continue;
            }
            if (!char.IsControl(key.KeyChar))
            {
                builder.Append(key.KeyChar);
                Console.Write('*');
            }
        }
    }
}
