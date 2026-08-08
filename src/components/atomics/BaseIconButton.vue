<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <button class="icon-button" type="button" :aria-label="label" :title="label">
    <slot />
  </button>
</template>

<style scoped>
.icon-button {
  display: inline-grid;
  width: 40px;
  height: 40px;
  padding: 0;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 12px;
  color: var(--ink);
  background: var(--surface);
  cursor: pointer;
}

.icon-button:hover {
  background: var(--surface-muted);
}

.icon-button:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--accent) 30%, transparent);
}
</style>
