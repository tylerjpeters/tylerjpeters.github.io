<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useParams } from '@tanstack/vue-router'
import ArticleLayout from '@/components/ArticleLayout.vue'
import PostCard from '@/components/PostCard.vue'
import { entryQueryOptions, posts } from '@/lib/content'
import { usePageMeta } from '@/lib/head'

const params = useParams({ from: '/projects/$slug' })
const { data: doc } = useQuery(computed(() => entryQueryOptions('projects', params.value.slug)))

usePageMeta(
  () => doc.value?.meta.title,
  () => doc.value?.meta.description,
)

/** Posts tagged with the project's slug show up on its page automatically. */
const relatedPosts = computed(() => posts.filter((post) => post.tags.includes(params.value.slug)))
</script>

<template>
  <ArticleLayout v-if="doc" :doc="doc" :back="{ label: 'All projects', to: '/projects' }">
    <template #meta>
      <div class="mt-6 flex flex-wrap items-center gap-2">
        <UBadge v-if="doc.meta.status" color="primary" variant="subtle" class="capitalize">{{ doc.meta.status }}</UBadge>
        <UBadge v-for="tag in doc.meta.tags" :key="tag" color="neutral" variant="subtle">{{ tag }}</UBadge>
        <UButton
          v-if="doc.meta.repo"
          :to="doc.meta.repo"
          target="_blank"
          icon="i-simple-icons-github"
          color="neutral"
          variant="outline"
          size="xs"
        >
          Source
        </UButton>
        <UButton
          v-if="doc.meta.url"
          :to="doc.meta.url"
          target="_blank"
          icon="i-lucide-external-link"
          color="neutral"
          variant="outline"
          size="xs"
        >
          Visit
        </UButton>
      </div>
    </template>

    <template v-if="relatedPosts.length" #footer>
      <section class="mt-14 border-t border-default pt-10" aria-labelledby="related-posts">
        <h2 id="related-posts" class="mb-5 text-xl font-semibold text-highlighted">Posts about {{ doc.meta.title }}</h2>
        <div class="grid gap-4">
          <PostCard v-for="post in relatedPosts" :key="post.slug" :post="post" />
        </div>
      </section>
    </template>
  </ArticleLayout>
</template>
