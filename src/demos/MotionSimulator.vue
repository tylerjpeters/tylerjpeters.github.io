<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import {
  actions,
  check,
  isDecided,
  statusLabels,
  tally,
  type Action,
  type MotionStatus,
  type Threshold,
} from './motion'

const status = ref<MotionStatus>('PENDING_SECOND')
const ballots = reactive({ for: 0, against: 0, abstain: 0 })
const threshold = ref<Threshold>('MAJORITY')
const quorum = ref(3)
const log = ref<{ text: string; refused: boolean }[]>([{ text: 'A member moves the motion.', refused: false }])

const thresholds: { label: string; value: Threshold }[] = [
  { label: 'Majority', value: 'MAJORITY' },
  { label: 'Two-thirds', value: 'TWO_THIRDS' },
  { label: 'Unanimous', value: 'UNANIMOUS' },
]

const context = computed(() => ({ ballots: { ...ballots }, threshold: threshold.value, quorum: quorum.value }))

const available = computed(() =>
  (Object.keys(actions) as Action[]).map((action) => ({
    action,
    ...actions[action],
    result: check(status.value, action, context.value),
  })),
)

const projected = computed(() => tally(ballots, threshold.value, quorum.value))
const cast = computed(() => ballots.for + ballots.against + ballots.abstain)

const statusColor = computed(() => {
  if (status.value === 'ADOPTED') return 'success'
  if (status.value === 'FAILED' || status.value === 'WITHDRAWN') return 'error'
  if (status.value === 'TABLED' || status.value === 'POSTPONED') return 'warning'
  return 'primary'
})

function perform(action: Action) {
  const result = check(status.value, action, context.value)
  if (!result.allowed) {
    log.value.push({ text: `${actions[action].label}: out of order. ${result.reason}`, refused: true })
    return
  }
  status.value = result.next
  log.value.push({ text: `${actions[action].label} → ${statusLabels[result.next]}.`, refused: false })
}

function reset() {
  status.value = 'PENDING_SECOND'
  Object.assign(ballots, { for: 0, against: 0, abstain: 0 })
  log.value = [{ text: 'A member moves the motion.', refused: false }]
}

const outcomeText = {
  ADOPTED: 'would be adopted',
  FAILED: 'would fail',
  NO_QUORUM: 'has no quorum yet',
} as const
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <span class="text-sm text-muted">The motion is</span>
        <UBadge :color="statusColor" variant="subtle" size="lg" data-testid="motion-status">{{ statusLabels[status] }}</UBadge>
      </div>
      <UButton icon="i-lucide-rotate-ccw" color="neutral" variant="ghost" size="sm" @click="reset">Start over</UButton>
    </div>

    <div>
      <p class="mb-2 text-sm font-medium text-highlighted">
        {{ isDecided(status) ? 'Nothing further is in order — the motion is settled.' : 'Try any step. Out-of-order ones are refused with the reason.' }}
      </p>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="item in available"
          :key="item.action"
          size="sm"
          :color="item.result.allowed ? 'primary' : 'neutral'"
          :variant="item.result.allowed ? 'solid' : 'outline'"
          :title="`${item.by}${item.result.allowed ? '' : ' — out of order now'}`"
          @click="perform(item.action)"
        >
          {{ item.label }}
        </UButton>
      </div>
    </div>

    <div class="grid gap-4 rounded-lg border border-default p-4 sm:grid-cols-2">
      <fieldset class="space-y-3">
        <legend class="mb-2 text-sm font-medium text-highlighted">Ballots</legend>
        <div class="grid grid-cols-3 gap-3">
          <UFormField label="For"><UInputNumber v-model="ballots.for" :min="0" :max="99" size="sm" /></UFormField>
          <UFormField label="Against"><UInputNumber v-model="ballots.against" :min="0" :max="99" size="sm" /></UFormField>
          <UFormField label="Abstain"><UInputNumber v-model="ballots.abstain" :min="0" :max="99" size="sm" /></UFormField>
        </div>
      </fieldset>
      <fieldset class="space-y-3">
        <legend class="mb-2 text-sm font-medium text-highlighted">Team rules</legend>
        <div class="grid grid-cols-2 gap-3">
          <UFormField label="Threshold">
            <USelect v-model="threshold" :items="thresholds" size="sm" class="w-full" />
          </UFormField>
          <UFormField label="Quorum (ballots)"><UInputNumber v-model="quorum" :min="0" :max="99" size="sm" /></UFormField>
        </div>
      </fieldset>
      <p class="text-sm text-muted sm:col-span-2" data-testid="motion-projection">
        With {{ cast }} {{ cast === 1 ? 'ballot' : 'ballots' }} cast ({{ ballots.for }}–{{ ballots.against }},
        {{ ballots.abstain }} abstaining), the motion
        <span class="font-medium text-highlighted">{{ outcomeText[projected] }}</span
        >.
      </p>
    </div>

    <div>
      <p class="mb-2 text-sm font-medium text-highlighted">Record</p>
      <ol class="max-h-56 space-y-1.5 overflow-y-auto rounded-lg bg-muted p-4 text-sm" aria-live="polite">
        <li v-for="(entry, index) in log" :key="index" class="flex gap-2" :class="entry.refused ? 'text-error' : 'text-toned'">
          <span class="w-5 shrink-0 text-right tabular-nums text-dimmed">{{ index + 1 }}</span>
          <span>{{ entry.text }}</span>
        </li>
      </ol>
    </div>
  </div>
</template>
