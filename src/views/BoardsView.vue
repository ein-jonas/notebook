<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import BaseButton from '@/atomics/BaseButton.vue'
import { useBoardsStore } from '@/stores/boards'
import { useDataPodStore } from '@/stores/datapod'
import { backupBoard, shareBoardPublicly } from '@/services/datapodService'

const router = useRouter()
const boardsStore = useBoardsStore()
const datapod = useDataPodStore()
const busyBoardId = ref<string | null>(null)
const message = ref('')
const passphrase = ref('')
const lastSharedUrl = ref('')

function createBoard() {
  const board = boardsStore.createBoard()
  router.push({ name: 'board', params: { boardId: board.id } })
}

async function backup(boardId: string) {
  const board = boardsStore.getBoard(boardId)
  if (!board || !datapod.config.podUrl) return
  busyBoardId.value = boardId
  message.value = ''
  try {
    const result = await backupBoard(
      board,
      datapod.config.podUrl,
      datapod.session.fetch,
      passphrase.value,
    )
    passphrase.value = ''
    message.value = result.encrypted
      ? `„${board.name}“ wurde verschlüsselt gesichert.`
      : `„${board.name}“ wurde im Pod gesichert (Vault noch nicht eingerichtet).`
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : 'Das Board konnte nicht gesichert werden.'
  } finally {
    busyBoardId.value = null
  }
}

async function share(boardId: string) {
  const board = boardsStore.getBoard(boardId)
  if (!board || !datapod.config.podUrl) return
  busyBoardId.value = boardId
  message.value = ''
  lastSharedUrl.value = ''
  try {
    const url = await shareBoardPublicly(board, datapod.config.podUrl, datapod.session.fetch)
    lastSharedUrl.value = url
    try {
      await navigator.clipboard.writeText(url)
      message.value = `Freigabelink für „${board.name}“ wurde kopiert.`
    } catch {
      message.value = `Freigabelink für „${board.name}“ wurde erstellt.`
    }
  } catch (error) {
    message.value =
      error instanceof Error ? error.message : 'Das Board konnte nicht geteilt werden.'
  } finally {
    busyBoardId.value = null
  }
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
        <BaseButton variant="secondary" @click="router.push({ name: 'account' })"
          >⚙ Nutzer &amp; Daten</BaseButton
        >
        <BaseButton variant="secondary" @click="router.push({ name: 'quick-add' })">
          ＋ Quick Add
        </BaseButton>
        <BaseButton variant="primary" @click="createBoard">＋ Neues Board</BaseButton>
      </div>
    </header>

    <section v-if="datapod.isLoggedIn" class="datapod-bar">
      <label>
        <span>Vault-Passphrase für verschlüsselte Sicherung</span>
        <input
          v-model="passphrase"
          type="password"
          autocomplete="current-password"
          placeholder="Nur für diese Sicherung"
        />
      </label>
      <p v-if="message" role="status">{{ message }}</p>
      <a v-if="lastSharedUrl" :href="lastSharedUrl" target="_blank" rel="noreferrer">
        Freigabe öffnen ↗
      </a>
    </section>

    <section class="board-list" aria-label="Deine Boards">
      <article v-for="board in boardsStore.boards" :key="board.id" class="board-card">
        <button
          class="board-card__open"
          type="button"
          @click="router.push({ name: 'board', params: { boardId: board.id } })"
        >
          <div class="board-card__preview">
            <span
              v-for="(note, index) in board.notes.filter((note) => !note.containerId).slice(0, 4)"
              :key="note.id"
              class="mini-note"
              :style="{ background: note.color, '--index': index }"
            ></span>
            <span v-if="board.notes.length === 0" class="board-card__empty">Noch ganz frei</span>
          </div>
          <span class="board-card__meta">
            <strong>{{ board.name }}</strong>
            <small
              >{{ board.notes.length }}
              {{ board.notes.length === 1 ? 'Post-it' : 'Post-its' }}</small
            >
          </span>
        </button>
        <div v-if="datapod.isLoggedIn" class="board-card__actions">
          <button type="button" :disabled="busyBoardId === board.id" @click="backup(board.id)">
            Im Vault sichern
          </button>
          <button type="button" :disabled="busyBoardId === board.id" @click="share(board.id)">
            Link teilen
          </button>
        </div>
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
  gap: 10px;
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

.datapod-bar {
  display: flex;
  max-width: 1240px;
  align-items: end;
  gap: 18px;
  margin: -28px auto 28px;
  padding: 16px 18px;
  border: 1px solid #afcbb3;
  border-radius: 14px;
  background: #edf7ee;
}
.datapod-bar label {
  display: grid;
  min-width: min(360px, 100%);
  gap: 5px;
  font-size: 13px;
  font-weight: 700;
}
.datapod-bar input {
  padding: 9px 11px;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.datapod-bar p {
  margin: 0 0 9px;
  font-size: 14px;
}

.board-card {
  overflow: hidden;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 20px;
  color: var(--ink);
  text-align: left;
  background: var(--surface);
  box-shadow: 0 10px 30px rgba(53, 50, 39, 0.05);
  cursor: pointer;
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
.board-card__actions {
  display: flex;
  gap: 8px;
  padding: 0 20px 18px;
}
.board-card__actions button {
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  color: var(--ink);
  background: var(--surface-muted);
  cursor: pointer;
}
.board-card__actions button:last-child {
  color: white;
  background: var(--accent);
}
.board-card__actions button:disabled {
  opacity: 0.55;
  cursor: wait;
}

.board-card:hover {
  box-shadow: 0 18px 38px rgba(53, 50, 39, 0.12);
  transform: translateY(-4px);
}

.board-card__preview {
  position: relative;
  height: 205px;
  overflow: hidden;
  background-color: #eeeae0;
  background-image: radial-gradient(#c6c0b2 1px, transparent 1px);
  background-size: 20px 20px;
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

  .datapod-bar {
    align-items: stretch;
    flex-direction: column;
  }
}
</style>
