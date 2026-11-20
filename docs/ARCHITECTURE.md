# Architecture

Clinikkit is a Next.js 16 App Router site exported as static HTML
(`output: "export"`) and hosted on Firebase Hosting. There is no application
server: every page is prebuilt, tools run in the browser, and the few remote
calls (Firestore, Web3Forms, the transcript backend) go straight from the
browser to those services.

## Folder structure

```
src/
├── app/                      Routes only. Thin: compose components, export metadata.
│   ├── layout.tsx            Root layout: fonts, theme script, providers, header/footer
│   ├── page.tsx              Home
│   ├── categories/[category] Specialty pages (static params from the catalog)
│   ├── tools/[category]/[slug]  Tool pages (static params from the registry)
│   ├── [seoSlug]             Landing pages for image-converter presets
│   ├── contact/              Page + ContactForm (client)
│   ├── error.tsx             Route error boundary
│   ├── global-error.tsx      Root layout error boundary
│   ├── not-found.tsx         404
│   └── sitemap.ts, robots.ts Generated at build from config and catalog
│
├── components/               Reusable UI, grouped by area
│   ├── brand/                Wordmark, PulseMark
│   ├── feedback/             ErrorState
│   ├── home/                 RhythmStrip, IndexSection, SpecialtyGrid
│   ├── layout/               Header, Footer, UserNav, Breadcrumbs, ProsePage
│   ├── providers/            AppProviders (React Query + Auth + page views), AuthProvider
│   ├── search/               ToolSearch (combobox)
│   ├── tools/                ToolIndexList (the one way tools are listed)
│   └── ui/                   shadcn primitives (button, card, input, ...)
│
├── config/                   Configuration, no logic
│   ├── env.ts                Validated environment variables (zod)
│   ├── site.ts               Site identity, nav, copy used in several places
│   └── categories.ts         Specialty catalogue: ids, labels, groups, summaries
│
├── hooks/                    React hooks that connect UI to services and stores
│   ├── useAnalytics.ts       Records one page view per navigation
│   ├── useTheme.ts           Theme via useSyncExternalStore
│   └── useTrendingTools.ts   Most-opened tools via React Query
│
├── lib/                      Framework-agnostic infrastructure
│   ├── api/http-client.ts    fetch wrapper: timeout, JSON, Result envelope
│   ├── errors.ts             AppError, Result<T>, visitor-safe messages
│   ├── firebase.ts           Lazy, optional Firebase bootstrap
│   ├── logger.ts             Scoped logger (swap in Sentry etc. here)
│   ├── motion/               Single animation clock + ECG waveform maths
│   ├── seo-configs/          Data for [seoSlug] landing pages
│   └── utils.ts              cn()
│
├── services/                 Business logic and data access (no React)
│   ├── contact.service.ts    Validate + submit tool suggestions (Web3Forms)
│   └── tool-stats.service.ts Page views and most-viewed tools (Firestore)
│
├── stores/                   Client state outside React
│   ├── theme-store.ts        Theme preference, persisted, no-flash init script
│   └── pulse-store.ts        "Add a beat" bus for the rhythm strip
│
└── tools/                    One folder per tool: src/tools/<category>/<slug>/
    ├── registry.ts           Ordered list of every ToolEntry
    ├── catalog.ts            Pure queries: index numbers, search, counts, hrefs
    └── types.ts              ToolMetadata, ToolEntry, ToolComponentProps
```

### Layering rules

```
app/  ──►  components/  ──►  hooks/  ──►  services/  ──►  lib/
  │             │                                          ▲
  └─────────────┴──────────►  config/, tools/catalog ──────┘
```

- `app/` and `components/` never import `firebase/*` or call `fetch` directly.
  They go through a hook or a service.
- `services/` never import React. They return `Result<T>` and never throw.
- `lib/` and `config/` depend on nothing above them.
- Tools under `src/tools/` are self-contained features. A tool may use
  `components/ui`, `lib`, `hooks` and `services`, but nothing outside imports a
  tool's internals except its own `metadata.tsx` through the registry.

## Data flow

**Build time.** `generateStaticParams` reads the registry and the catalog, so
every category page, tool page and sitemap entry comes from
`src/tools/registry.ts` and `src/config/categories.ts`. Adding a tool to the
registry is enough to publish it everywhere.

**Runtime.**

| Concern | Owner | Notes |
|---|---|---|
| Server data (Firestore reads) | React Query (`AppProviders`) | Cached per session, one retry, placeholder data so the UI never blocks |
| Auth session | `AuthProvider` (Firebase Auth, redirect flow) | `isAvailable` is false when Firebase isn't configured; sign-in UI hides itself |
| Theme | `stores/theme-store.ts` | `<html class="dark">` is the source of truth, set before paint |
| Interaction pulses | `stores/pulse-store.ts` | Fire-and-forget; the rhythm strip listens |
| Tool state | Inside each tool | Local `useState`/`useReducer`; some tools persist to localStorage |

## Error handling

- **Services** return `Result<T>` (`{ ok: true, data } | { ok: false, error }`)
  with an `AppError` carrying a `code` (`network`, `timeout`, `http`,
  `not_configured`, `validation`, `auth`, `unknown`) and a `userMessage` that is
  safe to show.
- **HTTP** goes through `lib/api/http-client.ts`: 15 s timeout, JSON parsing
  that tolerates non-JSON bodies, never throws.
- **Firebase** is optional. Missing keys mean `getDb()` and `getFirebaseAuth()`
  return `null` and features degrade instead of crashing.
- **Rendering** errors are caught by `app/error.tsx` (inside the layout) and
  `app/global-error.tsx` (if the layout itself fails). Both log through
  `lib/logger.ts`.
- **Forms** validate with zod before sending and show per-field messages.

## Environment

All configuration is in `.env.local` (see `.env.example`), read and validated
only in `src/config/env.ts`. Everything is `NEXT_PUBLIC_*` because the site is
static: never put a server secret there.

## Adding things

**A tool:** create `src/tools/<category>/<slug>/index.tsx` and `metadata.tsx`,
add the entry to `src/tools/registry.ts`, run `node scripts/generate-manifests.js`
for its PWA icons. See `src/tools/README.md`.

**A specialty:** add its id to `CATEGORY_IDS` and its definition to
`CATEGORIES` in `src/config/categories.ts`.

**An API integration:** add `src/services/<name>.service.ts` that uses
`httpClient` and returns `Result<T>`; consume it from a hook (React Query for
reads) or a component event handler (for writes).

## Build and deploy

```bash
npm run build      # next build --webpack → out/ (webpack so Serwist emits the service worker)
npm run typecheck
npm run lint
firebase deploy    # serves out/ (see firebase.json)
```

Turbopack is used for `npm run dev`. Production builds use webpack because
`@serwist/next` does not support Turbopack, and without it no `sw.js` is
generated and offline mode silently breaks.
