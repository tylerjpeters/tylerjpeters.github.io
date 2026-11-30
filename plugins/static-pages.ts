/**
 * Writes a real HTML file for every route after the build.
 *
 * The app is client-rendered, which on its own would give every URL the same
 * empty shell: no per-page title or description for link previews, and no
 * content for crawlers that don't run JavaScript. Since the Markdown is already
 * rendered at build time, this plugin stamps that HTML — plus title,
 * description, canonical URL, Open Graph / Twitter tags and JSON-LD — into a
 * copy of index.html per route:
 *
 *   /blog/some-post  →  dist/blog/some-post.html
 *
 * GitHub Pages serves `/blog/some-post` from that file directly (200, not the
 * 404.html fallback). In a browser the static content is hidden (`html.js`) and
 * the app mounts over it as usual, so there is no flash of unstyled content.
 *
 * Also emits sitemap.xml, robots.txt, and 404.html (the plain shell, for
 * unknown URLs).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { Plugin } from 'vite'
import type { SiteConfig } from '../site.config.ts'
import { createRenderer, escapeHtml, loadCollection, type RenderedEntry } from './markdown.ts'

export interface StaticPage {
  /** Route path without a trailing slash; '' is the home page. */
  path: string
  title?: string
  description: string
  /** Static body content. */
  body: string
  type?: 'website' | 'article'
  published?: string
  updated?: string
  tags?: string[]
}

const link = (href: string, text: string) => `<a href="${href}">${escapeHtml(text)}</a>`

const list = (entries: RenderedEntry[], base: string) =>
  `<ul>${entries
    .map(
      ({ meta }) =>
        `<li>${link(`${base}/${meta.slug}`, meta.title)}${meta.description ? ` — ${escapeHtml(meta.description)}` : ''}</li>`,
    )
    .join('')}</ul>`

const article = ({ meta, html }: RenderedEntry) =>
  `<article><h1>${escapeHtml(meta.title)}</h1>${meta.description ? `<p>${escapeHtml(meta.description)}</p>` : ''}${html}</article>`

export function collectPages(site: SiteConfig, contentRoot: string, render: Awaited<ReturnType<typeof createRenderer>>) {
  const posts = loadCollection(contentRoot, 'blog', render)
  const projects = loadCollection(contentRoot, 'projects', render)
  const pages = new Map(loadCollection(contentRoot, 'pages', render).map((entry) => [entry.meta.slug, entry]))

  const result: StaticPage[] = [
    {
      path: '',
      description: site.description,
      body: `<h1>${escapeHtml(site.title)}</h1><p>${escapeHtml(site.description)}</p><h2>Projects</h2>${list(projects, '/projects')}<h2>Latest writing</h2>${list(posts.slice(0, 5), '/blog')}`,
    },
    {
      path: '/projects',
      title: 'Projects',
      description: 'Things I am building and maintaining, with notes on how they work.',
      body: `<h1>Projects</h1>${list(projects, '/projects')}`,
    },
    {
      path: '/blog',
      title: 'Blog',
      description: 'Notes on mathematics, data engineering, and the projects on this site.',
      body: `<h1>Blog</h1>${list(posts, '/blog')}`,
    },
    {
      path: '/contact',
      title: 'Contact',
      description: 'Questions about a project, work inquiries, or anything else — send a message.',
      body: '<h1>Contact</h1><p>The contact form needs JavaScript.</p>',
    },
  ]

  for (const slug of ['about', 'resume']) {
    const entry = pages.get(slug)
    if (!entry) continue
    result.push({
      path: `/${slug}`,
      title: entry.meta.title,
      description: entry.meta.description ?? site.description,
      body: article(entry),
    })
  }

  for (const entry of projects) {
    result.push({
      path: `/projects/${entry.meta.slug}`,
      title: entry.meta.title,
      description: entry.meta.description ?? site.description,
      body: article(entry),
      tags: entry.meta.tags,
    })
  }

  for (const entry of posts) {
    result.push({
      path: `/blog/${entry.meta.slug}`,
      title: entry.meta.title,
      description: entry.meta.description ?? site.description,
      body: article(entry),
      type: 'article',
      published: entry.meta.date,
      updated: entry.meta.updated,
      tags: entry.meta.tags,
    })
  }

  return result
}

/** Head tags for one page. Every tag is marked so the client can hand over to unhead cleanly. */
export function headTags(site: SiteConfig, page: StaticPage) {
  const url = `${site.url}${page.path || '/'}`
  const title = page.title ? `${page.title} · ${site.title}` : site.title
  const image = `${site.url}/og.png`
  const meta = (attr: 'name' | 'property', key: string, content?: string) =>
    content ? `<meta ${attr}="${key}" content="${escapeHtml(content)}" data-prerendered>` : ''

  const jsonLd =
    page.type === 'article'
      ? {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: page.title,
          description: page.description,
          datePublished: page.published,
          dateModified: page.updated ?? page.published,
          author: { '@type': 'Person', name: site.author, url: site.url },
          mainEntityOfPage: url,
          keywords: page.tags?.join(', ') || undefined,
        }
      : undefined

  return [
    meta('name', 'description', page.description),
    `<link rel="canonical" href="${url}" data-prerendered>`,
    meta('property', 'og:site_name', site.title),
    meta('property', 'og:type', page.type ?? 'website'),
    meta('property', 'og:title', page.title ?? site.title),
    meta('property', 'og:description', page.description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('property', 'article:published_time', page.published),
    meta('property', 'article:modified_time', page.updated),
    ...(page.tags ?? []).map((tag) => meta('property', 'article:tag', tag)),
    jsonLd
      ? `<script type="application/ld+json" data-prerendered>${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`
      : '',
  ]
    .filter(Boolean)
    .join('\n    ')
    .replace(/^/, `<title>${escapeHtml(title)}</title>\n    `)
}

const APP_ROOT = /<div id="app"([^>]*)>\s*<\/div>/

export function renderPage(template: string, site: SiteConfig, page: StaticPage) {
  if (!APP_ROOT.test(template)) throw new Error('static-pages: index.html has no empty <div id="app">')
  const nav = site.nav.map((item) => link(item.to, item.label)).join(' · ')
  const shell = `<div class="prerendered"><p>${link('/', site.title)} · ${nav}</p><main>${page.body}</main></div>`

  return template
    .replace(/<title>[\s\S]*?<\/title>/, () => headTags(site, page))
    .replace(APP_ROOT, (_match, attrs: string) => `<div id="app"${attrs}>${shell}</div>`)
}

function sitemap(site: SiteConfig, pages: StaticPage[]) {
  const urls = pages
    .map((page) => {
      const lastmod = page.updated ?? page.published
      return `  <url><loc>${site.url}${page.path || '/'}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`
    })
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

export default function staticPages({ site, contentDir = 'content' }: { site: SiteConfig; contentDir?: string }): Plugin {
  let root = process.cwd()
  let outDir = 'dist'

  return {
    name: 'site:static-pages',
    apply: 'build',

    configResolved(config) {
      root = config.root
      outDir = resolve(root, config.build.outDir)
    },

    async closeBundle() {
      const template = readFileSync(join(outDir, 'index.html'), 'utf8')
      const pages = collectPages(site, resolve(root, contentDir), await createRenderer())

      const write = (file: string, contents: string) => {
        const target = join(outDir, file)
        mkdirSync(dirname(target), { recursive: true })
        writeFileSync(target, contents)
      }

      // Unknown URLs get the plain shell; the app then shows its own not-found page.
      write('404.html', template)

      for (const page of pages) {
        const html = renderPage(template, site, page)
        if (page.path === '') {
          write('index.html', html)
          continue
        }
        write(`${page.path.slice(1)}.html`, html)
        // `/blog` and `/projects` are also directories; cover the `/blog/` form too.
        if (pages.some((other) => other.path.startsWith(`${page.path}/`))) {
          write(`${page.path.slice(1)}/index.html`, html)
        }
      }

      write('sitemap.xml', sitemap(site, pages))
      write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`)
      this.info(`wrote ${pages.length} static pages, sitemap.xml and robots.txt`)
    },
  }
}
