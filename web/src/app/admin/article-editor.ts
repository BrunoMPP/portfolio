import {
  ChangeDetectionStrategy, Component, DestroyRef, HostListener, OnInit, computed, inject, input, signal
} from '@angular/core';
import { DatePipe, Location } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { SITE_URL } from '../core/config';
import { AdminApi, AdminArticle, ArticleStatus, ArticleUpsert, Channel, toApiError } from './admin-api';
import { defaultLinkedInPost, linkedInComposerUrl } from './linkedin-post';
import { MarkdownEditor } from './markdown-editor';
import { SyndicationBadge } from './syndication-badge';

const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 40;

const splitTags = (value: string) => value.split(',').map(t => t.trim()).filter(Boolean);

@Component({
  selector: 'app-article-editor',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, SyndicationBadge, MarkdownEditor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './article-editor.html',
  styleUrl: './article-editor.scss'
})
export class ArticleEditor implements OnInit {
  /** Route param (undefined on /admin/articles/new). */
  readonly id = input<string | undefined>();

  private readonly api = inject(AdminApi);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly title = inject(Title);
  private pollTimer: ReturnType<typeof setTimeout> | undefined;
  private polls = 0;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    slug: ['', Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)],
    summary: ['', [Validators.required, Validators.maxLength(500)]],
    tags: [''],
    coverImageUrl: [''],
    contentMarkdown: ['', Validators.required],
    linkedInText: ['', Validators.maxLength(3000)]
  });

  protected readonly article = signal<AdminArticle | null>(null);
  protected readonly channels = signal<Channel[]>([]);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly loading = signal(true);
  protected readonly saving = signal<ArticleStatus | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string[]>>({});
  protected readonly notice = signal<string | null>(null);

  private readonly summary = toSignal(this.form.controls.summary.valueChanges, { initialValue: '' });
  private readonly tags = toSignal(this.form.controls.tags.valueChanges, { initialValue: '' });
  private readonly slug = toSignal(this.form.controls.slug.valueChanges, { initialValue: '' });
  private readonly linkedInText = toSignal(this.form.controls.linkedInText.valueChanges, { initialValue: '' });
  protected readonly summaryLength = computed(() => this.summary().length);
  protected readonly isPublished = computed(() => this.article()?.status === 'Published');
  protected readonly linkedInLength = computed(() => (this.linkedInText() || this.linkedInDefault()).length);

  /** Same template the API uses when the post text is left empty. */
  protected readonly linkedInDefault = computed(() => {
    const url = this.article()?.canonicalUrl ?? `${SITE_URL}/blog/${this.slug() || 'your-article'}`;
    return defaultLinkedInPost(this.summary(), url, splitTags(this.tags()));
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.pollTimer));
  }

  async ngOnInit(): Promise<void> {
    try {
      const id = this.id();
      const [channels, article] = await Promise.all([this.api.listChannels(), id ? this.api.getArticle(id) : null]);
      this.channels.set(channels);
      if (article) {
        this.apply(article);
        this.schedulePoll();
      } else {
        this.selected.set(new Set(channels.map(c => c.name)));
      }
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.loading.set(false);
    }
  }

  @HostListener('window:beforeunload', ['$event'])
  protected warnUnsaved(event: BeforeUnloadEvent): void {
    if (this.form.dirty) {
      event.preventDefault();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      void this.save(this.article()?.status ?? 'Draft');
    }
  }

  protected toggleChannel(name: string, checked: boolean): void {
    this.selected.update(current => {
      const next = new Set(current);
      if (checked) next.add(name);
      else next.delete(name);
      return next;
    });
    this.form.markAsDirty();
  }

  protected syndicationFor(channel: string) {
    return this.article()?.syndications.find(s => s.channel === channel) ?? null;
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

    const value = this.form.getRawValue();
    const body: ArticleUpsert = {
      title: value.title.trim(),
      slug: value.slug.trim() || null,
      summary: value.summary.trim(),
      contentMarkdown: value.contentMarkdown,
      tags: splitTags(value.tags),
      coverImageUrl: value.coverImageUrl.trim() || null,
      status,
      channels: [...this.selected()],
      linkedInText: value.linkedInText.trim() || null
    };

    this.saving.set(status);
    this.error.set(null);
    this.notice.set(null);
    try {
      const current = this.article();
      const saved = current ? await this.api.updateArticle(current.id, body) : await this.api.createArticle(body);
      this.apply(saved);
      if (!current) {
        this.location.replaceState(`/admin/articles/${saved.id}`);
      }
      this.notice.set(status === 'Published'
        ? 'Saved and published. Cross-posting runs in the background and the site rebuild goes live in a few minutes.'
        : 'Draft saved.');
      this.polls = 0;
      this.schedulePoll();
    } catch (e) {
      const apiError = toApiError(e);
      this.error.set(apiError.message);
      this.fieldErrors.set(apiError.fieldErrors);
    } finally {
      this.saving.set(null);
    }
  }

  async remove(): Promise<void> {
    const current = this.article();
    if (!current || !confirm(`Delete "${current.title}"? This cannot be undone.`)) {
      return;
    }
    try {
      await this.api.deleteArticle(current.id);
      this.form.markAsPristine();
      await this.router.navigate(['/admin']);
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }

  async retry(channel: string): Promise<void> {
    const current = this.article();
    if (!current) return;
    try {
      this.article.set(await this.api.retrySyndication(current.id, channel));
      this.polls = 0;
      this.schedulePoll();
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }

  /** Medium no longer issues API tokens: copy the canonical URL and open its importer, which keeps SEO intact. */
  async importToMedium(channel: Channel): Promise<void> {
    const url = this.article()?.canonicalUrl;
    if (!url || !channel.manualImportUrl) return;
    try {
      await navigator.clipboard.writeText(url);
      this.notice.set(`Copied ${url}. Paste it into Medium's import box (the page must already be live).`);
    } catch {
      this.notice.set(`Paste this URL into Medium's import box: ${url}`);
    }
    window.open(channel.manualImportUrl, '_blank', 'noopener');
  }

  protected useDefaultLinkedInText(): void {
    this.form.controls.linkedInText.setValue(this.linkedInDefault());
    this.form.markAsDirty();
  }

  /** Works without the LinkedIn API: copies the post and opens LinkedIn's composer with the text pre-filled. */
  async shareOnLinkedIn(): Promise<void> {
    const text = this.form.controls.linkedInText.value.trim() || this.linkedInDefault();
    try {
      await navigator.clipboard.writeText(text);
      this.notice.set('Post copied. If LinkedIn opens with an empty box, just paste it.');
    } catch {
      this.notice.set('LinkedIn opened with your post. If the box is empty, copy the text from the editor.');
    }
    window.open(linkedInComposerUrl(text), '_blank', 'noopener');
  }

  private apply(article: AdminArticle): void {
    this.article.set(article);
    this.title.setTitle(`${article.title} · Admin`);
    this.form.setValue({
      title: article.title,
      slug: article.slug,
      summary: article.summary,
      tags: article.tags.join(', '),
      coverImageUrl: article.coverImageUrl ?? '',
      contentMarkdown: article.contentMarkdown,
      linkedInText: article.linkedInText ?? ''
    });
    this.selected.set(new Set(article.syndications.map(s => s.channel)));
    this.form.markAsPristine();
  }

  /** While a channel is still pending, refresh only the publishing status (never overwrite the form). */
  private schedulePoll(): void {
    clearTimeout(this.pollTimer);
    const pending = this.article()?.syndications.some(s => s.status === 'Pending');
    if (!pending || this.polls >= MAX_POLLS) return;

    this.pollTimer = setTimeout(async () => {
      this.polls++;
      const current = this.article();
      if (!current) return;
      try {
        const fresh = await this.api.getArticle(current.id);
        this.article.update(a => (a ? { ...a, syndications: fresh.syndications } : a));
      } catch {
        // Ignore transient polling errors.
      }
      this.schedulePoll();
    }, POLL_INTERVAL_MS);
  }
}
