<script setup lang="ts">
import { Controls } from '@vue-flow/controls'
import { VueFlow, useVueFlow, type Node, type NodeChange, type NodeDragEvent } from '@vue-flow/core'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import BaseIconButton from '@/atomics/BaseIconButton.vue'
import PostItNode from '@/components/post-it/PostItNode.vue'
import type { PostIt } from '@/types/board'

const NOTE_SIZE = 210
const SNAP_DISTANCE = 24

const props = defineProps<{
  notes: PostIt[]
  selectedIds: string[]
  editingId: string | null
  selectTitleOnEdit: boolean
  gridVisible: boolean
}>()
const emit = defineEmits<{
  selectionChange: [noteIds: string[]]
  move: [noteId: string, position: { x: number; y: number }]
  add: [position: { x: number; y: number }]
  duplicate: [noteIds: string[]]
  updateTitle: [noteId: string, title: string]
  editStarted: [noteId: string]
  editFinished: [noteId: string]
  canvasClick: []
  toggleGrid: []
}>()

const flowNodes = ref<Node[]>([])
const { screenToFlowCoordinate } = useVueFlow()
const shiftPressed = ref(false)
let duplicateIds: string[] = []

function updateShiftState(event: KeyboardEvent) {
  shiftPressed.value = event.shiftKey
}

function clearShiftState() {
  shiftPressed.value = false
}

onMounted(() => {
  window.addEventListener('keydown', updateShiftState)
  window.addEventListener('keyup', updateShiftState)
  window.addEventListener('blur', clearShiftState)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', updateShiftState)
  window.removeEventListener('keyup', updateShiftState)
  window.removeEventListener('blur', clearShiftState)
})

watch(
  () => [props.notes, props.selectedIds, props.editingId, props.selectTitleOnEdit] as const,
  () => {
    flowNodes.value = props.notes.map((note) => ({
      id: note.id,
      type: 'postIt',
      position: note.position,
      data: {
        note,
        editing: props.editingId === note.id,
        selectTitleOnEdit: props.selectTitleOnEdit,
      },
      draggable: true,
      selectable: true,
      selected: props.selectedIds.includes(note.id),
    }))
  },
  { deep: true, immediate: true },
)

async function handleNodesChange(changes: NodeChange[]) {
  if (!changes.some((change) => change.type === 'select')) return
  await nextTick()
  emit(
    'selectionChange',
    flowNodes.value.filter((node) => node.selected).map((node) => node.id),
  )
}

function anchors(value: number) {
  return [value, value + NOTE_SIZE / 2, value + NOTE_SIZE]
}

function getSnapDelta(nodes: Node[]) {
  const movingIds = new Set(nodes.map((node) => node.id))
  const staticNotes = props.notes.filter((note) => !movingIds.has(note.id))
  let bestX = SNAP_DISTANCE + 1
  let bestY = SNAP_DISTANCE + 1
  let deltaX = 0
  let deltaY = 0

  for (const moving of nodes) {
    for (const fixed of staticNotes) {
      for (const sourceX of anchors(moving.position.x)) {
        for (const targetX of anchors(fixed.position.x)) {
          const distance = targetX - sourceX
          if (Math.abs(distance) < bestX) {
            bestX = Math.abs(distance)
            deltaX = distance
          }
        }
      }
      for (const sourceY of anchors(moving.position.y)) {
        for (const targetY of anchors(fixed.position.y)) {
          const distance = targetY - sourceY
          if (Math.abs(distance) < bestY) {
            bestY = Math.abs(distance)
            deltaY = distance
          }
        }
      }
    }
  }

  return {
    x: bestX <= SNAP_DISTANCE ? deltaX : 0,
    y: bestY <= SNAP_DISTANCE ? deltaY : 0,
  }
}

function handleDragStart(event: NodeDragEvent) {
  if (!shiftPressed.value && !(event.event as MouseEvent).shiftKey) {
    duplicateIds = []
    return
  }
  const draggedIds = event.nodes.length > 0 ? event.nodes.map((node) => node.id) : [event.node.id]
  duplicateIds =
    props.selectedIds.includes(event.node.id) && props.selectedIds.length > 1
      ? [...props.selectedIds]
      : draggedIds
}

function handleDrag(event: NodeDragEvent) {
  const movedNodes = event.nodes.length > 0 ? event.nodes : [event.node]
  const snap = getSnapDelta(movedNodes)
  if (snap.x === 0 && snap.y === 0) return

  movedNodes.forEach((node) => {
    node.position = {
      x: node.position.x + snap.x,
      y: node.position.y + snap.y,
    }
  })
}

function handleDragStop(event: NodeDragEvent) {
  const movedNodes = event.nodes.length > 0 ? event.nodes : [event.node]
  if (duplicateIds.length > 0) emit('duplicate', duplicateIds)
  duplicateIds = []
  const snap = getSnapDelta(movedNodes)
  movedNodes.forEach((node) => {
    emit('move', node.id, {
      x: node.position.x + snap.x,
      y: node.position.y + snap.y,
    })
  })
}

function handleCanvasDoubleClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (target.closest('.vue-flow__node, .vue-flow__controls, button, input, textarea')) return
  const position = screenToFlowCoordinate({ x: event.clientX, y: event.clientY })
  emit('add', { x: position.x - NOTE_SIZE / 2, y: position.y - NOTE_SIZE / 2 })
}

function handleUpdateTitle(noteId: string, title: string) {
  emit('updateTitle', noteId, title)
}
</script>

<template>
  <div
    class="canvas"
    :class="{ 'canvas--grid': gridVisible }"
    @dblclick.capture="handleCanvasDoubleClick"
  >
    <VueFlow
      v-model:nodes="flowNodes"
      :min-zoom="0.25"
      :max-zoom="2"
      :default-viewport="{ x: 0, y: 0, zoom: 1 }"
      :zoom-on-double-click="false"
      :multi-selection-key-code="['Control', 'Meta']"
      :selection-key-code="null"
      fit-view-on-init
      @nodes-change="handleNodesChange"
      @pane-click="emit('canvasClick')"
      @node-drag-start="handleDragStart"
      @node-drag="handleDrag"
      @node-drag-stop="handleDragStop"
    >
      <Controls position="bottom-left" />
      <template #node-postIt="nodeProps">
        <PostItNode
          v-bind="nodeProps"
          @select="emit('selectionChange', [$event])"
          @update-title="handleUpdateTitle"
          @edit-started="emit('editStarted', $event)"
          @edit-finished="emit('editFinished', $event)"
        />
      </template>
    </VueFlow>
    <p v-if="notes.length === 0" class="canvas__empty">
      Doppelklick auf die Fläche – und die erste Idee ist da.
    </p>
    <div class="canvas__grid-toggle">
      <BaseIconButton
        :label="gridVisible ? 'Raster ausblenden' : 'Raster einblenden'"
        @click="emit('toggleGrid')"
      >
        <span
          class="grid-icon"
          :class="{ 'grid-icon--off': !gridVisible }"
          aria-hidden="true"
        ></span>
      </BaseIconButton>
    </div>
  </div>
</template>

<style scoped>
.canvas {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: #f3f0e7;
}

.canvas--grid {
  background-image: radial-gradient(#c8c3b6 1.4px, transparent 1.4px);
  background-size: 28px 28px;
}

.canvas__empty {
  position: absolute;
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

.canvas__grid-toggle {
  position: absolute;
  right: 18px;
  bottom: 18px;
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

:deep(.vue-flow__pane) {
  cursor: crosshair;
}

:deep(.vue-flow__node) {
  border: 0;
  background: transparent;
}

:deep(.vue-flow__nodesselection-rect) {
  border: 1px solid var(--accent);
  background: color-mix(in srgb, var(--accent) 8%, transparent);
}
</style>
