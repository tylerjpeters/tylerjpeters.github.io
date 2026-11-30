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
| `content/pages/resume.md`| `/resume`         | "Save as PDF" prints this page with a print stylesheet |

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

### Project demos

A project page can embed an interactive demo with `demo: <name>` in its front matter. Demos are
Vue components registered in `src/demos/index.ts` and are loaded only when their page is opened.
`src/demos/lineage-data.json` is real output captured from the sqlforge CLI; regenerate it there if the examples change.

## Contact form

`/contact` posts inquiries as JSON to a hosted form endpoint — the site itself has no server.

1. Create a form at a provider that accepts JSON posts (for example [Formspree](https://formspree.io)).
2. Put its URL in `contact.endpoint` in `site.config.ts` (or set `VITE_CONTACT_ENDPOINT` at build time).

Until an endpoint is set, the form is shown with a notice and its send button disabled. The
fields sent are `name`, `email`, `topic`, `message` and `_subject`. A hidden honeypot field drops
bot submissions. Topics are listed in `site.config.ts`; `/contact?about=<project>` preselects the
project topic.

## How it fits together

- **`plugins/markdown.ts`** — a Vite plugin that renders Markdown at build time (markdown-it,
  KaTeX, Shiki). The browser receives finished HTML; no parser or highlighter is shipped. It also
  writes the Atom feed (`/feed.xml`).
- **`plugins/static-pages.ts`** — after the build, writes an HTML file per route with that page's
  title, description, canonical URL, Open Graph tags and its content, plus `sitemap.xml` and
  `robots.txt`. Link previews and crawlers get real pages; browsers load the app over them.
- **TanStack Form** (`src/pages/ContactPage.vue`) — contact form state and validation.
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

Every known route has its own HTML file (`/blog/some-post` is served from
`blog/some-post.html`). Unknown URLs fall through to `404.html`, which loads the app and shows
its not-found page. `public/og.png` is the image used in link previews.
