import { PrerenderFallback, RenderMode, ServerRoute } from '@angular/ssr';
import { readPublishedSlugs } from './core/file-content-source';

const slugs = (collection: 'articles' | 'projects') => async () =>
  (await readPublishedSlugs(collection)).map(slug => ({ slug }));

export const serverRoutes: ServerRoute[] = [
  // Admin is a client-side app: never prerendered, served through index.csr.html (see scripts/build-site.mjs).
  { path: 'admin', renderMode: RenderMode.Client },
  { path: 'admin/**', renderMode: RenderMode.Client },
  // One page per article and project, in English and Portuguese.
  { path: 'blog/:slug', renderMode: RenderMode.Prerender, fallback: PrerenderFallback.None, getPrerenderParams: slugs('articles') },
  { path: 'projects/:slug', renderMode: RenderMode.Prerender, fallback: PrerenderFallback.None, getPrerenderParams: slugs('projects') },
  { path: 'pt/blog/:slug', renderMode: RenderMode.Prerender, fallback: PrerenderFallback.None, getPrerenderParams: slugs('articles') },
  { path: 'pt/projects/:slug', renderMode: RenderMode.Prerender, fallback: PrerenderFallback.None, getPrerenderParams: slugs('projects') },
  { path: '**', renderMode: RenderMode.Prerender }
];
