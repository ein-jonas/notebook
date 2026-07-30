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

  const ordered = [...notes].sort(byPosition)
  const root = ordered[0]
  const minX = Math.min(...notes.map((note) => note.position.x))
  const depthById = new Map(
    ordered.map((note) => [
      note.id,
      note.id === root.id ? -1 : Math.max(0, Math.round((note.position.x - minX) / GRID_SIZE)),
    ]),
  )
  const orderByParent = new Map<string, number>()

  return ordered.map((note, index) => {
    if (index === 0) return { id: note.id, parentId: null, order: 0 }

    const depth = depthById.get(note.id) ?? 0
    const candidates = ordered
      .slice(0, index)
      .filter((candidate) => (depthById.get(candidate.id) ?? -1) === depth - 1)
    const parent = candidates.at(-1) ?? root
    const order = orderByParent.get(parent.id) ?? 0
    orderByParent.set(parent.id, order + 1)
    return { id: note.id, parentId: parent.id, order }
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
