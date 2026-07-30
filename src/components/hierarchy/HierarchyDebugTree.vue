<script setup lang="ts">
import { computed, ref } from 'vue'

import type { PostIt } from '@/types/board'
import { buildHierarchyRows, moveHierarchyNode } from '@/utils/noteHierarchy'

const props = defineProps<{ notes: PostIt[] }>()
const emit = defineEmits<{
  change: [patches: Array<{ id: string; parentId: string | null; order: number }>]
}>()

const draggedId = ref<string | null>(null)
const activeDrop = ref<string | null>(null)
const rows = computed(() => buildHierarchyRows(props.notes))

function startDrag(event: DragEvent, noteId: string) {
  draggedId.value = noteId
  event.dataTransfer?.setData('text/plain', noteId)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}

function finishDrag() {
  draggedId.value = null
  activeDrop.value = null
}

function drop(targetId: string, placement: 'before' | 'after' | 'child') {
  if (!draggedId.value) return
  const patches = moveHierarchyNode(props.notes, draggedId.value, targetId, placement)
  if (patches.length > 0) emit('change', patches)
  finishDrag()
}
</script>

<template>
  <aside class="hierarchy-debug" aria-label="Hierarchie-Debugansicht">
    <header>
      <strong>Baum</strong>
      <span>Zwischen = Geschwister · Auf Zeile = Kind</span>
    </header>
    <ol>
      <li v-for="row in rows" :key="row.note.id">
        <div
          class="drop-zone"
          :class="{ 'drop-zone--active': activeDrop === `before:${row.note.id}` }"
          :style="{ marginLeft: `${row.depth * 18}px` }"
          @dragenter.prevent="activeDrop = `before:${row.note.id}`"
          @dragover.prevent
          @drop.prevent="drop(row.note.id, 'before')"
        ></div>
        <div
          class="tree-row"
          :class="{
            'tree-row--dragging': draggedId === row.note.id,
            'tree-row--target': activeDrop === `child:${row.note.id}`,
          }"
          :style="{ paddingLeft: `${10 + row.depth * 18}px` }"
          draggable="true"
          @dragstart="startDrag($event, row.note.id)"
          @dragend="finishDrag"
          @dragenter.prevent="activeDrop = `child:${row.note.id}`"
          @dragover.prevent
          @drop.prevent="drop(row.note.id, 'child')"
        >
          <span aria-hidden="true">⋮⋮</span>
          {{ row.note.title || 'Ohne Titel' }}
        </div>
      </li>
      <li v-if="rows.length > 0">
        <div
          class="drop-zone drop-zone--last"
          :class="{ 'drop-zone--active': activeDrop === 'after:last' }"
          :style="{ marginLeft: `${rows.at(-1)!.depth * 18}px` }"
          @dragenter.prevent="activeDrop = 'after:last'"
          @dragover.prevent
          @drop.prevent="drop(rows.at(-1)!.note.id, 'after')"
        ></div>
      </li>
    </ol>
  </aside>
</template>

<style scoped>
.hierarchy-debug {
  position: absolute;
  z-index: 30;
  top: 18px;
  left: 18px;
  width: min(330px, 38vw);
  max-height: 55%;
  overflow: auto;
  border: 1px solid rgba(47, 45, 37, 0.14);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 8px 24px rgba(47, 45, 37, 0.12);
  color: var(--ink);
  backdrop-filter: blur(12px);
}

header {
  position: sticky;
  z-index: 1;
  top: 0;
  display: grid;
  gap: 2px;
  padding: 10px 12px 8px;
  border-bottom: 1px solid rgba(47, 45, 37, 0.1);
  background: rgba(255, 255, 255, 0.94);
}

header strong {
  font-size: 12px;
}

header span {
  color: var(--ink-soft);
  font-size: 9px;
}

ol {
  margin: 0;
  padding: 6px;
  list-style: none;
}

.tree-row {
  display: flex;
  min-height: 30px;
  align-items: center;
  gap: 7px;
  padding-right: 10px;
  border: 1px solid transparent;
  border-radius: 7px;
  font:
    12px/1.3 ui-monospace,
    SFMono-Regular,
    Consolas,
    monospace;
  cursor: grab;
  user-select: none;
}

.tree-row:hover {
  background: rgba(82, 120, 255, 0.07);
}

.tree-row--target {
  border-color: rgba(82, 120, 255, 0.7);
  background: rgba(82, 120, 255, 0.12);
}

.tree-row--dragging {
  opacity: 0.35;
}

.tree-row > span {
  color: var(--ink-soft);
  font-size: 10px;
}

.drop-zone {
  height: 8px;
  border-radius: 3px;
}

.drop-zone--active {
  background: #5278ff;
}

.drop-zone--last {
  height: 8px;
}
</style>
