<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { TocEntry } from '@/lib/content'

const props = defineProps<{ entries: TocEntry[] }>()

const activeId = ref<string>()
let observer: IntersectionObserver | undefined

onMounted(() => {
  const visible = new Set<string>()
  observer = new IntersectionObserver(
    (changes) => {
      for (const change of changes) {
        if (change.isIntersecting) visible.add(change.target.id)
        else visible.delete(change.target.id)
      }
      const first = props.entries.find((entry) => visible.has(entry.id))
      if (first) activeId.value = first.id
    },
    { rootMargin: '-80px 0px -60% 0px' },
  )
  for (const entry of props.entries) {
    const heading = document.getElementById(entry.id)
    if (heading) observer.observe(heading)
  }
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <nav aria-label="On this page" class="text-sm">
    <p class="mb-3 font-semibold text-highlighted">On this page</p>
    <ul class="space-y-2 border-l border-default">
      <li v-for="entry in entries" :key="entry.id">
        <a
          :href="`#${entry.id}`"
          class="-ml-px block border-l transition-colors"
          :class="[
            entry.level === 3 ? 'pl-7' : 'pl-4',
            activeId === entry.id
              ? 'border-primary text-primary'
              : 'border-transparent text-muted hover:text-highlighted hover:border-accented',
          ]"
        >
          {{ entry.text }}
        </a>
      </li>
    </ul>
  </nav>
</template>
