import type { Board } from '@/types/board'

export function exportBoard(board: Board) {
  const blob = new Blob([JSON.stringify(board, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${board.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'board'}.json`
  link.click()
  URL.revokeObjectURL(url)
}
