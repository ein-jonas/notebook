import { useCreateApp, useListApps } from '../../generated/api/apps/apps'
import { createCollection, listCollections } from '../../generated/api/collections/collections'
import { useHealth } from '../../generated/api/system/system'
import { configureDatahortClient } from '@/helpers/orvalFetch'

const APP_SLUG = 'notebook'
const APP_NAME = 'Notebook'
export const BOARDS_COLLECTION_SLUG = 'boards'

export interface DatahortConnection {
  appId: string
  appCreated: boolean
}

export function useDatahortService() {
  const healthQuery = useHealth({ query: { enabled: false, retry: false } })
  const appsQuery = useListApps({ query: { enabled: false, retry: false } })
  const createAppMutation = useCreateApp()

  function configure(datahortUrl: string, userName: string) {
    configureDatahortClient(datahortUrl, userName)
  }

  async function connectDatahort(datahortUrl: string, userName: string) {
    configure(datahortUrl, userName)
    await healthQuery.refetch({ throwOnError: true })
  }

  async function createAppOnDatahort(
    datahortUrl: string,
    userName: string,
  ): Promise<DatahortConnection> {
    configure(datahortUrl, userName)
    const { data: apps } = await appsQuery.refetch({ throwOnError: true })
    const existingApp = apps?.find((app) => app.slug === APP_SLUG)

    if (existingApp) return { appId: existingApp.id, appCreated: false }

    const app = await createAppMutation.mutateAsync({
      data: { slug: APP_SLUG, name: APP_NAME },
    })
    return { appId: app.id, appCreated: true }
  }

  async function ensureBoardsCollection(datahortUrl: string, userName: string, appId: string) {
    configure(datahortUrl, userName)
    const collections = await listCollections(appId, { type: 'board' })
    if (collections.some((collection) => collection.slug === BOARDS_COLLECTION_SLUG)) return
    await createCollection(appId, {
      slug: BOARDS_COLLECTION_SLUG,
      type: 'board',
      attributes: { title: 'Notebook boards' },
    })
  }

  return { connectDatahort, createAppOnDatahort, ensureBoardsCollection }
}
