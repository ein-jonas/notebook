<script setup lang="ts">
import type { NodeProps } from '@vue-flow/core'
import { computed } from 'vue'

import type { PostIt } from '@/types/board'

const props = defineProps<NodeProps<{ note: PostIt }>>()
const emit = defineEmits<{ select: [noteId: string] }>()

const note = computed(() => props.data.note)
</script>

<template>
  <article
    class="post-it"
    :style="{ '--note-color': note.color }"
    tabindex="0"
    :aria-label="`${note.title} öffnen`"
    @click.stop="emit('select', note.id)"
    @keydown.enter.stop="emit('select', note.id)"
  >
    <span class="post-it__pin" aria-hidden="true"></span>
    <p class="post-it__title">{{ note.title }}</p>
    <footer class="post-it__footer">
      <span v-if="note.priority === 'high'" class="post-it__priority">Hohe Prio</span>
      <span>{{
        note.status === 'done' ? 'Erledigt' : note.status === 'in-progress' ? 'Läuft' : 'Offen'
      }}</span>
    </footer>
  </article>
</template>

<style scoped>
.post-it {
  box-sizing: border-box;
  display: flex;
  width: 210px;
  height: 210px;
  flex-direction: column;
  padding: 28px 22px 18px;
  border: 0;
  color: #2c2b27;
  background:
    linear-gradient(135deg, transparent 0 95%, rgba(0, 0, 0, 0.08) 95%), var(--note-color);
  box-shadow: 0 16px 30px rgba(71, 62, 41, 0.15);
  cursor: grab;
  transform: rotate(-0.6deg);
  transition:
    transform 160ms ease,
    box-shadow 160ms ease;
}

.post-it:hover,
.post-it:focus-visible {
  box-shadow: 0 20px 35px rgba(71, 62, 41, 0.22);
  outline: none;
  transform: rotate(0deg) translateY(-3px);
}

.post-it__pin {
  position: absolute;
  top: 12px;
  left: 50%;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgba(70, 63, 45, 0.35);
  transform: translateX(-50%);
}

.post-it__title {
  overflow: hidden;
  flex: 1;
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 700;
  line-height: 1.18;
  overflow-wrap: anywhere;
}

.post-it__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.65;
}

.post-it__priority {
  color: #a83a2b;
}
</style>
