import { GRID_SIZE } from '@/constants/boardLayout'
import type { PostIt } from '@/types/board'

export interface HierarchyPatch {
  id: string
  parentId: string | null
  order: number
}

export interface HierarchyRow {
  note: PostIt
  depth: number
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

export function buildHierarchyRows(notes: PostIt[]) {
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

  const rows: HierarchyRow[] = []
  const visited = new Set<string>()
  const append = (note: PostIt, depth: number) => {
    if (visited.has(note.id)) return
    visited.add(note.id)
    rows.push({ note, depth })
    childrenByParent.get(note.id)?.forEach((child) => append(child, depth + 1))
  }
  childrenByParent.get(null)?.forEach((root) => append(root, 0))
  notes.filter((note) => !visited.has(note.id)).forEach((note) => append(note, 0))
  return rows
}

export function moveHierarchyNode(
  notes: PostIt[],
  draggedId: string,
  targetId: string,
  placement: 'before' | 'after' | 'child',
) {
  const notesById = new Map(notes.map((note) => [note.id, note]))
  const dragged = notesById.get(draggedId)
  const target = notesById.get(targetId)
  if (!dragged || !target || dragged.id === target.id) return []

  let ancestorId = target.parentId
  while (ancestorId) {
    if (ancestorId === dragged.id) return []
    ancestorId = notesById.get(ancestorId)?.parentId ?? null
  }

  const oldParentId = dragged.parentId
  const newParentId = placement === 'child' ? target.id : target.parentId
  const siblingIds = (parentId: string | null) =>
    notes
      .filter((note) => note.parentId === parentId && note.id !== dragged.id)
      .sort((first, second) => first.order - second.order)
      .map((note) => note.id)
  const newSiblings = siblingIds(newParentId)
  const targetIndex = newSiblings.indexOf(target.id)
  const insertAt =
    placement === 'child'
      ? newSiblings.length
      : Math.max(0, targetIndex + (placement === 'after' ? 1 : 0))
  newSiblings.splice(insertAt, 0, dragged.id)

  const patches = new Map<string, HierarchyPatch>()
  newSiblings.forEach((id, order) => patches.set(id, { id, parentId: newParentId, order }))
  if (oldParentId !== newParentId) {
    siblingIds(oldParentId).forEach((id, order) =>
      patches.set(id, { id, parentId: oldParentId, order }),
    )
  }
  return [...patches.values()]
}
