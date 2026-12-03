# Portfolio & Cross-posting Engine

Personal site of **Bruno Magalhães** — Senior Software Engineer (.NET & Angular).
Write an article once in the admin area: it is published on the site and cross-posted to **dev.to**
(and **Medium**), always pointing back to the original with a canonical link.

**Live:** `https://yourname.dev` · **Stack:** .NET 10 · ASP.NET Core Minimal APIs · EF Core · PostgreSQL · Angular 21 (static prerendering) · Docker · GitHub Actions

---

## What's inside

| Area | Public | Admin (`/admin`) |
|---|---|---|
| **Projects** | `/projects` list filterable by technology, one prerendered case-study page per project | Create/edit/delete case studies (Markdown with live preview), featured + manual order |
| **Blog** | `/blog` with tag filter, one prerendered page per article, RSS, share buttons | Markdown editor, cross-posting to dev.to, Medium and LinkedIn with status per channel and retry |
| **LinkedIn** | — | Auto-post via the official Posts API after connecting in *Settings*, or "Copy post & open LinkedIn" without any setup. Custom post text and hashtags from tags |
| **Jobs** | — | Searches public job boards (Remote OK, Remotive, Himalayas, Jobicy and Greenhouse/Lever/Ashby career boards), scores each job against your profile with explainable reasons, and tracks your applications (saved → applied → interviewing → offer) |
| **Architecture** | `/architecture` explains the system with diagrams, decisions and costs | — |

> The job finder only uses public, documented job-board APIs. It never scrapes LinkedIn: LinkedIn's User Agreement
> forbids it and accounts get restricted. Each posting links back to its source, as the boards ask.

## Architecture

```mermaid
flowchart LR
    Admin["Admin UI<br/>(Angular, /admin)"] -- JWT --> API["ASP.NET Core API<br/>(Render, Docker)"]
    API -- "article + outbox jobs<br/>(one transaction)" --> DB[("PostgreSQL<br/>(Neon)")]
    Worker["Publishing worker<br/>(BackgroundService)"] -- polls due jobs --> DB
    Worker -- "create / update / unpublish" --> DevTo["dev.to API"]
    Worker -- "create (legacy token only)" --> Medium["Medium API"]
    Worker -- "deploy hook" --> CF["Cloudflare Pages<br/>build"]
    CF -- "GET /api/articles/export" --> API
    CF -- "prerendered HTML + JSON" --> Visitors(("Visitors /<br/>recruiters"))
```

**Why it is built this way**

| Decision | Reason |
|---|---|
| Public pages are **prerendered static HTML** on a CDN | Recruiters get an instant page even when the free API is asleep. Correct `<title>`, Open Graph and JSON-LD per article, so LinkedIn previews and SEO work without JavaScript. |
| The API only serves the **admin** and the **build** | Free hosting (Render) sleeps after 15 min idle; only the author ever waits for a cold start. |
| **Transactional outbox** for cross-posting | The article and its publishing jobs are saved in the same `SaveChanges`. A crash or a dev.to outage can never lose a publication; jobs retry with exponential backoff (30 s → 30 min). |
| Transient vs **permanent** failures | 5xx/429/timeouts are retried; 401/422 (bad key, validation) fail fast and wait for a manual *Retry* in the UI. |
| HTTP retries disabled for POST/PUT in Polly | Retrying a non-idempotent POST could create duplicate posts; the outbox owns retries. |
| Worker sleeps until the next due job | No constant polling, so serverless Postgres (Neon) can scale to zero. |
| **Canonical URLs** on every copy | dev.to and Medium credit the original article, so search engines rank the portfolio. |
| Single-instance worker | Enough for a personal site. Scaling out would need `SELECT … FOR UPDATE SKIP LOCKED` or a queue. |

### About Medium

Medium **stopped issuing new API integration tokens** and its API never supported editing or deleting posts.
So the engine supports two modes:

- **Legacy token configured** (`Syndication__MediumIntegrationToken`): new articles are created on Medium automatically.
  Later edits/deletes are flagged in the admin as *manual action required*.
- **No token** (the normal case today): the admin shows **“Copy URL & open Medium import”**. Medium's import tool
  copies the post and sets the canonical link automatically — one click per article.

dev.to has no delete endpoint either: deleting or unpublishing an article turns the dev.to copy back into a draft.

---

## Personalizing

- **Profile, timeline, "Now" and numbers**: `web/src/app/profile/profile.ts` — English and Portuguese side by side.
- **Photo**: put it in `web/public/images/` (square, ~600×600) and set `photo: '/images/your-file.jpg'`. Without one, a hand-drawn moon with your initials is shown.
- **Languages**: English at `/`, Portuguese at `/pt` (every public page is prerendered in both, with `hreflang`). UI strings live in `web/src/app/core/i18n.ts`.
- **Theme**: paper (light) and night sky (dark), following the system until the visitor clicks the toggle.

## Repository layout

```
api/
  src/Portfolio.Api/
    Articles/        endpoints, validation, application service
    Auth/            single-admin login (PBKDF2 hash + JWT, rate-limited)
    Domain/          Article, ArticleSyndication, PublishingJob (outbox)
    Infrastructure/  EF Core DbContext, migrations (Postgres), SQLite for local/tests
    Syndication/     planner, job processor, worker, dev.to & Medium clients, deploy hook
  tests/Portfolio.Api.Tests/   unit + integration tests (WebApplicationFactory, fake channels, FakeTimeProvider)
web/
  src/app/
    pages/           home, blog, article, 404 (prerendered)
    admin/           login, article list, markdown editor with live preview (client-side only)
    profile/         profile.ts — all the home page content (edit this!)
  scripts/           build-time content pipeline (API → JSON + HTML, RSS, sitemap, _redirects)
```

---

## Running locally

Requirements: .NET 10 SDK, Node 22.12+ (or 24 LTS).

```bash
# 1. API — SQLite file, no setup needed. Admin login: admin@localhost.dev / dev-admin-password
cd api
dotnet run --project src/Portfolio.Api --launch-profile http      # http://localhost:5160

# 2. Web
cd web
npm install
npm run content:pull     # copies published articles from the local API into public/data
npm start                # http://localhost:4200 — admin at /admin
```

Public pages read the generated JSON in `public/data`, exactly like production. After publishing in the local
admin, run `npm run content:pull` again to see the change on the public pages.

```bash
cd api && dotnet test          # 63 tests
cd web && npm test             # Vitest
```

---

## Deploying for free

Total cost: **$0/month**, plus a custom domain (~US$10–15/year, optional but recommended).

### 1. Database — Neon (free Postgres)
Create a project at [neon.com](https://neon.com) (pick the region closest to the API, e.g. AWS US West 2 for Render Oregon)
and copy the connection string with **connection pooling off**. Both the `postgresql://...` URI and the
`Host=...;Database=...` format work: the API converts the URI for Npgsql.

### 2. API — Render (free Docker web service)
1. Push this repository to GitHub.
2. In Render: **New → Blueprint**, pick the repo (it reads `render.yaml`).
3. Fill in the secrets:
   - `ConnectionStrings__Portfolio` – from Neon
   - `Site__PublicUrl` and `Site__AllowedOrigins__0` – your site URL, e.g. `https://yourname.dev`
   - `Auth__AdminEmail` and `Auth__AdminPasswordHash` – generate the hash with
     `dotnet run --project api/src/Portfolio.Api -- hash-password`
   - `Syndication__DevToApiKey` – from [dev.to/settings/extensions](https://dev.to/settings/extensions)
   - `Site__DeployHookUrl` – added in step 3
4. Migrations run automatically on startup. Check `https://<service>.onrender.com/health`.

### 3. Site — Cloudflare Pages (free, unlimited static bandwidth)
1. **Workers & Pages → Create → Pages → Connect to Git**, pick the repo.
2. Build settings: root directory `web`, build command `npm run build:site`, output directory `dist/web/browser`.
3. Environment variables: `API_URL=https://<service>.onrender.com`, `SITE_URL=https://yourname.dev`, `NODE_VERSION=24`.
4. **Settings → Builds → Deploy hooks**: create one and paste its URL into Render as `Site__DeployHookUrl`.
   Now every publish/edit/delete triggers a rebuild automatically (debounced: several edits → one build).
5. Add your custom domain in **Custom domains** (Cloudflare Registrar sells domains at cost).

> Netlify also works with the same output (`_redirects` and `_headers` are compatible).

### 4. LinkedIn auto-posting (optional)
1. Create an app at [linkedin.com/developers/apps](https://www.linkedin.com/developers/apps) (it must be linked to a company page — a personal page works).
2. *Products*: add **Sign In with LinkedIn using OpenID Connect** and **Share on LinkedIn** (both self-serve).
3. *Auth*: add the redirect URL `https://<service>.onrender.com/api/linkedin/callback`.
4. On Render set `LinkedIn__ClientId`, `LinkedIn__ClientSecret` and `LinkedIn__RedirectUri`, then open **Admin → Settings → Connect LinkedIn**.
   Tokens last about 60 days; the Settings page shows when to reconnect. The token is stored encrypted (ASP.NET Data Protection, keys in the database).

---

## Writing workflow

1. `https://yourname.dev/admin` → sign in → **New article**.
2. Write in Markdown (toolbar, live preview, `Ctrl/⌘+S` to save). Pick dev.to / Medium.
3. **Publish** → the API stores the article and queues the jobs → dev.to copy appears in seconds →
   the site rebuild goes live in ~2 minutes.
4. Medium without a token: click **Copy URL & open Medium import** once the page is live.
