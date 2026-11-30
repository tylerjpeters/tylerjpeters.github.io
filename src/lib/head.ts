import { useHead } from '@unhead/vue'
import { useLocation } from '@tanstack/vue-router'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { site } from '../../site.config'

interface PageMetaOptions {
  type?: 'website' | 'article'
  /** Keep the page out of search indexes (not-found, etc.). */
  noindex?: boolean
}

/**
 * Sets the document title (`Page · Site`), description, canonical URL and
 * social-preview tags for the current page. Mirrors what
 * plugins/static-pages.ts writes into the static HTML at build time.
 */
export function usePageMeta(
  title: MaybeRefOrGetter<string | undefined>,
  description?: MaybeRefOrGetter<string | undefined>,
  options: PageMetaOptions = {},
) {
  const location = useLocation()
  const fullTitle = () => {
    const value = toValue(title)
    return value ? `${value} · ${site.title}` : site.title
  }
  const summary = () => toValue(description) || site.description
  const url = () => `${site.url}${location.value.pathname.replace(/\/+$/, '') || '/'}`

  useHead({
    title: fullTitle,
    link: options.noindex ? [] : [{ rel: 'canonical', href: url }],
    meta: [
      { name: 'description', content: summary },
      { property: 'og:site_name', content: site.title },
      { property: 'og:type', content: options.type ?? 'website' },
      { property: 'og:title', content: () => toValue(title) || site.title },
      { property: 'og:description', content: summary },
      { property: 'og:url', content: url },
      { property: 'og:image', content: `${site.url}/og.png` },
      { name: 'twitter:card', content: 'summary_large_image' },
      ...(options.noindex ? [{ name: 'robots', content: 'noindex' }] : []),
    ],
  })
}
