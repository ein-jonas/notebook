import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

import { localBoardRepository } from '@/services/localBoardRepository'
import { NOTE_COLORS, type Board, type PostIt } from '@/types/board'

export const useBoardsStore = defineStore('boards', () => {
  const boards = ref<Board[]>(localBoardRepository.load())
  const selectedNoteId = ref<string | null>(null)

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
    selectedNoteId.value = note.id
  }

  function updateNote(boardId: string, noteId: string, patch: Partial<PostIt>) {
    const board = getBoard.value(boardId)
    const note = board?.notes.find((item) => item.id === noteId)
    if (!board || !note) return
    Object.assign(note, patch, { updatedAt: new Date().toISOString() })
    board.updatedAt = note.updatedAt
  }

  function deleteNote(boardId: string, noteId: string) {
    const board = getBoard.value(boardId)
    if (!board) return
    board.notes = board.notes.filter((note) => note.id !== noteId)
    board.updatedAt = new Date().toISOString()
    selectedNoteId.value = null
  }

  return {
    boards,
    selectedNoteId,
    getBoard,
    createBoard,
    renameBoard,
    addNote,
    updateNote,
    deleteNote,
  }
})
