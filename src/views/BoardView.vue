<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import BaseButton from '@/components/atomics/BaseButton.vue'
import BaseIconButton from '@/components/atomics/BaseIconButton.vue'
import BoardHistoryList from '@/components/board-history/BoardHistoryList.vue'
import CardContainerDrawer from '@/components/containers/CardContainerDrawer.vue'
import NoteMetaPanel from '@/components/note-panel/NoteMetaPanel.vue'
import PixiBoardCanvas from '@/components/pixi-board/PixiBoardCanvas.vue'
import type { NoteMove } from '@/components/pixi-board/renderer/types'
import BoardQuickAddDialog from '@/components/quick-add/BoardQuickAddDialog.vue'
import SelectionFormatToolbar from '@/components/selection-tools/SelectionFormatToolbar.vue'
import UiActionPanel from '@/components/ui-elements/UiActionPanel.vue'
import { GRID_SIZE } from '@/constants/boardLayout'
import { useBoardsStore } from '@/stores/boards'
import { arrangeAsTable } from '@/utils/arrangeNotes'
import { exportBoard } from '@/utils/exportBoard'

const route = useRoute()
const router = useRouter()
const boardsStore = useBoardsStore()
const boardCanvas = ref<InstanceType<typeof PixiBoardCanvas>>()
const editingName = ref(false)
const quickAddOpen = ref(false)
const inboxOpen = ref(false)
const openStackId = ref<string | null>(null)
const stagedEditingNoteId = ref<string | null>(null)
const gridVisible = ref(localStorage.getItem('pinboard.grid-visible') !== 'false')

const boardId = computed(() => String(route.params.boardId))
const board = computed(() => boardsStore.getBoard(boardId.value))
const inbox = computed(() => boardsStore.getInbox(boardId.value))
const boardNotes = computed(() => board.value?.notes.filter((note) => !note.containerId) ?? [])
const inboxNotes = computed(
  () =>
    board.value?.notes
      .filter((note) => note.containerId === inbox.value?.id)
      .sort((first, second) => first.containerOrder - second.containerOrder) ?? [],
)
const stacks = computed(
  () =>
    board.value?.containers
      .filter((container) => container.type === 'stack' && container.position)
      .map((container) => ({
        id: container.id,
        title: container.title,
        position: container.position!,
        count: board.value!.notes.filter((note) => note.containerId === container.id).length,
      })) ?? [],
)
const openStack = computed(() =>
  board.value?.containers.find((container) => container.id === openStackId.value),
)
const openStackNotes = computed(
  () =>
    board.value?.notes
      .filter((note) => note.containerId === openStackId.value)
      .sort((first, second) => first.containerOrder - second.containerOrder) ?? [],
)
const selectedNotes = computed(() =>
  boardNotes.value.filter((note) => boardsStore.selectedNoteIds.includes(note.id)),
)
const stagedEditingNote = computed(() =>
  board.value?.notes.find((note) => note.id === stagedEditingNoteId.value),
)

watch(
  board,
  (value) => {
    if (!value) router.replace({ name: 'boards' })
  },
  { immediate: true },
)

watch(gridVisible, (value) => localStorage.setItem('pinboard.grid-visible', String(value)))

function handleRename(event: Event) {
  boardsStore.renameBoard(boardId.value, (event.target as HTMLInputElement).value)
  editingName.value = false
}

function isEditingText(event: Event) {
  const target = event.target
  return (
    target instanceof Element &&
    Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
  )
}

function handleKeyboard(event: KeyboardEvent) {
  if (isEditingText(event)) return
  const modifier = event.ctrlKey || event.metaKey

  if (modifier && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    if (event.shiftKey) boardsStore.redo(boardId.value)
    else boardsStore.undo(boardId.value)
  } else if (modifier && event.key.toLowerCase() === 'y') {
    event.preventDefault()
    boardsStore.redo(boardId.value)
  } else if (
    (event.key === 'Delete' || event.key === 'Backspace') &&
    selectedNotes.value.length > 0
  ) {
    event.preventDefault()
    boardsStore.deleteNotes(boardId.value)
  } else if ((event.key === 'Delete' || event.key === 'Backspace') && boardsStore.selectedImageId) {
    event.preventDefault()
    boardsStore.deleteImage(boardId.value, boardsStore.selectedImageId)
  } else if (modifier && event.key.toLowerCase() === 'c') {
    event.preventDefault()
    boardsStore.copyNotes(boardId.value)
  } else if (modifier && event.key.toLowerCase() === 'x') {
    event.preventDefault()
    boardsStore.copyNotes(boardId.value, true)
  }
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(String(reader.result)))
    reader.addEventListener('error', () => reject(reader.error))
    reader.readAsDataURL(blob)
  })
}

async function prepareClipboardImage(file: File) {
  const bitmap = await createImageBitmap(file)
  const sourceSize = { width: bitmap.width, height: bitmap.height }
  const maxDimension = 1200
  const scale = Math.min(1, maxDimension / Math.max(sourceSize.width, sourceSize.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(sourceSize.width * scale))
  canvas.height = Math.max(1, Math.round(sourceSize.height * scale))
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.84),
  )
  const displayScale = Math.min(1, 480 / Math.max(sourceSize.width, sourceSize.height))
  return {
    imageDataUrl: await blobToDataUrl(blob ?? file),
    width: Math.max(1, Math.round(sourceSize.width * displayScale)),
    height: Math.max(1, Math.round(sourceSize.height * displayScale)),
  }
}

async function handlePaste(event: ClipboardEvent) {
  if (isEditingText(event)) return
  const imageFile = [...(event.clipboardData?.items ?? [])]
    .find((item) => item.type.startsWith('image/'))
    ?.getAsFile()
  event.preventDefault()
  if (!imageFile) {
    boardsStore.pasteNotes(boardId.value, boardCanvas.value?.getPointerPosition())
    return
  }

  const pointer = boardCanvas.value?.getPointerPosition() ?? { x: 325, y: 285 }
  const image = await prepareClipboardImage(imageFile)
  boardsStore.addImage(
    boardId.value,
    image.imageDataUrl,
    {
      x: pointer.x - image.width / 2,
      y: pointer.y - image.height / 2,
    },
    { width: image.width, height: image.height },
  )
}

function handlePointerDown(event: PointerEvent) {
  const target = event.target as HTMLElement
  if (target.closest('.pixi-title-editor')) return
  if (boardsStore.editingNoteId && !target.closest('.post-it')) {
    boardsStore.stopTitleEditing()
  }
}

function alignSelectionToGrid() {
  boardsStore.moveNotes(
    boardId.value,
    selectedNotes.value.map((note) => ({
      id: note.id,
      position: {
        x: Math.round(note.position.x / GRID_SIZE) * GRID_SIZE,
        y: Math.round(note.position.y / GRID_SIZE) * GRID_SIZE,
      },
    })),
  )
}

function arrangeSelectionAsTable() {
  if (selectedNotes.value.length === 0) return
  boardsStore.moveNotes(
    boardId.value,
    arrangeAsTable(selectedNotes.value).map(({ item, position }) => ({ id: item.id, position })),
  )
}

function explodeOpenStack() {
  const stack = openStack.value
  if (!stack?.position || openStackNotes.value.length === 0) return
  const notesAtStackPosition = openStackNotes.value.map((note) => ({
    ...note,
    position: { ...stack.position! },
  }))
  boardsStore.placeNotesOnBoard(
    boardId.value,
    arrangeAsTable(notesAtStackPosition).map(({ item, position }) => ({ id: item.id, position })),
  )
  openStackId.value = null
}

function handleBulkUpdate(patch: Parameters<typeof boardsStore.updateNotes>[2]) {
  boardsStore.updateNotes(boardId.value, boardsStore.selectedNoteIds, patch)
}

function editStagedNote(noteId: string) {
  boardsStore.selectNotes([])
  inboxOpen.value = false
  openStackId.value = null
  stagedEditingNoteId.value = noteId
}

function updateStagedNote(patch: Parameters<typeof boardsStore.updateNote>[2]) {
  if (!stagedEditingNoteId.value) return
  boardsStore.updateNote(boardId.value, stagedEditingNoteId.value, patch)
}

function deleteStagedNote() {
  if (!stagedEditingNoteId.value) return
  const noteId = stagedEditingNoteId.value
  stagedEditingNoteId.value = null
  boardsStore.deleteNote(boardId.value, noteId)
}

function handleRendererMove(moves: NoteMove[]) {
  boardsStore.moveNotes(boardId.value, moves)
}

function handleRendererDuplicate(
  copies: Array<{ sourceId: string; position: { x: number; y: number } }>,
) {
  boardsStore.duplicateNotesAt(boardId.value, copies)
}

function placeFromInbox(noteId: string, position = boardCanvas.value?.getPointerPosition()) {
  boardsStore.placeNoteOnBoard(boardId.value, noteId, position ?? { x: 220, y: 180 })
}

function handleRendererEdit(noteId: string | null) {
  if (noteId) {
    boardsStore.beginUndoGroup(boardId.value)
    boardsStore.startTitleEditing(noteId)
  } else {
    boardsStore.stopTitleEditing()
    boardsStore.endUndoGroup(boardId.value)
  }
}

function toggleInbox() {
  stagedEditingNoteId.value = null
  inboxOpen.value = !inboxOpen.value
  openStackId.value = null
  if (inboxOpen.value) boardsStore.selectNotes([])
}

function addQuickNote(title: string) {
  boardsStore.addQuickNote(boardId.value, title)
  quickAddOpen.value = false
}

function openStackDrawer(stackId: string) {
  stagedEditingNoteId.value = null
  inboxOpen.value = false
  openStackId.value = stackId
  boardsStore.selectNotes([])
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyboard)
  window.addEventListener('paste', handlePaste)
  window.addEventListener('pointerdown', handlePointerDown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyboard)
  window.removeEventListener('paste', handlePaste)
  window.removeEventListener('pointerdown', handlePointerDown)
  boardsStore.selectNotes([])
})
</script>

<template>
  <main v-if="board" class="board-view">
    <header class="board-toolbar">
      <div class="board-toolbar__left">
        <BaseIconButton label="Zur Board-Übersicht" @click="router.push({ name: 'boards' })">
          ←
        </BaseIconButton>
        <button v-if="!editingName" class="board-name" type="button" @click="editingName = true">
          {{ board.name }}
          <span aria-hidden="true">✎</span>
        </button>
        <input
          v-else
          class="board-name-input"
          :value="board.name"
          maxlength="80"
          autofocus
          @blur="handleRename"
          @keyup.enter="handleRename"
          @keyup.esc="editingName = false"
        />
      </div>

      <div class="board-toolbar__actions">
        <UiActionPanel headline="Aktivitäten">
          <template #trigger="{ open }">
            <BaseButton variant="secondary" @click="open">◷ History</BaseButton>
          </template>
          <BoardHistoryList :board="board" />
          <template #footer="{ cancel }">
            <BaseButton variant="secondary" @click="cancel">Schließen</BaseButton>
          </template>
        </UiActionPanel>
        <BaseButton variant="secondary" @click="quickAddOpen = true"> ＋ Quick Add </BaseButton>
        <button class="inbox-button" type="button" @click="toggleInbox">
          <span aria-hidden="true">▰</span>
          Inbox
          <strong v-if="inboxNotes.length > 0">{{ inboxNotes.length }}</strong>
        </button>
        <BaseButton variant="secondary" @click="exportBoard(board)">⇩ Exportieren</BaseButton>
        <BaseButton variant="primary" @click="boardsStore.addNote(boardId)">＋ Post-it</BaseButton>
      </div>
    </header>

    <section class="workspace">
      <PixiBoardCanvas
        ref="boardCanvas"
        :notes="boardNotes"
        :images="board.images"
        :stacks="stacks"
        :selected-ids="boardsStore.selectedNoteIds"
        :selected-image-id="boardsStore.selectedImageId"
        :editing-id="boardsStore.editingNoteId"
        :select-title-on-edit="boardsStore.selectTitleOnEdit"
        :grid-visible="gridVisible"
        @selection-change="
          (noteIds) => {
            inboxOpen = false
            openStackId = null
            stagedEditingNoteId = null
            boardsStore.selectNotes(noteIds)
          }
        "
        @image-select="boardsStore.selectImage"
        @image-transform="
          (imageId, transform) => boardsStore.updateImage(boardId, imageId, transform)
        "
        @move="handleRendererMove"
        @duplicate="handleRendererDuplicate"
        @add="boardsStore.addNote(boardId, $event)"
        @update-title="(noteId, title) => boardsStore.updateNote(boardId, noteId, { title })"
        @edit-change="handleRendererEdit"
        @place-note="placeFromInbox"
        @stack-create="(noteIds, position) => boardsStore.createStack(boardId, noteIds, position)"
        @stack-add="(noteId, stackId) => boardsStore.addNoteToStack(boardId, noteId, stackId)"
        @stack-move="(stackId, position) => boardsStore.moveStack(boardId, stackId, position)"
        @stack-open="openStackDrawer"
        @toggle-grid="gridVisible = !gridVisible"
      />
      <Transition name="toolbar">
        <SelectionFormatToolbar
          v-if="selectedNotes.length > 1"
          :count="selectedNotes.length"
          @align-grid="alignSelectionToGrid"
          @arrange-table="arrangeSelectionAsTable"
          @delete="boardsStore.deleteNotes(boardId)"
        />
      </Transition>
      <Transition name="panel">
        <NoteMetaPanel
          v-if="selectedNotes.length > 0"
          :notes="selectedNotes"
          @close="boardsStore.selectNotes([])"
          @update="handleBulkUpdate"
          @edit-start="boardsStore.beginUndoGroup(boardId)"
          @edit-end="boardsStore.endUndoGroup(boardId)"
          @delete="boardsStore.deleteNotes(boardId)"
        />
      </Transition>
      <Transition name="panel">
        <NoteMetaPanel
          v-if="stagedEditingNote"
          :notes="[stagedEditingNote]"
          @close="stagedEditingNoteId = null"
          @update="updateStagedNote"
          @edit-start="boardsStore.beginUndoGroup(boardId)"
          @edit-end="boardsStore.endUndoGroup(boardId)"
          @delete="deleteStagedNote"
        />
      </Transition>
      <Transition name="panel">
        <CardContainerDrawer
          v-if="openStack"
          :title="openStack.title"
          :notes="openStackNotes"
          can-explode
          @close="openStackId = null"
          @edit="editStagedNote"
          @place="placeFromInbox"
          @delete="boardsStore.deleteNote(boardId, $event)"
          @explode="explodeOpenStack"
        />
      </Transition>
      <Transition name="panel">
        <CardContainerDrawer
          v-if="inboxOpen"
          title="Inbox"
          :notes="inboxNotes"
          @close="inboxOpen = false"
          @edit="editStagedNote"
          @place="placeFromInbox"
          @delete="boardsStore.deleteNote(boardId, $event)"
        />
      </Transition>
    </section>
    <BoardQuickAddDialog
      :board-name="board.name"
      :open="quickAddOpen"
      @close="quickAddOpen = false"
      @submit="addQuickNote"
    />
  </main>
</template>

<style scoped>
.board-view {
  display: grid;
  height: 100vh;
  min-height: 560px;
  grid-template-rows: auto 1fr;
}

.board-toolbar {
  z-index: 20;
  display: flex;
  min-height: 76px;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line);
  background: color-mix(in srgb, var(--surface) 94%, transparent);
  backdrop-filter: blur(14px);
}

.board-toolbar__left,
.board-toolbar__actions {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.inbox-button {
  position: relative;
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  gap: 7px;
  padding: 0 13px;
  border: 1px solid var(--line);
  border-radius: 12px;
  color: var(--ink);
  font: inherit;
  font-weight: 750;
  background: var(--surface);
  cursor: pointer;
}

.inbox-button strong {
  display: grid;
  min-width: 20px;
  height: 20px;
  place-items: center;
  border-radius: 10px;
  color: white;
  font-size: 11px;
  background: var(--accent);
}

.board-name {
  overflow: hidden;
  max-width: 45vw;
  padding: 7px 9px;
  border: 0;
  border-radius: 8px;
  color: var(--ink);
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 750;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: transparent;
  cursor: pointer;
}

.board-name span {
  margin-left: 6px;
  color: var(--ink-soft);
  font-size: 14px;
}

.board-name:hover {
  background: var(--surface-muted);
}

.board-name-input {
  box-sizing: border-box;
  width: min(380px, 45vw);
  padding: 7px 9px;
  border: 1px solid var(--accent);
  border-radius: 8px;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 750;
}

.workspace {
  position: relative;
  display: grid;
  min-width: 0;
  min-height: 0;
  grid-template-columns: 1fr auto;
  overflow: hidden;
}

.panel-enter-active,
.panel-leave-active {
  transition:
    transform 200ms ease,
    opacity 200ms ease;
}

.panel-enter-from,
.panel-leave-to {
  opacity: 0;
  transform: translateX(100%);
}

.toolbar-enter-active,
.toolbar-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.toolbar-enter-from,
.toolbar-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

@media (max-width: 720px) {
  .board-toolbar {
    min-height: 64px;
    padding: 9px 12px;
  }

  .board-toolbar__actions .base-button--secondary {
    display: none;
  }

  .board-toolbar__actions :deep(.base-button) {
    padding: 0 12px;
  }

  .board-name {
    max-width: 32vw;
    font-size: 19px;
  }
}
</style>
