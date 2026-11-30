<script setup lang="ts">
import { computed, ref } from 'vue'
import puzzle from './mini-sudoku.json'
import { conflicts, isFull, matches, withGivens } from './sudoku'

const n = puzzle.n
const shape = { n, box: puzzle.box as [number, number] }
const [boxHeight, boxWidth] = shape.box

const given = withGivens(n, puzzle.givens)
const board = ref(withGivens(n, puzzle.givens))
/** How many steps of the worked solution have been shown. */
const stepsShown = ref(0)

const clashing = computed(() => conflicts(board.value, shape))
const solved = computed(() => isFull(board.value) && matches(board.value, puzzle.solution))
const wrongWhenFull = computed(() => isFull(board.value) && !solved.value)

const currentStep = computed(() => (stepsShown.value > 0 ? puzzle.steps[stepsShown.value - 1] : undefined))
const inStep = (cells: number[][] | undefined, row: number, column: number) =>
  cells?.some(([r, c]) => r === row + 1 && c === column + 1) ?? false

function setCell(row: number, column: number, raw: string) {
  const digit = Number(raw.replace(/\D/g, '').slice(-1))
  board.value[row][column] = digit >= 1 && digit <= n ? digit : 0
}

function move(event: KeyboardEvent, row: number, column: number) {
  const delta: Record<string, [number, number]> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  }
  const step = delta[event.key]
  if (!step) return
  event.preventDefault()
  const r = Math.min(n - 1, Math.max(0, row + step[0]))
  const c = Math.min(n - 1, Math.max(0, column + step[1]))
  document.getElementById(`sudoku-${r}-${c}`)?.focus()
}

function nextStep() {
  const step = puzzle.steps[stepsShown.value]
  if (!step) return
  for (const [row, column] of step.reveal) board.value[row - 1][column - 1] = puzzle.solution[row - 1][column - 1]
  stepsShown.value += 1
}

function reset() {
  board.value = withGivens(n, puzzle.givens)
  stepsShown.value = 0
}

function cellClass(row: number, column: number) {
  return [
    column % boxWidth === 0 && column > 0 ? 'border-l-2 border-l-inverted/60' : '',
    row % boxHeight === 0 && row > 0 ? 'border-t-2 border-t-inverted/60' : '',
    given[row][column] ? 'bg-muted font-semibold text-highlighted' : 'text-primary',
    clashing.value.has(`${row},${column}`) ? '!bg-error/15 !text-error' : '',
    inStep(currentStep.value?.reveal, row, column) ? 'ring-2 ring-inset ring-primary' : '',
    inStep(currentStep.value?.focus, row, column) ? '!bg-warning/20' : '',
  ]
}
</script>

<template>
  <div class="grid gap-6 sm:grid-cols-[auto_1fr]">
    <div>
      <div
        class="grid w-fit overflow-hidden rounded-lg border-2 border-inverted/60"
        :style="{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }"
        role="grid"
        :aria-label="`${n} by ${n} Sudoku`"
      >
        <template v-for="(cells, row) in board" :key="row">
          <input
            v-for="(value, column) in cells"
            :id="`sudoku-${row}-${column}`"
            :key="column"
            :value="value || ''"
            :readonly="Boolean(given[row][column])"
            :aria-label="`Row ${row + 1}, column ${column + 1}${given[row][column] ? ', given' : ''}`"
            :aria-invalid="clashing.has(`${row},${column}`) || undefined"
            inputmode="numeric"
            autocomplete="off"
            maxlength="2"
            class="size-11 border border-default text-center font-mono text-lg outline-none focus:z-10 focus:bg-primary/10 sm:size-12"
            :class="cellClass(row, column)"
            @input="setCell(row, column, ($event.target as HTMLInputElement).value)"
            @keydown="move($event, row, column)"
          />
        </template>
      </div>
      <div class="mt-3 flex flex-wrap gap-2">
        <UButton size="sm" icon="i-lucide-lightbulb" :disabled="stepsShown >= puzzle.steps.length || solved" @click="nextStep">
          {{ stepsShown ? 'Next step' : 'Show a step' }}
        </UButton>
        <UButton size="sm" icon="i-lucide-rotate-ccw" color="neutral" variant="ghost" @click="reset">Reset</UButton>
      </div>
    </div>

    <div class="min-w-0 space-y-4 text-sm" aria-live="polite">
      <p class="text-muted">
        Fill each row, column and 2×3 box with 1–6. Rated
        <span class="font-medium text-highlighted">{{ puzzle.difficulty }}</span> by the logic it needs.
      </p>

      <UAlert v-if="solved" color="success" variant="subtle" icon="i-lucide-party-popper" title="Solved" description="That is the answer — the only one." data-testid="sudoku-solved" />
      <UAlert
        v-else-if="wrongWhenFull"
        color="warning"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        title="Not quite"
        :description="clashing.size ? 'The cells in red repeat a digit in their row, column or box.' : 'Every cell is filled, but something is off.'"
      />
      <p v-else-if="clashing.size" class="text-error">The cells in red repeat a digit in their row, column or box.</p>

      <div v-if="currentStep" class="rounded-lg bg-muted p-4" data-testid="sudoku-step">
        <p class="text-xs font-medium uppercase tracking-wide text-muted">Step {{ stepsShown }} of {{ puzzle.steps.length }}</p>
        <p class="mt-1 text-toned">{{ currentStep.text }}</p>
        <p v-if="stepsShown === puzzle.steps.length" class="mt-2 text-muted">{{ puzzle.final }}</p>
      </div>
      <p v-else class="text-muted">{{ puzzle.intro }}</p>

      <dl class="grid grid-cols-2 gap-x-6 gap-y-2 border-t border-default pt-4">
        <div>
          <dt class="text-xs text-muted">0-1 variables</dt>
          <dd class="font-mono text-highlighted">{{ puzzle.stats.binaries }}</dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Constraints</dt>
          <dd class="font-mono text-highlighted">{{ puzzle.stats.constraints }}</dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Givens</dt>
          <dd class="font-mono text-highlighted">{{ puzzle.stats.givens }} of {{ n * n }}</dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Search nodes to prove it unique</dt>
          <dd class="font-mono text-highlighted">{{ puzzle.stats.proof_nodes }}</dd>
        </div>
      </dl>
    </div>
  </div>
</template>
