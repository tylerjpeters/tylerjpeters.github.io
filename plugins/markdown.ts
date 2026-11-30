/**
 * Build-time Markdown pipeline.
 *
 * Every `content/<collection>/*.md` file becomes an ES module:
 *
 *   import doc  from './post.md'        // { meta, html, toc }
 *   import meta from './post.md?meta'   // front matter only (tiny; used for listings)
 *
 * Rendering happens here, in Node, so the browser never downloads a Markdown
 * parser, Shiki, or the KaTeX renderer — only the resulting HTML plus KaTeX's
 * stylesheet.
 *
 *   - Markdown:   markdown-it (+ heading anchors, table of contents)
 *   - Math:       KaTeX via `$inline$` and `$$display$$`
 *   - Code:       Shiki, with light/dark themes switched in CSS
 *
 * Posts with `draft: true` are visible in `npm run dev` and omitted entirely
 * from production builds. A production build also emits an Atom feed.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import matter from 'gray-matter'
import MarkdownIt from 'markdown-it'
import anchor from 'markdown-it-anchor'
import shiki from '@shikijs/markdown-it'
import { katex } from '@mdit/plugin-katex'
import type { Plugin } from 'vite'
import type { ContentDoc, EntryMeta, TocEntry } from '../src/lib/content-types.ts'
import type { SiteConfig } from '../site.config.ts'

const MD_RE = /\.md(\?meta)?$/
const DATE_PREFIX_RE = /^(\d{4}-\d{2}-\d{2})-(.+)$/
const WORDS_PER_MINUTE = 220

/** Languages highlighted by Shiki. Unknown languages fall back to plain text. */
const LANGS = [
  'bash', 'c', 'cpp', 'csharp', 'css', 'diff', 'docker', 'fsharp', 'go', 'html',
  'java', 'javascript', 'json', 'jsx', 'julia', 'latex', 'lean', 'markdown', 'python',
  'r', 'rust', 'sql', 'toml', 'tsx', 'typescript', 'vue', 'yaml',
] as const

const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')

export const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function toIsoDate(value: unknown): string | undefined {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 10)
  return undefined
}

export async function createRenderer() {
  const md = new MarkdownIt({ html: true, linkify: true, typographer: true })

  md.use(katex, { throwOnError: false, strict: 'ignore' })

  md.use(
    await shiki({
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false,
      langs: [...LANGS],
      langAlias: { sh: 'bash', shell: 'bash', zsh: 'bash', tex: 'latex', 'c#': 'csharp', 'f#': 'fsharp' },
      fallbackLanguage: 'text' as never,
    }),
  )

  md.use(anchor, {
    slugify,
    tabIndex: false,
    permalink: anchor.permalink.linkInsideHeader({
      symbol: '#',
      placement: 'after',
      class: 'heading-anchor',
      ariaHidden: true,
    }),
  })

  // Wrap fenced code so the client can attach a language label + copy button.
  const fence = md.renderer.rules.fence!
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const lang = tokens[idx].info.trim().split(/\s+/)[0] ?? ''
    return (
      `<div class="code-block"${lang ? ` data-lang="${escapeHtml(lang)}"` : ''}>` +
      `<button type="button" class="code-copy" aria-label="Copy code">Copy</button>` +
      fence(tokens, idx, options, env, self) +
      `</div>`
    )
  }

  // Tables scroll horizontally instead of stretching the page.
  md.renderer.rules.table_open = () => '<div class="table-wrap"><table>'
  md.renderer.rules.table_close = () => '</table></div>'

  // External links open in a new tab; internal ones are picked up by the router.
  const linkOpen =
    md.renderer.rules.link_open ?? ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options))
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = String(tokens[idx].attrGet('href') ?? '')
    if (/^(https?:)?\/\//.test(href)) {
      tokens[idx].attrSet('target', '_blank')
      tokens[idx].attrSet('rel', 'noopener noreferrer')
    }
    return linkOpen(tokens, idx, options, env, self)
  }

  return (source: string) => {
    const env = {}
    const tokens = md.parse(source, env)

    const toc: TocEntry[] = []
    tokens.forEach((token, i) => {
      if (token.type !== 'heading_open') return
      const level = Number(token.tag.slice(1))
      const id = String(token.attrGet('id') ?? '')
      if (!id || level < 2 || level > 3) return
      const text = (tokens[i + 1].children ?? [])
        .filter((child) => child.type === 'text' || child.type === 'code_inline')
        .map((child) => child.content)
        .join('')
        .trim()
      toc.push({ id, text, level })
    })

    return { html: md.renderer.render(tokens, md.options, env), toc }
  }
}

export function parseEntry(file: string, source: string) {
  const { data, content } = matter(source)
  const collection = basename(dirname(file))
  const name = basename(file, '.md')
  const dated = DATE_PREFIX_RE.exec(name)
  const words = content.split(/\s+/).filter(Boolean).length

  const meta: EntryMeta = {
    ...data,
    collection,
    slug: typeof data.slug === 'string' ? data.slug : (dated?.[2] ?? name),
    title: typeof data.title === 'string' ? data.title : (dated?.[2] ?? name),
    description: typeof data.description === 'string' ? data.description : undefined,
    date: toIsoDate(data.date) ?? dated?.[1],
    updated: toIsoDate(data.updated),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    draft: data.draft === true,
    readingMinutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
  }
  return { meta, content }
}

export interface MarkdownPluginOptions {
  site: SiteConfig
  /** Directory holding the collections, relative to the project root. */
  contentDir?: string
}

export default function markdown({ site, contentDir = 'content' }: MarkdownPluginOptions): Plugin {
  let render: Awaited<ReturnType<typeof createRenderer>>
  let isBuild = false
  let root = process.cwd()

  return {
    name: 'site:markdown',
    enforce: 'pre',

    configResolved(config) {
      isBuild = config.command === 'build'
      root = config.root
    },

    async buildStart() {
      render ??= await createRenderer()
    },

    transform(source, id) {
      if (!MD_RE.test(id)) return
      const metaOnly = id.endsWith('?meta')
      const file = id.replace(/\?meta$/, '')
      const { meta, content } = parseEntry(file, source)

      if (meta.draft && isBuild) return { code: 'export default null', map: null }
      if (metaOnly) return { code: `export default ${JSON.stringify(meta)}`, map: null }

      const doc: ContentDoc = { meta, ...render(content) }
      return { code: `export default ${JSON.stringify(doc)}`, map: null }
    },

    generateBundle() {
      const posts = loadCollection(resolve(root, contentDir), 'blog', render)
      this.emitFile({ type: 'asset', fileName: 'feed.xml', source: atomFeed(site, posts) })
    },
  }
}

export interface RenderedEntry {
  meta: EntryMeta
  html: string
}

/** Reads and renders every published entry of a collection (drafts excluded), newest first. */
export function loadCollection(
  contentRoot: string,
  collection: string,
  render: Awaited<ReturnType<typeof createRenderer>>,
): RenderedEntry[] {
  const dir = join(contentRoot, collection)
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .map((name) => {
      const file = join(dir, name)
      const { meta, content } = parseEntry(file, readFileSync(file, 'utf8'))
      return { meta, html: render(content).html }
    })
    .filter(({ meta }) => !meta.draft)
    .sort(
      (a, b) =>
        (b.meta.date ?? '').localeCompare(a.meta.date ?? '') ||
        (a.meta.order ?? Infinity) - (b.meta.order ?? Infinity) ||
        a.meta.title.localeCompare(b.meta.title),
    )
}

function atomFeed(site: SiteConfig, posts: RenderedEntry[]) {
  const isoTime = (date?: string) => new Date(date ?? Date.now()).toISOString()
  const updated = isoTime(posts[0]?.meta.updated ?? posts[0]?.meta.date)
  const entries = posts
    .map(({ meta, html }) => {
      const url = `${site.url}/blog/${meta.slug}`
      return [
        '  <entry>',
        `    <title>${escapeHtml(meta.title)}</title>`,
        `    <link href="${url}"/>`,
        `    <id>${url}</id>`,
        `    <published>${isoTime(meta.date)}</published>`,
        `    <updated>${isoTime(meta.updated ?? meta.date)}</updated>`,
        meta.description ? `    <summary>${escapeHtml(meta.description)}</summary>` : '',
        ...meta.tags.map((tag) => `    <category term="${escapeHtml(tag)}"/>`),
        `    <content type="html">${escapeHtml(html)}</content>`,
        '  </entry>',
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n')

  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${escapeHtml(site.title)}</title>
  <subtitle>${escapeHtml(site.description)}</subtitle>
  <link href="${site.url}/feed.xml" rel="self"/>
  <link href="${site.url}/"/>
  <id>${site.url}/</id>
  <updated>${updated}</updated>
  <author><name>${escapeHtml(site.author)}</name></author>
${entries}
</feed>
`
}
