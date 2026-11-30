<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import examples from './lineage-data.json'

interface Edge {
  source: string
  target: string
  kind: string
  category: string
  transforms?: string[]
  via?: string[]
  expression?: string
  opaque?: boolean
}

const exampleId = ref(examples[0].id)
const example = computed(() => examples.find((item) => item.id === exampleId.value)!)
const edges = computed(() => example.value.edges as Edge[])

const tabs = examples.map((item) => ({ label: `${item.title} (${item.dialect})`, value: item.id }))

/** Every column something is written to, in the order the engine reported them. */
const targets = computed(() => [...new Set(edges.value.filter((edge) => edge.category === 'value').map((edge) => edge.target))])
const selected = ref(targets.value[0])
watch(targets, (list) => (selected.value = list[0]))

/** A target written at a JSON path (`doc:sku`) also belongs to its column (`doc`). */
const feeds = (edge: Edge, target: string) => edge.target === target || edge.target === target.split(':')[0].replace(/\.[^.]+$/, '')

const valueEdges = computed(() => edges.value.filter((edge) => edge.category === 'value' && edge.target === selected.value))
const indirectEdges = computed(() => {
  const seen = new Set<string>()
  return edges.value.filter((edge) => {
    if (edge.category === 'value' || !feeds(edge, selected.value)) return false
    const key = `${edge.kind}|${edge.source}`
    return seen.has(key) ? false : (seen.add(key), true)
  })
})

const kindColor: Record<string, 'primary' | 'info' | 'warning' | 'neutral'> = {
  Direct: 'primary',
  Aggregate: 'info',
  RowCount: 'info',
  Filter: 'warning',
  Join: 'warning',
  GroupBy: 'warning',
}
</script>

<template>
  <div class="space-y-5">
    <UTabs v-model="exampleId" :items="tabs" :content="false" size="sm" class="w-full" />
    <p class="text-sm text-muted">{{ example.blurb }}</p>

    <pre class="max-h-80 overflow-auto rounded-lg border border-default bg-muted p-4 font-mono text-[0.8125rem] leading-relaxed text-toned"><code>{{ example.sql }}</code></pre>

    <div>
      <p class="mb-2 text-sm font-medium text-highlighted">Pick a column to see what feeds it</p>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Target columns">
        <UButton
          v-for="target in targets"
          :key="target"
          size="xs"
          class="font-mono"
          :color="selected === target ? 'primary' : 'neutral'"
          :variant="selected === target ? 'solid' : 'subtle'"
          :aria-pressed="selected === target"
          @click="selected = target"
        >
          {{ target }}
        </UButton>
      </div>
    </div>

    <div class="rounded-lg border border-default" aria-live="polite" data-testid="lineage-result">
      <div class="border-b border-default px-4 py-3">
        <p class="text-xs font-medium uppercase tracking-wide text-muted">Values come from</p>
        <ul class="mt-2 space-y-3">
          <li v-for="edge in valueEdges" :key="edge.source + edge.kind" class="text-sm">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-mono font-medium text-highlighted">{{ edge.source }}</span>
              <UBadge :color="kindColor[edge.kind] ?? 'neutral'" variant="subtle" size="sm">{{ edge.kind }}</UBadge>
              <UBadge v-for="transform in edge.transforms" :key="transform" color="neutral" variant="outline" size="sm" class="font-mono">
                {{ transform }}
              </UBadge>
              <span v-if="edge.via?.length" class="text-xs text-muted">via {{ edge.via.join(', ') }}</span>
            </div>
            <p v-if="edge.expression" class="mt-1 font-mono text-xs text-muted">{{ edge.expression }}</p>
          </li>
        </ul>
      </div>
      <div v-if="indirectEdges.length" class="px-4 py-3">
        <p class="text-xs font-medium uppercase tracking-wide text-muted">Which rows, and how they are grouped</p>
        <ul class="mt-2 space-y-1.5">
          <li v-for="edge in indirectEdges" :key="edge.source + edge.kind" class="flex flex-wrap items-center gap-2 text-sm">
            <span class="font-mono text-toned">{{ edge.source }}</span>
            <UBadge :color="kindColor[edge.kind] ?? 'neutral'" variant="subtle" size="sm">{{ edge.kind }}</UBadge>
            <span v-if="edge.via?.length" class="text-xs text-muted">via {{ edge.via.join(', ') }}</span>
          </li>
        </ul>
      </div>
    </div>

    <ul v-if="example.diagnostics.length" class="space-y-1.5 text-sm">
      <li v-for="diagnostic in example.diagnostics" :key="diagnostic.code" class="flex gap-2">
        <UBadge :color="diagnostic.severity === 'warning' ? 'warning' : 'neutral'" variant="subtle" size="sm" class="shrink-0 self-start font-mono">
          {{ diagnostic.code }}
        </UBadge>
        <span class="text-muted">{{ diagnostic.message }}</span>
      </li>
    </ul>
  </div>
</template>
