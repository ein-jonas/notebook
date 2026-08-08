<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import BaseButton from '@/atomics/BaseButton.vue'
import BaseConfirmationPanel from '@/atomics/BaseConfirmationPanel.vue'
import { useBoardsStore } from '@/stores/boards'
import { useDatahortStore } from '@/stores/datahort'

const router = useRouter()
const boardsStore = useBoardsStore()
const datahort = useDatahortStore()
const deletePanelOpen = ref(false)
const boardToDeleteId = ref<string | null>(null)
const boardToDelete = computed(() => boardsStore.getBoard(boardToDeleteId.value ?? ''))

onMounted(() => datahort.checkConnection())

function createBoard() {
  const board = boardsStore.createBoard()
  router.push({ name: 'board', params: { boardId: board.id } })
}

function requestBoardDeletion(boardId: string) {
  boardToDeleteId.value = boardId
  deletePanelOpen.value = true
}

function deleteBoard() {
  if (boardToDeleteId.value) boardsStore.deleteBoard(boardToDeleteId.value)
  boardToDeleteId.value = null
}

function cancelBoardDeletion() {
  boardToDeleteId.value = null
}
</script>

<template>
  <main class="boards-view">
    <header class="boards-header">
      <div>
        <span class="brand">PINBOARD</span>
        <h1>Raum für deine besten Gedanken.</h1>
        <p>Erstelle Boards, sammle Ideen und bringe sie frei in Form.</p>
      </div>
      <div class="boards-header__actions">
        <div class="datahort-action">
          <BaseButton variant="secondary" @click="router.push({ name: 'datahort' })">
            ⚙ Datahort
          </BaseButton>
          <span
            class="connection-status"
            :class="`connection-status--${datahort.status}`"
            role="status"
          >
            <span class="connection-status__dot"></span>
            {{
              datahort.status === 'connected'
                ? 'Verbunden'
                : datahort.status === 'connecting'
                  ? 'Prüfe …'
                  : datahort.status === 'error'
                    ? 'Nicht erreichbar'
                    : 'Nicht eingerichtet'
            }}
          </span>
        </div>
        <BaseButton variant="secondary" @click="router.push({ name: 'quick-add' })">
          ＋ Quick Add
        </BaseButton>
        <BaseButton variant="primary" @click="createBoard">＋ Neues Board</BaseButton>
      </div>
    </header>

    <section class="board-list" aria-label="Deine Boards">
      <article v-for="board in boardsStore.boards" :key="board.id" class="board-card">
        <button
          class="board-card__open"
          type="button"
          @click="router.push({ name: 'board', params: { boardId: board.id } })"
        >
          <span class="board-card__preview">
            <span
              v-for="(note, index) in board.notes.filter((note) => !note.containerId).slice(0, 4)"
              :key="note.id"
              class="mini-note"
              :style="{ background: note.color, '--index': index }"
            ></span>
            <span v-if="board.notes.length === 0" class="board-card__empty">Noch ganz frei</span>
          </span>
          <span class="board-card__meta">
            <strong>{{ board.name }}</strong>
            <small>
              {{ board.notes.length }} {{ board.notes.length === 1 ? 'Post-it' : 'Post-its' }}
            </small>
          </span>
        </button>
        <button
          class="board-card__delete"
          type="button"
          :aria-label="`Board ${board.name} löschen`"
          title="Board löschen"
          @click="requestBoardDeletion(board.id)"
        >
          ×
        </button>
      </article>
    </section>

    <BaseConfirmationPanel
      v-model="deletePanelOpen"
      headline="Board löschen"
      @cancel="cancelBoardDeletion"
      @confirm="deleteBoard"
    >
      <p>
        Möchtest du das Board <strong>„{{ boardToDelete?.name }}“</strong> wirklich löschen? Diese
        Aktion kann nicht rückgängig gemacht werden.
      </p>
    </BaseConfirmationPanel>
  </main>
</template>

<style scoped>
.boards-view {
  min-height: 100vh;
  padding: clamp(28px, 5vw, 72px);
  background: var(--page);
}

.boards-header {
  display: flex;
  max-width: 1240px;
  align-items: end;
  justify-content: space-between;
  gap: 32px;
  margin: 0 auto 54px;
}

.boards-header__actions {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.datahort-action {
  display: grid;
  justify-items: center;
  gap: 7px;
}

.connection-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ink-soft);
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.connection-status__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #aaa393;
}

.connection-status--connected .connection-status__dot {
  background: #4d9a5d;
}

.connection-status--error .connection-status__dot {
  background: #b94b4b;
}

.connection-status--connecting .connection-status__dot {
  background: #c58a35;
}

.brand {
  color: var(--accent);
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.18em;
}

h1 {
  max-width: 760px;
  margin: 12px 0 14px;
  font-family: var(--font-display);
  font-size: clamp(40px, 6vw, 76px);
  line-height: 0.98;
  letter-spacing: -0.04em;
}

p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 18px;
}

.board-list {
  display: grid;
  max-width: 1240px;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 24px;
  margin: 0 auto;
}

.board-card {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 20px;
  color: var(--ink);
  background: var(--surface);
  box-shadow: 0 10px 30px rgba(53, 50, 39, 0.05);
  transition:
    transform 180ms ease,
    box-shadow 180ms ease;
}

.board-card__open {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  color: inherit;
  text-align: left;
  background: transparent;
  cursor: pointer;
}

.board-card:hover {
  box-shadow: 0 18px 38px rgba(53, 50, 39, 0.12);
  transform: translateY(-4px);
}

.board-card__preview {
  display: block;
  position: relative;
  height: 205px;
  overflow: hidden;
  background-color: #eeeae0;
  background-image: radial-gradient(#c6c0b2 1px, transparent 1px);
  background-size: 20px 20px;
}

.board-card__delete {
  position: absolute;
  z-index: 1;
  top: 12px;
  right: 12px;
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px solid rgba(155, 47, 47, 0.18);
  border-radius: 50%;
  color: #9b2f2f;
  font-size: 22px;
  line-height: 1;
  background: rgba(255, 245, 242, 0.92);
  box-shadow: 0 5px 14px rgba(53, 50, 39, 0.12);
  cursor: pointer;
}

.board-card__delete:hover {
  background: #ffe9e5;
}

.mini-note {
  position: absolute;
  top: calc(30px + var(--index) * 22px);
  left: calc(40px + var(--index) * 47px);
  width: 78px;
  aspect-ratio: 1;
  box-shadow: 0 8px 14px rgba(51, 46, 32, 0.12);
  transform: rotate(calc((var(--index) - 1) * 3deg));
}

.board-card__empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--ink-soft);
  font-family: var(--font-display);
  font-size: 22px;
}

.board-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 20px;
}

.board-card__meta strong {
  font-family: var(--font-display);
  font-size: 21px;
}

.board-card__meta small {
  color: var(--ink-soft);
}

@media (max-width: 720px) {
  .boards-header {
    align-items: stretch;
    flex-direction: column;
  }

  .boards-header__actions {
    align-items: stretch;
    flex-direction: column;
  }

  .datahort-action {
    align-items: stretch;
    justify-items: stretch;
  }
}
</style>
