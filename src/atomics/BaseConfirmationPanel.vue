<script setup lang="ts">
import { onBeforeUnmount, useId, watch } from 'vue'

import BaseButton from '@/atomics/BaseButton.vue'

defineProps<{
  headline: string
}>()

const model = defineModel<boolean>({ required: true })
const headingId = useId()
const emit = defineEmits<{
  cancel: []
  confirm: []
}>()

function cancel() {
  model.value = false
  emit('cancel')
}

function confirm() {
  model.value = false
  emit('confirm')
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && model.value) cancel()
}

watch(
  model,
  (open) => {
    document.body.style.overflow = open ? 'hidden' : ''
  },
  { immediate: true },
)

window.addEventListener('keydown', handleKeydown)
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="confirmation-panel">
      <div v-if="model" class="confirmation-panel__backdrop" @click.self="cancel">
        <section
          class="confirmation-panel"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="headingId"
        >
          <header>
            <h2 :id="headingId">{{ headline }}</h2>
          </header>

          <div class="confirmation-panel__content">
            <slot />
          </div>

          <footer>
            <BaseButton variant="secondary" @click="cancel">Abbrechen</BaseButton>
            <BaseButton variant="danger" @click="confirm">Bestätigen</BaseButton>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.confirmation-panel__backdrop {
  position: fixed;
  z-index: 1000;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(39, 37, 31, 0.42);
  backdrop-filter: blur(3px);
}

.confirmation-panel {
  display: grid;
  width: min(100%, 480px);
  max-height: min(680px, calc(100vh - 48px));
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface);
  box-shadow: 0 24px 80px rgba(38, 35, 28, 0.25);
}

header,
.confirmation-panel__content,
footer {
  padding: 22px 24px;
}

header {
  border-bottom: 1px solid var(--line);
}

h2 {
  margin: 0;
  font: 800 28px/1.1 var(--font-display);
  letter-spacing: -0.02em;
}

.confirmation-panel__content {
  overflow-y: auto;
  color: var(--ink-soft);
  line-height: 1.55;
}

footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  border-top: 1px solid var(--line);
  background: var(--surface-muted);
}

.confirmation-panel-enter-active,
.confirmation-panel-leave-active {
  transition: opacity 160ms ease;
}

.confirmation-panel-enter-active .confirmation-panel,
.confirmation-panel-leave-active .confirmation-panel {
  transition: transform 160ms ease;
}

.confirmation-panel-enter-from,
.confirmation-panel-leave-to {
  opacity: 0;
}

.confirmation-panel-enter-from .confirmation-panel,
.confirmation-panel-leave-to .confirmation-panel {
  transform: translateY(10px) scale(0.98);
}

@media (max-width: 520px) {
  .confirmation-panel__backdrop {
    align-items: end;
    padding: 12px;
  }

  footer {
    flex-direction: column-reverse;
  }
}
</style>
