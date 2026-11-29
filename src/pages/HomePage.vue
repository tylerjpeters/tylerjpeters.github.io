<script setup lang="ts">
import PostCard from '@/components/PostCard.vue'
import ProjectCard from '@/components/ProjectCard.vue'
import { posts, projects } from '@/lib/content'
import { usePageMeta } from '@/lib/head'
import { site } from '../../site.config'

usePageMeta(undefined)

const featuredProjects = projects.filter((project) => project.featured !== false).slice(0, 4)
const latestPosts = posts.slice(0, 3)
</script>

<template>
  <UContainer>
    <section class="py-16 sm:py-24 max-w-3xl">
      <p class="font-mono text-sm text-primary">{{ site.tagline }}</p>
      <h1 class="mt-4 text-4xl sm:text-5xl font-semibold tracking-tight text-highlighted text-balance">
        Hi, I'm Tyler. I build tools for data, planning, and procedure.
      </h1>
      <p class="mt-6 text-lg text-muted text-pretty">
        I'm a data engineer with a mathematics background. This is where I keep project write-ups, notes, and
        longer-form posts — with the equations and code left in.
      </p>
      <div class="mt-8 flex flex-wrap gap-3">
        <UButton to="/projects" size="lg" trailing-icon="i-lucide-arrow-right">See the projects</UButton>
        <UButton to="/blog" size="lg" color="neutral" variant="subtle">Read the blog</UButton>
      </div>
    </section>

    <section v-if="featuredProjects.length" class="pb-16" aria-labelledby="home-projects">
      <div class="mb-6 flex items-baseline justify-between gap-4">
        <h2 id="home-projects" class="text-xl font-semibold text-highlighted">Projects</h2>
        <UButton to="/projects" color="neutral" variant="link" trailing-icon="i-lucide-arrow-right" class="px-0">
          All projects
        </UButton>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <ProjectCard v-for="project in featuredProjects" :key="project.slug" :project="project" />
      </div>
    </section>

    <section v-if="latestPosts.length" class="pb-20" aria-labelledby="home-posts">
      <div class="mb-6 flex items-baseline justify-between gap-4">
        <h2 id="home-posts" class="text-xl font-semibold text-highlighted">Latest writing</h2>
        <UButton to="/blog" color="neutral" variant="link" trailing-icon="i-lucide-arrow-right" class="px-0">
          All posts
        </UButton>
      </div>
      <div class="grid gap-4">
        <PostCard v-for="post in latestPosts" :key="post.slug" :post="post" />
      </div>
    </section>
  </UContainer>
</template>
