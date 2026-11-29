<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useRouter, useSearch } from '@tanstack/vue-router'
import PostCard from '@/components/PostCard.vue'
import { allTags, posts } from '@/lib/content'
import { usePageMeta } from '@/lib/head'
import { jsEngine, loadSearchEngine } from '@/lib/search'

const description = 'Notes on mathematics, data engineering, and the projects on this site.'
usePageMeta('Blog', description)

// Filters live in the URL (?q=…&tag=…), so a filtered view can be linked and survives reloads.
const router = useRouter()
const search = useSearch({ from: '/blog' })

function setSearch(patch: { q?: string; tag?: string }) {
  void router.navigate({
    to: '/blog',
    search: (previous) => ({ ...previous, ...patch }),
    replace: true,
    resetScroll: false,
  })
}

const query = computed({
  get: () => search.value.q ?? '',
  set: (q) => setSearch({ q: q || undefined }),
})

// Rust/WebAssembly scorer when it has been built, TypeScript otherwise.
const { data: engine } = useQuery({
  queryKey: ['search-engine'],
  queryFn: loadSearchEngine,
  staleTime: Infinity,
})

const results = computed(() => {
  const tag = search.value.tag
  const tagged = tag ? posts.filter((post) => post.tags.includes(tag)) : posts

  const q = query.value.trim()
  if (!q) return tagged

  const scorer = engine.value ?? jsEngine
  return tagged
    .map((post) => ({
      post,
      // Title matches count double.
      score:
        scorer.score(q, post.title) * 2 + scorer.score(q, `${post.description ?? ''} ${post.tags.join(' ')}`),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ post }) => post)
})
</script>

<template>
  <UContainer class="py-12 sm:py-16">
    <div class="mx-auto max-w-3xl">
      <header class="mb-8">
        <h1 class="text-3xl sm:text-4xl font-semibold tracking-tight text-highlighted">Blog</h1>
        <p class="mt-4 text-lg text-muted">{{ description }}</p>
      </header>

      <div class="mb-8 space-y-4">
        <UInput
          v-model="query"
          icon="i-lucide-search"
          size="lg"
          placeholder="Search posts"
          aria-label="Search posts"
          class="w-full"
        >
          <template v-if="query" #trailing>
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="link"
              size="sm"
              aria-label="Clear search"
              @click="query = ''"
            />
          </template>
        </UInput>

        <div v-if="allTags.length" class="flex flex-wrap gap-2" role="group" aria-label="Filter by tag">
          <UButton
            v-for="tag in allTags"
            :key="tag"
            size="xs"
            :color="search.tag === tag ? 'primary' : 'neutral'"
            :variant="search.tag === tag ? 'solid' : 'subtle'"
            :aria-pressed="search.tag === tag"
            @click="setSearch({ tag: search.tag === tag ? undefined : tag })"
          >
            {{ tag }}
          </UButton>
        </div>
      </div>

      <div v-if="results.length" class="grid gap-4">
        <PostCard v-for="post in results" :key="post.slug" :post="post" />
      </div>

      <div v-else class="rounded-lg border border-dashed border-accented px-6 py-14 text-center">
        <p class="font-medium text-highlighted">
          {{ posts.length ? 'No posts match those filters' : 'Nothing published yet' }}
        </p>
        <UButton
          v-if="posts.length"
          class="mt-4"
          color="neutral"
          variant="subtle"
          @click="setSearch({ q: undefined, tag: undefined })"
        >
          Clear filters
        </UButton>
      </div>

      <p class="mt-10 text-xs text-dimmed">
        Search runs in your browser<template v-if="engine">
          ({{ engine.kind === 'wasm' ? 'Rust compiled to WebAssembly' : 'TypeScript' }})</template
        >.
      </p>
    </div>
  </UContainer>
</template>
