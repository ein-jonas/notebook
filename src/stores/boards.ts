import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

import { localBoardRepository } from '@/services/localBoardRepository'
import { NOTE_COLORS, type Board, type PostIt } from '@/types/board'

export const useBoardsStore = defineStore('boards', () => {
  const boards = ref<Board[]>(localBoardRepository.load())
  const selectedNoteIds = ref<string[]>([])
  const editingNoteId = ref<string | null>(null)
  const selectTitleOnEdit = ref(false)
  const clipboard = ref<PostIt[]>([])

  watch(boards, (value) => localBoardRepository.save(value), { deep: true })

  const getBoard = computed(() => (id: string) => boards.value.find((board) => board.id === id))

  function createBoard(name = 'Neues Board') {
    const now = new Date().toISOString()
    const board: Board = {
      id: crypto.randomUUID(),
      name,
      notes: [],
      createdAt: now,
      updatedAt: now,
    }
    boards.value.unshift(board)
    return board
  }

  function renameBoard(boardId: string, name: string) {
    const board = getBoard.value(boardId)
    if (!board || !name.trim()) return
    board.name = name.trim()
    board.updatedAt = new Date().toISOString()
  }

  function addNote(boardId: string, position = { x: 220, y: 180 }) {
    const board = getBoard.value(boardId)
    if (!board) return
    const now = new Date().toISOString()
    const note: PostIt = {
      id: crypto.randomUUID(),
      title: 'Neue Idee',
      details: '',
      color: NOTE_COLORS[board.notes.length % NOTE_COLORS.length],
      priority: 'medium',
      status: 'open',
      dueDate: '',
      position,
      createdAt: now,
      updatedAt: now,
    }
    board.notes.push(note)
    board.updatedAt = now
    selectedNoteIds.value = [note.id]
    editingNoteId.value = note.id
    selectTitleOnEdit.value = true
  }

  function updateNote(boardId: string, noteId: string, patch: Partial<PostIt>) {
    const board = getBoard.value(boardId)
    const note = board?.notes.find((item) => item.id === noteId)
    if (!board || !note) return
    Object.assign(note, patch, { updatedAt: new Date().toISOString() })
    board.updatedAt = note.updatedAt
  }

  function deleteNote(boardId: string, noteId: string) {
    deleteNotes(boardId, [noteId])
  }

  function deleteNotes(boardId: string, noteIds = selectedNoteIds.value) {
    const board = getBoard.value(boardId)
    if (!board) return
    const ids = new Set(noteIds)
    board.notes = board.notes.filter((note) => !ids.has(note.id))
    board.updatedAt = new Date().toISOString()
    selectedNoteIds.value = []
    editingNoteId.value = null
    selectTitleOnEdit.value = false
  }

  function selectNotes(noteIds: string[]) {
    selectedNoteIds.value = [...new Set(noteIds)]
    if (!selectedNoteIds.value.includes(editingNoteId.value ?? '')) stopTitleEditing()
  }

  function startTitleEditing(noteId: string, selectAll = false) {
    selectedNoteIds.value = [noteId]
    editingNoteId.value = noteId
    selectTitleOnEdit.value = selectAll
  }

  function stopTitleEditing() {
    editingNoteId.value = null
    selectTitleOnEdit.value = false
  }

  function updateNotes(boardId: string, noteIds: string[], patch: Partial<PostIt>) {
    noteIds.forEach((noteId) => updateNote(boardId, noteId, patch))
  }

  function duplicateNotes(boardId: string, noteIds = selectedNoteIds.value, offset = 24) {
    const board = getBoard.value(boardId)
    if (!board) return []
    const now = new Date().toISOString()
    const ids = new Set(noteIds)
    const copies = board.notes
      .filter((note) => ids.has(note.id))
      .map((note) => ({
        ...structuredClone(note),
        id: crypto.randomUUID(),
        position: { x: note.position.x + offset, y: note.position.y + offset },
        createdAt: now,
        updatedAt: now,
      }))
    board.notes.push(...copies)
    board.updatedAt = now
    selectedNoteIds.value = copies.map((note) => note.id)
    return copies
  }

  function copyNotes(boardId: string, cut = false) {
    const board = getBoard.value(boardId)
    if (!board) return
    const ids = new Set(selectedNoteIds.value)
    clipboard.value = structuredClone(board.notes.filter((note) => ids.has(note.id)))
    if (cut) deleteNotes(boardId)
  }

  function pasteNotes(boardId: string) {
    const board = getBoard.value(boardId)
    if (!board || clipboard.value.length === 0) return
    const now = new Date().toISOString()
    const copies = clipboard.value.map((note) => ({
      ...structuredClone(note),
      id: crypto.randomUUID(),
      position: { x: note.position.x + 32, y: note.position.y + 32 },
      createdAt: now,
      updatedAt: now,
    }))
    clipboard.value = structuredClone(copies)
    board.notes.push(...copies)
    board.updatedAt = now
    selectedNoteIds.value = copies.map((note) => note.id)
  }

  return {
    boards,
    selectedNoteIds,
    editingNoteId,
    selectTitleOnEdit,
    getBoard,
    createBoard,
    renameBoard,
    addNote,
    updateNote,
    deleteNote,
    deleteNotes,
    selectNotes,
    startTitleEditing,
    stopTitleEditing,
    updateNotes,
    duplicateNotes,
    copyNotes,
    pasteNotes,
  }
})
