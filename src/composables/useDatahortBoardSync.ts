import { onScopeDispose, watch } from 'vue'

import { DatahortBoardSync } from '@/services/datahortBoardSync'
import { useBoardsStore } from '@/stores/boards'
import { useDatahortStore } from '@/stores/datahort'

export function useDatahortBoardSync() {
  const boardsStore = useBoardsStore()
  const datahortStore = useDatahortStore()
  let connectionVersion = 0

  const sync = new DatahortBoardSync({
    onSyncing: () => datahortStore.setSyncStatus('syncing'),
    onSynced: () => datahortStore.setSyncStatus('synced'),
    onError: (error) =>
      datahortStore.setSyncStatus(
        'error',
        error instanceof Error ? error.message : 'Die Boards konnten nicht synchronisiert werden.',
      ),
  })

  watch(
    () => [datahortStore.connected, datahortStore.appId] as const,
    async ([connected, appId]) => {
      const version = ++connectionVersion
      if (!connected || !appId) {
        sync.stop()
        datahortStore.setSyncStatus('idle')
        return
      }

      try {
        const mergedBoards = await sync.start(appId, boardsStore.boards)
        if (version !== connectionVersion) return
        boardsStore.$patch({ boards: mergedBoards })
      } catch {
        // The sync service already exposes the error through the Datahort store.
      }
    },
    { immediate: true },
  )

  watch(
    () => boardsStore.boards,
    (boards) => {
      if (datahortStore.connected && datahortStore.appId) sync.schedule(boards)
    },
    { deep: true },
  )

  onScopeDispose(() => sync.stop())
}
