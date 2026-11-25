import { defaultLinkedInPost, linkedInComposerUrl, toHashtags } from './linkedin-post';

describe('LinkedIn post helpers', () => {
  it('builds hashtags like the API does', () => {
    expect(toHashtags(['dotnet', 'C#', 'ASP.NET Core', 'dotnet'])).toBe('#dotnet #csharp #AspNetCore');
    expect(toHashtags(['event-driven', 'sql server'])).toBe('#EventDriven #SqlServer');
  });

  it('caps the number of hashtags', () => {
    expect(toHashtags(['a1', 'b2', 'c3', 'd4', 'e5', 'f6']).split(' ')).toHaveLength(5);
  });

  it('builds the default post', () => {
    expect(defaultLinkedInPost('Short summary.', 'https://site.dev/blog/x', ['dotnet']))
      .toBe('Short summary.\n\nhttps://site.dev/blog/x\n\n#dotnet');
  });

  it('encodes the composer url', () => {
    expect(linkedInComposerUrl('a & b #c')).toBe('https://www.linkedin.com/feed/?shareActive=true&text=a%20%26%20b%20%23c');
  });
});
