import type { PostIt } from '@/types/board'

export interface Point {
  x: number
  y: number
}

export interface NoteMove {
  id: string
  position: Point
  parentId?: string | null
  order?: number
}

export interface Viewport {
  x: number
  y: number
  scale: number
}

export interface RendererEvents {
  selectionChange(noteIds: string[]): void
  notesMove(positions: NoteMove[]): void
  notesDuplicate(copies: Array<{ sourceId: string; position: Point }>): void
  noteAdd(position: Point): void
  titleChange(noteId: string, title: string): void
  editChange(noteId: string | null): void
}

export interface RendererState {
  notes: PostIt[]
  selectedIds: string[]
  editingId: string | null
  selectTitleOnEdit: boolean
  gridVisible: boolean
}

export interface SnapLine {
  axis: 'x' | 'y'
  value: number
  from: number
  to: number
}

export interface SnapResult {
  delta: Point
  lines: SnapLine[]
}
