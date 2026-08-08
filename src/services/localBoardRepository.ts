import type { Board, BoardRepository } from '@/types/board'

const STORAGE_KEY = 'pinboard.boards.v1'

const sampleBoards = (): Board[] => {
  const now = new Date().toISOString()
  const inboxId = crypto.randomUUID()
  return [
    {
      id: crypto.randomUUID(),
      name: 'Produktideen',
      createdAt: now,
      updatedAt: now,
      images: [],
      history: [],
      containers: [
        {
          id: inboxId,
          type: 'inbox',
          title: 'Inbox',
          position: null,
          createdAt: now,
          updatedAt: now,
        },
      ],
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
          containerId: null,
          containerOrder: 0,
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
          containerId: null,
          containerOrder: 0,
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
      const migratedBoards = boards.map((board) => {
        const legacyImageNotes = board.notes.filter(
          (note) =>
            typeof (note as typeof note & { imageDataUrl?: unknown }).imageDataUrl === 'string',
        )
        return {
          ...board,
          history: Array.isArray(board.history) ? board.history.slice(-200) : [],
          images: [
            ...(Array.isArray(board.images)
              ? board.images.map((image) => ({
                  ...image,
                  rotation: Number.isFinite(image.rotation) ? image.rotation : 0,
                }))
              : []),
            ...legacyImageNotes.map((note) => ({
              id: note.id,
              imageDataUrl: (note as typeof note & { imageDataUrl: string }).imageDataUrl,
              position: note.position,
              width: 420,
              height: 236,
              rotation: 0,
              createdAt: note.createdAt,
              updatedAt: note.updatedAt,
            })),
          ],
          containers:
            Array.isArray(board.containers) &&
            board.containers.some((container) => container.type === 'inbox')
              ? board.containers
              : [
                  ...(Array.isArray(board.containers) ? board.containers : []),
                  {
                    id: crypto.randomUUID(),
                    type: 'inbox' as const,
                    title: 'Inbox',
                    position: null,
                    createdAt: board.createdAt,
                    updatedAt: board.updatedAt,
                  },
                ],
          notes: board.notes
            .filter((note) => !legacyImageNotes.includes(note))
            .map((note, index) => ({
              ...note,
              priority: note.priority || 'medium',
              status: note.status || 'open',
              parentId: typeof note.parentId === 'string' ? note.parentId : null,
              order: Number.isFinite(note.order) ? note.order : index,
              containerId: typeof note.containerId === 'string' ? note.containerId : null,
              containerOrder: Number.isFinite(note.containerOrder) ? note.containerOrder : 0,
            })),
        }
      })
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migratedBoards))
      return migratedBoards
    } catch {
      return sampleBoards()
    }
  },
  save(boards) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(boards))
  },
}
