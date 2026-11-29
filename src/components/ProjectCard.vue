<script setup lang="ts">
import type { EntryMeta } from '@/lib/content'

defineProps<{ project: EntryMeta }>()

const statusColor = {
  active: 'success',
  'in progress': 'primary',
  paused: 'warning',
  archived: 'neutral',
} as const
</script>

<template>
  <a
    :href="`/projects/${project.slug}`"
    class="group flex h-full flex-col rounded-lg border border-default p-5 sm:p-6 transition-colors hover:border-accented hover:bg-elevated/50 focus-visible:outline-2 focus-visible:outline-primary"
  >
    <div class="flex items-start justify-between gap-3">
      <span class="flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
        <UIcon :name="project.icon ?? 'i-lucide-box'" class="size-5" />
      </span>
      <UBadge v-if="project.status" :color="statusColor[project.status]" variant="subtle" size="sm" class="capitalize">
        {{ project.status }}
      </UBadge>
    </div>
    <h3 class="mt-4 text-lg font-semibold text-highlighted group-hover:text-primary transition-colors">
      {{ project.title }}
    </h3>
    <p v-if="project.description" class="mt-2 flex-1 text-muted text-pretty">{{ project.description }}</p>
    <div v-if="project.tags.length" class="mt-4 flex flex-wrap gap-1.5">
      <UBadge v-for="tag in project.tags" :key="tag" color="neutral" variant="subtle" size="sm">{{ tag }}</UBadge>
    </div>
  </a>
</template>
