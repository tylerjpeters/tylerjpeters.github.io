import { copyFileSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import markdown from './plugins/markdown.ts'
import { site } from './site.config.ts'

const root = fileURLToPath(new URL('.', import.meta.url))

/** Icons named in content front matter (`icon: i-lucide-…`) can't be found by the source scanner. */
function contentIcons() {
  const dir = join(root, 'content')
  const icons = new Set<string>()
  for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.md')) continue
    const match = /^icon:\s*['"]?(i-[\w-]+)/m.exec(readFileSync(join(dir, file), 'utf8'))
    if (match) icons.add(match[1])
  }
  return [...icons]
}

/** GitHub Pages serves 404.html for unknown paths; shipping the app there makes deep links work. */
function spaFallback(): Plugin {
  return {
    name: 'site:spa-fallback',
    apply: 'build',
    closeBundle() {
      copyFileSync(join(root, 'dist/index.html'), join(root, 'dist/404.html'))
    },
  }
}

export default defineConfig({
  plugins: [
    markdown({ site }),
    vue(),
    ui({
      // TanStack Router owns navigation (see src/router.ts and src/lib/navigation.ts).
      router: false,
      ui: {
        colors: { primary: 'emerald', neutral: 'zinc' },
      },
      icon: {
        clientBundle: {
          scan: true,
          icons: [...site.nav.map((item) => item.icon), ...site.socials.map((item) => item.icon), ...contentIcons()],
        },
      },
    }),
    spaFallback(),
  ],
  resolve: {
    alias: { '@': join(root, 'src') },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
