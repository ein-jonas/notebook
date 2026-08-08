import type { Ref } from 'vue'

import type { Board, BoardImage } from '@/types/board'

import { addHistoryEntry } from './history'

interface ImageActionsOptions {
  getBoard(boardId: string): Board | undefined
  performUndoable(boardId: string, mutation: () => void): void
  selectedNoteIds: Ref<string[]>
  selectedImageId: Ref<string | null>
  stopTitleEditing(): void
}

export function createImageActions({
  getBoard,
  performUndoable,
  selectedNoteIds,
  selectedImageId,
  stopTitleEditing,
}: ImageActionsOptions) {
  function addImage(
    boardId: string,
    imageDataUrl: string,
    position: BoardImage['position'],
    size: Pick<BoardImage, 'width' | 'height'>,
  ) {
    let createdImage: BoardImage | undefined
    performUndoable(boardId, () => {
      const board = getBoard(boardId)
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
      const board = getBoard(boardId)
      const image = board?.images.find((item) => item.id === imageId)
      if (!board || !image) return
      Object.assign(image, patch, { updatedAt: new Date().toISOString() })
      board.updatedAt = image.updatedAt
    })
  }

  function deleteImage(boardId: string, imageId: string) {
    performUndoable(boardId, () => {
      const board = getBoard(boardId)
      if (!board || !board.images.some((image) => image.id === imageId)) return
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

  return { addImage, updateImage, deleteImage, selectImage }
}
