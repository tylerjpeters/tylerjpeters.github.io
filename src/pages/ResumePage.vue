<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import MarkdownContent from '@/components/MarkdownContent.vue'
import { entryQueryOptions, formatDate } from '@/lib/content'
import { usePageMeta } from '@/lib/head'
import { site } from '../../site.config'

const { data: doc } = useQuery(entryQueryOptions('pages', 'resume'))

usePageMeta(
  () => doc.value?.meta.title,
  () => doc.value?.meta.description,
)

// The print stylesheet (main.css) drops the site chrome, so "Save as PDF" in
// the print dialog produces a clean one-column résumé from this same page.
const print = () => window.print()
</script>

<template>
  <UContainer v-if="doc" class="py-10 sm:py-14">
    <article class="resume mx-auto max-w-3xl">
      <header class="mb-8 flex flex-wrap items-start justify-between gap-4 border-b border-default pb-8">
        <div>
          <h1 class="text-3xl sm:text-4xl font-semibold tracking-tight text-highlighted">{{ site.author }}</h1>
          <p v-if="doc.meta.description" class="mt-3 text-lg text-muted">{{ doc.meta.description }}</p>
          <p class="mt-3 hidden text-sm text-muted print:block">{{ site.url.replace('https://', '') }}</p>
        </div>
        <div class="flex gap-2 print:hidden">
          <UButton icon="i-lucide-download" color="neutral" variant="subtle" @click="print">Save as PDF</UButton>
          <UButton to="/contact" icon="i-lucide-mail">Get in touch</UButton>
        </div>
      </header>

      <MarkdownContent :html="doc.html" />

      <p v-if="doc.meta.updated" class="mt-10 text-sm text-dimmed">Last updated {{ formatDate(doc.meta.updated) }}</p>
    </article>
  </UContainer>
</template>
