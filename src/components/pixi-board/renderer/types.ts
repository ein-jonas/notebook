import type { BoardImage, PostIt } from '@/types/board'

export interface Point {
  x: number
  y: number
}

export interface NoteMove {
  id: string
  position: Point
}

export interface StackRenderData {
  id: string
  title: string
  position: Point
  count: number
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
  stackCreate(noteIds: string[], position: Point): void
  stackAdd(noteId: string, stackId: string): void
  stackMove(stackId: string, position: Point): void
  stackOpen(stackId: string): void
  imageSelect(imageId: string | null): void
  imageTransform(
    imageId: string,
    transform: { position: Point; width: number; height: number; rotation: number },
  ): void
  noteAdd(position: Point): void
  titleChange(noteId: string, title: string): void
  editChange(noteId: string | null): void
}

export interface RendererState {
  notes: PostIt[]
  images: BoardImage[]
  selectedImageId: string | null
  stacks: StackRenderData[]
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
