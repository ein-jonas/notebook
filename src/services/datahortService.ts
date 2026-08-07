import { createAppApiV1AppsPost, listAppsApiV1AppsGet } from '@/generated/api/apps/apps'
import { healthApiV1HealthGet } from '@/generated/api/system/system'
import { configureDatahortClient } from '@/helpers/orvalFetch'

const APP_SLUG = 'notebook'
const APP_NAME = 'Notebook'

export interface DatahortConnection {
  appId: string
  appCreated: boolean
}

function configure(datahortUrl: string, userName: string) {
  configureDatahortClient(datahortUrl, userName)
}

export async function connectDatahort(datahortUrl: string, userName: string) {
  configure(datahortUrl, userName)
  await healthApiV1HealthGet()
}

export async function createAppOnDatahort(
  datahortUrl: string,
  userName: string,
): Promise<DatahortConnection> {
  configure(datahortUrl, userName)
  const apps = await listAppsApiV1AppsGet()
  const existingApp = apps.find((app) => app.slug === APP_SLUG)

  if (existingApp) return { appId: existingApp.id, appCreated: false }

  const app = await createAppApiV1AppsPost({ slug: APP_SLUG, name: APP_NAME })
  return { appId: app.id, appCreated: true }
}
