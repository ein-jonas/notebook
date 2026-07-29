<script setup lang="ts">
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import { VueFlow, type Node, type NodeDragEvent } from '@vue-flow/core'
import { computed } from 'vue'

import PostItNode from '@/components/post-it/PostItNode.vue'
import type { PostIt } from '@/types/board'

const props = defineProps<{ notes: PostIt[] }>()
const emit = defineEmits<{
  select: [noteId: string]
  move: [noteId: string, position: { x: number; y: number }]
  add: [position: { x: number; y: number }]
}>()

const nodes = computed<Node[]>(() =>
  props.notes.map((note) => ({
    id: note.id,
    type: 'postIt',
    position: note.position,
    data: { note },
    draggable: true,
    selectable: false,
  })),
)

function handleDragStop(event: NodeDragEvent) {
  emit('move', event.node.id, event.node.position)
}

function handlePaneDoubleClick(event: MouseEvent) {
  const target = event.currentTarget as HTMLElement
  const bounds = target.getBoundingClientRect()
  emit('add', { x: event.clientX - bounds.left - 105, y: event.clientY - bounds.top - 105 })
}
</script>

<template>
  <div class="canvas" @dblclick.self="handlePaneDoubleClick">
    <VueFlow
      :nodes="nodes"
      :min-zoom="0.25"
      :max-zoom="2"
      :default-viewport="{ x: 0, y: 0, zoom: 1 }"
      fit-view-on-init
      @node-drag-stop="handleDragStop"
    >
      <Background :gap="28" :size="1.4" color="#c8c3b6" />
      <Controls position="bottom-left" />
      <template #node-postIt="nodeProps">
        <PostItNode v-bind="nodeProps" @select="emit('select', $event)" />
      </template>
    </VueFlow>
    <p v-if="notes.length === 0" class="canvas__empty">
      Doppelklick auf die Fläche – und die erste Idee ist da.
    </p>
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

:deep(.vue-flow__pane) {
  cursor: crosshair;
}

:deep(.vue-flow__node) {
  border: 0;
  background: transparent;
}
</style>
