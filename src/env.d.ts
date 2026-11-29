/// <reference types="vite/client" />

declare module '*.md' {
  import type { ContentDoc } from '@/lib/content-types'
  const doc: ContentDoc | null
  export default doc
}

declare module '*.md?meta' {
  import type { EntryMeta } from '@/lib/content-types'
  const meta: EntryMeta | null
  export default meta
}
