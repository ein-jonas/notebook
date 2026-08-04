import { createPinia } from 'pinia'
import { createApp } from 'vue'

import App from './App.vue'
import { router } from './router'
import './css/index.css'
import { useDataPodStore } from './stores/datapod'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia).use(router)

useDataPodStore(pinia)
  .initialise()
  .finally(() => app.mount('#app'))
