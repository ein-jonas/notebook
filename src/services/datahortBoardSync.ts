import type { RecordRead } from '../../generated/api/models'
import {
  createRecord,
  deleteRecord,
  listRecords,
  updateRecord,
} from '../../generated/api/records/records'
import { BOARDS_COLLECTION_SLUG } from '@/services/datahortService'
import type { Board } from '@/types/board'

const BOARD_RECORD_TYPE = 'board'
const SYNC_DELAY_MS = 900
const SYNC_MANIFEST_PREFIX = 'pinboard.datahort.sync.v1'

interface RemoteBoardReference {
  recordId: string
  updatedAt: string
}

interface BoardSyncCallbacks {
  onSyncing(): void
  onSynced(): void
  onError(error: unknown): void
}

export class DatahortBoardSync {
  private appId = ''
  private readonly remoteBoards = new Map<string, RemoteBoardReference>()
  private knownBoardIds = new Set<string>()
  private pendingBoards: Board[] | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private running = false

  constructor(private readonly callbacks: BoardSyncCallbacks) {}

  async start(appId: string, localBoards: Board[]) {
    this.stop()
    this.appId = appId
    this.remoteBoards.clear()
    this.knownBoardIds = loadKnownBoardIds(appId)
    this.callbacks.onSyncing()

    try {
      const records = await this.loadAllBoardRecords()
      const mergedBoards = this.mergeBoards(localBoards, records)
      await this.synchronize(mergedBoards)
      this.callbacks.onSynced()
      return mergedBoards
    } catch (error) {
      this.callbacks.onError(error)
      throw error
    }
  }

  schedule(boards: Board[]) {
    if (!this.appId) return
    this.pendingBoards = cloneBoards(boards)
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.drain(), SYNC_DELAY_MS)
  }

  stop() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = undefined
    this.pendingBoards = null
    this.appId = ''
    this.knownBoardIds.clear()
  }

  private async drain() {
    if (this.running || !this.pendingBoards || !this.appId) return
    this.running = true
    this.callbacks.onSyncing()
    try {
      while (this.pendingBoards) {
        const boards = this.pendingBoards
        this.pendingBoards = null
        await this.synchronize(boards)
      }
      this.callbacks.onSynced()
    } catch (error) {
      this.callbacks.onError(error)
    } finally {
      this.running = false
      if (this.pendingBoards && this.appId) void this.drain()
    }
  }

  private async loadAllBoardRecords() {
    const records: RecordRead[] = []
    let cursor: string | null | undefined
    do {
      const page = await listRecords(this.appId, BOARDS_COLLECTION_SLUG, {
        type: BOARD_RECORD_TYPE,
        cursor,
        limit: 100,
      })
      records.push(...page.items)
      cursor = page.next_cursor
    } while (cursor)
    return records
  }

  private mergeBoards(localBoards: Board[], records: RecordRead[]) {
    const merged = new Map(localBoards.map((board) => [board.id, cloneBoard(board)]))
    const localIds = new Set(localBoards.map((board) => board.id))
    const remoteIds = new Set<string>()

    records.forEach((record) => {
      if (!record.slug) return
      const remoteBoard = readBoard(record)
      if (!remoteBoard) return
      remoteIds.add(remoteBoard.id)
      this.remoteBoards.set(remoteBoard.id, {
        recordId: record.id,
        updatedAt: remoteBoard.updatedAt,
      })
      if (this.knownBoardIds.has(remoteBoard.id) && !localIds.has(remoteBoard.id)) return
      const localBoard = merged.get(remoteBoard.id)
      if (!localBoard || isNewer(remoteBoard.updatedAt, localBoard.updatedAt)) {
        merged.set(remoteBoard.id, remoteBoard)
      }
    })

    localBoards.forEach((board) => {
      if (this.knownBoardIds.has(board.id) && !remoteIds.has(board.id)) merged.delete(board.id)
    })

    return [...merged.values()].sort((first, second) =>
      second.updatedAt.localeCompare(first.updatedAt),
    )
  }

  private async synchronize(boards: Board[]) {
    const currentIds = new Set(boards.map((board) => board.id))

    for (const board of boards) {
      const remote = this.remoteBoards.get(board.id)
      if (!remote) {
        const record = await createRecord(this.appId, BOARDS_COLLECTION_SLUG, {
          type: BOARD_RECORD_TYPE,
          slug: board.id,
          attributes: cloneBoard(board),
        })
        this.remoteBoards.set(board.id, { recordId: record.id, updatedAt: board.updatedAt })
      } else if (remote.updatedAt !== board.updatedAt) {
        await updateRecord(remote.recordId, {
          type: BOARD_RECORD_TYPE,
          attributes: cloneBoard(board),
        })
        remote.updatedAt = board.updatedAt
      }
    }

    for (const [boardId, remote] of this.remoteBoards) {
      if (currentIds.has(boardId)) continue
      await deleteRecord(remote.recordId)
      this.remoteBoards.delete(boardId)
    }

    this.knownBoardIds = currentIds
    saveKnownBoardIds(this.appId, currentIds)
  }
}

function readBoard(record: RecordRead): Board | null {
  const attributes = record.attributes as Partial<Board>
  if (
    typeof attributes.id !== 'string' ||
    attributes.id !== record.slug ||
    typeof attributes.name !== 'string' ||
    typeof attributes.createdAt !== 'string' ||
    typeof attributes.updatedAt !== 'string' ||
    !Array.isArray(attributes.notes) ||
    !Array.isArray(attributes.images) ||
    !Array.isArray(attributes.containers)
  ) {
    return null
  }
  return cloneBoard({
    ...attributes,
    history: Array.isArray(attributes.history) ? attributes.history : [],
  } as Board)
}

function isNewer(first: string, second: string) {
  return new Date(first).getTime() > new Date(second).getTime()
}

function cloneBoard(board: Board): Board {
  return JSON.parse(JSON.stringify(board)) as Board
}

function cloneBoards(boards: Board[]) {
  return boards.map(cloneBoard)
}

function loadKnownBoardIds(appId: string) {
  try {
    const value = JSON.parse(localStorage.getItem(manifestKey(appId)) ?? '[]') as unknown
    return new Set(
      Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [],
    )
  } catch {
    return new Set<string>()
  }
}

function saveKnownBoardIds(appId: string, boardIds: Set<string>) {
  localStorage.setItem(manifestKey(appId), JSON.stringify([...boardIds]))
}

function manifestKey(appId: string) {
  return `${SYNC_MANIFEST_PREFIX}.${appId}`
}
