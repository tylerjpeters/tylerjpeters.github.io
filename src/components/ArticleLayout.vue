<script setup lang="ts">
import type { ContentDoc } from '@/lib/content'
import MarkdownContent from './MarkdownContent.vue'
import TableOfContents from './TableOfContents.vue'

defineProps<{
  doc: ContentDoc
  back?: { label: string; to: string }
}>()
</script>

<template>
  <UContainer class="py-10 sm:py-14">
    <div class="mx-auto max-w-3xl lg:max-w-none lg:grid lg:grid-cols-[minmax(0,48rem)_14rem] lg:justify-center lg:gap-14">
      <article class="min-w-0">
        <UButton
          v-if="back"
          :to="back.to"
          icon="i-lucide-arrow-left"
          color="neutral"
          variant="link"
          class="mb-6 px-0"
        >
          {{ back.label }}
        </UButton>

        <header class="mb-10 border-b border-default pb-8">
          <slot name="eyebrow" />
          <h1 class="text-3xl sm:text-4xl font-semibold tracking-tight text-highlighted text-balance">
            {{ doc.meta.title }}
          </h1>
          <p v-if="doc.meta.description" class="mt-4 text-lg text-muted text-pretty">
            {{ doc.meta.description }}
          </p>
          <slot name="meta" />
        </header>

        <MarkdownContent :html="doc.html" />

        <slot name="footer" />
      </article>

      <aside v-if="doc.toc.length > 1" class="hidden lg:block">
        <div class="sticky top-[calc(var(--ui-header-height)+2.5rem)]">
          <TableOfContents :entries="doc.toc" />
        </div>
      </aside>
    </div>
  </UContainer>
</template>
