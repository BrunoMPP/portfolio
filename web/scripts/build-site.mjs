// Production build of the static site.
//   API_URL=https://your-api.onrender.com SITE_URL=https://yourname.dev node scripts/build-site.mjs
// Output: dist/web/browser — upload it to Cloudflare Pages / Netlify (both read _redirects and _headers).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, rename, rmdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildRss, buildSitemap, fetchContent, writeContent } from './content.mjs';

const required = name => {
  const value = process.env[name]?.trim().replace(/\/$/, '');
  if (!value) {
    console.error(`Missing environment variable ${name}`);
    process.exit(1);
  }
  return value;
};

const apiUrl = required('API_URL');
const siteUrl = required('SITE_URL');
const outDir = join(process.cwd(), 'dist', 'web', 'browser');

// 1. Content
const content = await writeContent(await fetchContent(apiUrl));
const { articles } = content;

// 2. Angular build (prerenders every page, including one per article and per project)
const ng = join(process.cwd(), 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
const build = spawnSync(process.execPath, [
  ng, 'build',
  '--define', `ngApiUrl=${JSON.stringify(apiUrl)}`,
  '--define', `ngSiteUrl=${JSON.stringify(siteUrl)}`
], { stdio: 'inherit' });
if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

// 3. Clean URLs: blog/my-post/index.html → blog/my-post.html, served at /blog/my-post (no trailing-slash redirect),
//    which matches the canonical URLs sent to dev.to and Medium.
async function flatten(dir, isRoot) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      await flatten(join(dir, entry.name), false);
    }
  }
  const index = join(dir, 'index.html');
  if (!isRoot && existsSync(index)) {
    await rename(index, `${dir}.html`);
    if ((await readdir(dir)).length === 0) {
      await rmdir(dir);
    }
  }
}
await flatten(outDir, true);

// 4. Hosting rules, feeds and SEO files
if (!existsSync(join(outDir, 'index.csr.html'))) {
  console.error('index.csr.html not found: the admin SPA fallback would break.');
  process.exit(1);
}

// Cloudflare Pages serves "/index.csr" from index.csr.html and redirects any "*.html" URL to its extension-less form,
// so the rewrite target must be extension-less (Netlify accepts both).
await writeFile(join(outDir, '_redirects'), [
  '/admin /index.csr 200',
  '/admin/* /index.csr 200',
  ''
].join('\n'));

await writeFile(join(outDir, '_headers'), [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  X-Frame-Options: DENY',
  '/data/*',
  '  Cache-Control: public, max-age=60, must-revalidate',
  '/admin*',
  '  X-Robots-Tag: noindex',
  ''
].join('\n'));

await writeFile(join(outDir, 'robots.txt'), `User-agent: *\nDisallow: /admin\nSitemap: ${siteUrl}/sitemap.xml\n`);
await writeFile(join(outDir, 'sitemap.xml'), buildSitemap(content, siteUrl));
await writeFile(join(outDir, 'rss.xml'), buildRss(articles, siteUrl, {
  title: 'Bruno Magalhães — Blog',
  description: 'Articles about C#, .NET, Angular, SQL and software architecture.'
}));

console.log(`\n✔ Static site ready in dist/web/browser (${articles.length} article(s), ${content.projects.length} project(s)).`);
