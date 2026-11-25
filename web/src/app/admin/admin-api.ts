import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../core/config';

export type ArticleStatus = 'Draft' | 'Published';
export type SyndicationStatus = 'WaitingForPublish' | 'Pending' | 'Synced' | 'Failed' | 'ManualActionRequired' | 'Unpublished';

export interface Syndication {
  channel: string;
  status: SyndicationStatus;
  externalUrl: string | null;
  message: string | null;
  lastSyncedAt: string | null;
}

export interface AdminArticleListItem {
  id: string;
  title: string;
  slug: string;
  status: ArticleStatus;
  publishedAt: string | null;
  updatedAt: string;
  syndications: Syndication[];
}

export interface AdminArticle extends AdminArticleListItem {
  summary: string;
  contentMarkdown: string;
  tags: string[];
  coverImageUrl: string | null;
  createdAt: string;
  readingTimeMinutes: number;
  canonicalUrl: string;
  linkedInText: string | null;
}

export interface LinkedInStatus {
  appConfigured: boolean;
  connected: boolean;
  memberName: string | null;
  expiresAt: string | null;
}

export interface Channel {
  name: string;
  displayName: string;
  isConfigured: boolean;
  supportsUpdate: boolean;
  supportsUnpublish: boolean;
  manualImportUrl: string | null;
}

export interface ArticleUpsert {
  title: string;
  slug: string | null;
  summary: string;
  contentMarkdown: string;
  tags: string[];
  coverImageUrl: string | null;
  status: ArticleStatus;
  channels: string[];
  linkedInText: string | null;
}

export interface AdminProjectListItem {
  id: string;
  title: string;
  slug: string;
  status: ArticleStatus;
  featured: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface AdminProject extends AdminProjectListItem {
  summary: string;
  contentMarkdown: string;
  techStack: string[];
  highlights: string[];
  role: string | null;
  repoUrl: string | null;
  liveUrl: string | null;
  coverImageUrl: string | null;
  publishedAt: string | null;
  createdAt: string;
  canonicalUrl: string;
}

export interface ProjectUpsert {
  title: string;
  slug: string | null;
  summary: string;
  contentMarkdown: string;
  techStack: string[];
  highlights: string[];
  role: string | null;
  repoUrl: string | null;
  liveUrl: string | null;
  coverImageUrl: string | null;
  featured: boolean;
  sortOrder: number;
  status: ArticleStatus;
}

export type JobStatus = 'New' | 'Saved' | 'Applied' | 'Interviewing' | 'Offer' | 'Rejected' | 'Dismissed';
export const JOB_STATUSES: JobStatus[] = ['New', 'Saved', 'Applied', 'Interviewing', 'Offer', 'Rejected', 'Dismissed'];

export interface Job {
  id: string;
  source: string;
  title: string;
  company: string;
  location: string;
  url: string;
  description: string;
  tags: string[];
  salary: string | null;
  postedAt: string | null;
  score: number;
  matchedKeywords: string[];
  reasons: string[];
  status: JobStatus;
  notes: string | null;
  firstSeenAt: string;
}

export interface JobSettings {
  primaryKeywords: string[];
  bonusKeywords: string[];
  excludeKeywords: string[];
  eligibleLocations: string[];
  companies: string[];
  enabledSources: string[];
  minScore: number;
  lastRefreshAt: string | null;
}

export interface RefreshSummary {
  refreshedAt: string;
  new: number;
  updated: number;
  feeds: { feed: string; fetched: number; matched: number; error: string | null }[];
}

/** Lives in the admin route injector, so it uses the HttpClient that carries the auth interceptor. */
@Injectable()
export class AdminApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_URL}/api/admin`;

  listArticles(): Promise<AdminArticleListItem[]> {
    return firstValueFrom(this.http.get<AdminArticleListItem[]>(`${this.base}/articles`));
  }

  getArticle(id: string): Promise<AdminArticle> {
    return firstValueFrom(this.http.get<AdminArticle>(`${this.base}/articles/${id}`));
  }

  createArticle(body: ArticleUpsert): Promise<AdminArticle> {
    return firstValueFrom(this.http.post<AdminArticle>(`${this.base}/articles`, body));
  }

  updateArticle(id: string, body: ArticleUpsert): Promise<AdminArticle> {
    return firstValueFrom(this.http.put<AdminArticle>(`${this.base}/articles/${id}`, body));
  }

  deleteArticle(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/articles/${id}`));
  }

  retrySyndication(id: string, channel: string): Promise<AdminArticle> {
    return firstValueFrom(this.http.post<AdminArticle>(`${this.base}/articles/${id}/syndications/${channel}/retry`, null));
  }

  listChannels(): Promise<Channel[]> {
    return firstValueFrom(this.http.get<Channel[]>(`${this.base}/channels`));
  }

  listProjects(): Promise<AdminProjectListItem[]> {
    return firstValueFrom(this.http.get<AdminProjectListItem[]>(`${this.base}/projects`));
  }

  getProject(id: string): Promise<AdminProject> {
    return firstValueFrom(this.http.get<AdminProject>(`${this.base}/projects/${id}`));
  }

  createProject(body: ProjectUpsert): Promise<AdminProject> {
    return firstValueFrom(this.http.post<AdminProject>(`${this.base}/projects`, body));
  }

  updateProject(id: string, body: ProjectUpsert): Promise<AdminProject> {
    return firstValueFrom(this.http.put<AdminProject>(`${this.base}/projects/${id}`, body));
  }

  deleteProject(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/projects/${id}`));
  }

  listJobs(filter: { status?: JobStatus | ''; minScore?: number; search?: string }): Promise<Job[]> {
    const params: Record<string, string> = {};
    if (filter.status) params['status'] = filter.status;
    if (filter.minScore) params['minScore'] = String(filter.minScore);
    if (filter.search) params['search'] = filter.search;
    return firstValueFrom(this.http.get<Job[]>(`${this.base}/jobs`, { params }));
  }

  jobStats(): Promise<Partial<Record<JobStatus, number>>> {
    return firstValueFrom(this.http.get<Partial<Record<JobStatus, number>>>(`${this.base}/jobs/stats`));
  }

  refreshJobs(): Promise<RefreshSummary> {
    return firstValueFrom(this.http.post<RefreshSummary>(`${this.base}/jobs/refresh`, null));
  }

  updateJob(id: string, change: { status?: JobStatus; notes?: string }): Promise<Job> {
    return firstValueFrom(this.http.patch<Job>(`${this.base}/jobs/${id}`, change));
  }

  jobSettings(): Promise<JobSettings> {
    return firstValueFrom(this.http.get<JobSettings>(`${this.base}/jobs/settings`));
  }

  saveJobSettings(settings: JobSettings): Promise<JobSettings> {
    return firstValueFrom(this.http.put<JobSettings>(`${this.base}/jobs/settings`, settings));
  }

  linkedInStatus(): Promise<LinkedInStatus> {
    return firstValueFrom(this.http.get<LinkedInStatus>(`${this.base}/linkedin/status`));
  }

  linkedInConnect(): Promise<{ authorizationUrl: string }> {
    return firstValueFrom(this.http.post<{ authorizationUrl: string }>(`${this.base}/linkedin/connect`, null));
  }

  linkedInDisconnect(): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/linkedin`));
  }

  rebuildSite(): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${this.base}/site/rebuild`, null));
  }
}

export interface ApiError {
  message: string;
  fieldErrors: Record<string, string[]>;
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return { message: 'The API is unreachable. On a free host it may be waking up — try again in a few seconds.', fieldErrors: {} };
    }
    const fieldErrors: Record<string, string[]> = error.error?.errors ?? {};
    const message = Object.keys(fieldErrors).length
      ? 'Please fix the highlighted fields.'
      : (error.error?.title ?? `Request failed (${error.status}).`);
    return { message, fieldErrors };
  }
  return { message: 'Unexpected error.', fieldErrors: {} };
}
