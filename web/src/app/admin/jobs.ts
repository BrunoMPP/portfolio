import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApi, JOB_STATUSES, Job, JobSettings, JobStatus, RefreshSummary, toApiError } from './admin-api';

const SOURCE_SITES: Record<string, { name: string; url: string }> = {
  remoteok: { name: 'Remote OK', url: 'https://remoteok.com' },
  remotive: { name: 'Remotive', url: 'https://remotive.com' },
  himalayas: { name: 'Himalayas', url: 'https://himalayas.app' },
  jobicy: { name: 'Jobicy', url: 'https://jobicy.com' }
};

const AUTO_REFRESH_AFTER_HOURS = 12;

@Component({
  selector: 'app-jobs',
  imports: [DatePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './jobs.html',
  styleUrl: './jobs.scss'
})
export class Jobs implements OnInit {
  private readonly api = inject(AdminApi);

  protected readonly statuses = JOB_STATUSES;
  protected readonly jobs = signal<Job[]>([]);
  protected readonly stats = signal<Partial<Record<JobStatus, number>>>({});
  protected readonly settings = signal<JobSettings | null>(null);
  protected readonly summary = signal<RefreshSummary | null>(null);
  protected readonly loading = signal(true);
  protected readonly refreshing = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());

  protected status: JobStatus | '' = '';
  protected minScore = 0;
  protected search = '';

  /** Settings form state: one entry per line / comma. */
  protected draft = { primary: '', bonus: '', exclude: '', locations: '', companies: '', sources: new Set<string>(), minScore: 40 };
  protected readonly allSources = ['remoteok', 'remotive', 'himalayas', 'jobicy', 'companies'];

  protected readonly failedFeeds = computed(() => this.summary()?.feeds.filter(f => f.error) ?? []);

  async ngOnInit(): Promise<void> {
    try {
      const settings = await this.api.jobSettings();
      this.applySettings(settings);
      await this.load();

      const last = settings.lastRefreshAt ? new Date(settings.lastRefreshAt).getTime() : 0;
      if (Date.now() - last > AUTO_REFRESH_AFTER_HOURS * 3600_000) {
        await this.refresh();
      }
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.loading.set(false);
    }
  }

  async load(): Promise<void> {
    try {
      const [jobs, stats] = await Promise.all([
        this.api.listJobs({ status: this.status, minScore: this.minScore, search: this.search.trim() }),
        this.api.jobStats()
      ]);
      this.jobs.set(jobs);
      this.stats.set(stats);
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }

  async refresh(): Promise<void> {
    this.refreshing.set(true);
    this.error.set(null);
    try {
      this.summary.set(await this.api.refreshJobs());
      this.settings.update(s => (s ? { ...s, lastRefreshAt: this.summary()!.refreshedAt } : s));
      await this.load();
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.refreshing.set(false);
    }
  }

  async filterByStatus(status: JobStatus | ''): Promise<void> {
    this.status = status;
    await this.load();
  }

  async setStatus(job: Job, status: JobStatus): Promise<void> {
    await this.save(job, { status });
    if (this.status && this.status !== status) {
      this.jobs.update(list => list.filter(j => j.id !== job.id));
    }
  }

  async saveNotes(job: Job, notes: string): Promise<void> {
    if ((job.notes ?? '') !== notes) {
      await this.save(job, { notes });
    }
  }

  toggle(job: Job): void {
    this.expanded.update(set => {
      const next = new Set(set);
      if (next.has(job.id)) next.delete(job.id);
      else next.add(job.id);
      return next;
    });
  }

  async saveSettings(): Promise<void> {
    const current = this.settings();
    if (!current) return;
    try {
      const saved = await this.api.saveJobSettings({
        ...current,
        primaryKeywords: split(this.draft.primary),
        bonusKeywords: split(this.draft.bonus),
        excludeKeywords: split(this.draft.exclude),
        eligibleLocations: split(this.draft.locations),
        companies: split(this.draft.companies),
        enabledSources: [...this.draft.sources],
        minScore: this.draft.minScore
      });
      this.applySettings(saved);
      this.error.set(null);
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }

  toggleSource(source: string, on: boolean): void {
    if (on) this.draft.sources.add(source);
    else this.draft.sources.delete(source);
  }

  protected source(job: Job): { name: string; url: string } {
    const [kind, board] = job.source.split(':');
    return SOURCE_SITES[kind] ?? { name: board ? `${board} careers` : kind, url: job.url };
  }

  protected scoreClass(score: number): string {
    return score >= 75 ? 'high' : score >= 55 ? 'mid' : 'low';
  }

  private async save(job: Job, change: { status?: JobStatus; notes?: string }): Promise<void> {
    try {
      const updated = await this.api.updateJob(job.id, change);
      this.jobs.update(list => list.map(j => (j.id === updated.id ? updated : j)));
      this.stats.set(await this.api.jobStats());
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }

  private applySettings(settings: JobSettings): void {
    this.settings.set(settings);
    this.draft = {
      primary: settings.primaryKeywords.join(', '),
      bonus: settings.bonusKeywords.join(', '),
      exclude: settings.excludeKeywords.join(', '),
      locations: settings.eligibleLocations.join(', '),
      companies: settings.companies.join('\n'),
      sources: new Set(settings.enabledSources),
      minScore: settings.minScore
    };
  }
}

function split(value: string): string[] {
  return value.split(/[,\n]/).map(v => v.trim()).filter(Boolean);
}
