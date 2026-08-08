export const NOTE_COLORS = ['#ffd978', '#ffadad', '#b8e0d2', '#bde0fe', '#d8c4f1'] as const

export type NoteColor = (typeof NOTE_COLORS)[number]
export type NotePriority = 'low' | 'medium' | 'high'
export type NoteStatus = 'open' | 'in-progress' | 'done'
export type CardContainerType = 'inbox' | 'stack'
export type BoardHistoryEntityType = 'board' | 'container' | 'image' | 'note'
export type BoardHistoryAction =
  'created' | 'deleted' | 'status_changed' | 'date_changed' | 'priority_changed'

export interface BoardHistoryEntry {
  occurredAt: string
  entityType: BoardHistoryEntityType
  entityId: string
  action: BoardHistoryAction
  payload?: string
}

export interface CardContainer {
  id: string
  type: CardContainerType
  title: string
  position: { x: number; y: number } | null
  createdAt: string
  updatedAt: string
}

export interface PostIt {
  id: string
  title: string
  details: string
  color: NoteColor
  priority: NotePriority
  status: NoteStatus
  dueDate: string
  parentId: string | null
  order: number
  containerId: string | null
  containerOrder: number
  position: { x: number; y: number }
  createdAt: string
  updatedAt: string
}

export interface BoardImage {
  id: string
  imageDataUrl: string
  position: { x: number; y: number }
  width: number
  height: number
  rotation: number
  createdAt: string
  updatedAt: string
}

export interface Board {
  id: string
  name: string
  notes: PostIt[]
  images: BoardImage[]
  containers: CardContainer[]
  history: BoardHistoryEntry[]
  createdAt: string
  updatedAt: string
}

export interface BoardRepository {
  load(): Board[]
  save(boards: Board[]): void
}
