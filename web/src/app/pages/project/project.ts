import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Project } from '../../core/content';
import { I18n } from '../../core/i18n';
import { Seo } from '../../core/seo';
import { NotFound } from '../not-found/not-found';
import { ShareLinks } from '../shared/share-links';

@Component({
  selector: 'app-project',
  imports: [RouterLink, DatePipe, NotFound, ShareLinks],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (project(); as p) {
      <article class="section">
        <div class="container narrow">
          <a [routerLink]="i18n.link('/projects')" class="back">{{ i18n.t('project.back') }}</a>
          <header class="head">
            <p class="kicker">{{ i18n.t('project.kicker') }}</p>
            <h1>{{ p.title }}</h1>
            <p class="summary">{{ p.summary }}</p>
          </header>

          <dl class="facts">
            @if (p.role) {
              <div><dt>{{ i18n.t('project.role') }}</dt><dd>{{ p.role }}</dd></div>
            }
            <div><dt>{{ i18n.t('project.stack') }}</dt><dd>{{ p.techStack.join(' · ') }}</dd></div>
            <div><dt>{{ i18n.t('project.published') }}</dt><dd>{{ p.publishedAt | date: 'MMMM y' : undefined : i18n.locale() }}</dd></div>
          </dl>
          @if (p.repoUrl || p.liveUrl) {
            <div class="links">
              @if (p.repoUrl) { <a class="btn btn-sm" [href]="p.repoUrl">{{ i18n.t('project.source') }}</a> }
              @if (p.liveUrl) { <a class="btn btn-sm btn-primary" [href]="p.liveUrl">{{ i18n.t('project.demo') }}</a> }
            </div>
          }

          @if (p.highlights.length) {
            <ul class="highlights">
              @for (highlight of p.highlights; track $index) {
                <li>{{ highlight }}</li>
              }
            </ul>
          }

          @if (p.coverImageUrl) {
            <img class="cover" [src]="p.coverImageUrl" [alt]="p.title" />
          }

          <div class="prose" [innerHTML]="p.contentHtml"></div>

          <app-share-links [url]="p.canonicalUrl" [title]="p.title" />
        </div>
      </article>
    } @else {
      <app-not-found />
    }
  `,
  styles: `
    .narrow { max-width: 820px; }
    .back { display: inline-block; margin-bottom: 28px; font-size: .9rem; text-decoration: none; }
    h1 { font-size: clamp(2.1rem, 5vw, 3.1rem); font-weight: 700; letter-spacing: -.02em; margin: 4px 0 12px; }
    .summary { font-size: 1.2rem; color: var(--muted); }
    .facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0; margin: 28px 0 16px;
      border-top: 1.5px solid var(--text); border-bottom: 1px solid var(--border); }
    .facts div { padding: 14px 16px 14px 0; }
    dt { font-family: var(--font-mono); font-size: .72rem; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
    dd { margin: 4px 0 0; font-weight: 500; }
    .links { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 24px; }
    .highlights { margin: 0 0 32px; padding-left: 1.2em; font-size: 1.05rem; }
    .highlights li + li { margin-top: 6px; }
    .cover { width: 100%; border-radius: var(--radius); margin-bottom: 32px; border: 1px solid var(--border); }
  `
})
export class ProjectPage {
  readonly project = input<Project | null>(null);
  protected readonly i18n = inject(I18n);
  private readonly seo = inject(Seo);

  constructor() {
    effect(() => {
      const p = this.project();
      if (p) {
        this.seo.set({
          title: p.title,
          description: p.summary,
          path: `/projects/${p.slug}`,
          canonical: p.canonicalUrl,
          image: p.coverImageUrl,
          type: 'article',
          publishedAt: p.publishedAt,
          modifiedAt: p.updatedAt,
          tags: p.techStack
        });
      }
    });
  }
}
