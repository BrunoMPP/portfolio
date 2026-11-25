import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProjectSummary } from '../../core/content';
import { I18n } from '../../core/i18n';

@Component({
  selector: 'app-project-card',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="project">
      @if (project().coverImageUrl) {
        <img class="cover" [src]="project().coverImageUrl" alt="" loading="lazy" />
      }
      <h3><a [routerLink]="[i18n.link('/projects'), project().slug]" class="stretched">{{ project().title }}</a></h3>
      @if (project().role) {
        <p class="role">{{ project().role }}</p>
      }
      <p class="summary">{{ project().summary }}</p>
      @if (project().highlights.length) {
        <ul>
          @for (highlight of project().highlights; track $index) {
            <li>{{ highlight }}</li>
          }
        </ul>
      }
      <p class="stack">{{ project().techStack.join(' · ') }}</p>
      <span class="more" aria-hidden="true">{{ i18n.t('projects.readCase') }}</span>
    </article>
  `,
  styles: `
    :host { display: block; }
    .project {
      position: relative; display: flex; flex-direction: column; gap: 6px; height: 100%;
      padding: 22px; border: 1.5px solid var(--text); border-radius: 4px; background: var(--surface);
      transition: transform .15s, box-shadow .15s;
    }
    .project:hover { transform: translate(-2px, -2px); box-shadow: 4px 4px 0 var(--accent); }
    .cover { border-radius: 2px; margin-bottom: 8px; aspect-ratio: 16 / 9; object-fit: cover; width: 100%; border: 1px solid var(--border); }
    h3 { font-size: 1.3rem; margin: 0; }
    .stretched { color: var(--text); text-decoration: none; }
    .stretched::after { content: ''; position: absolute; inset: 0; }
    .role { font-family: var(--font-hand); font-size: 1.25rem; color: var(--accent); margin: 0; line-height: 1.2; }
    .summary { color: var(--muted); margin: 0; }
    ul { margin: 6px 0 10px; padding-left: 1.15em; font-size: .93rem; }
    .stack { margin-top: auto; font-family: var(--font-mono); font-size: .76rem; color: var(--muted); }
    .more { font-size: .9rem; font-weight: 600; color: var(--accent); }
  `
})
export class ProjectCard {
  readonly project = input.required<ProjectSummary>();
  protected readonly i18n = inject(I18n);
}
