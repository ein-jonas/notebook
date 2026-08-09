let apiBaseUrl: string | undefined
let accessToken: string | undefined
let publicGrantId: string | undefined

export function configureDatahortClient(
  baseUrl: string,
  connection?: { credential?: string; accessMode?: string; grantId?: string },
) {
  apiBaseUrl = baseUrl.trim().replace(/\/+$/, '')
  accessToken = connection?.credential
  publicGrantId = connection?.accessMode === 'public' ? connection.grantId : undefined
}

export async function orvalFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers)
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  if (publicGrantId) headers.set('X-Datahort-Grant', publicGrantId)

  const response = await fetch(`${apiBaseUrl ?? window.APP_CONFIG?.apiBaseUrl ?? '/api'}${url}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => undefined)) as
      { detail?: string } | undefined
    throw new Error(payload?.detail ?? `API error ${response.status}`)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
