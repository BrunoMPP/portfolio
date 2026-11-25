import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ArticleSummary } from '../../core/content';
import { I18n } from '../../core/i18n';
import { Seo } from '../../core/seo';

@Component({
  selector: 'app-blog',
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="section">
      <div class="container narrow">
        <p class="kicker">{{ i18n.t('blog.kicker') }}</p>
        <h1 class="title">{{ i18n.t('blog.title') }}</h1>
        <p class="muted intro">{{ i18n.t('blog.intro') }} <a href="/rss.xml">RSS</a>.</p>

        @if (allTags().length) {
          <nav class="chips tags" aria-label="Tags">
            <a class="chip" [class.active]="!tag()" [routerLink]="i18n.link('/blog')">{{ i18n.t('blog.all') }}</a>
            @for (t of allTags(); track t) {
              <a class="chip" [class.active]="tag() === t" [routerLink]="i18n.link('/blog')" [queryParams]="{ tag: t }">#{{ t }}</a>
            }
          </nav>
        }

        @for (article of filtered(); track article.id) {
          <article class="post">
            <a [routerLink]="[i18n.link('/blog'), article.slug]" class="post-link">
              <span class="meta">
                <time [attr.datetime]="article.publishedAt">{{ article.publishedAt | date: 'longDate' : undefined : i18n.locale() }}</time>
                · {{ article.readingTimeMinutes }} {{ i18n.t('common.minRead') }}
              </span>
              <h2>{{ article.title }}</h2>
              <p class="muted">{{ article.summary }}</p>
            </a>
            <div class="chips">
              @for (t of article.tags; track t) {
                <a class="chip" [routerLink]="i18n.link('/blog')" [queryParams]="{ tag: t }">#{{ t }}</a>
              }
            </div>
          </article>
        } @empty {
          <p class="muted">{{ i18n.t('blog.empty') }}{{ tag() ? ' #' + tag() : '' }}.</p>
        }
      </div>
    </section>
  `,
  styles: `
    .narrow { max-width: 780px; }
    .title { font-size: clamp(2rem, 4.5vw, 3rem); font-weight: 700; }
    .intro { margin-bottom: 28px; }
    .tags { margin-bottom: 20px; }
    .post { padding: 28px 0; border-top: 1px solid var(--border); }
    .post-link { display: block; color: var(--text); text-decoration: none; margin-bottom: 12px; }
    .post-link:hover h2 { color: var(--accent); }
    .post h2 { font-size: 1.55rem; margin: 6px 0 8px; transition: color .15s; }
    .post p { margin: 0; }
    .meta { font-family: var(--font-mono); font-size: .78rem; color: var(--muted); }
  `
})
export class Blog {
  readonly articles = input<ArticleSummary[]>([]);
  /** Bound from the ?tag= query parameter. */
  readonly tag = input<string | undefined>();

  protected readonly i18n = inject(I18n);
  protected readonly allTags = computed(() => [...new Set(this.articles().flatMap(a => a.tags))].sort());
  protected readonly filtered = computed(() => {
    const tag = this.tag();
    return tag ? this.articles().filter(a => a.tags.includes(tag)) : this.articles();
  });

  constructor() {
    const seo = inject(Seo);
    effect(() => seo.set({ title: 'Blog', description: this.i18n.t('blog.description'), path: '/blog' }));
  }
}
