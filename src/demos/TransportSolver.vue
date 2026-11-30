<script setup lang="ts">
import { computed, reactive } from 'vue'
import { solveTransport } from './simplex'

// Data from Optimus's transport example.
const plants = ['seattle', 'san_diego']
const markets = ['new_york', 'chicago', 'topeka']
const initial = {
  supply: [350, 600],
  demand: [325, 300, 275],
  cost: [
    [2.5, 1.7, 1.8],
    [2.5, 1.8, 1.4],
  ],
}
const data = reactive(structuredClone(initial))

const clean = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0)
const supply = computed(() => data.supply.map(clean))
const demand = computed(() => data.demand.map(clean))
const cost = computed(() => data.cost.map((row) => row.map(clean)))

const totalSupply = computed(() => supply.value.reduce((a, b) => a + b, 0))
const totalDemand = computed(() => demand.value.reduce((a, b) => a + b, 0))
// The model's own `check enough_supply` statement.
const enoughSupply = computed(() => totalSupply.value >= totalDemand.value)

const result = computed(() => solveTransport(supply.value, demand.value, cost.value))
const plan = computed(() =>
  result.value.status === 'optimal' ? plants.map((_, p) => result.value.status === 'optimal' ? result.value.x.slice(p * markets.length, (p + 1) * markets.length) : []) : null,
)

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
const round = (value: number) => number.format(Math.abs(value) < 1e-9 ? 0 : value)

function reset() {
  Object.assign(data, structuredClone(initial))
}
</script>

<template>
  <div class="space-y-5">
    <div class="overflow-x-auto rounded-lg border border-default">
      <table class="w-full min-w-[34rem] text-sm">
        <caption class="sr-only">
          Shipping cost per unit from each plant to each market, with supply and demand
        </caption>
        <thead>
          <tr class="border-b border-default bg-muted text-left">
            <th scope="col" class="px-3 py-2 font-medium text-muted">cost per unit</th>
            <th v-for="market in markets" :key="market" scope="col" class="px-3 py-2 font-mono font-medium text-highlighted">
              {{ market }}
            </th>
            <th scope="col" class="px-3 py-2 font-medium text-muted">supply</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(plant, p) in plants" :key="plant" class="border-b border-default">
            <th scope="row" class="px-3 py-2 text-left font-mono font-medium text-highlighted">{{ plant }}</th>
            <td v-for="(market, m) in markets" :key="market" class="px-3 py-2">
              <UInput
                v-model.number="data.cost[p][m]"
                type="number"
                min="0"
                step="0.1"
                size="sm"
                class="w-20"
                :aria-label="`Cost from ${plant} to ${market}`"
              />
            </td>
            <td class="px-3 py-2">
              <UInput v-model.number="data.supply[p]" type="number" min="0" step="25" size="sm" class="w-24" :aria-label="`Supply at ${plant}`" />
            </td>
          </tr>
          <tr>
            <th scope="row" class="px-3 py-2 text-left font-medium text-muted">demand</th>
            <td v-for="(market, m) in markets" :key="market" class="px-3 py-2">
              <UInput v-model.number="data.demand[m]" type="number" min="0" step="25" size="sm" class="w-20" :aria-label="`Demand at ${market}`" />
            </td>
            <td class="px-3 py-2">
              <UButton icon="i-lucide-rotate-ccw" color="neutral" variant="ghost" size="sm" @click="reset">Reset</UButton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div aria-live="polite">
      <UAlert
        v-if="!enoughSupply"
        color="warning"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        title="check enough_supply failed"
        :description="`Total supply is ${round(totalSupply)} but total demand is ${round(totalDemand)}. The model's check statement catches this before any solver runs.`"
        data-testid="transport-check"
      />

      <div v-else-if="result.status === 'optimal' && plan" class="rounded-lg bg-muted p-4" data-testid="transport-result">
        <p class="text-sm text-muted">
          status: <span class="font-medium text-success">optimal</span> · objective
          <span class="font-mono font-semibold text-highlighted" data-testid="transport-objective">{{ round(result.objective) }}</span>
        </p>
        <ul class="mt-3 grid gap-x-6 gap-y-1 font-mono text-sm sm:grid-cols-2">
          <template v-for="(plant, p) in plants" :key="plant">
            <li v-for="(market, m) in markets" v-show="plan[p][m] > 1e-9" :key="market" class="flex justify-between gap-4">
              <span class="text-toned">ship[{{ plant }}, {{ market }}]</span>
              <span class="tabular-nums text-highlighted">{{ round(plan[p][m]) }}</span>
            </li>
          </template>
        </ul>
      </div>

      <UAlert v-else color="error" variant="subtle" icon="i-lucide-circle-x" :title="`status: ${result.status}`" />
    </div>
  </div>
</template>
