<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

import BaseButton from '@/components/atomics/BaseButton.vue'
import BaseIconButton from '@/components/atomics/BaseIconButton.vue'

const props = defineProps<{
  boardName: string
  open: boolean
}>()

const emit = defineEmits<{
  close: []
  submit: [title: string]
}>()

const title = ref('')
const input = ref<HTMLTextAreaElement>()

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    title.value = ''
    await nextTick()
    input.value?.focus()
  },
)

function submit() {
  const trimmedTitle = title.value.trim()
  if (!trimmedTitle) return
  emit('submit', trimmedTitle)
}

function handleEnter(event: KeyboardEvent) {
  if (event.shiftKey) return
  event.preventDefault()
  submit()
}
</script>

<template>
  <Teleport to="body">
    <Transition name="quick-add-dialog">
      <div
        v-if="open"
        class="quick-add-dialog__backdrop"
        role="presentation"
        @mousedown.self="emit('close')"
      >
        <section
          class="quick-add-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="board-quick-add-title"
          @keydown.esc="emit('close')"
        >
          <header>
            <div>
              <span>QUICK ADD · {{ boardName }}</span>
              <h2 id="board-quick-add-title">Schnell in die Inbox</h2>
            </div>
            <BaseIconButton label="Quick Add schließen" @click="emit('close')">×</BaseIconButton>
          </header>

          <form @submit.prevent="submit">
            <label for="board-quick-add-note">Was möchtest du festhalten?</label>
            <textarea
              id="board-quick-add-note"
              ref="input"
              v-model="title"
              rows="5"
              maxlength="120"
              placeholder="Kurze Notiz für später …"
              @keydown.enter="handleEnter"
            ></textarea>
            <small>Enter speichert · Shift + Enter fügt eine neue Zeile ein</small>
            <BaseButton variant="primary" type="submit">In die Inbox legen</BaseButton>
          </form>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.quick-add-dialog__backdrop {
  position: fixed;
  z-index: 50;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(47, 45, 37, 0.28);
  backdrop-filter: blur(5px);
}

.quick-add-dialog {
  box-sizing: border-box;
  width: min(520px, 100%);
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface);
  box-shadow: 0 28px 80px rgba(47, 45, 37, 0.24);
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 22px 24px 18px;
  border-bottom: 1px solid var(--line);
}

header span {
  color: var(--accent);
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.14em;
}

h2 {
  margin: 4px 0 0;
  font-family: var(--font-display);
  font-size: 26px;
}

form {
  display: grid;
  gap: 14px;
  padding: 24px;
}

label {
  font-size: 12px;
  font-weight: 800;
}

textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 150px;
  padding: 15px;
  border: 1px solid var(--line);
  border-radius: 14px;
  color: var(--ink);
  font: 18px/1.45 inherit;
  background: var(--page);
  resize: vertical;
}

textarea:focus {
  border-color: var(--accent);
  outline: 3px solid rgba(62, 107, 77, 0.15);
}

small {
  color: var(--ink-soft);
  font-size: 11px;
}

.quick-add-dialog-enter-active,
.quick-add-dialog-leave-active {
  transition: opacity 150ms ease;
}

.quick-add-dialog-enter-active .quick-add-dialog,
.quick-add-dialog-leave-active .quick-add-dialog {
  transition: transform 150ms ease;
}

.quick-add-dialog-enter-from,
.quick-add-dialog-leave-to {
  opacity: 0;
}

.quick-add-dialog-enter-from .quick-add-dialog,
.quick-add-dialog-leave-to .quick-add-dialog {
  transform: translateY(10px) scale(0.98);
}

@media (max-width: 600px) {
  .quick-add-dialog__backdrop {
    align-items: end;
    padding: 0;
  }

  .quick-add-dialog {
    width: 100%;
    border-radius: 20px 20px 0 0;
  }

  textarea {
    min-height: 180px;
  }
}
</style>
