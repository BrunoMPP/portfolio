import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Article } from '../../core/content';
import { I18n } from '../../core/i18n';
import { Seo } from '../../core/seo';
import { NotFound } from '../not-found/not-found';
import { BrandMark } from '../shared/decor';
import { ShareLinks } from '../shared/share-links';

@Component({
  selector: 'app-article',
  imports: [RouterLink, DatePipe, NotFound, ShareLinks, BrandMark],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (article(); as a) {
      <article class="section">
        <div class="container narrow">
          <a [routerLink]="i18n.link('/blog')" class="back">{{ i18n.t('article.back') }}</a>
          <header class="head">
            <div class="chips">
              @for (t of a.tags; track t) {
                <a class="chip" [routerLink]="i18n.link('/blog')" [queryParams]="{ tag: t }">#{{ t }}</a>
              }
            </div>
            <h1>{{ a.title }}</h1>
            <p class="summary">{{ a.summary }}</p>
            <p class="meta">
              {{ i18n.profile().name }} · <time [attr.datetime]="a.publishedAt">{{ a.publishedAt | date: 'longDate' : undefined : i18n.locale() }}</time>
              · {{ a.readingTimeMinutes }} {{ i18n.t('common.minRead') }}
            </p>
            <span class="squiggle" aria-hidden="true"></span>
          </header>
          @if (a.coverImageUrl) {
            <img class="cover" [src]="a.coverImageUrl" [alt]="a.title" />
          }
          <div class="prose" [innerHTML]="a.contentHtml"></div>
          <app-share-links [url]="a.canonicalUrl" [title]="a.title" />
          <footer class="author">
            <app-brand-mark />
            <div>
              <strong>{{ i18n.profile().name }}</strong>
              <p class="muted">{{ i18n.profile().role }}. {{ i18n.profile().availability }}.</p>
              <a [href]="i18n.profile().links.linkedin">{{ i18n.t('article.connect') }}</a>
            </div>
          </footer>
        </div>
      </article>
    } @else {
      <app-not-found />
    }
  `,
  styles: `
    .narrow { max-width: 760px; }
    .back { display: inline-block; margin-bottom: 28px; font-size: .9rem; text-decoration: none; }
    .head { margin-bottom: 32px; }
    h1 { font-size: clamp(2.1rem, 5vw, 3.1rem); font-weight: 700; letter-spacing: -.02em; margin: 16px 0 12px; }
    .summary { font-size: 1.2rem; color: var(--muted); }
    .meta { font-family: var(--font-mono); font-size: .8rem; color: var(--muted); margin-bottom: 18px; }
    .cover { width: 100%; border-radius: var(--radius); margin-bottom: 32px; border: 1px solid var(--border); }
    .author { display: flex; gap: 16px; align-items: flex-start; margin-top: 48px; padding: 22px; border: 1.5px dashed var(--border); border-radius: var(--radius); }
    .author p { margin: 4px 0 8px; font-size: .95rem; }
  `
})
export class ArticlePage {
  readonly article = input<Article | null>(null);
  protected readonly i18n = inject(I18n);
  private readonly seo = inject(Seo);

  constructor() {
    effect(() => {
      const a = this.article();
      if (a) {
        this.seo.set({
          title: a.title,
          description: a.summary,
          path: `/blog/${a.slug}`,
          canonical: a.canonicalUrl,
          image: a.coverImageUrl,
          type: 'article',
          publishedAt: a.publishedAt,
          modifiedAt: a.updatedAt,
          tags: a.tags
        });
      }
    });
  }
}
