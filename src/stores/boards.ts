import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

import { localBoardRepository } from '@/services/localBoardRepository'
import {
  NOTE_COLORS,
  type Board,
  type BoardHistoryAction,
  type BoardHistoryEntityType,
  type BoardImage,
  type CardContainer,
  type NoteColor,
  type PostIt,
} from '@/types/board'

function cloneNote(note: PostIt): PostIt {
  return {
    id: note.id,
    title: note.title,
    details: note.details,
    color: note.color,
    priority: note.priority,
    status: note.status,
    dueDate: note.dueDate,
    parentId: note.parentId,
    order: note.order,
    containerId: note.containerId,
    containerOrder: note.containerOrder,
    position: { x: note.position.x, y: note.position.y },
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  }
}

const HISTORY_LIMIT = 200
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

function cloneImage(image: BoardImage): BoardImage {
  return { ...image, position: { ...image.position } }
}

function cloneContainer(container: CardContainer): CardContainer {
  return {
    ...container,
    position: container.position ? { ...container.position } : null,
  }
}

function captureUndoSnapshot(board: Board): BoardUndoSnapshot {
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

function createUndoCommand(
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

export const useBoardsStore = defineStore('boards', () => {
  const boards = ref<Board[]>(localBoardRepository.load())
  const selectedNoteIds = ref<string[]>([])
  const selectedImageId = ref<string | null>(null)
  const editingNoteId = ref<string | null>(null)
  const selectTitleOnEdit = ref(false)
  const lastSelectedColor = ref<NoteColor>(NOTE_COLORS[0])
  const clipboard = ref<PostIt[]>([])
  const undoStack = ref<BoardUndoCommand[]>([])
  const redoStack = ref<BoardUndoCommand[]>([])
  let mutationDepth = 0
  let mutationBefore: BoardUndoSnapshot | null = null
  let activeUndoGroup: { boardId: string; before: BoardUndoSnapshot } | null = null
  let applyingUndo = false

  watch(boards, (value) => localBoardRepository.save(value), { deep: true })

  const getBoard = computed(() => (id: string) => boards.value.find((board) => board.id === id))
  const getInbox = computed(
    () => (boardId: string) =>
      getBoard.value(boardId)?.containers.find((container) => container.type === 'inbox'),
  )

  function pushUndoCommand(command: BoardUndoCommand | null) {
    if (!command) return
    undoStack.value.push(command)
    if (undoStack.value.length > UNDO_LIMIT) undoStack.value.shift()
    redoStack.value = redoStack.value.filter((item) => item.boardId !== command.boardId)
  }

  function performUndoable(boardId: string, mutation: () => void) {
    const board = getBoard.value(boardId)
    if (!board || applyingUndo || activeUndoGroup?.boardId === boardId) {
      mutation()
      return
    }
    const outerMutation = mutationDepth === 0
    if (outerMutation) mutationBefore = captureUndoSnapshot(board)
    mutationDepth += 1
    try {
      mutation()
    } finally {
      mutationDepth -= 1
      if (outerMutation) {
        const before = mutationBefore
        mutationBefore = null
        if (before) pushUndoCommand(createUndoCommand(boardId, before, captureUndoSnapshot(board)))
      }
    }
  }

  function beginUndoGroup(boardId: string) {
    const board = getBoard.value(boardId)
    if (!board || activeUndoGroup?.boardId === boardId) return
    if (activeUndoGroup) endUndoGroup(activeUndoGroup.boardId)
    activeUndoGroup = { boardId, before: captureUndoSnapshot(board) }
  }

  function endUndoGroup(boardId: string) {
    const board = getBoard.value(boardId)
    if (!board || activeUndoGroup?.boardId !== boardId) return
    pushUndoCommand(createUndoCommand(boardId, activeUndoGroup.before, captureUndoSnapshot(board)))
    activeUndoGroup = null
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

  function applyUndoCommand(command: BoardUndoCommand, direction: 'before' | 'after') {
    const board = getBoard.value(command.boardId)
    if (!board) return
    applyingUndo = true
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
      selectNotes([])
      selectImage(null)
      stopTitleEditing()
    } finally {
      applyingUndo = false
    }
  }

  function undo(boardId: string) {
    endUndoGroup(boardId)
    const commandIndex = undoStack.value.findLastIndex((command) => command.boardId === boardId)
    if (commandIndex < 0) return false
    const [command] = undoStack.value.splice(commandIndex, 1)
    applyUndoCommand(command, 'before')
    redoStack.value.push(command)
    return true
  }

  function redo(boardId: string) {
    endUndoGroup(boardId)
    const commandIndex = redoStack.value.findLastIndex((command) => command.boardId === boardId)
    if (commandIndex < 0) return false
    const [command] = redoStack.value.splice(commandIndex, 1)
    applyUndoCommand(command, 'after')
    undoStack.value.push(command)
    return true
  }

  function addHistoryEntry(
    board: Board,
    entityType: BoardHistoryEntityType,
    entityId: string,
    action: BoardHistoryAction,
    payload?: string,
    occurredAt = new Date().toISOString(),
  ) {
    board.history.push({
      occurredAt,
      entityType,
      entityId,
      action,
      ...(payload !== undefined && { payload }),
    })
    if (board.history.length > HISTORY_LIMIT) {
      board.history.splice(0, board.history.length - HISTORY_LIMIT)
    }
  }

  function createBoard(name = 'Neues Board') {
    const now = new Date().toISOString()
    const board: Board = {
      id: crypto.randomUUID(),
      name,
      notes: [],
      images: [],
      history: [],
      containers: [
        {
          id: crypto.randomUUID(),
          type: 'inbox',
          title: 'Inbox',
          position: null,
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    }
    boards.value.unshift(board)
    return board
  }

  function renameBoard(boardId: string, name: string) {
    performUndoable(boardId, () => {
      const board = getBoard.value(boardId)
      if (!board || !name.trim()) return
      board.name = name.trim()
      board.updatedAt = new Date().toISOString()
    })
  }

  function deleteBoard(boardId: string) {
    boards.value = boards.value.filter((board) => board.id !== boardId)
  }

  function addNote(boardId: string, position = { x: 220, y: 180 }) {
    let createdNote: PostIt | undefined
    performUndoable(boardId, () => {
      const board = getBoard.value(boardId)
      if (!board) return
      const now = new Date().toISOString()
      const note: PostIt = {
        id: crypto.randomUUID(),
        title: 'Neue Idee',
        details: '',
        color: lastSelectedColor.value,
        priority: 'medium',
        status: 'open',
        dueDate: '',
        parentId: null,
        order: board.notes.length,
        containerId: null,
        containerOrder: 0,
        position,
        createdAt: now,
        updatedAt: now,
      }
      board.notes.push(note)
      addHistoryEntry(board, 'note', note.id, 'created', undefined, now)
      board.updatedAt = now
      selectedNoteIds.value = [note.id]
      editingNoteId.value = note.id
      selectTitleOnEdit.value = true
      createdNote = note
    })
    return createdNote
  }

  function addImage(
    boardId: string,
    imageDataUrl: string,
    position: { x: number; y: number },
    size: { width: number; height: number },
  ) {
    let createdImage: BoardImage | undefined
    performUndoable(boardId, () => {
      const board = getBoard.value(boardId)
      if (!board || !imageDataUrl) return
      const now = new Date().toISOString()
      const image: BoardImage = {
        id: crypto.randomUUID(),
        imageDataUrl,
        position,
        width: size.width,
        height: size.height,
        rotation: 0,
        createdAt: now,
        updatedAt: now,
      }
      board.images.push(image)
      addHistoryEntry(board, 'image', image.id, 'created', undefined, now)
      board.updatedAt = now
      selectedNoteIds.value = []
      selectedImageId.value = image.id
      stopTitleEditing()
      createdImage = image
    })
    return createdImage
  }

  function updateImage(
    boardId: string,
    imageId: string,
    patch: Partial<Pick<BoardImage, 'position' | 'width' | 'height' | 'rotation'>>,
  ) {
    performUndoable(boardId, () => {
      const board = getBoard.value(boardId)
      const image = board?.images.find((item) => item.id === imageId)
      if (!board || !image) return
      Object.assign(image, patch, { updatedAt: new Date().toISOString() })
      board.updatedAt = image.updatedAt
    })
  }

  function deleteImage(boardId: string, imageId: string) {
    performUndoable(boardId, () => {
      const board = getBoard.value(boardId)
      if (!board) return
      const image = board.images.find((item) => item.id === imageId)
      if (!image) return
      const now = new Date().toISOString()
      board.images = board.images.filter((image) => image.id !== imageId)
      addHistoryEntry(board, 'image', imageId, 'deleted', 'Bild', now)
      board.updatedAt = now
      if (selectedImageId.value === imageId) selectedImageId.value = null
    })
  }

  function selectImage(imageId: string | null) {
    selectedImageId.value = imageId
    if (imageId) {
      selectedNoteIds.value = []
      stopTitleEditing()
    }
  }

  function addQuickNote(boardId: string, title: string) {
    let createdNote: PostIt | undefined
    performUndoable(boardId, () => {
      const board = getBoard.value(boardId)
      const inbox = getInbox.value(boardId)
      const trimmedTitle = title.trim()
      if (!board || !inbox || !trimmedTitle) return
      const now = new Date().toISOString()
      const inboxCount = board.notes.filter((note) => note.containerId === inbox.id).length
      const note: PostIt = {
        id: crypto.randomUUID(),
        title: trimmedTitle,
        details: '',
        color: lastSelectedColor.value,
        priority: 'medium',
        status: 'open',
        dueDate: '',
        parentId: null,
        order: board.notes.length,
        containerId: inbox.id,
        containerOrder: inboxCount,
        position: { x: 0, y: 0 },
        createdAt: now,
        updatedAt: now,
      }
      board.notes.push(note)
      addHistoryEntry(board, 'note', note.id, 'created', undefined, now)
      board.updatedAt = now
      createdNote = note
    })
    return createdNote
  }

  function placeNoteOnBoard(boardId: string, noteId: string, position: { x: number; y: number }) {
    performUndoable(boardId, () => placeNoteOnBoardInternal(boardId, noteId, position))
  }

  function placeNoteOnBoardInternal(
    boardId: string,
    noteId: string,
    position: { x: number; y: number },
  ) {
    const board = getBoard.value(boardId)
    const previousContainerId = board?.notes.find((note) => note.id === noteId)?.containerId
    updateNote(boardId, noteId, { containerId: null, containerOrder: 0, position })
    dissolveSmallStack(boardId, previousContainerId)
  }

  function placeNotesOnBoard(
    boardId: string,
    moves: Array<{ id: string; position: PostIt['position'] }>,
  ) {
    performUndoable(boardId, () => {
      moves.forEach(({ id, position }) => placeNoteOnBoardInternal(boardId, id, position))
    })
  }

  function createStack(boardId: string, noteIds: string[], position: { x: number; y: number }) {
    let createdStackId: string | undefined
    performUndoable(boardId, () => {
      createdStackId = createStackInternal(boardId, noteIds, position)
    })
    return createdStackId
  }

  function createStackInternal(
    boardId: string,
    noteIds: string[],
    position: { x: number; y: number },
  ) {
    const board = getBoard.value(boardId)
    if (!board || noteIds.length < 2) return
    const now = new Date().toISOString()
    const stackId = crypto.randomUUID()
    const topNote = board.notes.find((note) => note.id === noteIds[0])
    board.containers.push({
      id: stackId,
      type: 'stack',
      title: topNote?.title.trim() || 'Stapel',
      position,
      createdAt: now,
      updatedAt: now,
    })
    noteIds.forEach((noteId, index) => {
      const note = board.notes.find((item) => item.id === noteId)
      if (note) Object.assign(note, { containerId: stackId, containerOrder: index, updatedAt: now })
    })
    board.updatedAt = now
    selectNotes([])
    return stackId
  }

  function addNoteToStack(boardId: string, noteId: string, stackId: string) {
    performUndoable(boardId, () => addNoteToStackInternal(boardId, noteId, stackId))
  }

  function addNoteToStackInternal(boardId: string, noteId: string, stackId: string) {
    const board = getBoard.value(boardId)
    const stack = board?.containers.find(
      (container) => container.id === stackId && container.type === 'stack',
    )
    const note = board?.notes.find((item) => item.id === noteId)
    if (!board || !stack || !note) return
    const previousContainerId = note.containerId
    const order = board.notes.filter((item) => item.containerId === stackId).length
    updateNote(boardId, noteId, { containerId: stackId, containerOrder: order })
    dissolveSmallStack(boardId, previousContainerId)
    selectNotes([])
  }

  function moveStack(boardId: string, stackId: string, position: { x: number; y: number }) {
    performUndoable(boardId, () => moveStackInternal(boardId, stackId, position))
  }

  function moveStackInternal(boardId: string, stackId: string, position: { x: number; y: number }) {
    const board = getBoard.value(boardId)
    const stack = board?.containers.find((container) => container.id === stackId)
    if (!board || !stack || stack.type !== 'stack') return
    stack.position = position
    stack.updatedAt = new Date().toISOString()
    board.updatedAt = stack.updatedAt
  }

  function dissolveSmallStack(boardId: string, containerId: string | null | undefined) {
    if (!containerId) return
    const board = getBoard.value(boardId)
    const container = board?.containers.find((item) => item.id === containerId)
    if (!board || container?.type !== 'stack') return
    const remainingNotes = board.notes.filter((note) => note.containerId === containerId)
    const now = new Date().toISOString()
    if (remainingNotes.length > 1) {
      const topNote = remainingNotes.sort(
        (first, second) => first.containerOrder - second.containerOrder,
      )[0]
      container.title = topNote.title.trim() || 'Stapel'
      container.updatedAt = now
      board.updatedAt = now
      return
    }
    const remainingNote = remainingNotes[0]
    if (remainingNote) {
      Object.assign(remainingNote, {
        containerId: null,
        containerOrder: 0,
        position: container.position ?? remainingNote.position,
        updatedAt: now,
      })
    }
    board.containers = board.containers.filter((item) => item.id !== containerId)
    board.updatedAt = now
  }

  function updateNote(boardId: string, noteId: string, patch: Partial<PostIt>) {
    performUndoable(boardId, () => {
      const board = getBoard.value(boardId)
      const note = board?.notes.find((item) => item.id === noteId)
      if (!board || !note) return
      const changed = Object.entries(patch).some(([key, value]) => {
        const current = note[key as keyof PostIt]
        return JSON.stringify(current) !== JSON.stringify(value)
      })
      if (!changed) return
      const now = new Date().toISOString()
      if (patch.status !== undefined && patch.status !== note.status) {
        addHistoryEntry(board, 'note', note.id, 'status_changed', patch.status, now)
      }
      if (patch.dueDate !== undefined && patch.dueDate !== note.dueDate) {
        addHistoryEntry(board, 'note', note.id, 'date_changed', patch.dueDate, now)
      }
      if (patch.priority !== undefined && patch.priority !== note.priority) {
        addHistoryEntry(board, 'note', note.id, 'priority_changed', patch.priority, now)
      }
      Object.assign(note, patch, { updatedAt: now })
      if (patch.color && selectedNoteIds.value.includes(noteId)) {
        lastSelectedColor.value = patch.color
      }
      if (typeof patch.title === 'string' && note.containerId && note.containerOrder === 0) {
        const stack = board.containers.find(
          (container) => container.id === note.containerId && container.type === 'stack',
        )
        if (stack) {
          stack.title = patch.title.trim() || 'Stapel'
          stack.updatedAt = note.updatedAt
        }
      }
      board.updatedAt = note.updatedAt
    })
  }

  function deleteNote(boardId: string, noteId: string) {
    deleteNotes(boardId, [noteId])
  }

  function deleteNotes(boardId: string, noteIds = selectedNoteIds.value) {
    performUndoable(boardId, () => {
      const board = getBoard.value(boardId)
      if (!board) return
      const ids = new Set(noteIds)
      const deletedNotes = board.notes.filter((note) => ids.has(note.id))
      const now = new Date().toISOString()
      const affectedContainers = new Set(deletedNotes.map((note) => note.containerId))
      board.notes = board.notes.filter((note) => !ids.has(note.id))
      deletedNotes.forEach((note) =>
        addHistoryEntry(
          board,
          'note',
          note.id,
          'deleted',
          note.title.trim() || 'Unbenannte Karte',
          now,
        ),
      )
      board.updatedAt = now
      selectedNoteIds.value = []
      editingNoteId.value = null
      selectTitleOnEdit.value = false
      affectedContainers.forEach((containerId) => dissolveSmallStack(boardId, containerId))
    })
  }

  function selectNotes(noteIds: string[]) {
    if (noteIds.length > 0) selectedImageId.value = null
    const nextIds = [...new Set(noteIds)]
    const unchanged =
      nextIds.length === selectedNoteIds.value.length &&
      nextIds.every((noteId) => selectedNoteIds.value.includes(noteId))
    if (!unchanged) selectedNoteIds.value = nextIds
    const lastSelectedId = nextIds.at(-1)
    const lastSelectedNote = boards.value
      .flatMap((board) => board.notes)
      .find((note) => note.id === lastSelectedId)
    if (lastSelectedNote) lastSelectedColor.value = lastSelectedNote.color
    if (!selectedNoteIds.value.includes(editingNoteId.value ?? '')) stopTitleEditing()
  }

  function startTitleEditing(noteId: string, selectAll = false) {
    if (selectedNoteIds.value.length !== 1 || selectedNoteIds.value[0] !== noteId) {
      selectedNoteIds.value = [noteId]
    }
    editingNoteId.value = noteId
    selectTitleOnEdit.value = selectAll
    const note = boards.value.flatMap((board) => board.notes).find((item) => item.id === noteId)
    if (note) lastSelectedColor.value = note.color
  }

  function stopTitleEditing() {
    editingNoteId.value = null
    selectTitleOnEdit.value = false
  }

  function updateNotes(boardId: string, noteIds: string[], patch: Partial<PostIt>) {
    performUndoable(boardId, () => {
      noteIds.forEach((noteId) => updateNote(boardId, noteId, patch))
    })
  }

  function moveNotes(boardId: string, moves: Array<{ id: string; position: PostIt['position'] }>) {
    performUndoable(boardId, () => {
      moves.forEach(({ id, position }) => updateNote(boardId, id, { position }))
    })
  }

  function duplicateNotesAt(
    boardId: string,
    copies: Array<{ sourceId: string; position: { x: number; y: number } }>,
  ) {
    performUndoable(boardId, () => duplicateNotesAtInternal(boardId, copies))
  }

  function duplicateNotesAtInternal(
    boardId: string,
    copies: Array<{ sourceId: string; position: { x: number; y: number } }>,
  ) {
    const board = getBoard.value(boardId)
    if (!board || copies.length === 0) return
    const now = new Date().toISOString()
    const sourceNotes = new Map(board.notes.map((note) => [note.id, note]))
    const duplicateIds = new Map(copies.map(({ sourceId }) => [sourceId, crypto.randomUUID()]))
    const duplicated = copies.flatMap(({ sourceId, position }) => {
      const source = sourceNotes.get(sourceId)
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
    board.notes.push(...duplicated)
    duplicated.forEach((note) => addHistoryEntry(board, 'note', note.id, 'created', undefined, now))
    board.updatedAt = now
    selectedNoteIds.value = duplicated.map((note) => note.id)
    stopTitleEditing()
  }

  function copyNotes(boardId: string, cut = false) {
    const board = getBoard.value(boardId)
    if (!board) return
    const ids = new Set(selectedNoteIds.value)
    clipboard.value = board.notes.filter((note) => ids.has(note.id)).map(cloneNote)
    if (cut) deleteNotes(boardId)
  }

  function pasteNotes(boardId: string, targetPosition?: { x: number; y: number }) {
    performUndoable(boardId, () => pasteNotesInternal(boardId, targetPosition))
  }

  function pasteNotesInternal(boardId: string, targetPosition?: { x: number; y: number }) {
    const board = getBoard.value(boardId)
    if (!board || clipboard.value.length === 0) return
    const now = new Date().toISOString()
    const minX = Math.min(...clipboard.value.map((note) => note.position.x))
    const maxX = Math.max(...clipboard.value.map((note) => note.position.x + 210))
    const minY = Math.min(...clipboard.value.map((note) => note.position.y))
    const maxY = Math.max(...clipboard.value.map((note) => note.position.y + 210))
    const offset = targetPosition
      ? {
          x: targetPosition.x - (minX + maxX) / 2,
          y: targetPosition.y - (minY + maxY) / 2,
        }
      : { x: 32, y: 32 }
    const pastedIds = new Map(clipboard.value.map((note) => [note.id, crypto.randomUUID()]))
    const copies = clipboard.value.map((note) => ({
      ...cloneNote(note),
      id: pastedIds.get(note.id)!,
      parentId:
        note.parentId && pastedIds.has(note.parentId)
          ? pastedIds.get(note.parentId)!
          : note.parentId,
      position: { x: note.position.x + offset.x, y: note.position.y + offset.y },
      createdAt: now,
      updatedAt: now,
    }))
    clipboard.value = copies.map(cloneNote)
    board.notes.push(...copies)
    copies.forEach((note) => addHistoryEntry(board, 'note', note.id, 'created', undefined, now))
    board.updatedAt = now
    selectedNoteIds.value = copies.map((note) => note.id)
  }

  return {
    boards,
    selectedNoteIds,
    selectedImageId,
    editingNoteId,
    selectTitleOnEdit,
    getBoard,
    getInbox,
    createBoard,
    deleteBoard,
    renameBoard,
    addNote,
    addImage,
    updateImage,
    deleteImage,
    selectImage,
    addQuickNote,
    placeNoteOnBoard,
    placeNotesOnBoard,
    createStack,
    addNoteToStack,
    moveStack,
    updateNote,
    deleteNote,
    deleteNotes,
    selectNotes,
    startTitleEditing,
    stopTitleEditing,
    updateNotes,
    moveNotes,
    duplicateNotesAt,
    copyNotes,
    pasteNotes,
    beginUndoGroup,
    endUndoGroup,
    undo,
    redo,
  }
})
