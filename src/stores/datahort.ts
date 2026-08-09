import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import type { DatahortConnection } from '@/services/datahortService'
import { useDatahortService } from '@/services/datahortService'

const CONFIG_KEY = 'pinboard.datahort.config.v2'

interface DatahortConfig {
  connection?: DatahortConnection
  url: string
}

function loadConfig(): DatahortConfig {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) ?? '{}') as Partial<DatahortConfig>
    return { connection: saved.connection, url: saved.url ?? '' }
  } catch {
    return { url: '' }
  }
}

export const useDatahortStore = defineStore('datahort', () => {
  const { ensureBoardsCollection, finishConnect, startConnect, verifyConnection } =
    useDatahortService()
  const config = ref(loadConfig())
  const connecting = ref(false)
  const status = ref<'not-configured' | 'connecting' | 'connected' | 'error'>('not-configured')
  const appId = ref(config.value.connection?.appId ?? '')
  const error = ref('')
  const syncStatus = ref<'idle' | 'syncing' | 'synced' | 'error'>('idle')
  const syncError = ref('')
  const connected = computed(() => status.value === 'connected')
  const configured = computed(() => Boolean(config.value.url && config.value.connection))

  function normalizeUrl() {
    config.value.url = config.value.url.trim().replace(/\/+$/, '')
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
      normalizeUrl()
      localStorage.setItem(CONFIG_KEY, JSON.stringify({ url: config.value.url }))
      await startConnect(config.value.url)
    } catch (cause) {
      connectionFailed(cause)
      connecting.value = false
    }
  }

  async function completeConnect(parameters: URLSearchParams) {
    connecting.value = true
    status.value = 'connecting'
    error.value = ''
    try {
      const result = await finishConnect(parameters)
      config.value = { connection: result.connection, url: result.datahortUrl }
      localStorage.setItem(CONFIG_KEY, JSON.stringify(config.value))
      await ensureBoardsCollection(config.value.url, result.connection)
      appId.value = result.connection.appId
      status.value = 'connected'
    } catch (cause) {
      connectionFailed(cause)
    } finally {
      connecting.value = false
    }
  }

  async function checkConnection() {
    const connection = config.value.connection
    if (!connection || !configured.value || connecting.value || connected.value) return
    connecting.value = true
    status.value = 'connecting'
    error.value = ''
    try {
      await verifyConnection(config.value.url, connection)
      await ensureBoardsCollection(config.value.url, connection)
      appId.value = connection.appId
      status.value = 'connected'
    } catch (cause) {
      connectionFailed(cause)
    } finally {
      connecting.value = false
    }
  }

  function disconnect() {
    localStorage.removeItem(CONFIG_KEY)
    config.value = { url: '' }
    appId.value = ''
    status.value = 'not-configured'
    error.value = ''
  }

  function setSyncStatus(nextStatus: typeof syncStatus.value, cause = '') {
    syncStatus.value = nextStatus
    syncError.value = cause
  }

  return {
    appId,
    checkConnection,
    completeConnect,
    config,
    configured,
    connect,
    connected,
    connecting,
    disconnect,
    error,
    status,
    syncError,
    syncStatus,
    setSyncStatus,
  }
})
