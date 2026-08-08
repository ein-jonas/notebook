<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
    type?: 'button' | 'submit'
    title?: string
  }>(),
  { variant: 'secondary', type: 'button', title: undefined },
)
</script>

<template>
  <button :class="['base-button', `base-button--${variant}`]" :type="type" :title="title">
    <slot />
  </button>
</template>

<style scoped>
.base-button {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 12px;
  font: inherit;
  font-weight: 700;
  color: var(--ink);
  cursor: pointer;
  transition:
    transform 160ms ease,
    box-shadow 160ms ease,
    background 160ms ease;
}

.base-button:hover {
  transform: translateY(-1px);
}

.base-button:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--accent) 30%, transparent);
  outline-offset: 2px;
}

.base-button--primary {
  color: white;
  background: var(--accent);
  box-shadow: 0 8px 20px rgba(59, 78, 60, 0.2);
}

.base-button--secondary {
  border-color: var(--line);
  background: var(--surface);
}

.base-button--ghost {
  background: transparent;
}

.base-button--danger {
  color: #9b2f2f;
  background: #ffe9e5;
}
</style>
