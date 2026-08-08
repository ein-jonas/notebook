import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { useDatahortService } from '@/services/datahortService'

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
  const { connectDatahort, createAppOnDatahort, ensureBoardsCollection } = useDatahortService()
  const config = ref(loadConfig())
  const connecting = ref(false)
  const status = ref<'not-configured' | 'connecting' | 'connected' | 'error'>('not-configured')
  const appCreated = ref(false)
  const appId = ref('')
  const error = ref('')
  const syncStatus = ref<'idle' | 'syncing' | 'synced' | 'error'>('idle')
  const syncError = ref('')
  const connected = computed(() => status.value === 'connected')
  const configured = computed(() => Boolean(config.value.url && config.value.userName))

  function normalizeConfig() {
    config.value.url = config.value.url.trim().replace(/\/+$/, '')
    config.value.userName = config.value.userName.trim()
  }

  function connectionFailed(cause: unknown) {
    status.value = 'error'
    appId.value = ''
    error.value =
      cause instanceof TypeError
        ? 'Datahort ist nicht erreichbar oder erlaubt keine Browser-Anfragen von Notebook.'
        : cause instanceof Error
          ? cause.message
          : 'Die Verbindung ist fehlgeschlagen.'
  }

  async function connect() {
    connecting.value = true
    status.value = 'connecting'
    error.value = ''

    try {
      normalizeConfig()
      await connectDatahort(config.value.url, config.value.userName)
      const connection = await createAppOnDatahort(config.value.url, config.value.userName)
      await ensureBoardsCollection(config.value.url, config.value.userName, connection.appId)
      localStorage.setItem(CONFIG_KEY, JSON.stringify(config.value))
      appCreated.value = connection.appCreated
      appId.value = connection.appId
      status.value = 'connected'
    } catch (cause) {
      connectionFailed(cause)
    } finally {
      connecting.value = false
    }
  }

  async function checkConnection() {
    if (!configured.value || connecting.value || connected.value) return
    connecting.value = true
    status.value = 'connecting'
    error.value = ''
    try {
      await connectDatahort(config.value.url, config.value.userName)
      const connection = await createAppOnDatahort(config.value.url, config.value.userName)
      await ensureBoardsCollection(config.value.url, config.value.userName, connection.appId)
      appCreated.value = connection.appCreated
      appId.value = connection.appId
      status.value = 'connected'
    } catch (cause) {
      connectionFailed(cause)
    } finally {
      connecting.value = false
    }
  }

  function setSyncStatus(nextStatus: typeof syncStatus.value, cause = '') {
    syncStatus.value = nextStatus
    syncError.value = cause
  }

  return {
    appCreated,
    appId,
    checkConnection,
    config,
    configured,
    connect,
    connected,
    connecting,
    error,
    status,
    syncError,
    syncStatus,
    setSyncStatus,
  }
})
