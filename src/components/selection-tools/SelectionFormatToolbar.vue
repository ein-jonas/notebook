<script setup lang="ts">
import BaseButton from '@/atomics/BaseButton.vue'

defineProps<{ count: number }>()
const emit = defineEmits<{
  alignGrid: []
  arrangeTable: []
  createHierarchy: []
  delete: []
}>()
</script>

<template>
  <div class="format-toolbar" role="toolbar" aria-label="Auswahl formatieren">
    <span class="format-toolbar__count">{{ count }} ausgewählt</span>
    <BaseButton variant="ghost" title="Auswahl am Raster ausrichten" @click="emit('alignGrid')">
      ⠿ Am Raster
    </BaseButton>
    <BaseButton variant="ghost" title="Auswahl als Tabelle anordnen" @click="emit('arrangeTable')">
      ▦ Als Tabelle
    </BaseButton>
    <BaseButton
      variant="ghost"
      title="Hierarchie aus der räumlichen Anordnung erkennen"
      @click="emit('createHierarchy')"
    >
      ⎇ Hierarchie
    </BaseButton>
    <BaseButton variant="danger" title="Ausgewählte Post-its löschen" @click="emit('delete')">
      Entfernen
    </BaseButton>
  </div>
</template>

<style scoped>
.format-toolbar {
  position: absolute;
  z-index: 8;
  bottom: 18px;
  left: 50%;
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 7px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: color-mix(in srgb, var(--surface) 94%, transparent);
  box-shadow: 0 14px 38px rgba(47, 45, 37, 0.15);
  backdrop-filter: blur(12px);
  transform: translateX(-50%);
}

.format-toolbar__count {
  padding: 0 10px;
  color: var(--ink-soft);
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
}

:deep(.base-button) {
  min-height: 38px;
  padding: 0 11px;
  font-size: 12px;
  white-space: nowrap;
}

@media (max-width: 720px) {
  .format-toolbar {
    max-width: calc(100vw - 24px);
    overflow-x: auto;
  }
}
</style>
