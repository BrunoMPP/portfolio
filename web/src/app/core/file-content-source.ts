import { Injectable } from '@angular/core';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ContentSource } from './content';

/** Server-only (prerender): reads the generated JSON straight from disk. */
@Injectable()
export class FileContentSource extends ContentSource {
  private readonly root = join(process.cwd(), 'public', 'data');

  async load<T>(path: string): Promise<T | null> {
    try {
      return JSON.parse(await readFile(join(this.root, path), 'utf8')) as T;
    } catch {
      return null;
    }
  }
}

/** Slugs to prerender for a collection ("articles" or "projects"). */
export async function readPublishedSlugs(collection: 'articles' | 'projects'): Promise<string[]> {
  const items = await new FileContentSource().load<{ slug: string }[]>(`${collection}.json`);
  return (items ?? []).map(item => item.slug);
}
