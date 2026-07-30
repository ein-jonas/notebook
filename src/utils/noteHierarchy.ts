import { GRID_SIZE } from '@/constants/boardLayout'
import type { PostIt } from '@/types/board'

export interface HierarchyPatch {
  id: string
  parentId: string | null
  order: number
}

export function inferHierarchyFromPositions(notes: PostIt[]): HierarchyPatch[] {
  if (notes.length === 0) return []

  const minY = Math.min(...notes.map((note) => note.position.y))
  const depthById = new Map(
    notes.map((note) => [note.id, Math.max(0, Math.round((note.position.y - minY) / GRID_SIZE))]),
  )
  const ordered = [...notes].sort(
    (first, second) =>
      (depthById.get(first.id) ?? 0) - (depthById.get(second.id) ?? 0) ||
      first.position.x - second.position.x,
  )
  const orderByParent = new Map<string, number>()

  return ordered.map((note) => {
    const depth = depthById.get(note.id) ?? 0
    if (depth === 0) {
      const order = orderByParent.get('root') ?? 0
      orderByParent.set('root', order + 1)
      return { id: note.id, parentId: null, order }
    }

    const parent = ordered
      .filter((candidate) => (depthById.get(candidate.id) ?? 0) === depth - 1)
      .sort(
        (first, second) =>
          Math.abs(first.position.x - note.position.x) -
          Math.abs(second.position.x - note.position.x),
      )[0]
    const parentId = parent?.id ?? null
    const orderKey = parentId ?? 'root'
    const order = orderByParent.get(orderKey) ?? 0
    orderByParent.set(orderKey, order + 1)
    return { id: note.id, parentId, order }
  })
}
