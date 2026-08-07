let apiBaseUrl: string | undefined
let userName: string | undefined

export function configureDatahortClient(baseUrl: string, user: string) {
  apiBaseUrl = baseUrl.trim().replace(/\/+$/, '')
  userName = user.trim()
}

export async function orvalFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers)
  if (userName) headers.set('X-Datahort-User', userName)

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
