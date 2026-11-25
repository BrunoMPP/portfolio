import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AdminApi, AdminProjectListItem, toApiError } from './admin-api';

@Component({
  selector: 'app-project-list',
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <h1>Projects</h1>
      <a routerLink="/admin/projects/new" class="btn btn-primary">+ New project</a>
    </div>

    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    @if (loading()) {
      <p class="muted">Loading…</p>
    } @else if (!projects().length && !error()) {
      <div class="card empty">
        <h2>No projects yet</h2>
        <p class="muted">Write a case study: the problem, the architecture, the trade-offs and the result.</p>
        <a routerLink="/admin/projects/new" class="btn btn-primary">Add a project</a>
      </div>
    } @else {
      <ul class="list">
        @for (project of projects(); track project.id) {
          <li class="card row">
            <div>
              <a [routerLink]="['/admin/projects', project.id]" class="title">{{ project.title }}</a>
              <div class="meta muted">
                <span class="status" [class.published]="project.status === 'Published'">{{ project.status }}</span>
                @if (project.featured) { · <strong>featured</strong> }
                · order {{ project.sortOrder }} · updated {{ project.updatedAt | date: 'MMM d, y' }}
              </div>
            </div>
            <div class="row-actions">
              @if (project.status === 'Published') {
                <a class="btn btn-sm" [href]="'/projects/' + project.slug" target="_blank" rel="noopener">View ↗</a>
              }
              <a class="btn btn-sm" [routerLink]="['/admin/projects', project.id]">Edit</a>
              <button class="btn btn-sm btn-danger" type="button" (click)="remove(project)">Delete</button>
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
    .title { font-weight: 700; font-size: 1.05rem; color: var(--text); text-decoration: none; }
    .title:hover { color: var(--accent); }
    .meta { font-size: .85rem; margin-top: 4px; }
    .status { font-weight: 600; }
    .status.published { color: var(--success); }
    .row-actions { display: flex; gap: 6px; flex: none; }
    .empty { text-align: center; padding: 48px 24px; }
    @media (max-width: 720px) { .row { flex-direction: column; align-items: stretch; } }
  `
})
export class ProjectList implements OnInit {
  private readonly api = inject(AdminApi);

  protected readonly projects = signal<AdminProjectListItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.projects.set(await this.api.listProjects());
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.loading.set(false);
    }
  }

  async remove(project: AdminProjectListItem): Promise<void> {
    if (!confirm(`Delete "${project.title}"? This cannot be undone.`)) return;
    try {
      await this.api.deleteProject(project.id);
      this.projects.update(list => list.filter(p => p.id !== project.id));
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }
}
