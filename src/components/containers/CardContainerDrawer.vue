<script setup lang="ts">
import BaseButton from '@/components/atomics/BaseButton.vue'
import BaseIconButton from '@/components/atomics/BaseIconButton.vue'
import type { PostIt } from '@/types/board'

withDefaults(defineProps<{ title: string; notes: PostIt[]; canExplode?: boolean }>(), {
  canExplode: false,
})
const emit = defineEmits<{
  close: []
  place: [noteId: string]
  edit: [noteId: string]
  delete: [noteId: string]
  explode: []
}>()

function startDrag(event: DragEvent, noteId: string) {
  event.dataTransfer?.setData('application/x-pinboard-note', noteId)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}
</script>

<template>
  <aside class="container-drawer" :aria-label="title">
    <header>
      <div>
        <span>STAGING AREA</span>
        <h2>{{ title }}</h2>
      </div>
      <BaseIconButton label="Liste schließen" @click="emit('close')">×</BaseIconButton>
    </header>

    <div v-if="notes.length > 0" class="note-list">
      <article
        v-for="note in notes"
        :key="note.id"
        class="staged-note"
        :style="{ '--note-color': note.color }"
        draggable="true"
        @dragstart="startDrag($event, note.id)"
      >
        <strong>{{ note.title }}</strong>
        <div>
          <div class="staged-note__actions">
            <BaseButton variant="ghost" @click="emit('edit', note.id)">Bearbeiten</BaseButton>
            <BaseButton variant="ghost" @click="emit('place', note.id)">Aufs Board</BaseButton>
          </div>
          <button type="button" aria-label="Post-it löschen" @click="emit('delete', note.id)">
            ×
          </button>
        </div>
      </article>
    </div>
    <div v-else class="empty-state">
      <strong>Alles einsortiert.</strong>
      <p>Quick-Add-Notizen erscheinen automatisch hier.</p>
    </div>

    <footer>
      <span>Ziehe eine Karte direkt aus dieser Liste auf das Board.</span>
      <BaseButton v-if="canExplode" variant="secondary" @click="emit('explode')">
        Stapel auflösen
      </BaseButton>
    </footer>
  </aside>
</template>

<style scoped>
.container-drawer {
  z-index: 12;
  display: flex;
  width: min(390px, 100vw);
  min-height: 0;
  flex-direction: column;
  border-left: 1px solid var(--line);
  background: var(--surface);
  box-shadow: -18px 0 50px rgba(56, 54, 45, 0.12);
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 20px 22px;
  border-bottom: 1px solid var(--line);
}

header span {
  color: var(--ink-soft);
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.14em;
}

h2 {
  margin: 3px 0 0;
  font-family: var(--font-display);
  font-size: 25px;
}

.note-list {
  display: grid;
  overflow-y: auto;
  gap: 12px;
  padding: 18px;
}

.staged-note {
  display: grid;
  min-height: 94px;
  align-content: space-between;
  gap: 16px;
  padding: 16px;
  border: 1px solid rgba(47, 45, 37, 0.1);
  border-radius: 12px;
  background: var(--note-color);
  box-shadow: 0 7px 18px rgba(47, 45, 37, 0.09);
  cursor: grab;
}

.staged-note strong {
  line-height: 1.35;
}

.staged-note > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.staged-note__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.staged-note button:not(.base-button) {
  border: 0;
  color: var(--ink-soft);
  font-size: 20px;
  background: transparent;
  cursor: pointer;
}

.empty-state {
  display: grid;
  flex: 1;
  place-content: center;
  gap: 6px;
  padding: 36px;
  text-align: center;
}

.empty-state p,
footer {
  margin: 0;
  color: var(--ink-soft);
  font-size: 12px;
}

footer {
  display: grid;
  gap: 10px;
  padding: 15px 20px;
  border-top: 1px solid var(--line);
  text-align: center;
}
</style>
