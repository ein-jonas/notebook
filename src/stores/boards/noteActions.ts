import type { Ref } from 'vue'

import type { Board, CardContainer, NoteColor, PostIt } from '@/types/board'

import { cloneNote } from './entityClones'
import { addHistoryEntry } from './history'
import {
  createNote as createNoteEntity,
  duplicateNotes,
  pasteNotes as createPastedNotes,
} from './noteFactory'

interface NoteActionsOptions {
  boards: Ref<Board[]>
  getBoard(boardId: string): Board | undefined
  getInbox(boardId: string): CardContainer | undefined
  performUndoable(boardId: string, mutation: () => void): void
  dissolveSmallStack(boardId: string, containerId: string | null | undefined): void
  selectedNoteIds: Ref<string[]>
  selectedImageId: Ref<string | null>
  editingNoteId: Ref<string | null>
  selectTitleOnEdit: Ref<boolean>
  lastSelectedColor: Ref<NoteColor>
  clipboard: Ref<PostIt[]>
}

export function createNoteActions(options: NoteActionsOptions) {
  const {
    boards,
    getBoard,
    getInbox,
    performUndoable,
    dissolveSmallStack,
    selectedNoteIds,
    selectedImageId,
    editingNoteId,
    selectTitleOnEdit,
    lastSelectedColor,
    clipboard,
  } = options

  function addNote(boardId: string, position: PostIt['position'] = { x: 220, y: 180 }) {
    let createdNote: PostIt | undefined
    performUndoable(boardId, () => {
      const board = getBoard(boardId)
      if (!board) return
      const now = new Date().toISOString()
      const note = createNoteEntity({
        title: 'Neue Idee',
        color: lastSelectedColor.value,
        order: board.notes.length,
        position,
        now,
      })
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

  function addQuickNote(boardId: string, title: string) {
    let createdNote: PostIt | undefined
    performUndoable(boardId, () => {
      const board = getBoard(boardId)
      const inbox = getInbox(boardId)
      const trimmedTitle = title.trim()
      if (!board || !inbox || !trimmedTitle) return
      const now = new Date().toISOString()
      const inboxCount = board.notes.filter((note) => note.containerId === inbox.id).length
      const note = createNoteEntity({
        title: trimmedTitle,
        color: lastSelectedColor.value,
        order: board.notes.length,
        containerId: inbox.id,
        containerOrder: inboxCount,
        position: { x: 0, y: 0 },
        now,
      })
      board.notes.push(note)
      addHistoryEntry(board, 'note', note.id, 'created', undefined, now)
      board.updatedAt = now
      createdNote = note
    })
    return createdNote
  }

  function updateNote(boardId: string, noteId: string, patch: Partial<PostIt>) {
    performUndoable(boardId, () => {
      const board = getBoard(boardId)
      const note = board?.notes.find((item) => item.id === noteId)
      if (!board || !note) return
      const changed = Object.entries(patch).some(([key, value]) =>
        hasChanged(note[key as keyof PostIt], value),
      )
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
      const board = getBoard(boardId)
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
    copies: Array<{ sourceId: string; position: PostIt['position'] }>,
  ) {
    performUndoable(boardId, () => {
      const board = getBoard(boardId)
      if (!board || copies.length === 0) return
      const now = new Date().toISOString()
      const duplicated = duplicateNotes(board.notes, copies, now)
      board.notes.push(...duplicated)
      duplicated.forEach((note) =>
        addHistoryEntry(board, 'note', note.id, 'created', undefined, now),
      )
      board.updatedAt = now
      selectedNoteIds.value = duplicated.map((note) => note.id)
      stopTitleEditing()
    })
  }

  function copyNotes(boardId: string, cut = false) {
    const board = getBoard(boardId)
    if (!board) return
    const ids = new Set(selectedNoteIds.value)
    clipboard.value = board.notes.filter((note) => ids.has(note.id)).map(cloneNote)
    if (cut) deleteNotes(boardId)
  }

  function pasteNotes(boardId: string, targetPosition?: PostIt['position']) {
    performUndoable(boardId, () => {
      const board = getBoard(boardId)
      if (!board || clipboard.value.length === 0) return
      const now = new Date().toISOString()
      const copies = createPastedNotes(clipboard.value, targetPosition, now)
      clipboard.value = copies.map(cloneNote)
      board.notes.push(...copies)
      copies.forEach((note) => addHistoryEntry(board, 'note', note.id, 'created', undefined, now))
      board.updatedAt = now
      selectedNoteIds.value = copies.map((note) => note.id)
    })
  }

  return {
    addNote,
    addQuickNote,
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
  }
}

function hasChanged(current: unknown, next: unknown) {
  return JSON.stringify(current) !== JSON.stringify(next)
}
