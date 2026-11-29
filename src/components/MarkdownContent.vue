<script setup lang="ts">
// KaTeX's stylesheet (and fonts) load with the first Markdown page, not the home page.
import 'katex/dist/katex.min.css'

defineProps<{ html: string }>()

async function onClick(event: MouseEvent) {
  const button = (event.target as Element).closest('.code-copy')
  if (!button) return
  const code = button.parentElement?.querySelector('pre')?.innerText ?? ''
  try {
    await navigator.clipboard.writeText(code)
    button.textContent = 'Copied'
  } catch {
    button.textContent = 'Copy failed'
  }
  setTimeout(() => (button.textContent = 'Copy'), 1500)
}
</script>

<template>
  <!-- HTML is produced at build time from this repository's own Markdown. -->
  <div class="markdown prose" @click="onClick" v-html="html" />
</template>
