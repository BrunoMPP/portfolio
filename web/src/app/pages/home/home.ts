import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ArticleSummary, ProjectSummary } from '../../core/content';
import { I18n } from '../../core/i18n';
import { Seo } from '../../core/seo';
import { ProjectCard } from '../projects/project-card';
import { Constellation, OrbitPortrait, Star } from '../shared/decor';
import { Domains } from './domains';

@Component({
  selector: 'app-home',
  imports: [RouterLink, DatePipe, ProjectCard, OrbitPortrait, Constellation, Star, Domains],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Home {
  /** Bound from the route resolvers. */
  readonly articles = input<ArticleSummary[]>([]);
  readonly projects = input<ProjectSummary[]>([]);

  protected readonly i18n = inject(I18n);
  protected readonly p = this.i18n.profile;
  protected readonly latest = computed(() => this.articles().slice(0, 4));
  protected readonly topProjects = computed(() => this.projects().slice(0, 3));
  protected readonly constellation = computed(() =>
    this.p().experience.map(e => ({ label: e.short, year: e.year })));

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      const p = this.p();
      seo.set({ title: `${p.name} · ${p.role}`, description: p.pitch, path: '/' });
    });
  }

  protected t = (key: Parameters<I18n['t']>[0]) => this.i18n.t(key);
}
