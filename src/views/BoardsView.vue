<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import BaseButton from '@/components/atomics/BaseButton.vue'
import DatahortConfigFields from '@/components/datahort/DatahortConfigFields.vue'
import UiActionPanel from '@/components/ui-elements/UiActionPanel.vue'
import { useBoardsStore } from '@/stores/boards'
import { useDatahortStore } from '@/stores/datahort'

const router = useRouter()
const boardsStore = useBoardsStore()
const datahort = useDatahortStore()
const newBoardName = ref('')
const newBoardNameInput = ref<HTMLInputElement>()
const quickAddBoardId = ref(boardsStore.boards[0]?.id ?? '')
const quickAddTitle = ref('')
const quickAddInput = ref<HTMLTextAreaElement>()

onMounted(() => datahort.checkConnection())

async function openNewBoardPanel(open: () => void) {
  newBoardName.value = ''
  open()
  await nextTick()
  newBoardNameInput.value?.focus()
}

function createBoard() {
  const name = newBoardName.value.trim()
  if (!name) return
  const board = boardsStore.createBoard(name)
  router.push({ name: 'board', params: { boardId: board.id } })
}

async function openQuickAddPanel(open: () => void) {
  if (!boardsStore.getBoard(quickAddBoardId.value)) {
    quickAddBoardId.value = boardsStore.boards[0]?.id ?? ''
  }
  quickAddTitle.value = ''
  open()
  await nextTick()
  quickAddInput.value?.focus()
}

function addQuickNote() {
  const title = quickAddTitle.value.trim()
  if (!title || !quickAddBoardId.value) return
  boardsStore.addQuickNote(quickAddBoardId.value, title)
  quickAddTitle.value = ''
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
          <UiActionPanel headline="Datahort konfigurieren">
            <template #trigger="{ open }">
              <BaseButton variant="secondary" @click="open">⚙ Datahort</BaseButton>
            </template>

            <DatahortConfigFields />

            <template #footer="{ cancel }">
              <BaseButton variant="secondary" @click="cancel">Schließen</BaseButton>
              <BaseButton
                variant="primary"
                :disabled="
                  datahort.connecting ||
                  !datahort.config.url.trim() ||
                  !datahort.config.userName.trim()
                "
                @click="datahort.connect"
              >
                {{ datahort.connecting ? 'Wird verbunden …' : 'Verbinden' }}
              </BaseButton>
            </template>
          </UiActionPanel>
          <span
            class="connection-status"
            :class="`connection-status--${datahort.status}`"
            role="status"
          >
            <span class="connection-status__dot"></span>
            {{
              datahort.status === 'connected'
                ? datahort.syncStatus === 'syncing'
                  ? 'Synchronisiere …'
                  : datahort.syncStatus === 'error'
                    ? 'Sync fehlgeschlagen'
                    : 'Synchronisiert'
                : datahort.status === 'connecting'
                  ? 'Prüfe …'
                  : datahort.status === 'error'
                    ? 'Nicht erreichbar'
                    : 'Nicht eingerichtet'
            }}
          </span>
        </div>
        <UiActionPanel
          headline="Quick Add"
          confirm-label="In die Inbox legen"
          confirm-variant="primary"
          :confirm-disabled="!quickAddBoardId || !quickAddTitle.trim()"
          @confirm="addQuickNote"
        >
          <template #trigger="{ open }">
            <BaseButton variant="secondary" @click="openQuickAddPanel(open)">
              ＋ Quick Add
            </BaseButton>
          </template>

          <div class="panel-form">
            <label class="panel-field">
              <span>Board</span>
              <select v-model="quickAddBoardId">
                <option v-for="board in boardsStore.boards" :key="board.id" :value="board.id">
                  {{ board.name }}
                </option>
              </select>
            </label>

            <label class="panel-field">
              <span>Notiz</span>
              <textarea
                ref="quickAddInput"
                v-model="quickAddTitle"
                rows="5"
                maxlength="120"
                placeholder="Was möchtest du nicht vergessen?"
              ></textarea>
            </label>
          </div>
        </UiActionPanel>
        <UiActionPanel headline="Neues Board erstellen" @confirm="createBoard">
          <template #trigger="{ open }">
            <BaseButton variant="primary" @click="openNewBoardPanel(open)">
              ＋ Neues Board
            </BaseButton>
          </template>

          <label class="panel-field">
            <span>Name</span>
            <input
              ref="newBoardNameInput"
              v-model="newBoardName"
              type="text"
              maxlength="80"
              placeholder="Zum Beispiel Produktideen"
            />
          </label>

          <template #footer="{ cancel, confirm }">
            <BaseButton variant="secondary" @click="cancel">Abbrechen</BaseButton>
            <BaseButton variant="primary" :disabled="!newBoardName.trim()" @click="confirm">
              Erstellen
            </BaseButton>
          </template>
        </UiActionPanel>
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
        <UiActionPanel headline="Board löschen" @confirm="boardsStore.deleteBoard(board.id)">
          <template #trigger="{ open }">
            <button
              class="board-card__delete"
              type="button"
              :aria-label="`Board ${board.name} löschen`"
              title="Board löschen"
              @click="open"
            >
              ×
            </button>
          </template>

          <p>
            Möchtest du das Board <strong>„{{ board.name }}“</strong> wirklich löschen? Diese Aktion
            kann nicht rückgängig gemacht werden.
          </p>
        </UiActionPanel>
      </article>
    </section>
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

.panel-field {
  display: grid;
  gap: 8px;
  color: var(--ink);
  font-weight: 700;
}

.panel-form {
  display: grid;
  gap: 18px;
}

.panel-field input,
.panel-field select,
.panel-field textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 13px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  color: var(--ink);
  font: inherit;
  background: white;
}

.panel-field textarea {
  min-height: 130px;
  resize: vertical;
}

.panel-field input:focus,
.panel-field select:focus,
.panel-field textarea:focus {
  border-color: var(--accent);
  outline: 3px solid color-mix(in srgb, var(--accent) 18%, transparent);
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
