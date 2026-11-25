import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, TransferState, inject, makeStateKey } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { firstValueFrom } from 'rxjs';

export interface ArticleSummary {
  id: string;
  title: string;
  slug: string;
  summary: string;
  tags: string[];
  coverImageUrl: string | null;
  publishedAt: string;
  readingTimeMinutes: number;
}

export interface Article extends ArticleSummary {
  contentHtml: string;
  updatedAt: string;
  canonicalUrl: string;
}

export interface ProjectSummary {
  id: string;
  title: string;
  slug: string;
  summary: string;
  techStack: string[];
  highlights: string[];
  role: string | null;
  repoUrl: string | null;
  liveUrl: string | null;
  coverImageUrl: string | null;
  featured: boolean;
  publishedAt: string;
}

export interface Project extends ProjectSummary {
  contentHtml: string;
  updatedAt: string;
  canonicalUrl: string;
}

/**
 * Public content is a set of static JSON files generated at build time (scripts/content.mjs)
 * and served by the CDN next to the pages, so visitors never wait for the API to wake up.
 */
export abstract class ContentSource {
  abstract load<T>(path: string): Promise<T | null>;
}

@Injectable()
export class HttpContentSource extends ContentSource {
  private readonly http = inject(HttpClient);

  load<T>(path: string): Promise<T | null> {
    return firstValueFrom(this.http.get<T>(`/data/${path}`)).catch(() => null);
  }
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly source = inject(ContentSource);
  private readonly transferState = inject(TransferState);
  private readonly isServer = isPlatformServer(inject(PLATFORM_ID));

  listArticles(): Promise<ArticleSummary[]> {
    return this.get<ArticleSummary[]>('articles.json', []);
  }

  getArticle(slug: string): Promise<Article | null> {
    return SLUG.test(slug) ? this.get<Article | null>(`articles/${slug}.json`, null) : Promise.resolve(null);
  }

  listProjects(): Promise<ProjectSummary[]> {
    return this.get<ProjectSummary[]>('projects.json', []);
  }

  getProject(slug: string): Promise<Project | null> {
    return SLUG.test(slug) ? this.get<Project | null>(`projects/${slug}.json`, null) : Promise.resolve(null);
  }

  /** Data read while prerendering is embedded in the page, so hydration does not refetch it. */
  private async get<T>(path: string, fallback: T): Promise<T> {
    const key = makeStateKey<T>(`content:${path}`);
    if (this.transferState.hasKey(key)) {
      return this.transferState.get(key, fallback);
    }

    const value = (await this.source.load<T>(path)) ?? fallback;
    if (this.isServer) {
      this.transferState.set(key, value);
    }
    return value;
  }
}
