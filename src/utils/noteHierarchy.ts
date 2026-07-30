import { GRID_SIZE } from '@/constants/boardLayout'
import type { PostIt } from '@/types/board'

export interface HierarchyPatch {
  id: string
  parentId: string | null
  order: number
}

function byPosition(first: PostIt, second: PostIt) {
  return first.position.y - second.position.y || first.position.x - second.position.x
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

export function formatHierarchyTree(notes: PostIt[]) {
  const notesById = new Map(notes.map((note) => [note.id, note]))
  const childrenByParent = new Map<string | null, PostIt[]>()

  notes.forEach((note) => {
    const parentId = note.parentId && notesById.has(note.parentId) ? note.parentId : null
    const children = childrenByParent.get(parentId) ?? []
    children.push(note)
    childrenByParent.set(parentId, children)
  })
  childrenByParent.forEach((children) =>
    children.sort((first, second) => first.order - second.order || byPosition(first, second)),
  )

  const lines: string[] = []
  const visited = new Set<string>()
  const append = (note: PostIt, depth: number) => {
    if (visited.has(note.id)) return
    visited.add(note.id)
    lines.push(`${'  '.repeat(depth)}${note.title || 'Ohne Titel'}`)
    childrenByParent.get(note.id)?.forEach((child) => append(child, depth + 1))
  }
  childrenByParent.get(null)?.forEach((root) => append(root, 0))
  notes.filter((note) => !visited.has(note.id)).forEach((note) => append(note, 0))
  return lines.join('\n')
}
