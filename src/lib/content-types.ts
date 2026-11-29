export interface TocEntry {
  id: string
  text: string
  level: number
}

/** Front matter, normalised by plugins/markdown.ts. Extra keys pass through. */
export interface EntryMeta {
  collection: string
  slug: string
  title: string
  description?: string
  /** ISO date (YYYY-MM-DD), from front matter or a `YYYY-MM-DD-` filename prefix. */
  date?: string
  updated?: string
  tags: string[]
  draft: boolean
  readingMinutes: number

  // Used by the `projects` collection.
  icon?: string
  status?: 'active' | 'in progress' | 'paused' | 'archived'
  featured?: boolean
  order?: number
  repo?: string
  url?: string

  [key: string]: unknown
}

export interface ContentDoc {
  meta: EntryMeta
  html: string
  toc: TocEntry[]
}
