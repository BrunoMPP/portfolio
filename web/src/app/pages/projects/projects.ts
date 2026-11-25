import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProjectSummary } from '../../core/content';
import { I18n } from '../../core/i18n';
import { Seo } from '../../core/seo';
import { ProjectCard } from './project-card';

@Component({
  selector: 'app-projects',
  imports: [RouterLink, ProjectCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="section">
      <div class="container">
        <p class="kicker">{{ i18n.t('projects.kicker') }}</p>
        <h1 class="title">{{ i18n.t('projects.title') }}</h1>
        <p class="muted intro">{{ i18n.t('projects.intro') }}</p>

        @if (allTech().length) {
          <nav class="chips filters" aria-label="Technologies">
            <a class="chip" [class.active]="!tech()" [routerLink]="i18n.link('/projects')">{{ i18n.t('projects.all') }}</a>
            @for (t of allTech(); track t) {
              <a class="chip" [class.active]="tech() === t" [routerLink]="i18n.link('/projects')" [queryParams]="{ tech: t }">{{ t }}</a>
            }
          </nav>
        }

        <div class="grid">
          @for (project of filtered(); track project.id) {
            <app-project-card [project]="project" />
          } @empty {
            <p class="muted">{{ i18n.t('projects.empty') }}</p>
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    .title { font-size: clamp(2rem, 4.5vw, 3rem); font-weight: 700; }
    .intro { max-width: 62ch; margin-bottom: 28px; }
    .filters { margin-bottom: 28px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 18px; }
  `
})
export class Projects {
  readonly projects = input<ProjectSummary[]>([]);
  /** Bound from the ?tech= query parameter. */
  readonly tech = input<string | undefined>();

  protected readonly i18n = inject(I18n);
  protected readonly allTech = computed(() => [...new Set(this.projects().flatMap(p => p.techStack))].sort());
  protected readonly filtered = computed(() => {
    const tech = this.tech();
    return tech ? this.projects().filter(p => p.techStack.includes(tech)) : this.projects();
  });

  constructor() {
    const seo = inject(Seo);
    effect(() => seo.set({ title: this.i18n.t('projects.title'), description: this.i18n.t('projects.description'), path: '/projects' }));
  }
}
