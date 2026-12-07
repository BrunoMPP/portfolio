import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DictKey, I18n } from '../../core/i18n';
import { Star } from '../shared/decor';
import { LifecycleFlow } from './lifecycle-flow';

/**
 * "What I know best": the business domains Bruno knows end to end (payments, e-commerce), side by side
 * as overview cards, then each one as a drawn lifecycle, step by step, with the engineering concerns
 * that keep it right. Content lives in profile.ts (domains), labels in i18n.ts.
 */
@Component({
  selector: 'app-domains',
  imports: [RouterLink, Star, LifecycleFlow],
  templateUrl: './domains.html',
  styleUrl: './domains.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Domains {
  protected readonly i18n = inject(I18n);
  protected readonly domains = () => this.i18n.profile().domains;
  protected readonly marks = { cancel: '×', return: '↩' } as const;

  protected stepNames = (steps: { name: string }[]) => steps.map(s => s.name);
  protected t = (key: DictKey) => this.i18n.t(key);
}
