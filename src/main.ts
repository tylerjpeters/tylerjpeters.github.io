import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './assets/main.css'

import { createApp } from 'vue'
import ui from '@nuxt/ui/vue-plugin'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import App from './App.vue'
import { interceptLinks } from './lib/navigation'
import { createRouter } from './router'

const queryClient = new QueryClient()
const router = createRouter(queryClient)

interceptLinks(router)

// Static pages ship their own head tags for crawlers; from here unhead owns them.
document.head.querySelectorAll('[data-prerendered]').forEach((element) => element.remove())

createApp(App, { router }).use(VueQueryPlugin, { queryClient }).use(ui).mount('#app')
