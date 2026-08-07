export async function orvalFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${window.APP_CONFIG?.apiBaseUrl ?? '/api'}${url}`, options)

  if (!response.ok) {
    throw new Error(`API error ${response.status}`)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
