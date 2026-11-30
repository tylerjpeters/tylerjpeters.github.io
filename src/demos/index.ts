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
}
