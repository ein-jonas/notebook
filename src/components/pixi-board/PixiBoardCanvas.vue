<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import BaseIconButton from '@/atomics/BaseIconButton.vue'
import { BoardRenderer } from '@/components/pixi-board/renderer/BoardRenderer'
import type { NoteMove, Point, StackRenderData } from '@/components/pixi-board/renderer/types'
import type { BoardImage, PostIt } from '@/types/board'

const props = defineProps<{
  notes: PostIt[]
  images: BoardImage[]
  stacks: StackRenderData[]
  selectedIds: string[]
  selectedImageId: string | null
  editingId: string | null
  selectTitleOnEdit: boolean
  gridVisible: boolean
}>()

const emit = defineEmits<{
  selectionChange: [noteIds: string[]]
  move: [positions: NoteMove[]]
  duplicate: [copies: Array<{ sourceId: string; position: Point }>]
  add: [position: Point]
  updateTitle: [noteId: string, title: string]
  editChange: [noteId: string | null]
  placeNote: [noteId: string, position: Point]
  stackCreate: [noteIds: string[], position: Point]
  stackAdd: [noteId: string, stackId: string]
  stackMove: [stackId: string, position: Point]
  stackOpen: [stackId: string]
  imageSelect: [imageId: string | null]
  imageMove: [imageId: string, position: Point]
  imageResize: [imageId: string, size: { width: number; height: number }]
  toggleGrid: []
}>()

const host = ref<HTMLElement>()
let renderer: BoardRenderer | null = null
let destroyed = false

function syncState() {
  renderer?.setState({
    notes: props.notes,
    images: props.images,
    stacks: props.stacks,
    selectedIds: props.selectedIds,
    selectedImageId: props.selectedImageId,
    editingId: props.editingId,
    selectTitleOnEdit: props.selectTitleOnEdit,
    gridVisible: props.gridVisible,
  })
}

function handleDrop(event: DragEvent) {
  const noteId = event.dataTransfer?.getData('application/x-pinboard-note')
  if (!noteId || !host.value || !renderer) return
  const bounds = host.value.getBoundingClientRect()
  const point = renderer.getWorldPosition({
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top,
  })
  emit('placeNote', noteId, { x: point.x - 105, y: point.y - 105 })
}

watch(
  () =>
    [
      props.notes,
      props.images,
      props.stacks,
      props.selectedIds,
      props.selectedImageId,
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
    stackCreate: (noteIds, position) => emit('stackCreate', noteIds, position),
    stackAdd: (noteId, stackId) => emit('stackAdd', noteId, stackId),
    stackMove: (stackId, position) => emit('stackMove', stackId, position),
    stackOpen: (stackId) => emit('stackOpen', stackId),
    imageSelect: (imageId) => emit('imageSelect', imageId),
    imageMove: (imageId, position) => emit('imageMove', imageId, position),
    imageResize: (imageId, size) => emit('imageResize', imageId, size),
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
  <div ref="host" class="pixi-board" @dragover.prevent @drop.prevent="handleDrop">
    <p
      v-if="notes.length === 0 && images.length === 0 && stacks.length === 0"
      class="pixi-board__empty"
    >
      Doppelklick auf die Fläche – und die erste Idee ist da.
    </p>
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
  overscroll-behavior: none;
  background: #f3f0e7;
}

.pixi-board :deep(canvas) {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  outline: none;
  touch-action: none;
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
