# Portfolio — notes for Claude

Personal site and admin tool of Bruno Magalhães (Senior Software Engineer, .NET & Angular).
Goal of the project: help land an international remote job paid in USD.
**Deploy state, ids and next steps live in [docs/STATUS.md](docs/STATUS.md)** — read it before any deploy or infra work.
Features, architecture diagram and the "why" of each design decision are in [README.md](README.md).

## Stack

- `api/` — .NET 10 Minimal APIs, EF Core 10. PostgreSQL (Neon) in production with migrations;
  SQLite for local dev and tests (`EnsureCreated`).
- `web/` — Angular 21 standalone, zoneless, signals, static prerendering (`outputMode: "static"`).
  Public pages read JSON from `public/data`, generated at build time from the API.
  `/admin` is client-only and calls the API with a JWT.
- Hosting: Cloudflare Pages (site) + Render free Docker (API) + Neon free (database).
- CI: `.github/workflows/ci.yml` (API build, tests, pending-migration check, Docker build; web tests and build).

## Commands

```bash
# API: http://localhost:5160, SQLite file, dev login admin@localhost.dev / dev-admin-password
cd api && dotnet run --project src/Portfolio.Api --launch-profile http
cd api && dotnet test                      # stop a running API first: it locks the exe
cd api && dotnet tool restore && dotnet ef migrations add <Name> --project src/Portfolio.Api
dotnet run --project api/src/Portfolio.Api -- hash-password   # admin hash, hidden prompt

# Web: http://localhost:4200
cd web && npm start
cd web && npm run content:pull             # copy published content from the local API into public/data
cd web && npm test                         # Vitest
cd web && API_URL=... SITE_URL=... npm run build:site   # production build + _redirects, _headers, sitemap, rss
```

- CI fails when the EF model has changes without a migration (`dotnet ef migrations has-pending-model-changes`).
- Local Node is 22.21: Angular 22 needs ^22.22.3, so stay on Angular 21 until Node is upgraded. CI and Cloudflare use Node 24.

## Map

- `api/src/Portfolio.Api/`
  - `Articles/`, `Projects/` — endpoints, service, validator
  - `Auth/` — single admin: PBKDF2 hash + JWT, rate-limited login
  - `Syndication/` — transactional outbox (`PublishingJob`) → `PublishingWorker` → `Channels/` (dev.to, Medium, LinkedIn);
    `SiteRebuildQueue` calls the Cloudflare deploy hook (debounced)
  - `Jobs/` — job finder: public job-board feeds + explainable `JobMatcher` score
  - `Infrastructure/` — DbContext, migrations, `PostgresConnectionString` (accepts `postgresql://` URIs)
- `web/src/app/`
  - `profile/profile.ts` — all home content (bio, numbers, timeline, "Now"), English and Portuguese side by side
  - `core/` — i18n (`/pt` prefix), theme, SEO, content source (files on the server, HTTP in the browser)
  - `pages/` — public prerendered pages; `admin/` — admin UI
- `web/scripts/` — build-time content pipeline (`content.mjs`, `pull-content.mjs`, `build-site.mjs`)

## Conventions

- Guid v7 keys (`ValueGeneratedNever`); every `DateTime` is UTC (value converter); `List<string>` maps to `text[]` (Postgres) / JSON (SQLite).
- Polly never retries POST/PUT; the outbox owns retries. Channel errors are transient (retry with backoff) or permanent (wait for manual retry).
- A new public route goes in `app.routes.ts` twice (English and under `pt`) and in `app.routes.server.ts` for prerendering.
- UI strings live in `core/i18n.ts` in both languages.
- Design: Fraunces + IBM Plex + Caveat, green accent, paper with dot grid (light) and night sky (dark), hand-drawn touches
  (abstract art, science, astronomy). Avoid a generic template look.
- Write files as UTF-8 with the editor tools; a PowerShell `Get-Content`/`Set-Content` round trip once garbled "Magalhães".

## Rules

- Bruno's LinkedIn: analysis only. Never edit the profile or post for him without asking.
- Secrets (connection strings, passwords, API keys, tokens, the admin hash) are typed or pasted by Bruno.
  Never put them in chat, commits or docs.
- The job finder uses public job-board APIs only; no LinkedIn scraping (its User Agreement forbids it).
- Commit and push only when asked. Commits use Bruno's GitHub noreply e-mail (set in this repo's git config), never a personal one.
- `main` is protected by a ruleset: no direct or force pushes. Work on a branch, open a pull request, wait for CI
  (`API (.NET)` and `Web (Angular)`), then merge. A merge to `main` redeploys the API on Render and the site on
  Cloudflare Pages; other branches only get a Cloudflare preview build.
