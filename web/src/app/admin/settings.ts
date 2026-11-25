import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AdminApi, Channel, LinkedInStatus, toApiError } from './admin-api';

@Component({
  selector: 'app-settings',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Settings</h1>

    @if (linkedin() === 'connected') {
      <div class="alert alert-success">LinkedIn connected. New articles with LinkedIn selected will be posted automatically.</div>
    } @else if (linkedin() === 'error') {
      <div class="alert alert-error">LinkedIn connection failed ({{ reason() }}). Try again.</div>
    }
    @if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    }

    <section class="card block">
      <div class="block-head">
        <div>
          <h2>LinkedIn</h2>
          <p class="muted">Posts your articles to your feed with the text and hashtags you choose.</p>
        </div>
        @if (status(); as s) {
          @if (s.connected) {
            <button class="btn" type="button" (click)="disconnect()">Disconnect</button>
          } @else {
            <button class="btn btn-primary" type="button" (click)="connect()" [disabled]="!s.appConfigured || busy()">
              {{ busy() ? 'Opening LinkedIn…' : 'Connect LinkedIn' }}
            </button>
          }
        }
      </div>

      @if (status(); as s) {
        @if (s.connected) {
          <p>Connected as <strong>{{ s.memberName }}</strong>. Access expires on {{ s.expiresAt | date: 'MMM d, y' }} —
            LinkedIn tokens last about 60 days, so reconnect when it gets close.</p>
        } @else if (!s.appConfigured) {
          <ol class="steps">
            <li>Create an app at <a href="https://www.linkedin.com/developers/apps" target="_blank" rel="noopener">linkedin.com/developers</a> (it needs a company page; a personal one works).</li>
            <li>In <em>Products</em>, add <strong>Sign In with LinkedIn using OpenID Connect</strong> and <strong>Share on LinkedIn</strong>.</li>
            <li>In <em>Auth</em>, add the redirect URL <code>https://&lt;your-api&gt;/api/linkedin/callback</code>.</li>
            <li>Set <code>LinkedIn__ClientId</code>, <code>LinkedIn__ClientSecret</code> and <code>LinkedIn__RedirectUri</code> on the API and come back here.</li>
          </ol>
          <p class="muted">Until then, the article editor has a "Copy post &amp; open LinkedIn" button that works without any setup.</p>
        } @else {
          <p class="muted">The app is configured. Connect your account to start posting automatically.</p>
        }
      }
    </section>

    <section class="card block">
      <h2>Cross-posting channels</h2>
      <ul class="channels">
        @for (c of channels(); track c.name) {
          <li>
            <span class="dot" [class.on]="c.isConfigured"></span>
            <strong>{{ c.displayName }}</strong>
            <span class="muted">{{ c.isConfigured ? 'ready' : hint(c) }}</span>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    h1 { font-size: 1.8rem; margin-bottom: 24px; }
    .block { margin-bottom: 16px; }
    .block-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    h2 { font-size: 1.15rem; margin-bottom: 4px; }
    .steps { padding-left: 1.2em; }
    .steps li + li { margin-top: 6px; }
    code { font-family: var(--font-mono); font-size: .85em; background: var(--surface-2); padding: 1px 5px; border-radius: 4px; }
    .channels { list-style: none; padding: 0; margin: 8px 0 0; display: grid; gap: 10px; }
    .channels li { display: flex; align-items: center; gap: 10px; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--warning); flex: none; }
    .dot.on { background: var(--success); }
  `
})
export class Settings implements OnInit {
  /** Query params set by the API after the OAuth callback. */
  readonly linkedin = input<string | undefined>();
  readonly reason = input<string | undefined>();

  private readonly api = inject(AdminApi);
  protected readonly status = signal<LinkedInStatus | null>(null);
  protected readonly channels = signal<Channel[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      const [status, channels] = await Promise.all([this.api.linkedInStatus(), this.api.listChannels()]);
      this.status.set(status);
      this.channels.set(channels);
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }

  async connect(): Promise<void> {
    this.busy.set(true);
    try {
      const { authorizationUrl } = await this.api.linkedInConnect();
      window.location.href = authorizationUrl;
    } catch (e) {
      this.error.set(toApiError(e).message);
      this.busy.set(false);
    }
  }

  async disconnect(): Promise<void> {
    if (!confirm('Disconnect LinkedIn? Automatic posting stops until you connect again.')) return;
    try {
      await this.api.linkedInDisconnect();
      this.status.set(await this.api.linkedInStatus());
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }

  protected hint(channel: Channel): string {
    switch (channel.name) {
      case 'medium': return 'manual import (Medium no longer issues API tokens)';
      case 'linkedin': return 'not connected — manual share available';
      case 'devto': return 'set Syndication__DevToApiKey on the API';
      default: return 'not configured';
    }
  }
}
