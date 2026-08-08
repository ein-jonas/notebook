import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

import { localBoardRepository } from '@/services/localBoardRepository'
import { createContainerActions } from '@/stores/boards/containerActions'
import { createImageActions } from '@/stores/boards/imageActions'
import { createNoteActions } from '@/stores/boards/noteActions'
import { createBoardUndoManager } from '@/stores/boards/undo'
import { NOTE_COLORS, type Board, type NoteColor, type PostIt } from '@/types/board'

export const useBoardsStore = defineStore('boards', () => {
  const boards = ref<Board[]>(localBoardRepository.load())
  const selectedNoteIds = ref<string[]>([])
  const selectedImageId = ref<string | null>(null)
  const editingNoteId = ref<string | null>(null)
  const selectTitleOnEdit = ref(false)
  const lastSelectedColor = ref<NoteColor>(NOTE_COLORS[0])
  const clipboard = ref<PostIt[]>([])

  watch(boards, (value) => localBoardRepository.save(value), { deep: true })

  const getBoard = computed(() => (id: string) => boards.value.find((board) => board.id === id))
  const getInbox = computed(
    () => (boardId: string) =>
      getBoard.value(boardId)?.containers.find((container) => container.type === 'inbox'),
  )

  const {
    perform: performUndoable,
    beginGroup: beginUndoGroup,
    endGroup: endUndoGroup,
    undo,
    redo,
  } = createBoardUndoManager({
    getBoard: (boardId) => getBoard.value(boardId),
    afterApply: () => {
      selectNotes([])
      selectImage(null)
      stopTitleEditing()
    },
  })

  const { addImage, updateImage, deleteImage, selectImage } = createImageActions({
    getBoard: (boardId) => getBoard.value(boardId),
    performUndoable,
    selectedNoteIds,
    selectedImageId,
    stopTitleEditing,
  })

  const {
    placeNoteOnBoard,
    placeNotesOnBoard,
    createStack,
    addNoteToStack,
    moveStack,
    dissolveSmallStack,
  } = createContainerActions({
    getBoard: (boardId) => getBoard.value(boardId),
    performUndoable,
    updateNote,
    selectNotes,
  })

  const noteActions = createNoteActions({
    boards,
    getBoard: (boardId) => getBoard.value(boardId),
    getInbox: (boardId) => getInbox.value(boardId),
    performUndoable,
    dissolveSmallStack,
    selectedNoteIds,
    selectedImageId,
    editingNoteId,
    selectTitleOnEdit,
    lastSelectedColor,
    clipboard,
  })

  const {
    addNote,
    addQuickNote,
    deleteNote,
    deleteNotes,
    startTitleEditing,
    updateNotes,
    moveNotes,
    duplicateNotesAt,
    copyNotes,
    pasteNotes,
  } = noteActions

  function updateNote(boardId: string, noteId: string, patch: Partial<PostIt>) {
    noteActions.updateNote(boardId, noteId, patch)
  }

  function selectNotes(noteIds: string[]) {
    noteActions.selectNotes(noteIds)
  }

  function stopTitleEditing() {
    noteActions.stopTitleEditing()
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
