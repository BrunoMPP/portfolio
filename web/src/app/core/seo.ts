import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { SITE_URL } from './config';
import { I18n } from './i18n';
import { PROFILE } from '../profile/profile';

export interface PageMeta {
  title: string;
  description: string;
  /** Path without the language prefix, e.g. "/blog". */
  path: string;
  /** Overrides the canonical URL (articles and projects always point to the English page). */
  canonical?: string;
  image?: string | null;
  type?: 'website' | 'article';
  publishedAt?: string;
  modifiedAt?: string;
  tags?: string[];
}

/** Title, description, canonical, hreflang, Open Graph (LinkedIn previews) and JSON-LD, rendered at build time. */
@Injectable({ providedIn: 'root' })
export class Seo {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly i18n = inject(I18n);

  set(page: PageMeta): void {
    const englishUrl = `${SITE_URL}${page.path}`;
    const portugueseUrl = `${SITE_URL}${page.path === '/' ? '/pt' : `/pt${page.path}`}`;
    const url = page.canonical ?? (this.i18n.lang() === 'pt' ? portugueseUrl : englishUrl);
    const fullTitle = page.path === '/' ? page.title : `${page.title} · ${PROFILE.name}`;

    this.title.setTitle(fullTitle);
    this.meta.removeTag("name='robots'");
    this.tag('name', 'description', page.description);
    this.tag('property', 'og:title', page.title);
    this.tag('property', 'og:description', page.description);
    this.tag('property', 'og:url', url);
    this.tag('property', 'og:type', page.type ?? 'website');
    this.tag('property', 'og:site_name', PROFILE.name);
    this.tag('property', 'og:locale', this.i18n.lang() === 'pt' ? 'pt_BR' : 'en_US');
    this.tag('name', 'twitter:card', page.image ? 'summary_large_image' : 'summary');
    this.tag('name', 'twitter:title', page.title);
    this.tag('name', 'twitter:description', page.description);

    if (page.image) {
      this.tag('property', 'og:image', page.image);
    } else {
      this.meta.removeTag("property='og:image'");
    }

    this.link('canonical', url);
    this.link('alternate', englishUrl, 'en');
    this.link('alternate', portugueseUrl, 'pt-BR');
    this.link('alternate', englishUrl, 'x-default');
    this.jsonLd(page, url);
  }

  private tag(attr: 'name' | 'property', key: string, content: string): void {
    this.meta.updateTag({ [attr]: key, content }, `${attr}='${key}'`);
  }

  private link(rel: string, href: string, hreflang?: string): void {
    const selector = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`;
    let link = this.document.head.querySelector<HTMLLinkElement>(selector);
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', rel);
      if (hreflang) link.setAttribute('hreflang', hreflang);
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', href);
  }

  private jsonLd(page: PageMeta, url: string): void {
    const data = page.type === 'article'
      ? {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: page.title,
          description: page.description,
          url,
          image: page.image ?? undefined,
          datePublished: page.publishedAt,
          dateModified: page.modifiedAt,
          keywords: page.tags?.join(', '),
          author: { '@type': 'Person', name: PROFILE.name, url: SITE_URL }
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: PROFILE.name,
          jobTitle: PROFILE.role,
          url: SITE_URL,
          sameAs: [PROFILE.links.linkedin, PROFILE.links.github].filter(Boolean)
        };

    let script = this.document.head.querySelector<HTMLScriptElement>('script[data-seo="jsonld"]');
    if (!script) {
      script = this.document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo', 'jsonld'); // `dataset` is not available in the server DOM.
      this.document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(data);
  }
}
