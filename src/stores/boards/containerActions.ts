import type { Board, PostIt } from '@/types/board'

interface ContainerActionsOptions {
  getBoard(boardId: string): Board | undefined
  performUndoable(boardId: string, mutation: () => void): void
  updateNote(boardId: string, noteId: string, patch: Partial<PostIt>): void
  selectNotes(noteIds: string[]): void
}

export function createContainerActions({
  getBoard,
  performUndoable,
  updateNote,
  selectNotes,
}: ContainerActionsOptions) {
  function dissolveSmallStack(boardId: string, containerId: string | null | undefined) {
    if (!containerId) return
    const board = getBoard(boardId)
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

  function placeNoteOnBoardInternal(boardId: string, noteId: string, position: PostIt['position']) {
    const board = getBoard(boardId)
    const previousContainerId = board?.notes.find((note) => note.id === noteId)?.containerId
    updateNote(boardId, noteId, { containerId: null, containerOrder: 0, position })
    dissolveSmallStack(boardId, previousContainerId)
  }

  function placeNoteOnBoard(boardId: string, noteId: string, position: PostIt['position']) {
    performUndoable(boardId, () => placeNoteOnBoardInternal(boardId, noteId, position))
  }

  function placeNotesOnBoard(
    boardId: string,
    moves: Array<{ id: string; position: PostIt['position'] }>,
  ) {
    performUndoable(boardId, () => {
      moves.forEach(({ id, position }) => placeNoteOnBoardInternal(boardId, id, position))
    })
  }

  function createStack(boardId: string, noteIds: string[], position: PostIt['position']) {
    let createdStackId: string | undefined
    performUndoable(boardId, () => {
      const board = getBoard(boardId)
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
        if (note)
          Object.assign(note, { containerId: stackId, containerOrder: index, updatedAt: now })
      })
      board.updatedAt = now
      selectNotes([])
      createdStackId = stackId
    })
    return createdStackId
  }

  function addNoteToStack(boardId: string, noteId: string, stackId: string) {
    performUndoable(boardId, () => {
      const board = getBoard(boardId)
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
    })
  }

  function moveStack(boardId: string, stackId: string, position: PostIt['position']) {
    performUndoable(boardId, () => {
      const board = getBoard(boardId)
      const stack = board?.containers.find((container) => container.id === stackId)
      if (!board || !stack || stack.type !== 'stack') return
      stack.position = position
      stack.updatedAt = new Date().toISOString()
      board.updatedAt = stack.updatedAt
    })
  }

  return {
    placeNoteOnBoard,
    placeNotesOnBoard,
    createStack,
    addNoteToStack,
    moveStack,
    dissolveSmallStack,
  }
}
