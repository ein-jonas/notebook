import { getDefaultSession } from '@inrupt/solid-client-authn-browser'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

const CONFIG_KEY = 'pinboard.datapod.config.v1'

interface DataPodConfig {
  issuer: string
  podUrl: string
}

const defaults: DataPodConfig = {
  issuer: 'https://privatedatapod.com',
  podUrl: '',
}

function loadConfig(): DataPodConfig {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(CONFIG_KEY) ?? '{}') }
  } catch {
    return defaults
  }
}

export const useDataPodStore = defineStore('datapod', () => {
  const session = getDefaultSession()
  const config = ref(loadConfig())
  const ready = ref(false)
  const webId = ref<string | null>(null)
  const isLoggedIn = computed(() => Boolean(webId.value))

  function inferPodUrl(id: string) {
    const url = new URL(id)
    return `${url.origin}/`
  }

  async function initialise() {
    const info = await session.handleIncomingRedirect({ restorePreviousSession: true })
    webId.value = info.webId ?? null
    if (webId.value && !config.value.podUrl) {
      config.value.podUrl = inferPodUrl(webId.value)
      saveConfig()
    }
    ready.value = true
  }

  function saveConfig() {
    config.value.issuer = config.value.issuer.trim().replace(/\/$/, '')
    config.value.podUrl = config.value.podUrl.trim().replace(/\/?$/, '/')
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config.value))
  }

  async function login() {
    saveConfig()
    await session.login({
      oidcIssuer: config.value.issuer,
      redirectUrl: `${window.location.origin}${import.meta.env.BASE_URL}account`,
      clientName: 'Pinboard Drawboard',
    })
  }

  async function logout() {
    await session.logout()
    webId.value = null
  }

  return { config, isLoggedIn, ready, session, webId, initialise, login, logout, saveConfig }
})
