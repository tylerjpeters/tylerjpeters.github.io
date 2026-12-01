/**
 * Interactive demos that a project page can embed with `demo: <name>` in its
 * front matter. Each is loaded only when its page is opened.
 */
import { defineAsyncComponent, type Component } from 'vue'

export interface Demo {
  title: string
  description: string
  component: Component
}

export const demos: Record<string, Demo> = {
  'motion-simulator': {
    title: 'Walk a motion through the rules',
    description:
      'One main motion, the chair’s options, and a ballot box. This runs in your browser on a small re-implementation of the rules, not the application itself.',
    component: defineAsyncComponent(() => import('./MotionSimulator.vue')),
  },
  'mini-sudoku': {
    title: 'Play one',
    description:
      'A puzzle Puzzle Lab generated, with the worked solution its logic rater traced. The numbers beside it are from the proof that it has exactly one answer.',
    component: defineAsyncComponent(() => import('./MiniSudoku.vue')),
  },
  'lineage-explorer': {
    title: 'Explore real lineage output',
    description:
      'Two small scripts and the lineage sqlforge computed for them. The results were produced by the engine ahead of time; the page only lets you browse them.',
    component: defineAsyncComponent(() => import('./LineageExplorer.vue')),
  },
  'transport-solver': {
    title: 'Change the data, solve again',
    description:
      'The transportation model above, with its example data. Edit any number and it is re-solved in your browser — by a small simplex routine written for this page, not by Optimus’s own solvers. For the real thing, use the Visit button at the top of this page.',
    component: defineAsyncComponent(() => import('./TransportSolver.vue')),
  },
}
