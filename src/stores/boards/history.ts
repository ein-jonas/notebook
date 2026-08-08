import type { Board, BoardHistoryAction, BoardHistoryEntityType } from '@/types/board'

const HISTORY_LIMIT = 200

export function addHistoryEntry(
  board: Board,
  entityType: BoardHistoryEntityType,
  entityId: string,
  action: BoardHistoryAction,
  payload?: string,
  occurredAt = new Date().toISOString(),
) {
  board.history.push({
    occurredAt,
    entityType,
    entityId,
    action,
    ...(payload !== undefined && { payload }),
  })
  if (board.history.length > HISTORY_LIMIT) {
    board.history.splice(0, board.history.length - HISTORY_LIMIT)
  }
}
