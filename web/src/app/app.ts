import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Location, ViewportScroller } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { I18n } from './core/i18n';
import { ThemeService } from './core/theme';
import { BrandMark, SketchFilters } from './pages/shared/decor';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BrandMark, SketchFilters],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.scss',
  template: `
    <app-sketch-filters />

    @if (!isAdmin()) {
      <a class="skip-link" href="#main">{{ i18n.t('nav.skip') }}</a>
      <header class="site-header">
        <nav class="container nav" [attr.aria-label]="'Main'">
          <a [routerLink]="i18n.link('/')" class="brand">
            <app-brand-mark />
            <span class="brand-name">{{ i18n.profile().name }}</span>
          </a>
          <div class="nav-links">
            <a [routerLink]="i18n.link('/projects')" routerLinkActive="active">{{ i18n.t('nav.projects') }}</a>
            <a [routerLink]="i18n.link('/blog')" routerLinkActive="active">{{ i18n.t('nav.blog') }}</a>
            <a [routerLink]="i18n.link('/architecture')" routerLinkActive="active">{{ i18n.t('nav.architecture') }}</a>
            <a [routerLink]="i18n.link('/')" fragment="contact" class="contact">{{ i18n.t('nav.contact') }}</a>
          </div>
          <div class="tools">
            <a class="lang" [routerLink]="alternateUrl()" [attr.hreflang]="i18n.lang() === 'en' ? 'pt-BR' : 'en'"
              [attr.title]="i18n.t('nav.switchLang')" [attr.aria-label]="i18n.t('nav.switchLang')">
              {{ i18n.lang() === 'en' ? 'PT' : 'EN' }}
            </a>
            <button class="theme" type="button" (click)="theme.toggle()"
              [attr.aria-label]="theme.theme() === 'dark' ? i18n.t('nav.themeLight') : i18n.t('nav.themeDark')"
              [attr.title]="theme.theme() === 'dark' ? i18n.t('nav.themeLight') : i18n.t('nav.themeDark')">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" class="icon-moon">
                <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
              </svg>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" class="icon-sun">
                <circle cx="12" cy="12" r="4.5" />
                <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
              </svg>
            </button>
          </div>
        </nav>
      </header>
    }

    <main id="main">
      <router-outlet />
    </main>

    @if (!isAdmin()) {
      <footer class="site-footer">
        <div class="container footer-inner">
          <span class="made">{{ i18n.t('footer.made') }}</span>
          <div class="footer-links">
            @if (i18n.profile().links.github) { <a [href]="i18n.profile().links.github" rel="me">GitHub</a> }
            <a [href]="i18n.profile().links.linkedin" rel="me">LinkedIn</a>
            <a href="/rss.xml">RSS</a>
            <span class="muted">© {{ year }}</span>
          </div>
        </div>
      </footer>
    }
  `
})
export class App {
  protected readonly i18n = inject(I18n);
  protected readonly theme = inject(ThemeService);
  protected readonly year = new Date().getFullYear();
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => e.urlAfterRedirects)
    ),
    { initialValue: inject(Location).path() || '/' }
  );

  protected readonly isAdmin = computed(() => this.url().startsWith('/admin'));
  protected readonly alternateUrl = computed(() => this.i18n.alternateUrl(this.url() || '/'));

  constructor() {
    // The router scrolls to #anchors with window.scrollTo, which ignores CSS scroll-padding-top:
    // leave the same room for the sticky header (see styles.scss).
    inject(ViewportScroller).setOffset([0, 84]);
  }
}
