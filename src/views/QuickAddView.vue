<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import BaseButton from '@/components/atomics/BaseButton.vue'
import { useBoardsStore } from '@/stores/boards'

const route = useRoute()
const router = useRouter()
const boardsStore = useBoardsStore()
const selectedBoardId = ref(String(route.query.boardId ?? boardsStore.boards[0]?.id ?? ''))
const title = ref('')
const added = ref(false)
const input = ref<HTMLTextAreaElement>()
const selectedBoard = computed(() => boardsStore.getBoard(selectedBoardId.value))

async function submit() {
  if (!title.value.trim() || !selectedBoard.value) return
  boardsStore.addQuickNote(selectedBoardId.value, title.value)
  title.value = ''
  added.value = true
  window.setTimeout(() => (added.value = false), 1600)
  await nextTick()
  input.value?.focus()
}
</script>

<template>
  <main class="quick-add">
    <section>
      <button type="button" class="back" @click="router.push({ name: 'boards' })">
        ← Zu den Boards
      </button>
      <span class="eyebrow">QUICK ADD</span>
      <h1>Gedanke festhalten.</h1>
      <p>Keine Position, keine Details – einfach schreiben und später einsortieren.</p>

      <form @submit.prevent="submit">
        <label>
          <span>Board</span>
          <select v-model="selectedBoardId">
            <option v-for="board in boardsStore.boards" :key="board.id" :value="board.id">
              {{ board.name }}
            </option>
          </select>
        </label>
        <label>
          <span>Notiz</span>
          <textarea
            ref="input"
            v-model="title"
            rows="6"
            maxlength="120"
            autofocus
            placeholder="Was möchtest du nicht vergessen?"
            @keydown.meta.enter="submit"
            @keydown.ctrl.enter="submit"
          ></textarea>
        </label>
        <BaseButton variant="primary" type="submit">In die Inbox legen</BaseButton>
        <small :class="{ visible: added }">✓ In der Inbox gespeichert</small>
      </form>
    </section>
  </main>
</template>

<style scoped>
.quick-add {
  display: grid;
  min-height: 100vh;
  place-items: center;
  padding: 24px;
  background:
    radial-gradient(circle at 20% 10%, rgba(255, 217, 120, 0.3), transparent 35%), var(--page);
}

section {
  width: min(560px, 100%);
}

.back {
  margin-bottom: 36px;
  padding: 0;
  border: 0;
  color: var(--ink-soft);
  background: transparent;
  cursor: pointer;
}

.eyebrow {
  color: var(--accent);
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 0.16em;
}

h1 {
  margin: 10px 0;
  font-family: var(--font-display);
  font-size: clamp(42px, 10vw, 68px);
  line-height: 0.98;
}

p {
  margin: 0 0 32px;
  color: var(--ink-soft);
  line-height: 1.5;
}

form,
label {
  display: grid;
}

form {
  gap: 18px;
}

label {
  gap: 7px;
}

label > span {
  font-size: 12px;
  font-weight: 800;
}

select,
textarea {
  box-sizing: border-box;
  width: 100%;
  border: 1px solid var(--line);
  border-radius: 14px;
  color: var(--ink);
  font: inherit;
  background: var(--surface);
}

select {
  min-height: 48px;
  padding: 0 14px;
}

textarea {
  padding: 16px;
  font-size: 20px;
  line-height: 1.4;
  resize: vertical;
}

small {
  height: 18px;
  color: var(--accent);
  font-weight: 800;
  opacity: 0;
  text-align: center;
  transition: opacity 160ms ease;
}

small.visible {
  opacity: 1;
}

@media (max-width: 600px) {
  .quick-add {
    place-items: start stretch;
  }

  .back {
    margin-bottom: 28px;
  }

  textarea {
    min-height: 180px;
  }
}
</style>
