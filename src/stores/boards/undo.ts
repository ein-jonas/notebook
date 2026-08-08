import { ref } from 'vue'

import type { Board, BoardImage, CardContainer, PostIt } from '@/types/board'

import { cloneContainer, cloneImage, cloneNote } from './entityClones'

const UNDO_LIMIT = 50

interface IndexedValue<T> {
  index: number
  value: T
}

interface EntityChange<T> {
  id: string
  before?: IndexedValue<T>
  after?: IndexedValue<T>
}

interface BoardUndoSnapshot {
  name: string
  notes: PostIt[]
  images: BoardImage[]
  containers: CardContainer[]
}

interface BoardUndoCommand {
  boardId: string
  beforeName: string
  afterName: string
  notes: EntityChange<PostIt>[]
  images: EntityChange<BoardImage>[]
  containers: EntityChange<CardContainer>[]
}

interface BoardUndoManagerOptions {
  getBoard(boardId: string): Board | undefined
  afterApply(): void
}

function captureSnapshot(board: Board): BoardUndoSnapshot {
  return {
    name: board.name,
    notes: board.notes.map(cloneNote),
    images: board.images.map(cloneImage),
    containers: board.containers.map(cloneContainer),
  }
}

function entityChanges<T extends { id: string }>(before: T[], after: T[]): EntityChange<T>[] {
  const beforeValues = new Map(before.map((value, index) => [value.id, { index, value }]))
  const afterValues = new Map(after.map((value, index) => [value.id, { index, value }]))
  return [...new Set([...beforeValues.keys(), ...afterValues.keys()])].flatMap((id) => {
    const previous = beforeValues.get(id)
    const next = afterValues.get(id)
    if (previous && next && JSON.stringify(previous.value) === JSON.stringify(next.value)) return []
    return [{ id, before: previous, after: next }]
  })
}

function createCommand(
  boardId: string,
  before: BoardUndoSnapshot,
  after: BoardUndoSnapshot,
): BoardUndoCommand | null {
  const command: BoardUndoCommand = {
    boardId,
    beforeName: before.name,
    afterName: after.name,
    notes: entityChanges(before.notes, after.notes),
    images: entityChanges(before.images, after.images),
    containers: entityChanges(before.containers, after.containers),
  }
  return command.beforeName !== command.afterName ||
    command.notes.length > 0 ||
    command.images.length > 0 ||
    command.containers.length > 0
    ? command
    : null
}

function applyEntityChanges<T extends { id: string }>(
  current: T[],
  changes: EntityChange<T>[],
  direction: 'before' | 'after',
  clone: (value: T) => T,
) {
  const changedIds = new Set(changes.map((change) => change.id))
  const result = current.filter((value) => !changedIds.has(value.id))
  changes
    .flatMap((change) => {
      const indexed = change[direction]
      return indexed ? [indexed] : []
    })
    .sort((first, second) => first.index - second.index)
    .forEach(({ index, value }) => result.splice(Math.min(index, result.length), 0, clone(value)))
  return result
}

function lastCommandIndex(commands: BoardUndoCommand[], boardId: string) {
  for (let index = commands.length - 1; index >= 0; index -= 1) {
    if (commands[index].boardId === boardId) return index
  }
  return -1
}

export function createBoardUndoManager({ getBoard, afterApply }: BoardUndoManagerOptions) {
  const undoStack = ref<BoardUndoCommand[]>([])
  const redoStack = ref<BoardUndoCommand[]>([])
  let mutationDepth = 0
  let mutationBefore: BoardUndoSnapshot | null = null
  let activeGroup: { boardId: string; before: BoardUndoSnapshot } | null = null
  let applying = false

  function push(command: BoardUndoCommand | null) {
    if (!command) return
    undoStack.value.push(command)
    if (undoStack.value.length > UNDO_LIMIT) undoStack.value.shift()
    redoStack.value = redoStack.value.filter((item) => item.boardId !== command.boardId)
  }

  function perform(boardId: string, mutation: () => void) {
    const board = getBoard(boardId)
    if (!board || applying || activeGroup?.boardId === boardId) {
      mutation()
      return
    }
    const outerMutation = mutationDepth === 0
    if (outerMutation) mutationBefore = captureSnapshot(board)
    mutationDepth += 1
    try {
      mutation()
    } finally {
      mutationDepth -= 1
      if (outerMutation) {
        const before = mutationBefore
        mutationBefore = null
        if (before) push(createCommand(boardId, before, captureSnapshot(board)))
      }
    }
  }

  function beginGroup(boardId: string) {
    const board = getBoard(boardId)
    if (!board || activeGroup?.boardId === boardId) return
    if (activeGroup) endGroup(activeGroup.boardId)
    activeGroup = { boardId, before: captureSnapshot(board) }
  }

  function endGroup(boardId: string) {
    const board = getBoard(boardId)
    if (!board || activeGroup?.boardId !== boardId) return
    push(createCommand(boardId, activeGroup.before, captureSnapshot(board)))
    activeGroup = null
  }

  function apply(command: BoardUndoCommand, direction: 'before' | 'after') {
    const board = getBoard(command.boardId)
    if (!board) return
    applying = true
    try {
      board.name = direction === 'before' ? command.beforeName : command.afterName
      board.notes = applyEntityChanges(board.notes, command.notes, direction, cloneNote)
      board.images = applyEntityChanges(board.images, command.images, direction, cloneImage)
      board.containers = applyEntityChanges(
        board.containers,
        command.containers,
        direction,
        cloneContainer,
      )
      board.updatedAt = new Date().toISOString()
      afterApply()
    } finally {
      applying = false
    }
  }

  function undo(boardId: string) {
    endGroup(boardId)
    const index = lastCommandIndex(undoStack.value, boardId)
    if (index < 0) return false
    const [command] = undoStack.value.splice(index, 1)
    apply(command, 'before')
    redoStack.value.push(command)
    return true
  }

  function redo(boardId: string) {
    endGroup(boardId)
    const index = lastCommandIndex(redoStack.value, boardId)
    if (index < 0) return false
    const [command] = redoStack.value.splice(index, 1)
    apply(command, 'after')
    undoStack.value.push(command)
    return true
  }

  return { perform, beginGroup, endGroup, undo, redo }
}
