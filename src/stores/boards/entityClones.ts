import type { BoardImage, CardContainer, PostIt } from '@/types/board'

export function cloneNote(note: PostIt): PostIt {
  return {
    ...note,
    position: { ...note.position },
  }
}

export function cloneImage(image: BoardImage): BoardImage {
  return {
    ...image,
    position: { ...image.position },
  }
}

export function cloneContainer(container: CardContainer): CardContainer {
  return {
    ...container,
    position: container.position ? { ...container.position } : null,
  }
}
