/**
 * Access to the Markdown collections under /content.
 *
 * Front matter for every entry is bundled eagerly (it is tiny and drives the
 * listings); each entry's rendered HTML is its own lazy chunk, fetched through
 * TanStack Query so it is cached, deduplicated, and preloadable by the router.
 */
import { queryOptions } from '@tanstack/vue-query'
import type { ContentDoc, EntryMeta } from './content-types'

export type { ContentDoc, EntryMeta, TocEntry } from './content-types'
export type Collection = 'blog' | 'projects' | 'pages'

const metaModules = import.meta.glob<EntryMeta | null>('/content/*/*.md', {
  eager: true,
  query: '?meta',
  import: 'default',
})

const docLoaders = import.meta.glob<ContentDoc | null>('/content/*/*.md', { import: 'default' })

interface Entry {
  meta: EntryMeta
  load: () => Promise<ContentDoc | null>
}

const entries = new Map<string, Entry>()
for (const [path, meta] of Object.entries(metaModules)) {
  // Drafts compile to `null` in production builds.
  if (meta) entries.set(`${meta.collection}/${meta.slug}`, { meta, load: docLoaders[path] })
}

const byDateDesc = (a: EntryMeta, b: EntryMeta) => (b.date ?? '').localeCompare(a.date ?? '')
const byOrder = (a: EntryMeta, b: EntryMeta) =>
  (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) || a.title.localeCompare(b.title)

function list(collection: Collection) {
  return [...entries.values()].map((entry) => entry.meta).filter((meta) => meta.collection === collection)
}

export const posts: readonly EntryMeta[] = list('blog').sort(byDateDesc)
export const projects: readonly EntryMeta[] = list('projects').sort(byOrder)

export const allTags: readonly string[] = [...new Set(posts.flatMap((post) => post.tags))].sort((a, b) =>
  a.localeCompare(b),
)

export function hasEntry(collection: Collection, slug: string) {
  return entries.has(`${collection}/${slug}`)
}

export function entryQueryOptions(collection: Collection, slug: string) {
  return queryOptions({
    queryKey: ['content', collection, slug] as const,
    queryFn: async () => {
      const doc = await entries.get(`${collection}/${slug}`)?.load()
      if (!doc) throw new Error(`No content at ${collection}/${slug}`)
      return doc
    },
    // Content is immutable for the lifetime of a deployed build.
    staleTime: Infinity,
  })
}

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' })

export function formatDate(date?: string) {
  return date ? dateFormat.format(new Date(`${date}T00:00:00Z`)) : ''
}
