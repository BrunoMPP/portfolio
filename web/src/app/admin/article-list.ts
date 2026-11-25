import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AdminApi, AdminArticleListItem, toApiError } from './admin-api';
import { SyndicationBadge } from './syndication-badge';

@Component({
  selector: 'app-article-list',
  imports: [RouterLink, DatePipe, SyndicationBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <h1>Articles</h1>
      <a routerLink="/admin/articles/new" class="btn btn-primary">+ New article</a>
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }} <button class="btn btn-sm" (click)="load()">Retry</button></div>
    }

    @if (loading()) {
      <p class="muted">Loading…</p>
    } @else if (!articles().length && !error()) {
      <div class="card empty">
        <h2>No articles yet</h2>
        <p class="muted">Write your first one — it will be published here and cross-posted to dev.to.</p>
        <a routerLink="/admin/articles/new" class="btn btn-primary">Write an article</a>
      </div>
    } @else {
      <ul class="list">
        @for (article of articles(); track article.id) {
          <li class="card row">
            <div class="main">
              <a [routerLink]="['/admin/articles', article.id]" class="title">{{ article.title }}</a>
              <div class="meta muted">
                <span class="status" [class.published]="article.status === 'Published'">{{ article.status }}</span>
                · updated {{ article.updatedAt | date: 'MMM d, y, HH:mm' }}
                @if (article.publishedAt) { · published {{ article.publishedAt | date: 'MMM d, y' }} }
              </div>
              <div class="badges">
                @for (s of article.syndications; track s.channel) {
                  <app-syndication-badge [syndication]="s" />
                }
              </div>
            </div>
            <div class="row-actions">
              @if (article.status === 'Published') {
                <a class="btn btn-sm" [href]="'/blog/' + article.slug" target="_blank" rel="noopener">View ↗</a>
              }
              <a class="btn btn-sm" [routerLink]="['/admin/articles', article.id]">Edit</a>
              <button class="btn btn-sm btn-danger" type="button" (click)="remove(article)" [disabled]="deleting() === article.id">
                {{ deleting() === article.id ? 'Deleting…' : 'Delete' }}
              </button>
            </div>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .head { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 24px; }
    h1 { margin: 0; font-size: 1.8rem; }
    .list { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
    .row { display: flex; justify-content: space-between; gap: 16px; align-items: center; padding: 18px 20px; }
    .main { min-width: 0; }
    .title { font-weight: 700; font-size: 1.05rem; color: var(--text); text-decoration: none; }
    .title:hover { color: var(--accent); }
    .meta { font-size: .85rem; margin: 4px 0 8px; }
    .status { font-weight: 600; }
    .status.published { color: var(--success); }
    .badges { display: flex; flex-wrap: wrap; gap: 6px; }
    .row-actions { display: flex; gap: 6px; flex: none; }
    .empty { text-align: center; padding: 48px 24px; }
    @media (max-width: 720px) { .row { flex-direction: column; align-items: stretch; } }
  `
})
export class ArticleList implements OnInit {
  private readonly api = inject(AdminApi);

  protected readonly articles = signal<AdminArticleListItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly deleting = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.articles.set(await this.api.listArticles());
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.loading.set(false);
    }
  }

  async remove(article: AdminArticleListItem): Promise<void> {
    const synced = article.syndications.filter(s => s.externalUrl).map(s => s.channel);
    const warning = synced.length
      ? `\n\nCopies on ${synced.join(', ')}: dev.to will be unpublished (kept as draft); Medium must be removed by hand.`
      : '';
    if (!confirm(`Delete "${article.title}"? This cannot be undone.${warning}`)) {
      return;
    }

    this.deleting.set(article.id);
    try {
      await this.api.deleteArticle(article.id);
      this.articles.update(list => list.filter(a => a.id !== article.id));
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.deleting.set(null);
    }
  }
}
