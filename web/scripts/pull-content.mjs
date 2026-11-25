// Local development: copies published articles and projects from the API into public/data so `ng serve` shows them.
// Usage: npm run content:pull   (API_URL defaults to http://localhost:5160)
import { fetchContent, writeContent } from './content.mjs';

const apiUrl = process.env.API_URL ?? 'http://localhost:5160';

try {
  await writeContent(await fetchContent(apiUrl, { attempts: 1, timeoutMs: 10_000 }));
} catch (error) {
  console.warn(`[content] API not reachable at ${apiUrl} (${error.message}). Writing empty content.`);
  await writeContent({});
}
