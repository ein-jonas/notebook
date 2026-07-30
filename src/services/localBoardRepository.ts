import type { Board, BoardRepository } from '@/types/board'

const STORAGE_KEY = 'pinboard.boards.v1'

const sampleBoards = (): Board[] => {
  const now = new Date().toISOString()
  return [
    {
      id: crypto.randomUUID(),
      name: 'Produktideen',
      createdAt: now,
      updatedAt: now,
      notes: [
        {
          id: crypto.randomUUID(),
          title: 'Willkommen auf deinem Board',
          details: '<p>Klicke auf dieses Post-it, um Details zu ergänzen.</p>',
          color: '#ffd978',
          priority: 'medium',
          status: 'open',
          dueDate: '',
          parentId: null,
          order: 0,
          position: { x: 180, y: 140 },
          createdAt: now,
          updatedAt: now,
        },
        {
          id: crypto.randomUUID(),
          title: 'Post-its frei verschieben',
          details: '<p>Ziehe Karten an die passende Stelle.</p>',
          color: '#b8e0d2',
          priority: 'medium',
          status: 'open',
          dueDate: '',
          parentId: null,
          order: 1,
          position: { x: 470, y: 290 },
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
  ]
}

export const localBoardRepository: BoardRepository = {
  load() {
    const value = localStorage.getItem(STORAGE_KEY)
    if (!value) return sampleBoards()

    try {
      const boards = JSON.parse(value) as Board[]
      return boards.map((board) => ({
        ...board,
        notes: board.notes.map((note, index) => ({
          ...note,
          priority: note.priority || 'medium',
          status: note.status || 'open',
          parentId: typeof note.parentId === 'string' ? note.parentId : null,
          order: Number.isFinite(note.order) ? note.order : index,
        })),
      }))
    } catch {
      return sampleBoards()
    }
  },
  save(boards) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(boards))
  },
}
