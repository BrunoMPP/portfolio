import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Syndication, SyndicationStatus } from './admin-api';

const LABELS: Record<SyndicationStatus, string> = {
  WaitingForPublish: 'waiting',
  Pending: 'pending',
  Synced: 'synced',
  Failed: 'failed',
  ManualActionRequired: 'manual',
  Unpublished: 'unpublished'
};

const CHANNEL_NAMES: Record<string, string> = { devto: 'dev.to', medium: 'Medium' };

@Component({
  selector: 'app-syndication-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [attr.data-status]="syndication().status" [title]="syndication().message ?? ''">{{ channel() }} · {{ label() }}</span>`,
  styles: `
    .badge { display: inline-flex; padding: 2px 9px; border-radius: 999px; font-size: .75rem; font-weight: 600; white-space: nowrap;
      background: var(--surface-2); color: var(--muted); border: 1px solid var(--border); }
    [data-status='Synced'] { background: var(--success-soft); color: var(--success); border-color: transparent; }
    [data-status='Failed'] { background: var(--danger-soft); color: var(--danger); border-color: transparent; }
    [data-status='ManualActionRequired'], [data-status='Pending'] { background: var(--warning-soft); color: var(--warning); border-color: transparent; }
  `
})
export class SyndicationBadge {
  readonly syndication = input.required<Syndication>();
  protected readonly channel = computed(() => CHANNEL_NAMES[this.syndication().channel] ?? this.syndication().channel);
  protected readonly label = computed(() => LABELS[this.syndication().status]);
}
