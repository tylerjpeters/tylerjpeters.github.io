<script setup lang="ts">
import { formatDate, type EntryMeta } from '@/lib/content'

defineProps<{ post: EntryMeta }>()
</script>

<template>
  <a
    :href="`/blog/${post.slug}`"
    class="group block rounded-lg border border-default p-5 sm:p-6 transition-colors hover:border-accented hover:bg-elevated/50 focus-visible:outline-2 focus-visible:outline-primary"
  >
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
      <time v-if="post.date" :datetime="post.date">{{ formatDate(post.date) }}</time>
      <span aria-hidden="true">·</span>
      <span>{{ post.readingMinutes }} min read</span>
      <UBadge v-if="post.draft" color="warning" variant="subtle" size="sm">Draft</UBadge>
    </div>
    <h3 class="mt-2 text-lg font-semibold text-highlighted group-hover:text-primary transition-colors text-balance">
      {{ post.title }}
    </h3>
    <p v-if="post.description" class="mt-2 text-muted text-pretty">{{ post.description }}</p>
    <div v-if="post.tags.length" class="mt-4 flex flex-wrap gap-1.5">
      <UBadge v-for="tag in post.tags" :key="tag" color="neutral" variant="subtle" size="sm">{{ tag }}</UBadge>
    </div>
  </a>
</template>
