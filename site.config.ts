/**
 * Site-wide settings, shared by the app (src/) and the build (vite.config.ts,
 * plugins/markdown.ts). Edit here; nothing else hard-codes these values.
 */
export const site = {
  title: 'Tyler Peters',
  tagline: 'Mathematics, computing, and operations research',
  description:
    'Portfolio, writing, and project notes from Tyler Peters — a data engineer working at the confluence of mathematics, computing, and operations research.',
  url: 'https://tylerjpeters.github.io',
  author: 'Tyler Peters',
  nav: [
    { label: 'Projects', to: '/projects', icon: 'i-lucide-boxes' },
    { label: 'Blog', to: '/blog', icon: 'i-lucide-pen-line' },
    { label: 'About', to: '/about', icon: 'i-lucide-user-round' },
  ],
  socials: [
    { label: 'GitHub', icon: 'i-simple-icons-github', to: 'https://github.com/tylerjpeters' },
    { label: 'LinkedIn', icon: 'i-lucide-linkedin', to: 'https://www.linkedin.com/in/peterstylerj' },
    { label: 'X', icon: 'i-simple-icons-x', to: 'https://x.com/mathrulesearth' },
    { label: 'RSS', icon: 'i-lucide-rss', to: '/feed.xml' },
  ],
} as const

export type SiteConfig = typeof site
