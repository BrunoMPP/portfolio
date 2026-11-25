import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from './auth';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <form class="card" [formGroup]="form" (ngSubmit)="submit()">
        <a routerLink="/" class="brand"><span class="mark">BM</span> Admin</a>
        <h1>Sign in</h1>

        @if (expired()) {
          <div class="alert alert-error">Your session expired. Please sign in again.</div>
        }
        @if (error()) {
          <div class="alert alert-error" role="alert">{{ error() }}</div>
        }

        <div class="field">
          <label for="email">E-mail</label>
          <input id="email" class="input" type="email" formControlName="email" autocomplete="username" />
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" class="input" type="password" formControlName="password" autocomplete="current-password" />
        </div>

        <button class="btn btn-primary full" type="submit" [disabled]="form.invalid || busy()">
          {{ busy() ? (slow() ? 'Waking up the API…' : 'Signing in…') : 'Sign in' }}
        </button>
        @if (slow()) {
          <p class="hint muted">Free hosting puts the API to sleep when idle. The first request can take up to a minute.</p>
        }
      </form>
    </div>
  `,
  styles: `
    .wrap { min-height: 100vh; display: grid; place-items: center; padding: 24px 16px; }
    form { width: 100%; max-width: 400px; }
    .brand { display: inline-flex; align-items: center; gap: 8px; font-weight: 700; color: var(--text); text-decoration: none; margin-bottom: 24px; }
    .mark { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 8px; background: var(--accent); color: var(--accent-contrast); font-size: .75rem; font-weight: 800; }
    h1 { font-size: 1.5rem; margin-bottom: 20px; }
    .full { width: 100%; margin-top: 6px; }
    .hint { font-size: .85rem; margin: 12px 0 0; }
  `
})
export class Login {
  readonly expired = input<string | undefined>();
  readonly returnUrl = input<string | undefined>();

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });
  protected readonly busy = signal(false);
  protected readonly slow = signal(false);
  protected readonly error = signal<string | null>(null);

  async submit(): Promise<void> {
    if (this.form.invalid) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const slowTimer = setTimeout(() => this.slow.set(true), 3000);

    try {
      const { email, password } = this.form.getRawValue();
      await this.auth.login(email, password);
      await this.router.navigateByUrl(this.returnUrl() || '/admin');
    } catch (e) {
      const status = e instanceof HttpErrorResponse ? e.status : -1;
      this.error.set(
        status === 401 ? 'Invalid e-mail or password.'
        : status === 429 ? 'Too many attempts. Wait a minute and try again.'
        : status === 0 ? 'The API is unreachable. Check that it is running and try again.'
        : 'Sign in failed. Try again.'
      );
    } finally {
      clearTimeout(slowTimer);
      this.busy.set(false);
      this.slow.set(false);
    }
  }
}
