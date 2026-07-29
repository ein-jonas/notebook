<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import BaseButton from '@/atomics/BaseButton.vue'
import BaseIconButton from '@/atomics/BaseIconButton.vue'
import BoardCanvas from '@/components/board-canvas/BoardCanvas.vue'
import NoteMetaPanel from '@/components/note-panel/NoteMetaPanel.vue'
import SelectionFormatToolbar from '@/components/selection-tools/SelectionFormatToolbar.vue'
import { useBoardsStore } from '@/stores/boards'
import { exportBoard } from '@/utils/exportBoard'

const route = useRoute()
const router = useRouter()
const boardsStore = useBoardsStore()
const editingName = ref(false)
const gridVisible = ref(localStorage.getItem('pinboard.grid-visible') !== 'false')

const boardId = computed(() => String(route.params.boardId))
const board = computed(() => boardsStore.getBoard(boardId.value))
const selectedNotes = computed(
  () => board.value?.notes.filter((note) => boardsStore.selectedNoteIds.includes(note.id)) ?? [],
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

function isEditingText(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
}

function handleKeyboard(event: KeyboardEvent) {
  if (isEditingText(event)) return
  const modifier = event.ctrlKey || event.metaKey

  if ((event.key === 'Delete' || event.key === 'Backspace') && selectedNotes.value.length > 0) {
    event.preventDefault()
    boardsStore.deleteNotes(boardId.value)
  } else if (modifier && event.key.toLowerCase() === 'c') {
    event.preventDefault()
    boardsStore.copyNotes(boardId.value)
  } else if (modifier && event.key.toLowerCase() === 'x') {
    event.preventDefault()
    boardsStore.copyNotes(boardId.value, true)
  } else if (modifier && event.key.toLowerCase() === 'v') {
    event.preventDefault()
    boardsStore.pasteNotes(boardId.value)
  } else if (
    !modifier &&
    !event.altKey &&
    event.key.length === 1 &&
    selectedNotes.value.length === 1
  ) {
    event.preventDefault()
    const note = selectedNotes.value[0]
    boardsStore.updateNote(boardId.value, note.id, { title: event.key })
    boardsStore.startTitleEditing(note.id)
  }
}

function handlePointerDown(event: PointerEvent) {
  const target = event.target as HTMLElement
  if (boardsStore.editingNoteId && !target.closest('.post-it')) {
    boardsStore.stopTitleEditing()
  }
}

function alignSelectionToGrid() {
  selectedNotes.value.forEach((note) =>
    boardsStore.updateNote(boardId.value, note.id, {
      position: {
        x: Math.round(note.position.x / 28) * 28,
        y: Math.round(note.position.y / 28) * 28,
      },
    }),
  )
}

function arrangeSelectionAsTable() {
  if (selectedNotes.value.length === 0) return
  const columns = Math.ceil(Math.sqrt(selectedNotes.value.length))
  const gap = 28
  const step = 210 + gap
  const minX = Math.min(...selectedNotes.value.map((note) => note.position.x))
  const minY = Math.min(...selectedNotes.value.map((note) => note.position.y))

  selectedNotes.value.forEach((note, index) => {
    const row = Math.floor(index / columns)
    const columnFromRight = index % columns
    boardsStore.updateNote(boardId.value, note.id, {
      position: {
        x: minX + (columns - 1 - columnFromRight) * step,
        y: minY + row * step,
      },
    })
  })
}

function handleBulkUpdate(patch: Parameters<typeof boardsStore.updateNotes>[2]) {
  boardsStore.updateNotes(boardId.value, boardsStore.selectedNoteIds, patch)
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyboard)
  window.addEventListener('pointerdown', handlePointerDown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyboard)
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
        <BaseButton variant="secondary" @click="exportBoard(board)">⇩ Exportieren</BaseButton>
        <BaseButton variant="primary" @click="boardsStore.addNote(boardId)">＋ Post-it</BaseButton>
      </div>
    </header>

    <section class="workspace">
      <BoardCanvas
        :notes="board.notes"
        :selected-ids="boardsStore.selectedNoteIds"
        :editing-id="boardsStore.editingNoteId"
        :select-title-on-edit="boardsStore.selectTitleOnEdit"
        :grid-visible="gridVisible"
        @selection-change="boardsStore.selectNotes"
        @move="(noteId, position) => boardsStore.updateNote(boardId, noteId, { position })"
        @add="boardsStore.addNote(boardId, $event)"
        @duplicate="boardsStore.duplicateNotes(boardId, $event, 0)"
        @update-title="(noteId, title) => boardsStore.updateNote(boardId, noteId, { title })"
        @edit-started="boardsStore.startTitleEditing($event)"
        @edit-finished="boardsStore.stopTitleEditing"
        @canvas-click="boardsStore.stopTitleEditing"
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
          @delete="boardsStore.deleteNotes(boardId)"
        />
      </Transition>
    </section>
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
