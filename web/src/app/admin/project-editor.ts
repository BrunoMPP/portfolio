import { ChangeDetectionStrategy, Component, HostListener, OnInit, computed, inject, input, signal } from '@angular/core';
import { Location } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { AdminApi, AdminProject, ArticleStatus, ProjectUpsert, toApiError } from './admin-api';
import { MarkdownEditor } from './markdown-editor';

const CASE_STUDY_TEMPLATE = `## The problem

What was hard, for whom, and why it mattered.

## Architecture

The main components and how data flows between them. A diagram helps.

## Key decisions

- **Decision** — the alternatives considered and why this one won.

## Results

What changed: numbers if you have them, lessons if you don't.

## What I'd do differently
`;

@Component({
  selector: 'app-project-editor',
  imports: [ReactiveFormsModule, RouterLink, MarkdownEditor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-editor.html',
  styleUrl: './article-editor.scss'
})
export class ProjectEditor implements OnInit {
  /** Route param (undefined on /admin/projects/new). */
  readonly id = input<string | undefined>();

  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly title = inject(Title);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    slug: ['', Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)],
    summary: ['', [Validators.required, Validators.maxLength(500)]],
    role: [''],
    techStack: [''],
    highlights: [''],
    repoUrl: [''],
    liveUrl: [''],
    coverImageUrl: [''],
    featured: [false],
    sortOrder: [0],
    contentMarkdown: [CASE_STUDY_TEMPLATE, Validators.required]
  });

  protected readonly project = signal<AdminProject | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal<ArticleStatus | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string[]>>({});
  protected readonly notice = signal<string | null>(null);
  protected readonly isPublished = computed(() => this.project()?.status === 'Published');

  async ngOnInit(): Promise<void> {
    try {
      const id = this.id();
      if (id) {
        this.apply(await this.api.getProject(id));
      }
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.loading.set(false);
    }
  }

  @HostListener('window:beforeunload', ['$event'])
  protected warnUnsaved(event: BeforeUnloadEvent): void {
    if (this.form.dirty) event.preventDefault();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      void this.save(this.project()?.status ?? 'Draft');
    }
  }

  protected fieldError(field: string): string | null {
    const server = this.fieldErrors()[field]?.[0];
    if (server) return server;
    const control = this.form.get(field);
    if (!control || !control.invalid || !control.touched) return null;
    if (control.hasError('required')) return 'Required.';
    if (control.hasError('maxlength')) return 'Too long.';
    if (control.hasError('pattern')) return 'Use lowercase letters, digits and hyphens.';
    return 'Invalid value.';
  }

  async save(status: ArticleStatus): Promise<void> {
    this.form.markAllAsTouched();
    this.fieldErrors.set({});
    if (this.form.invalid) {
      this.error.set('Please fill in the required fields.');
      return;
    }

    const v = this.form.getRawValue();
    const body: ProjectUpsert = {
      title: v.title.trim(),
      slug: v.slug.trim() || null,
      summary: v.summary.trim(),
      contentMarkdown: v.contentMarkdown,
      techStack: v.techStack.split(',').map(t => t.trim()).filter(Boolean),
      highlights: v.highlights.split('\n').map(h => h.trim()).filter(Boolean),
      role: v.role.trim() || null,
      repoUrl: v.repoUrl.trim() || null,
      liveUrl: v.liveUrl.trim() || null,
      coverImageUrl: v.coverImageUrl.trim() || null,
      featured: v.featured,
      sortOrder: Number(v.sortOrder) || 0,
      status
    };

    this.saving.set(status);
    this.error.set(null);
    this.notice.set(null);
    try {
      const current = this.project();
      const saved = current ? await this.api.updateProject(current.id, body) : await this.api.createProject(body);
      this.apply(saved);
      if (!current) {
        this.location.replaceState(`/admin/projects/${saved.id}`);
      }
      this.notice.set(status === 'Published' ? 'Saved and published. The site rebuild goes live in a few minutes.' : 'Draft saved.');
    } catch (e) {
      const apiError = toApiError(e);
      this.error.set(apiError.message);
      this.fieldErrors.set(apiError.fieldErrors);
    } finally {
      this.saving.set(null);
    }
  }

  async remove(): Promise<void> {
    const current = this.project();
    if (!current || !confirm(`Delete "${current.title}"? This cannot be undone.`)) return;
    try {
      await this.api.deleteProject(current.id);
      this.form.markAsPristine();
      await this.router.navigate(['/admin/projects']);
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }

  private apply(project: AdminProject): void {
    this.project.set(project);
    this.title.setTitle(`${project.title} · Admin`);
    this.form.setValue({
      title: project.title,
      slug: project.slug,
      summary: project.summary,
      role: project.role ?? '',
      techStack: project.techStack.join(', '),
      highlights: project.highlights.join('\n'),
      repoUrl: project.repoUrl ?? '',
      liveUrl: project.liveUrl ?? '',
      coverImageUrl: project.coverImageUrl ?? '',
      featured: project.featured,
      sortOrder: project.sortOrder,
      contentMarkdown: project.contentMarkdown
    });
    this.form.markAsPristine();
  }
}
