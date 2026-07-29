<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import BaseButton from '@/atomics/BaseButton.vue'
import BaseIconButton from '@/atomics/BaseIconButton.vue'
import BoardCanvas from '@/components/board-canvas/BoardCanvas.vue'
import NoteMetaPanel from '@/components/note-panel/NoteMetaPanel.vue'
import { useBoardsStore } from '@/stores/boards'
import { exportBoard } from '@/utils/exportBoard'

const route = useRoute()
const router = useRouter()
const boardsStore = useBoardsStore()
const editingName = ref(false)

const boardId = computed(() => String(route.params.boardId))
const board = computed(() => boardsStore.getBoard(boardId.value))
const selectedNote = computed(() =>
  board.value?.notes.find((note) => note.id === boardsStore.selectedNoteId),
)

watch(
  board,
  (value) => {
    if (!value) router.replace({ name: 'boards' })
  },
  { immediate: true },
)

function handleRename(event: Event) {
  boardsStore.renameBoard(boardId.value, (event.target as HTMLInputElement).value)
  editingName.value = false
}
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
        @select="boardsStore.selectedNoteId = $event"
        @move="(noteId, position) => boardsStore.updateNote(boardId, noteId, { position })"
        @add="boardsStore.addNote(boardId, $event)"
      />
      <Transition name="panel">
        <NoteMetaPanel
          v-if="selectedNote"
          :note="selectedNote"
          @close="boardsStore.selectedNoteId = null"
          @update="boardsStore.updateNote(boardId, selectedNote.id, $event)"
          @delete="boardsStore.deleteNote(boardId, selectedNote.id)"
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
