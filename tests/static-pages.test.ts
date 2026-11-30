import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { createRenderer } from '../plugins/markdown'
import { collectPages, renderPage, type StaticPage } from '../plugins/static-pages'
import { site } from '../site.config'

const template = `<!doctype html><html><head><title>Tyler Peters</title></head><body><div id="app" class="isolate"></div></body></html>`

let pages: StaticPage[]

beforeAll(async () => {
  pages = collectPages(site, fileURLToPath(new URL('../content', import.meta.url)), await createRenderer())
})

describe('static pages', () => {
  it('covers every route once', () => {
    const paths = pages.map((page) => page.path)
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths).toEqual(expect.arrayContaining(['', '/projects', '/blog', '/about', '/resume', '/contact']))
    expect(paths.some((path) => path.startsWith('/blog/'))).toBe(true)
    expect(paths.some((path) => path.startsWith('/projects/'))).toBe(true)
  })

  it('gives each page its own title, description and canonical URL', () => {
    const post = pages.find((page) => page.type === 'article')!
    const html = renderPage(template, site, post)

    expect(html).toContain(`<title>${post.title!.replace(/&/g, '&amp;')} · ${site.title}</title>`)
    expect(html).toContain(`<link rel="canonical" href="${site.url}${post.path}"`)
    expect(html).toContain('property="og:type" content="article"')
    expect(html).toContain('application/ld+json')
    expect(html.match(/<title>/g)).toHaveLength(1)
  })

  it('puts the article content inside the app root for crawlers', () => {
    const post = pages.find((page) => page.type === 'article')!
    const html = renderPage(template, site, post)
    expect(html).toMatch(/<div id="app" class="isolate"><div class="prerendered">/)
    expect(html).toContain('<article><h1>')
  })

  it('escapes text that lands in attributes', () => {
    const html = renderPage(template, site, { path: '/x', title: 'A "quoted" <title>', description: 'a & b', body: '' })
    expect(html).toContain('content="A &quot;quoted&quot; &lt;title&gt;"')
    expect(html).toContain('content="a &amp; b"')
  })

  it('refuses a template without an app root', () => {
    expect(() => renderPage('<html><head><title>x</title></head></html>', site, pages[0])).toThrow()
  })
})
