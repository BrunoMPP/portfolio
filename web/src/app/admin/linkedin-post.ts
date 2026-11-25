/** Mirrors LittleText.Hashtags on the API: "ASP.NET Core", "c#" → "#AspNetCore", "#csharp". */
export function toHashtags(tags: string[], max = 5): string {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const tag of tags) {
    const normalized = ({ 'c#': 'csharp', 'f#': 'fsharp', '.net': 'dotnet' } as Record<string, string>)[tag.trim().toLowerCase()]
      ?? tag.trim().toLowerCase();
    const words = normalized
      .split(/[\s\-._/]+/)
      .map(w => w.replace(/[^\p{L}\p{N}]/gu, ''))
      .filter(Boolean);
    if (!words.length) continue;

    const body = words.length === 1 ? words[0] : words.map(w => w[0].toUpperCase() + w.slice(1)).join('');
    const hashtag = `#${body}`;
    if (!seen.has(hashtag.toLowerCase())) {
      seen.add(hashtag.toLowerCase());
      result.push(hashtag);
    }
    if (result.length === max) break;
  }
  return result.join(' ');
}

export function defaultLinkedInPost(summary: string, url: string, tags: string[]): string {
  return `${summary.trim()}\n\n${url}\n\n${toHashtags(tags)}`.trim();
}

/** Opens LinkedIn's composer with the text pre-filled (works without API access). */
export function linkedInComposerUrl(text: string): string {
  return `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;
}
