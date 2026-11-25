import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Meta } from '@angular/platform-browser';
import { I18n } from '../../core/i18n';
import { OrbitPortrait } from '../shared/decor';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, OrbitPortrait],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="section">
      <div class="container center">
        <app-orbit-portrait class="lost" initials="404" alt="" />
        <h1>{{ i18n.t('notFound.title') }}</h1>
        <p class="muted">{{ i18n.t('notFound.body') }}</p>
        <div class="actions">
          <a [routerLink]="i18n.link('/')" class="btn btn-primary">{{ i18n.t('notFound.home') }}</a>
          <a [routerLink]="i18n.link('/blog')" class="btn">{{ i18n.t('notFound.blog') }}</a>
        </div>
      </div>
    </section>
  `,
  styles: `
    .center { text-align: center; }
    .lost { max-width: 220px; margin: 0 auto 12px; }
    h1 { font-size: clamp(1.8rem, 4vw, 2.6rem); }
    .actions { display: flex; justify-content: center; gap: 10px; margin-top: 24px; }
  `
})
export class NotFound {
  protected readonly i18n = inject(I18n);

  constructor() {
    inject(Meta).updateTag({ name: 'robots', content: 'noindex' });
  }
}
