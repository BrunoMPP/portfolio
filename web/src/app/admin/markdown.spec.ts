import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
  it('renders GitHub-flavored markdown', () => {
    const html = renderMarkdown('## Title\n\n| a | b |\n|---|---|\n| 1 | 2 |');

    expect(html).toContain('<h2>Title</h2>');
    expect(html).toContain('<table>');
  });

  it('highlights fenced code blocks by language', () => {
    const html = renderMarkdown('```csharp\npublic sealed record Engineer(string Name);\n```');

    expect(html).toContain('class="hljs language-csharp"');
    expect(html).toContain('hljs-keyword');
  });

  it('falls back to plain text for unknown languages', () => {
    const html = renderMarkdown('```cobol\nDISPLAY "HELLO".\n```');

    expect(html).toContain('<pre><code');
    expect(html).not.toContain('hljs-keyword');
  });
});
