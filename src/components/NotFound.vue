<script setup lang="ts">
import { usePageMeta } from '@/lib/head'

usePageMeta('Page not found', undefined, { noindex: true })
</script>

<template>
  <UContainer class="py-24 sm:py-32 text-center">
    <p class="font-mono text-sm text-primary">404</p>
    <h1 class="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-highlighted">Page not found</h1>
    <p class="mt-4 text-muted">That address doesn't match anything here. It may have moved in the redesign.</p>
    <div class="mt-8 flex justify-center gap-3">
      <UButton to="/" icon="i-lucide-house">Home</UButton>
      <UButton to="/blog" color="neutral" variant="subtle">Browse the blog</UButton>
    </div>
  </UContainer>
</template>
