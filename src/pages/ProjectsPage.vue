<script setup lang="ts">
import ProjectCard from '@/components/ProjectCard.vue'
import { projects } from '@/lib/content'
import { usePageMeta } from '@/lib/head'

const description = 'Things I am building and maintaining, with notes on how they work.'
usePageMeta('Projects', description)
</script>

<template>
  <UContainer class="py-12 sm:py-16">
    <header class="mb-10 max-w-2xl">
      <h1 class="text-3xl sm:text-4xl font-semibold tracking-tight text-highlighted">Projects</h1>
      <p class="mt-4 text-lg text-muted">{{ description }}</p>
    </header>
    <div class="grid gap-4 sm:grid-cols-2">
      <ProjectCard v-for="project in projects" :key="project.slug" :project="project" />
    </div>
  </UContainer>
</template>
