import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminApi, toApiError } from './admin-api';
import { AuthService } from './auth';

@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="bar">
      <div class="container bar-inner">
        <a routerLink="/admin" class="brand"><span class="mark">BM</span> Admin</a>
        <nav>
          <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Articles</a>
          <a routerLink="/admin/projects" routerLinkActive="active">Projects</a>
          <a routerLink="/admin/jobs" routerLinkActive="active">Jobs</a>
          <a routerLink="/admin/settings" routerLinkActive="active">Settings</a>
          <a routerLink="/" target="_blank" rel="noopener">View site ↗</a>
        </nav>
        <div class="actions">
          <button class="btn btn-sm" type="button" (click)="rebuild()" [disabled]="rebuilding()"
            title="Regenerates the static site so changes go live">
            {{ rebuilding() ? 'Queuing…' : 'Rebuild site' }}
          </button>
          <button class="btn btn-sm" type="button" (click)="logout()">Sign out</button>
        </div>
      </div>
    </header>
    @if (notice()) {
      <div class="container"><div class="alert" [class.alert-error]="noticeIsError()" [class.alert-success]="!noticeIsError()">{{ notice() }}</div></div>
    }
    <div class="container content">
      <router-outlet />
    </div>
  `,
  styles: `
    .bar { border-bottom: 1px solid var(--border); background: var(--surface); position: sticky; top: 0; z-index: 10; }
    .bar-inner { display: flex; align-items: center; gap: 20px; min-height: 60px; flex-wrap: wrap; padding-block: 8px; }
    .brand { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; color: var(--text); text-decoration: none; }
    .mark { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; background: var(--accent); color: var(--accent-contrast); font-size: .7rem; font-weight: 800; }
    nav { display: flex; gap: 4px; flex: 1; flex-wrap: wrap; }
    nav a { padding: 6px 12px; border-radius: 999px; color: var(--muted); text-decoration: none; font-size: .9rem; font-weight: 500; }
    nav a:hover, nav a.active { background: var(--surface-2); color: var(--text); }
    .actions { display: flex; gap: 8px; }
    .content { padding-block: 32px 64px; }
    .alert { margin-top: 16px; }
  `
})
export class AdminShell {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly rebuilding = signal(false);
  protected readonly notice = signal<string | null>(null);
  protected readonly noticeIsError = signal(false);

  async rebuild(): Promise<void> {
    this.rebuilding.set(true);
    try {
      await this.api.rebuildSite();
      this.show('Site rebuild queued. Changes go live in a couple of minutes.', false);
    } catch (e) {
      this.show(toApiError(e).message, true);
    } finally {
      this.rebuilding.set(false);
    }
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/admin/login']);
  }

  private show(message: string, isError: boolean): void {
    this.notice.set(message);
    this.noticeIsError.set(isError);
    setTimeout(() => this.notice.set(null), 6000);
  }
}
