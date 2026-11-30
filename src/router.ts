import type { QueryClient } from '@tanstack/vue-query'
import {
  createRootRouteWithContext,
  createRoute,
  createRouter as createTanStackRouter,
  lazyRouteComponent,
  notFound,
} from '@tanstack/vue-router'
import AppLayout from './components/AppLayout.vue'
import NotFound from './components/NotFound.vue'
import { entryQueryOptions, hasEntry, type Collection } from './lib/content'

interface RouterContext {
  queryClient: QueryClient
}

/** Loader for Markdown-backed routes: 404 on unknown slugs, otherwise warm the query cache. */
function contentLoader(collection: Collection, slug: string, { queryClient }: RouterContext) {
  if (!hasEntry(collection, slug)) throw notFound()
  return queryClient.ensureQueryData(entryQueryOptions(collection, slug))
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: AppLayout,
  notFoundComponent: NotFound,
})

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: lazyRouteComponent(() => import('./pages/HomePage.vue')),
})

const projectsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'projects',
  component: lazyRouteComponent(() => import('./pages/ProjectsPage.vue')),
})

const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'projects/$slug',
  loader: ({ params, context }) => contentLoader('projects', params.slug, context),
  component: lazyRouteComponent(() => import('./pages/ProjectPage.vue')),
})

const blogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'blog',
  validateSearch: (search: Record<string, unknown>): { tag?: string; q?: string } => ({
    tag: typeof search.tag === 'string' && search.tag ? search.tag : undefined,
    q: typeof search.q === 'string' && search.q ? search.q : undefined,
  }),
  component: lazyRouteComponent(() => import('./pages/BlogPage.vue')),
})

const postRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'blog/$slug',
  loader: ({ params, context }) => contentLoader('blog', params.slug, context),
  component: lazyRouteComponent(() => import('./pages/PostPage.vue')),
})

const aboutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'about',
  loader: ({ context }) => contentLoader('pages', 'about', context),
  component: lazyRouteComponent(() => import('./pages/AboutPage.vue')),
})

const resumeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'resume',
  loader: ({ context }) => contentLoader('pages', 'resume', context),
  component: lazyRouteComponent(() => import('./pages/ResumePage.vue')),
})

const contactRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'contact',
  validateSearch: (search: Record<string, unknown>): { about?: string } => ({
    about: typeof search.about === 'string' && search.about ? search.about.slice(0, 80) : undefined,
  }),
  component: lazyRouteComponent(() => import('./pages/ContactPage.vue')),
})

const routeTree = rootRoute.addChildren([
  homeRoute,
  projectsRoute,
  projectRoute,
  blogRoute,
  postRoute,
  aboutRoute,
  resumeRoute,
  contactRoute,
])

export function createRouter(queryClient: QueryClient) {
  return createTanStackRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    // TanStack Query owns caching; always ask it rather than reusing loader results.
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    defaultNotFoundComponent: NotFound,
  })
}

declare module '@tanstack/vue-router' {
  interface Register {
    router: ReturnType<typeof createRouter>
  }
}
