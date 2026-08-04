import { createContainerAt, overwriteFile, setPublicResourceAccess } from '@inrupt/solid-client'
import { PodStorage } from '@privatedatapod/vault-sdk'

import type { Board } from '@/types/board'

const APP_NAMESPACE = 'pinboard-drawboard'

function serialiseBoard(board: Board) {
  return JSON.stringify(
    {
      schemaVersion: 1,
      sharedAt: new Date().toISOString(),
      board,
    },
    null,
    2,
  )
}

async function ensureContainer(url: string, authFetch: typeof fetch) {
  try {
    await createContainerAt(url, { fetch: authFetch })
  } catch (error) {
    const statusCode = (error as { statusCode?: number }).statusCode
    if (statusCode !== 409 && statusCode !== 412) throw error
  }
}

export async function backupBoard(
  board: Board,
  podUrl: string,
  authFetch: typeof fetch,
  passphrase: string,
) {
  const storage = await PodStorage.open({
    podUrl,
    fetch: authFetch,
    appNamespace: APP_NAMESPACE,
    delegation: true,
    rdfIndex: true,
    onNeedPassphrase: async () => passphrase,
  })
  const name = `board-${board.id}.json`
  await storage.put(name, new TextEncoder().encode(serialiseBoard(board)), 'application/json')
  const encrypted = storage.isEncrypted
  storage.lock()
  return { encrypted, name }
}

export async function shareBoardPublicly(board: Board, podUrl: string, authFetch: typeof fetch) {
  const root = new URL('pinboard-drawboard/', podUrl).href
  const shared = new URL('shared/', root).href
  await ensureContainer(root, authFetch)
  await ensureContainer(shared, authFetch)

  const resourceUrl = new URL(`${encodeURIComponent(board.id)}.json`, shared).href
  const file = new File([serialiseBoard(board)], `${board.id}.json`, {
    type: 'application/json',
  })
  const resource = await overwriteFile(resourceUrl, file, {
    contentType: 'application/json',
    fetch: authFetch,
  })
  await setPublicResourceAccess(
    resource.internal_resourceInfo.sourceIri,
    {
      read: true,
      append: false,
      write: false,
      controlRead: false,
      controlWrite: false,
    },
    { fetch: authFetch },
  )
  return resource.internal_resourceInfo.sourceIri
}
