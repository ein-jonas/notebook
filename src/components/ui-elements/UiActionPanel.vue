<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'

import BaseButton from '@/components/atomics/BaseButton.vue'

withDefaults(
  defineProps<{
    headline: string
    cancelLabel?: string
    confirmDisabled?: boolean
    confirmLabel?: string
    confirmVariant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  }>(),
  {
    cancelLabel: 'Abbrechen',
    confirmDisabled: false,
    confirmLabel: 'Bestätigen',
    confirmVariant: 'danger',
  },
)

defineSlots<{
  trigger?(props: { open: () => void }): unknown
  header?(props: { headline: string }): unknown
  default?(): unknown
  footer?(props: { cancel: () => void; confirm: () => void }): unknown
}>()

const model = defineModel<boolean>({ default: false })
const emit = defineEmits<{
  cancel: []
  confirm: []
}>()

function open() {
  model.value = true
}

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
  if (event.key === 'Enter' && model.value) confirm()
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
  <slot name="trigger" :open="open" />

  <Teleport to="body">
    <Transition name="action-panel">
      <div v-if="model" class="action-panel__backdrop" @click.self="cancel">
        <section class="action-panel" role="dialog" aria-modal="true" :aria-label="headline">
          <header class="action-panel__header">
            <slot name="header" :headline="headline">
              <h2>{{ headline }}</h2>
            </slot>
          </header>

          <div class="action-panel__content">
            <slot />
          </div>

          <footer class="action-panel__footer">
            <slot name="footer" :cancel="cancel" :confirm="confirm">
              <BaseButton variant="secondary" @click="cancel">{{ cancelLabel }}</BaseButton>
              <BaseButton :variant="confirmVariant" :disabled="confirmDisabled" @click="confirm">
                {{ confirmLabel }}
              </BaseButton>
            </slot>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.action-panel__backdrop {
  position: fixed;
  z-index: 1000;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(39, 37, 31, 0.42);
  backdrop-filter: blur(3px);
}

.action-panel {
  display: grid;
  grid-template-rows: minmax(2rem, auto) minmax(0, 1fr) minmax(2rem, auto);
  width: min(100%, 480px);
  max-height: min(680px, calc(100vh - 48px));
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface);
  box-shadow: 0 24px 80px rgba(38, 35, 28, 0.25);
}

.action-panel__header,
.action-panel__content,
.action-panel__footer {
  padding: 22px 24px;
}

.action-panel__header {
  border-bottom: 1px solid var(--line);
}

h2 {
  margin: 0;
  font: 800 28px/1.1 var(--font-display);
  letter-spacing: -0.02em;
}

.action-panel__content {
  min-height: 0;
  overflow-y: auto;
  color: var(--ink-soft);
  line-height: 1.55;
}

.action-panel__footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  border-top: 1px solid var(--line);
  background: var(--surface-muted);
}

.action-panel-enter-active,
.action-panel-leave-active {
  transition: opacity 160ms ease;
}

.action-panel-enter-active .action-panel,
.action-panel-leave-active .action-panel {
  transition: transform 160ms ease;
}

.action-panel-enter-from,
.action-panel-leave-to {
  opacity: 0;
}

.action-panel-enter-from .action-panel,
.action-panel-leave-to .action-panel {
  transform: translateY(10px) scale(0.98);
}

@media (max-width: 520px) {
  .action-panel__backdrop {
    align-items: end;
    padding: 12px;
  }

  .action-panel__footer {
    flex-direction: column-reverse;
  }
}
</style>
