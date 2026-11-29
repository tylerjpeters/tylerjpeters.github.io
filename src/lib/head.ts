import { useHead } from '@unhead/vue'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { site } from '../../site.config'

/** Sets the document title (`Page · Site`) and meta description for the current page. */
export function usePageMeta(title: MaybeRefOrGetter<string | undefined>, description?: MaybeRefOrGetter<string | undefined>) {
  useHead({
    title: () => {
      const value = toValue(title)
      return value ? `${value} · ${site.title}` : site.title
    },
    meta: [{ name: 'description', content: () => toValue(description) || site.description }],
  })
}
