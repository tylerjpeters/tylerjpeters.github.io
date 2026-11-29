import { beforeAll, describe, expect, it } from 'vitest'
import { createRenderer, parseEntry } from '../plugins/markdown'

let render: Awaited<ReturnType<typeof createRenderer>>

beforeAll(async () => {
  render = await createRenderer()
})

describe('markdown renderer', () => {
  it('typesets inline and display math with KaTeX', () => {
    const { html } = render('Euler: $e^{i\\pi} + 1 = 0$\n\n$$\n\\sum_{j=1}^n c_j x_j\n$$\n')
    expect(html).toContain('class="katex"')
    expect(html).toContain('katex-display')
    expect(html).not.toContain('$e^')
  })

  it('highlights fenced code with dual themes and a copy button', () => {
    const { html } = render('```rust\nfn main() {}\n```\n')
    expect(html).toContain('class="code-block" data-lang="rust"')
    expect(html).toContain('class="code-copy"')
    expect(html).toContain('--shiki-light')
    expect(html).toContain('--shiki-dark')
  })

  it('renders unknown languages as plain text instead of failing', () => {
    const { html } = render('```not-a-language\nhello <world>\n```\n')
    expect(html).toContain('hello &#x3C;world>')
  })

  it('collects h2/h3 headings into a table of contents with matching ids', () => {
    const { html, toc } = render('# Title\n\n## First part\n\n### A `detail`\n\n#### Too deep\n')
    expect(toc).toEqual([
      { id: 'first-part', text: 'First part', level: 2 },
      { id: 'a-detail', text: 'A detail', level: 3 },
    ])
    expect(html).toContain('<h2 id="first-part"')
  })

  it('opens external links in a new tab and leaves internal ones alone', () => {
    const { html } = render('[out](https://example.com) and [in](/about)')
    expect(html).toContain('<a href="https://example.com" target="_blank" rel="noopener noreferrer">')
    expect(html).toContain('<a href="/about">')
  })
})

describe('parseEntry', () => {
  it('derives slug and date from a dated filename', () => {
    const { meta } = parseEntry('/site/content/blog/2026-11-29-hello-world.md', '---\ntitle: Hello\ntags: [a, b]\n---\nBody text')
    expect(meta).toMatchObject({
      collection: 'blog',
      slug: 'hello-world',
      date: '2026-11-29',
      title: 'Hello',
      tags: ['a', 'b'],
      draft: false,
      readingMinutes: 1,
    })
  })

  it('lets front matter override the date and mark drafts', () => {
    const { meta } = parseEntry('/site/content/blog/2026-11-29-x.md', '---\ndate: 2025-01-02\ndraft: true\n---\n')
    expect(meta.date).toBe('2025-01-02')
    expect(meta.draft).toBe(true)
    expect(meta.title).toBe('x')
  })
})
