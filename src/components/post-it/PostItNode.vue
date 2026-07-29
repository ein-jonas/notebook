<script setup lang="ts">
import type { NodeProps } from '@vue-flow/core'
import { computed, nextTick, ref, watch } from 'vue'

import type { PostIt } from '@/types/board'

const props =
  defineProps<NodeProps<{ note: PostIt; editing: boolean; selectTitleOnEdit: boolean }>>()
const emit = defineEmits<{
  select: [noteId: string]
  updateTitle: [noteId: string, title: string]
  editStarted: [noteId: string]
  editFinished: [noteId: string]
}>()

const note = computed(() => props.data.note)
const titleInput = ref<HTMLTextAreaElement>()
const draftTitle = ref(note.value.title)
const editing = ref(false)

watch(
  () => note.value.title,
  (value) => {
    if (!editing.value) draftTitle.value = value
  },
)

async function enterEditing(selectAll = false) {
  editing.value = true
  draftTitle.value = note.value.title
  await nextTick()
  titleInput.value?.focus()
  if (selectAll) {
    titleInput.value?.select()
  } else {
    const end = draftTitle.value.length
    titleInput.value?.setSelectionRange(end, end)
  }
}

function requestEditing() {
  if (!props.selected) emit('select', note.value.id)
  emit('editStarted', note.value.id)
}

function finishEditing() {
  const title = draftTitle.value.trim() || 'Unbenannte Idee'
  emit('updateTitle', note.value.id, title)
  editing.value = false
  emit('editFinished', note.value.id)
}

function cancelEditing() {
  draftTitle.value = note.value.title
  editing.value = false
  emit('editFinished', note.value.id)
}

function handleTitleClick() {
  if (props.selected) {
    requestEditing()
  } else {
    emit('select', note.value.id)
  }
}

watch(
  () => props.data.editing,
  (value) => {
    if (value && !editing.value) void enterEditing(props.data.selectTitleOnEdit)
    if (!value && editing.value) finishEditing()
  },
  { immediate: true },
)
</script>

<template>
  <article
    class="post-it"
    :class="{ selected }"
    :style="{ '--note-color': note.color }"
    tabindex="0"
    :aria-label="`${note.title} öffnen`"
    @keydown.enter.stop="emit('select', note.id)"
    @dblclick.stop="requestEditing"
  >
    <span class="post-it__pin" aria-hidden="true"></span>
    <textarea
      v-if="editing"
      ref="titleInput"
      v-model="draftTitle"
      class="post-it__title post-it__title-input nodrag"
      maxlength="120"
      aria-label="Titel des Post-its"
      @click.stop
      @dblclick.stop
      @keydown.enter.exact.prevent="finishEditing"
      @keydown.esc.prevent="cancelEditing"
      @blur="finishEditing"
    ></textarea>
    <button
      v-else
      class="post-it__title post-it__title-button"
      type="button"
      title="Titel bearbeiten"
      @click.stop="handleTitleClick"
    >
      {{ note.title }}
    </button>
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

.post-it.selected {
  outline: 3px solid var(--accent);
  outline-offset: 5px;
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

.post-it__title-button,
.post-it__title-input {
  width: 100%;
  padding: 0;
  border: 0;
  color: inherit;
  text-align: left;
  background: transparent;
}

.post-it__title-button {
  cursor: text;
}

.post-it__title-input {
  resize: none;
  outline: 2px dashed rgba(44, 43, 39, 0.35);
  outline-offset: 5px;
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
