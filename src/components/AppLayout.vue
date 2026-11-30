<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Outlet, useLocation } from '@tanstack/vue-router'
import { site } from '../../site.config'

const location = useLocation()
const menuOpen = ref(false)

const navItems = computed(() =>
  site.nav.map((item) => ({
    ...item,
    active: location.value.pathname === item.to || location.value.pathname.startsWith(`${item.to}/`),
  })),
)

watch(
  () => location.value.pathname,
  () => {
    menuOpen.value = false
  },
)

const year = new Date().getFullYear()
</script>

<template>
  <UHeader v-model:open="menuOpen" to="/" class="print:hidden" :toggle="{ color: 'neutral', variant: 'ghost' }">
    <template #title>
      <span class="font-semibold tracking-tight">{{ site.title }}</span>
    </template>

    <UNavigationMenu :items="navItems.map(({ icon, ...item }) => item)" variant="link" />

    <template #right>
      <UColorModeButton />
      <UButton
        v-for="social in site.socials.slice(0, 1)"
        :key="social.label"
        :to="social.to"
        target="_blank"
        :icon="social.icon"
        :aria-label="social.label"
        color="neutral"
        variant="ghost"
      />
    </template>

    <template #body>
      <UNavigationMenu :items="navItems" orientation="vertical" class="-mx-2.5" />
    </template>
  </UHeader>

  <UMain>
    <Outlet />
  </UMain>

  <USeparator class="print:hidden" />

  <UFooter class="print:hidden">
    <template #left>
      <p class="text-sm text-muted">© {{ year }} {{ site.author }}</p>
    </template>

    <template #right>
      <UButton
        v-for="social in site.socials"
        :key="social.label"
        :to="social.to"
        :target="social.to.startsWith('http') ? '_blank' : undefined"
        :icon="social.icon"
        :aria-label="social.label"
        color="neutral"
        variant="ghost"
      />
    </template>
  </UFooter>
</template>
