/**
 * Bridges plain `<a href>` elements to TanStack Router.
 *
 * Nuxt UI is configured with `router: false`, so its components (and the
 * anchors inside rendered Markdown) emit ordinary links. One delegated listener
 * turns same-origin clicks into client-side navigations, and hovering or
 * focusing a link preloads its route — code chunk and content alike.
 */
import type { AnyRouter } from '@tanstack/vue-router'

/** Paths served as static files rather than by the app. */
const STATIC_FILE = /\.[a-z0-9]+$/i

function internalUrl(event: Event): URL | undefined {
  const anchor = (event.target as Element | null)?.closest?.('a[href]')
  if (!(anchor instanceof HTMLAnchorElement)) return
  if (anchor.target && anchor.target !== '_self') return
  if (anchor.hasAttribute('download')) return

  const url = new URL(anchor.href, window.location.href)
  if (url.origin !== window.location.origin || STATIC_FILE.test(url.pathname)) return
  return url
}

function toLocation(url: URL) {
  return {
    to: url.pathname,
    search: Object.fromEntries(url.searchParams),
    hash: url.hash.slice(1) || undefined,
  }
}

export function interceptLinks(router: AnyRouter, root: Document = document) {
  root.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const url = internalUrl(event)
    if (!url) return
    event.preventDefault()
    void router.navigate(toLocation(url))
  })

  const preload = (event: Event) => {
    const url = internalUrl(event)
    if (!url || url.pathname === window.location.pathname) return
    router.preloadRoute(toLocation(url)).catch(() => {})
  }
  root.addEventListener('mouseover', preload, { passive: true })
  root.addEventListener('focusin', preload, { passive: true })
  root.addEventListener('touchstart', preload, { passive: true })
}
