<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import BaseIconButton from '@/atomics/BaseIconButton.vue'
import { BoardRenderer } from '@/components/pixi-board/renderer/BoardRenderer'
import type { Point } from '@/components/pixi-board/renderer/types'
import type { PostIt } from '@/types/board'
import { formatHierarchyTree } from '@/utils/noteHierarchy'

const props = defineProps<{
  notes: PostIt[]
  selectedIds: string[]
  editingId: string | null
  selectTitleOnEdit: boolean
  gridVisible: boolean
}>()

const emit = defineEmits<{
  selectionChange: [noteIds: string[]]
  move: [positions: Array<{ id: string; position: Point }>]
  duplicate: [copies: Array<{ sourceId: string; position: Point }>]
  add: [position: Point]
  updateTitle: [noteId: string, title: string]
  editChange: [noteId: string | null]
  toggleGrid: []
}>()

const host = ref<HTMLElement>()
const hierarchyDebug = computed(() =>
  props.notes.some((note) => note.parentId) ? formatHierarchyTree(props.notes) : '',
)
let renderer: BoardRenderer | null = null
let destroyed = false

function syncState() {
  renderer?.setState({
    notes: props.notes,
    selectedIds: props.selectedIds,
    editingId: props.editingId,
    selectTitleOnEdit: props.selectTitleOnEdit,
    gridVisible: props.gridVisible,
  })
}

watch(
  () =>
    [
      props.notes,
      props.selectedIds,
      props.editingId,
      props.selectTitleOnEdit,
      props.gridVisible,
    ] as const,
  syncState,
  { deep: true },
)

onMounted(async () => {
  if (!host.value) return
  const instance = new BoardRenderer(host.value, {
    selectionChange: (noteIds) => emit('selectionChange', noteIds),
    notesMove: (positions) => emit('move', positions),
    notesDuplicate: (copies) => emit('duplicate', copies),
    noteAdd: (position) => emit('add', position),
    titleChange: (noteId, title) => emit('updateTitle', noteId, title),
    editChange: (noteId) => emit('editChange', noteId),
  })
  renderer = instance
  await instance.init()
  if (destroyed) {
    instance.destroy()
    return
  }
  syncState()
})

onBeforeUnmount(() => {
  destroyed = true
  renderer?.destroy()
  renderer = null
})

defineExpose({
  zoomIn: () => renderer?.zoomIn(),
  zoomOut: () => renderer?.zoomOut(),
  resetView: () => renderer?.resetView(),
  getPointerPosition: () => renderer?.getPointerPosition(),
  setGridVisible: (visible: boolean) => renderer?.setGridVisible(visible),
})
</script>

<template>
  <div ref="host" class="pixi-board">
    <p v-if="notes.length === 0" class="pixi-board__empty">
      Doppelklick auf die Fläche – und die erste Idee ist da.
    </p>
    <pre v-if="hierarchyDebug" class="hierarchy-debug">{{ hierarchyDebug }}</pre>
    <div class="pixi-board__zoom">
      <BaseIconButton label="Verkleinern" @click="renderer?.zoomOut()">−</BaseIconButton>
      <BaseIconButton label="Ansicht zurücksetzen" @click="renderer?.resetView()">⌂</BaseIconButton>
      <BaseIconButton label="Vergrößern" @click="renderer?.zoomIn()">＋</BaseIconButton>
    </div>
    <div class="pixi-board__grid">
      <BaseIconButton
        :label="gridVisible ? 'Raster ausblenden' : 'Raster einblenden'"
        @click="emit('toggleGrid')"
      >
        <span class="grid-icon" :class="{ 'grid-icon--off': !gridVisible }"></span>
      </BaseIconButton>
    </div>
  </div>
</template>

<style scoped>
.pixi-board {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: #f3f0e7;
}

.pixi-board :deep(canvas) {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  outline: none;
}

.pixi-board__empty {
  position: absolute;
  z-index: 2;
  top: 50%;
  left: 50%;
  max-width: 340px;
  margin: 0;
  color: var(--ink-soft);
  font-family: var(--font-display);
  font-size: 24px;
  line-height: 1.4;
  text-align: center;
  pointer-events: none;
  transform: translate(-50%, -50%);
}

.hierarchy-debug {
  position: absolute;
  z-index: 10;
  top: 18px;
  left: 18px;
  max-width: min(320px, 35vw);
  max-height: 45%;
  overflow: auto;
  margin: 0;
  padding: 12px 14px;
  border: 1px solid rgba(47, 45, 37, 0.14);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.86);
  box-shadow: 0 8px 24px rgba(47, 45, 37, 0.1);
  color: var(--ink);
  font:
    12px/1.6 ui-monospace,
    SFMono-Regular,
    Consolas,
    monospace;
  pointer-events: none;
  white-space: pre-wrap;
}

.pixi-board__zoom,
.pixi-board__grid {
  position: absolute;
  z-index: 20;
  bottom: 18px;
  display: flex;
  gap: 6px;
}

.pixi-board__zoom {
  left: 18px;
}

.pixi-board__grid {
  right: 18px;
}

.grid-icon {
  width: 18px;
  height: 18px;
  background-image: radial-gradient(currentColor 1.5px, transparent 1.5px);
  background-size: 6px 6px;
}

.grid-icon--off {
  opacity: 0.35;
}
</style>
