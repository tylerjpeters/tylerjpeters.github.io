<script setup lang="ts">
import { RouterProvider, type AnyRouter } from '@tanstack/vue-router'

defineProps<{ router: AnyRouter }>()
</script>

<template>
  <UApp>
    <RouterProvider :router="router" />
  </UApp>
</template>
