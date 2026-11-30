<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useParams } from '@tanstack/vue-router'
import ArticleLayout from '@/components/ArticleLayout.vue'
import { entryQueryOptions, formatDate, posts } from '@/lib/content'
import { usePageMeta } from '@/lib/head'

const params = useParams({ from: '/blog/$slug' })
const { data: doc } = useQuery(computed(() => entryQueryOptions('blog', params.value.slug)))

usePageMeta(
  () => doc.value?.meta.title,
  () => doc.value?.meta.description,
  { type: 'article' },
)

// `posts` is newest-first, so the "next" (newer) post sits one index earlier.
const neighbours = computed(() => {
  const index = posts.findIndex((post) => post.slug === params.value.slug)
  return { newer: posts[index - 1], older: posts[index + 1] }
})
</script>

<template>
  <ArticleLayout v-if="doc" :doc="doc" :back="{ label: 'All posts', to: '/blog' }">
    <template #meta>
      <div class="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
        <time v-if="doc.meta.date" :datetime="doc.meta.date">{{ formatDate(doc.meta.date) }}</time>
        <span aria-hidden="true">·</span>
        <span>{{ doc.meta.readingMinutes }} min read</span>
        <template v-if="doc.meta.updated">
          <span aria-hidden="true">·</span>
          <span>Updated {{ formatDate(doc.meta.updated) }}</span>
        </template>
        <UBadge v-if="doc.meta.draft" color="warning" variant="subtle">Draft — not published</UBadge>
      </div>
      <div v-if="doc.meta.tags.length" class="mt-4 flex flex-wrap gap-1.5">
        <UBadge
          v-for="tag in doc.meta.tags"
          :key="tag"
          as="a"
          :href="`/blog?tag=${encodeURIComponent(tag)}`"
          color="neutral"
          variant="subtle"
          class="hover:bg-accented"
        >
          {{ tag }}
        </UBadge>
      </div>
    </template>

    <template v-if="neighbours.newer || neighbours.older" #footer>
      <nav class="mt-14 grid gap-4 border-t border-default pt-8 sm:grid-cols-2" aria-label="More posts">
        <a
          v-if="neighbours.older"
          :href="`/blog/${neighbours.older.slug}`"
          class="rounded-lg border border-default p-4 transition-colors hover:border-accented"
        >
          <span class="text-sm text-muted">← Older</span>
          <span class="mt-1 block font-medium text-highlighted">{{ neighbours.older.title }}</span>
        </a>
        <a
          v-if="neighbours.newer"
          :href="`/blog/${neighbours.newer.slug}`"
          class="rounded-lg border border-default p-4 text-right transition-colors hover:border-accented sm:col-start-2"
        >
          <span class="text-sm text-muted">Newer →</span>
          <span class="mt-1 block font-medium text-highlighted">{{ neighbours.newer.title }}</span>
        </a>
      </nav>
    </template>
  </ArticleLayout>
</template>
