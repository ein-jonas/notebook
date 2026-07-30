export const NOTE_COLORS = ['#ffd978', '#ffadad', '#b8e0d2', '#bde0fe', '#d8c4f1'] as const

export type NoteColor = (typeof NOTE_COLORS)[number]
export type NotePriority = 'low' | 'medium' | 'high'
export type NoteStatus = 'open' | 'in-progress' | 'done'
export type CardContainerType = 'inbox' | 'stack'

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
  imageDataUrl?: string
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

export interface Board {
  id: string
  name: string
  notes: PostIt[]
  containers: CardContainer[]
  createdAt: string
  updatedAt: string
}

export interface BoardRepository {
  load(): Board[]
  save(boards: Board[]): void
}
