import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { I18n } from '../../core/i18n';

/** Lets readers share a page; prerendered as plain links, so it works without JavaScript. */
@Component({
  selector: 'app-share-links',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="share">
      <span class="label">{{ i18n.t('common.share') }}</span>
      <a class="btn btn-sm" [href]="linkedIn()" target="_blank" rel="noopener">LinkedIn</a>
      <a class="btn btn-sm" [href]="x()" target="_blank" rel="noopener">X</a>
      <button class="btn btn-sm" type="button" (click)="copy()">{{ copied() ? i18n.t('common.copied') : i18n.t('common.copyLink') }}</button>
    </div>
  `,
  styles: `
    .share { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 48px; padding-top: 24px; border-top: 1px solid var(--border); }
    .label { font-family: var(--font-hand); font-size: 1.35rem; color: var(--accent); margin-right: 6px; }
  `
})
export class ShareLinks {
  readonly url = input.required<string>();
  readonly title = input.required<string>();

  protected readonly i18n = inject(I18n);
  protected readonly copied = signal(false);
  protected readonly linkedIn = computed(() =>
    `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(this.url())}`);
  protected readonly x = computed(() =>
    `https://x.com/intent/post?url=${encodeURIComponent(this.url())}&text=${encodeURIComponent(this.title())}`);

  async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.url());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      // Clipboard blocked: nothing else to do.
    }
  }
}
