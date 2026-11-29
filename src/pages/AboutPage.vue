<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import ArticleLayout from '@/components/ArticleLayout.vue'
import { entryQueryOptions } from '@/lib/content'
import { usePageMeta } from '@/lib/head'

const { data: doc } = useQuery(entryQueryOptions('pages', 'about'))

usePageMeta(
  () => doc.value?.meta.title,
  () => doc.value?.meta.description,
)
</script>

<template>
  <ArticleLayout v-if="doc" :doc="doc" />
</template>
