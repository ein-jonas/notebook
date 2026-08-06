import { defineStore } from 'pinia'
import { ref } from 'vue'

import { connectDatahort } from '@/services/datahortService'

const CONFIG_KEY = 'pinboard.datahort.config.v1'

interface DatahortConfig {
  url: string
  userName: string
}

function loadConfig(): DatahortConfig {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) ?? '{}') as Partial<DatahortConfig>
    return { url: saved.url ?? '', userName: saved.userName ?? '' }
  } catch {
    return { url: '', userName: '' }
  }
}

export const useDatahortStore = defineStore('datahort', () => {
  const config = ref(loadConfig())
  const connecting = ref(false)
  const connected = ref(false)
  const error = ref('')

  async function connect() {
    connecting.value = true
    connected.value = false
    error.value = ''

    try {
      config.value.url = config.value.url.trim().replace(/\/+$/, '')
      config.value.userName = config.value.userName.trim()
      await connectDatahort(config.value.url, config.value.userName)
      localStorage.setItem(CONFIG_KEY, JSON.stringify(config.value))
      connected.value = true
    } catch (cause) {
      error.value =
        cause instanceof TypeError
          ? 'Datahort ist nicht erreichbar oder erlaubt keine Browser-Anfragen von Pinboard.'
          : cause instanceof Error
            ? cause.message
            : 'Die Verbindung ist fehlgeschlagen.'
    } finally {
      connecting.value = false
    }
  }

  return { config, connect, connected, connecting, error }
})
