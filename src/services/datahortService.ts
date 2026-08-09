import { getApp } from '../../generated/api/apps/apps'
import { createCollection, listCollections } from '../../generated/api/collections/collections'
import { useHealth } from '../../generated/api/system/system'
import { configureDatahortClient } from '@/helpers/orvalFetch'

const APP_NAME = 'Notebook'
const CONNECT_SESSION_KEY = 'pinboard.datahort.connect.v1'
export const BOARDS_COLLECTION_SLUG = 'boards'

export interface DatahortConnection {
  accessMode: 'app_token' | 'api_key' | 'public'
  appId: string
  credential?: string
  grantId: string
}

interface PendingConnect {
  callbackUrl: string
  codeVerifier: string
  datahortUrl: string
  state: string
}

interface TokenResponse {
  access_mode: DatahortConnection['accessMode']
  app_id: string
  credential: string | null
  grant_id: string
}

export function useDatahortService() {
  const healthQuery = useHealth({ query: { enabled: false, retry: false } })

  function configure(datahortUrl: string, connection?: DatahortConnection) {
    configureDatahortClient(datahortUrl, connection)
  }

  async function verifyConnection(datahortUrl: string, connection: DatahortConnection) {
    configure(datahortUrl, connection)
    await healthQuery.refetch({ throwOnError: true })
    await getApp(connection.appId)
  }

  async function ensureBoardsCollection(datahortUrl: string, connection: DatahortConnection) {
    configure(datahortUrl, connection)
    const collections = await listCollections(connection.appId, { type: 'board' })
    if (collections.some((collection) => collection.slug === BOARDS_COLLECTION_SLUG)) return
    await createCollection(connection.appId, {
      slug: BOARDS_COLLECTION_SLUG,
      type: 'board',
      attributes: { title: 'Notebook boards' },
    })
  }

  async function startConnect(datahortUrl: string) {
    const normalizedUrl = datahortUrl.trim().replace(/\/+$/, '')
    const state = randomValue()
    const codeVerifier = randomValue()
    const callbackUrl = new URL(
      `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}datahort/callback`,
      window.location.origin,
    ).toString()
    const pending: PendingConnect = { callbackUrl, codeVerifier, datahortUrl: normalizedUrl, state }
    sessionStorage.setItem(CONNECT_SESSION_KEY, JSON.stringify(pending))

    const authorizeUrl = new URL(`${normalizedUrl}/connect/authorize`)
    const appUrl = new URL(import.meta.env.BASE_URL, window.location.origin).toString()
    authorizeUrl.search = new URLSearchParams({
      app_name: APP_NAME,
      app_url: appUrl,
      callback_url: callbackUrl,
      state,
      code_challenge: await createPkceChallenge(codeVerifier),
      scopes: 'db:read,db:write,files:read,files:write',
    }).toString()
    window.location.assign(authorizeUrl)
  }

  async function finishConnect(parameters: URLSearchParams) {
    const pending = readPendingConnect()
    const returnedState = parameters.get('state')
    const error = parameters.get('error')
    if (error) throw new Error(error === 'access_denied' ? 'Freigabe wurde abgelehnt.' : error)
    if (!pending || !returnedState || returnedState !== pending.state) {
      throw new Error('Die Connect-Antwort passt nicht zur gestarteten Verbindung.')
    }
    const code = parameters.get('code')
    if (!code) throw new Error('Datahort hat keinen Verbindungscode zurückgegeben.')

    const response = await fetch(`${pending.datahortUrl}/api/v1/connect/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        code_verifier: pending.codeVerifier,
        callback_url: pending.callbackUrl,
      }),
    })
    if (!response.ok) {
      const payload = (await response.json().catch(() => undefined)) as
        { detail?: string } | undefined
      throw new Error(payload?.detail ?? `Code-Austausch fehlgeschlagen (${response.status}).`)
    }
    const token = (await response.json()) as TokenResponse
    const connection: DatahortConnection = {
      accessMode: token.access_mode,
      appId: token.app_id,
      credential: token.credential ?? undefined,
      grantId: token.grant_id,
    }
    sessionStorage.removeItem(CONNECT_SESSION_KEY)
    configure(pending.datahortUrl, connection)
    return { connection, datahortUrl: pending.datahortUrl }
  }

  return { ensureBoardsCollection, finishConnect, startConnect, verifyConnection }
}

function readPendingConnect(): PendingConnect | null {
  try {
    return JSON.parse(
      sessionStorage.getItem(CONNECT_SESSION_KEY) ?? 'null',
    ) as PendingConnect | null
  } catch {
    return null
  }
}

function randomValue() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return base64Url(bytes)
}

async function createPkceChallenge(verifier: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64Url(new Uint8Array(digest))
}

function base64Url(bytes: Uint8Array) {
  let binary = ''
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
