<script setup lang="ts">
import StarterKit from '@tiptap/starter-kit'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { computed, onBeforeUnmount, ref, watch } from 'vue'

import BaseButton from '@/components/atomics/BaseButton.vue'
import BaseIconButton from '@/components/atomics/BaseIconButton.vue'
import { NOTE_COLORS, type PostIt } from '@/types/board'

const props = defineProps<{ notes: PostIt[] }>()
const emit = defineEmits<{
  close: []
  update: [patch: Partial<PostIt>]
  delete: []
  editStart: []
  editEnd: []
}>()

const note = computed(() => props.notes[0])
const isMultiple = computed(() => props.notes.length > 1)
const titleDraft = ref(note.value?.title ?? '')
const titleInput = ref<HTMLTextAreaElement>()
const titleFocused = ref(false)
const titleOwnerId = ref<string | null>(null)

function commonValue<Key extends keyof PostIt>(key: Key): PostIt[Key] | '' {
  const first = props.notes[0]?.[key]
  return props.notes.every((item) => item[key] === first) ? (first ?? '') : ''
}

const editor = useEditor({
  content: note.value?.details ?? '',
  extensions: [StarterKit],
  editorProps: { attributes: { class: 'editor-content' } },
  onFocus: () => emit('editStart'),
  onBlur: () => {
    commitDetails()
    emit('editEnd')
  },
})

watch(
  () => note.value?.id,
  () => {
    titleFocused.value = false
    titleOwnerId.value = null
    titleDraft.value = note.value?.title ?? ''
    editor.value?.commands.setContent(note.value?.details ?? '')
  },
)

watch(
  () => note.value?.title,
  (title) => {
    if (!titleFocused.value) titleDraft.value = title ?? ''
  },
)

function handleTitleFocus() {
  if (!note.value) return
  titleFocused.value = true
  titleOwnerId.value = note.value.id
  emit('editStart')
}

function handleTitleInput() {
  const ownsEdit =
    titleFocused.value &&
    document.activeElement === titleInput.value &&
    note.value?.id === titleOwnerId.value
  if (ownsEdit) emit('update', { title: titleDraft.value })
}

function handleTitleBlur() {
  if (note.value?.id === titleOwnerId.value) commitTitle()
  titleFocused.value = false
  titleOwnerId.value = null
  emit('editEnd')
}

function commitTitle() {
  if (!note.value || titleDraft.value === note.value.title) return
  emit('update', { title: titleDraft.value })
}

function commitDetails() {
  if (!note.value || !editor.value) return
  const details = editor.value.getHTML()
  if (details !== note.value.details) emit('update', { details })
}

function closePanel() {
  commitTitle()
  commitDetails()
  emit('close')
}

onBeforeUnmount(() => {
  emit('editEnd')
  editor.value?.destroy()
})
</script>

<template>
  <aside class="panel" aria-label="Post-it Details">
    <header class="panel__header">
      <div>
        <span class="eyebrow">
          {{ isMultiple ? `${notes.length} Post-its ausgewählt` : 'Post-it Details' }}
        </span>
        <h2>{{ isMultiple ? 'Auswahl bearbeiten' : 'Notiz bearbeiten' }}</h2>
      </div>
      <BaseIconButton label="Seitenpanel schließen" @click="closePanel">×</BaseIconButton>
    </header>

    <div class="panel__body">
      <label v-if="!isMultiple && note" class="field">
        <span>Titel</span>
        <textarea
          ref="titleInput"
          v-model="titleDraft"
          rows="3"
          maxlength="120"
          @focus="handleTitleFocus"
          @input="handleTitleInput"
          @blur="handleTitleBlur"
        ></textarea>
      </label>

      <fieldset class="field">
        <legend>Farbe</legend>
        <div class="swatches">
          <button
            v-for="color in NOTE_COLORS"
            :key="color"
            class="swatch"
            :class="{ 'swatch--active': commonValue('color') === color }"
            :style="{ backgroundColor: color }"
            type="button"
            :aria-label="`Farbe ${color} wählen`"
            @click="emit('update', { color })"
          ></button>
        </div>
      </fieldset>

      <div class="field-row">
        <label class="field">
          <span>Priorität</span>
          <select
            :value="commonValue('priority')"
            @change="
              emit('update', {
                priority: ($event.target as HTMLSelectElement).value as PostIt['priority'],
              })
            "
          >
            <option value="low">Niedrig</option>
            <option value="medium">Mittel</option>
            <option value="high">Hoch</option>
          </select>
        </label>
        <label class="field">
          <span>Status</span>
          <select
            :value="commonValue('status')"
            @change="
              emit('update', {
                status: ($event.target as HTMLSelectElement).value as PostIt['status'],
              })
            "
          >
            <option value="open">Offen</option>
            <option value="in-progress">In Arbeit</option>
            <option value="done">Erledigt</option>
          </select>
        </label>
      </div>

      <label class="field">
        <span>Fällig am</span>
        <input
          type="date"
          :value="commonValue('dueDate')"
          aria-label="Fälligkeitsdatum"
          @change="emit('update', { dueDate: ($event.target as HTMLInputElement).value })"
        />
      </label>

      <div v-if="!isMultiple" class="field">
        <span>Notizen</span>
        <div class="editor-toolbar" aria-label="Textformatierung">
          <button
            type="button"
            :class="{ active: editor?.isActive('bold') }"
            @click="editor?.chain().focus().toggleBold().run()"
          >
            Fett
          </button>
          <button
            type="button"
            :class="{ active: editor?.isActive('bulletList') }"
            @click="editor?.chain().focus().toggleBulletList().run()"
          >
            Liste
          </button>
        </div>
        <EditorContent :editor="editor" />
      </div>
    </div>

    <footer class="panel__footer">
      <BaseButton variant="danger" @click="emit('delete')">
        {{ isMultiple ? `${notes.length} Post-its löschen` : 'Post-it löschen' }}
      </BaseButton>
      <BaseButton variant="primary" @click="closePanel">Fertig</BaseButton>
    </footer>
  </aside>
</template>

<style scoped>
.panel {
  z-index: 10;
  display: flex;
  width: min(420px, 100vw);
  min-height: 0;
  flex-direction: column;
  border-left: 1px solid var(--line);
  background: var(--surface);
  box-shadow: -18px 0 50px rgba(56, 54, 45, 0.1);
}

.panel__header,
.panel__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 20px 24px;
  border-bottom: 1px solid var(--line);
}

.panel__footer {
  border-top: 1px solid var(--line);
  border-bottom: 0;
}

.panel__header h2 {
  margin: 3px 0 0;
  font-family: var(--font-display);
  font-size: 24px;
}

.eyebrow {
  color: var(--ink-soft);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.panel__body {
  display: grid;
  overflow-y: auto;
  gap: 22px;
  padding: 24px;
}

.field,
.field-row {
  display: grid;
  gap: 8px;
}

.field-row {
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.field {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.field > span,
.field legend {
  color: var(--ink-soft);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

textarea,
select,
input {
  box-sizing: border-box;
  width: 100%;
  padding: 11px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  font: inherit;
  color: var(--ink);
  background: white;
}

textarea {
  resize: vertical;
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 700;
}

.swatches {
  display: flex;
  gap: 10px;
}

.swatch {
  width: 34px;
  height: 34px;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
}

.swatch--active {
  border-color: var(--ink);
  box-shadow: 0 0 0 3px white inset;
}

.editor-toolbar {
  display: flex;
  gap: 6px;
  padding: 7px;
  border: 1px solid var(--line);
  border-bottom: 0;
  border-radius: 10px 10px 0 0;
  background: var(--surface-muted);
}

.editor-toolbar button {
  padding: 5px 9px;
  border: 0;
  border-radius: 6px;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  background: transparent;
  cursor: pointer;
}

.editor-toolbar button.active {
  color: white;
  background: var(--accent);
}

:deep(.editor-content) {
  min-height: 150px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 0 0 10px 10px;
  outline: none;
}

:deep(.editor-content p) {
  margin: 0 0 8px;
}

@media (max-width: 720px) {
  .panel {
    position: absolute;
    inset: 0 0 0 auto;
  }
}
</style>
