# tylerjpeters.github.io

Personal site: portfolio, blog, and project notes. A static single-page app built with
Vue 3, Vite, and Nuxt UI, with content written in Markdown.

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve dist/ locally
npm run typecheck  # vue-tsc (run after a dev/build, which generates component types)
npm test           # vitest
npm run test:wasm  # cargo test for the Rust crate
```

Requires Node 22+. Rust is optional (see [WebAssembly](#webassembly)).

## Writing content

Everything lives in `content/`:

| Path                    | Becomes            | Notes                                              |
| ----------------------- | ------------------ | -------------------------------------------------- |
| `content/blog/*.md`     | `/blog/<slug>`     | Name files `YYYY-MM-DD-slug.md`                    |
| `content/projects/*.md` | `/projects/<slug>` | `icon`, `status`, `order`, `repo`, `url` supported |
| `content/pages/about.md`| `/about`           |                                                    |

Front matter:

```yaml
---
title: Post title
description: Shown in listings and link previews.
tags: [sqlforge, sql]
draft: true          # shown in dev, omitted from production builds
updated: 2026-12-05  # optional
---
```

- **Math**: `$inline$` and `$$display$$`, rendered by KaTeX.
- **Code**: fenced blocks, highlighted by Shiki in light and dark themes. The language list is
  `LANGS` in `plugins/markdown.ts`.
- A post tagged with a project's slug is listed on that project's page.
- `content/blog/2026-11-29-writing-on-this-site.md` exercises every feature and is a good template.

Site title, navigation, and social links are in `site.config.ts`.

## How it fits together

- **`plugins/markdown.ts`** — a Vite plugin that renders Markdown at build time (markdown-it,
  KaTeX, Shiki). The browser receives finished HTML; no parser or highlighter is shipped. It also
  writes the Atom feed (`/feed.xml`).
- **TanStack Router** (`src/router.ts`) — routing, typed search params (`/blog?q=…&tag=…`),
  loaders, and preload-on-hover.
- **TanStack Query** (`src/lib/content.ts`) — each article is a lazily loaded chunk, fetched and
  cached through a query that route loaders warm up.
- **Nuxt UI** — components and theming, run with `router: false`. `src/lib/navigation.ts` turns
  ordinary `<a href>` clicks (from Nuxt UI components and from Markdown) into router navigations.
- **Styling** — Tailwind CSS v4; Markdown typography in `src/assets/main.css`. Theme colours are
  set in `vite.config.ts`.

## WebAssembly

`wasm/` is a dependency-free Rust crate that currently provides the blog search scorer. It
compiles with plain `cargo` (no wasm-pack):

```sh
rustup target add wasm32-unknown-unknown
npm run wasm       # writes src/wasm/site_core.wasm (git-ignored)
```

`npm run build` runs this step automatically and skips it with a warning when Rust isn't
available. In that case `src/lib/search.ts` uses an equivalent TypeScript implementation; the
tests check that the two agree.

## Deployment

`.github/workflows/deploy.yml` builds on every push and pull request, and deploys `main` to
GitHub Pages. This needs **Settings → Pages → Source** set to **GitHub Actions** (one-time).

GitHub Pages has no SPA rewrite, so the build copies `index.html` to `404.html`; deep links load
the app through that fallback.
