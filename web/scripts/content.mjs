// Build-time content pipeline: API → static JSON (with pre-rendered HTML) + RSS + sitemap.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import csharp from 'highlight.js/lib/languages/csharp';
import css from 'highlight.js/lib/languages/css';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import plaintext from 'highlight.js/lib/languages/plaintext';
import powershell from 'highlight.js/lib/languages/powershell';
import scss from 'highlight.js/lib/languages/scss';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';

// Keep in sync with src/app/admin/markdown.ts (the editor preview).
const languages = { bash, csharp, css, dockerfile, javascript, json, plaintext, powershell, scss, sql, typescript, xml, yaml };
for (const [name, language] of Object.entries(languages)) {
  hljs.registerLanguage(name, language);
}

const marked = new Marked(
  markedHighlight({
    emptyLangClass: 'hljs',
    langPrefix: 'hljs language-',
    highlight: (code, lang) => hljs.highlight(code, { language: hljs.getLanguage(lang) ? lang : 'plaintext' }).value
  }),
  { gfm: true }
);

export const DATA_DIR = join(process.cwd(), 'public', 'data');
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Everything the static site needs: published articles and projects. */
export async function fetchContent(apiUrl, options) {
  // Sequential on purpose: the first call wakes a sleeping free-tier API, the second is then fast.
  const articles = await fetchJson(apiUrl, '/api/articles/export', options);
  const projects = await fetchJson(apiUrl, '/api/projects/export', options);
  return { articles, projects };
}

/** The API may be asleep on a free tier: generous timeout plus retries. */
async function fetchJson(apiUrl, path, { attempts = 4, timeoutMs = 90_000 } = {}) {
  const url = `${apiUrl.replace(/\/$/, '')}${path}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} from ${url}`);
      }
      return await response.json();
    } catch (error) {
      if (attempt >= attempts) {
        throw error;
      }
      console.warn(`[content] ${error.message ?? error} — retrying in ${attempt * 5}s (${attempt}/${attempts})`);
      await sleep(attempt * 5000);
    }
  }
}

export async function writeContent({ articles = [], projects = [] }) {
  await rm(DATA_DIR, { recursive: true, force: true });

  const writtenArticles = await writeCollection('articles', articles, a => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    summary: a.summary,
    tags: a.tags,
    coverImageUrl: a.coverImageUrl,
    publishedAt: a.publishedAt,
    readingTimeMinutes: a.readingTimeMinutes
  }));

  const writtenProjects = await writeCollection('projects', projects, p => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    summary: p.summary,
    techStack: p.techStack,
    highlights: p.highlights,
    role: p.role,
    repoUrl: p.repoUrl,
    liveUrl: p.liveUrl,
    coverImageUrl: p.coverImageUrl,
    featured: p.featured,
    publishedAt: p.publishedAt
  }));

  console.log(`[content] wrote ${writtenArticles.length} article(s) and ${writtenProjects.length} project(s) to public/data`);
  return { articles: writtenArticles, projects: writtenProjects };
}

/** data/{name}.json holds the list; data/{name}/{slug}.json holds each item with its Markdown rendered to HTML. */
async function writeCollection(name, items, toSummary) {
  await mkdir(join(DATA_DIR, name), { recursive: true });
  const valid = items.filter(item => SLUG.test(item.slug));

  await writeFile(join(DATA_DIR, `${name}.json`), JSON.stringify(valid.map(toSummary)));
  for (const item of valid) {
    const { contentMarkdown, ...rest } = item;
    await writeFile(
      join(DATA_DIR, name, `${item.slug}.json`),
      JSON.stringify({ ...rest, contentHtml: marked.parse(contentMarkdown ?? '', { async: false }) })
    );
  }
  return valid;
}

const escapeXml = value =>
  String(value ?? '').replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

export function buildRss(articles, siteUrl, { title, description }) {
  const items = articles
    .map(a => `    <item>
      <title>${escapeXml(a.title)}</title>
      <link>${siteUrl}/blog/${a.slug}</link>
      <guid isPermaLink="true">${siteUrl}/blog/${a.slug}</guid>
      <pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>
      <description>${escapeXml(a.summary)}</description>
${a.tags.map(t => `      <category>${escapeXml(t)}</category>`).join('\n')}
    </item>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${siteUrl}/blog</link>
    <description>${escapeXml(description)}</description>
    <language>en</language>
    <atom:link href="${siteUrl}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

export function buildSitemap({ articles, projects }, siteUrl) {
  const urls = [
    { loc: `${siteUrl}/` },
    { loc: `${siteUrl}/projects` },
    { loc: `${siteUrl}/blog` },
    { loc: `${siteUrl}/architecture` },
    // Portuguese versions of the translated pages (article and project bodies are canonical in one language).
    { loc: `${siteUrl}/pt` },
    { loc: `${siteUrl}/pt/projects` },
    { loc: `${siteUrl}/pt/blog` },
    { loc: `${siteUrl}/pt/architecture` },
    ...projects.map(p => ({ loc: `${siteUrl}/projects/${p.slug}`, lastmod: p.updatedAt ?? p.publishedAt })),
    ...articles.map(a => ({ loc: `${siteUrl}/blog/${a.slug}`, lastmod: a.updatedAt ?? a.publishedAt }))
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`;
}
