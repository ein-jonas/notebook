<script setup lang="ts">
import { computed } from 'vue'

import type { Board, BoardHistoryEntry } from '@/types/board'

const props = defineProps<{ board: Board }>()

const entries = computed(() => [...props.board.history].reverse())
const deletedNames = computed(
  () =>
    new Map(
      props.board.history
        .filter((entry) => entry.action === 'deleted' && entry.payload)
        .map((entry) => [entry.entityId, entry.payload!]),
    ),
)

function entityName(entry: BoardHistoryEntry) {
  if (entry.entityType === 'board') return props.board.name
  if (entry.entityType === 'note') {
    return (
      props.board.notes.find((note) => note.id === entry.entityId)?.title ||
      deletedNames.value.get(entry.entityId) ||
      'Unbenannte Karte'
    )
  }
  if (entry.entityType === 'container') {
    return (
      props.board.containers.find((container) => container.id === entry.entityId)?.title ||
      deletedNames.value.get(entry.entityId) ||
      'Unbenannter Bereich'
    )
  }
  return deletedNames.value.get(entry.entityId) || 'Bild'
}

function entityIcon(type: BoardHistoryEntry['entityType']) {
  return { board: '▦', container: '▰', image: '▧', note: '◆' }[type]
}

function formattedDate(value: string) {
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('de-DE').format(date)
}

function actionText(entry: BoardHistoryEntry) {
  const labels: Record<string, string> = {
    created: 'wurde erstellt',
    deleted: 'wurde gelöscht',
    status_changed: `hat jetzt den Status „${entry.payload || 'Offen'}“`,
    date_changed: entry.payload
      ? `ist jetzt für den ${formattedDate(entry.payload)} geplant`
      : 'hat kein Fälligkeitsdatum mehr',
    priority_changed: `hat jetzt die Priorität „${entry.payload || 'Mittel'}“`,
  }
  return labels[entry.action]
}

function timeLabel(value: string) {
  return new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' }).format(
    new Date(value),
  )
}

function dateLabel(value: string) {
  return new Intl.DateTimeFormat('de-DE', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(new Date(value))
}
</script>

<template>
  <p v-if="entries.length === 0" class="history-empty">Noch keine Aktivitäten vorhanden.</p>
  <ol v-else class="history-list">
    <li v-for="(entry, index) in entries" :key="`${entry.occurredAt}-${index}`">
      <p
        v-if="
          index === 0 || dateLabel(entry.occurredAt) !== dateLabel(entries[index - 1].occurredAt)
        "
        class="history-date"
      >
        {{ dateLabel(entry.occurredAt) }}
      </p>
      <div class="history-entry">
        <span class="history-icon" aria-hidden="true">{{ entityIcon(entry.entityType) }}</span>
        <p>
          <strong>{{ entityName(entry) }}</strong> {{ actionText(entry) }}
        </p>
        <time :datetime="entry.occurredAt">{{ timeLabel(entry.occurredAt) }} Uhr</time>
      </div>
    </li>
  </ol>
</template>

<style scoped>
.history-list {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.history-date {
  margin: 20px 0 8px;
  color: var(--ink-soft);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

li:first-child .history-date {
  margin-top: 0;
}

.history-entry {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 12px;
  background: var(--surface-muted);
}

.history-entry p,
.history-empty {
  margin: 0;
}

.history-icon {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 9px;
  color: var(--accent);
  background: var(--surface);
}

time {
  color: var(--ink-soft);
  font-size: 12px;
  white-space: nowrap;
}

@media (max-width: 520px) {
  .history-entry {
    grid-template-columns: 34px minmax(0, 1fr);
  }

  time {
    grid-column: 2;
  }
}
</style>
