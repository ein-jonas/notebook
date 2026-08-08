import type { NoteColor, PostIt } from '@/types/board'

import { cloneNote } from './entityClones'

interface CreateNoteOptions {
  title: string
  color: NoteColor
  order: number
  position: PostIt['position']
  now: string
  containerId?: string | null
  containerOrder?: number
}

export function createNote({
  title,
  color,
  order,
  position,
  now,
  containerId = null,
  containerOrder = 0,
}: CreateNoteOptions): PostIt {
  return {
    id: crypto.randomUUID(),
    title,
    details: '',
    color,
    priority: 'medium',
    status: 'open',
    dueDate: '',
    parentId: null,
    order,
    containerId,
    containerOrder,
    position,
    createdAt: now,
    updatedAt: now,
  }
}

export function duplicateNotes(
  sourceNotes: PostIt[],
  copies: Array<{ sourceId: string; position: PostIt['position'] }>,
  now: string,
) {
  const sources = new Map(sourceNotes.map((note) => [note.id, note]))
  const duplicateIds = new Map(copies.map(({ sourceId }) => [sourceId, crypto.randomUUID()]))
  return copies.flatMap(({ sourceId, position }) => {
    const source = sources.get(sourceId)
    if (!source) return []
    return [
      {
        ...cloneNote(source),
        id: duplicateIds.get(sourceId)!,
        parentId:
          source.parentId && duplicateIds.has(source.parentId)
            ? duplicateIds.get(source.parentId)!
            : source.parentId,
        position,
        createdAt: now,
        updatedAt: now,
      },
    ]
  })
}

export function pasteNotes(
  clipboard: PostIt[],
  targetPosition: PostIt['position'] | undefined,
  now: string,
) {
  const minX = Math.min(...clipboard.map((note) => note.position.x))
  const maxX = Math.max(...clipboard.map((note) => note.position.x + 210))
  const minY = Math.min(...clipboard.map((note) => note.position.y))
  const maxY = Math.max(...clipboard.map((note) => note.position.y + 210))
  const offset = targetPosition
    ? {
        x: targetPosition.x - (minX + maxX) / 2,
        y: targetPosition.y - (minY + maxY) / 2,
      }
    : { x: 32, y: 32 }
  const pastedIds = new Map(clipboard.map((note) => [note.id, crypto.randomUUID()]))
  return clipboard.map((note) => ({
    ...cloneNote(note),
    id: pastedIds.get(note.id)!,
    parentId:
      note.parentId && pastedIds.has(note.parentId) ? pastedIds.get(note.parentId)! : note.parentId,
    position: { x: note.position.x + offset.x, y: note.position.y + offset.y },
    createdAt: now,
    updatedAt: now,
  }))
}
