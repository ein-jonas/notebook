const APP_SLUG = 'pinboard'
const APP_NAME = 'Pinboard'
const COLLECTION_NAME = 'boards'

interface DatahortApp {
  id: string
}

interface DatahortCollection {
  name: string
}

export interface DatahortConnection {
  appId: string
  collectionName: string
}

function apiBaseUrl(datahortUrl: string) {
  const normalizedUrl = datahortUrl.trim().replace(/\/+$/, '')
  return normalizedUrl.endsWith('/api/v1') ? normalizedUrl : `${normalizedUrl}/api/v1`
}

async function errorMessage(response: Response) {
  try {
    const payload = (await response.json()) as { detail?: string }
    if (payload.detail) return payload.detail
  } catch {
    // The status below is enough when Datahort did not return JSON.
  }
  return `${response.status} ${response.statusText}`
}

export async function connectDatahort(
  datahortUrl: string,
  userName: string,
): Promise<DatahortConnection> {
  const baseUrl = apiBaseUrl(datahortUrl)
  const headers = new Headers({
    'Content-Type': 'application/json',
    'X-Datahort-User': userName.trim(),
    'X-Datahort-App': APP_SLUG,
  })

  async function request<ResponseType>(path: string, init: RequestInit = {}) {
    const response = await fetch(`${baseUrl}${path}`, { ...init, headers })
    if (!response.ok) throw new Error(await errorMessage(response))
    return (await response.json()) as ResponseType
  }

  const apps = await request<DatahortApp[]>('/apps')
  const app =
    apps[0] ??
    (await request<DatahortApp>('/apps', {
      method: 'POST',
      body: JSON.stringify({ slug: APP_SLUG, name: APP_NAME }),
    }))

  const collections = await request<DatahortCollection[]>(`/apps/${app.id}/collections`)
  if (!collections.some((collection) => collection.name === COLLECTION_NAME)) {
    await request<DatahortCollection>(`/apps/${app.id}/collections`, {
      method: 'POST',
      body: JSON.stringify({ name: COLLECTION_NAME }),
    })
  }

  return { appId: app.id, collectionName: COLLECTION_NAME }
}
