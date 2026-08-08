<script setup lang="ts">
import { useDatahortStore } from '@/stores/datahort'

const datahort = useDatahortStore()
</script>

<template>
  <div class="datahort-config-fields">
    <div v-if="datahort.connected" class="session session--active" role="status">
      <span>Verbunden</span>
      <strong>
        {{
          datahort.appCreated
            ? 'Die App „notebook“ wurde angelegt.'
            : 'Die App „notebook“ ist vorhanden.'
        }}
      </strong>
    </div>

    <label>
      <span>Datahort-Adresse</span>
      <input
        v-model="datahort.config.url"
        type="url"
        required
        placeholder="https://datahort.example.com"
        :disabled="datahort.connecting"
      />
      <small>Die Adresse, unter der dein Datahort erreichbar ist.</small>
    </label>

    <label>
      <span>Dein Name</span>
      <input
        v-model="datahort.config.userName"
        type="text"
        required
        autocomplete="username"
        placeholder="Zum Beispiel Jonas"
        :disabled="datahort.connecting"
      />
      <small>Wird als Datahort-Nutzerkennung verwendet.</small>
    </label>

    <p v-if="datahort.error" class="error" role="alert">
      Verbindung fehlgeschlagen: {{ datahort.error }}
    </p>
    <p v-else-if="datahort.syncError" class="error" role="alert">
      Synchronisierung fehlgeschlagen: {{ datahort.syncError }}
    </p>

    <aside class="details">
      <strong>Was wird eingerichtet?</strong>
      <p>
        Notebook prüft zuerst die Verbindung. Danach sucht es nach der App mit dem Slug
        <code>notebook</code> sowie der Collection <code>boards</code> und legt beide bei Bedarf an.
        Anschließend werden deine Boards automatisch synchronisiert. Dein Name wird dabei als
        <code>X-Datahort-User</code> gesendet.
      </p>
    </aside>
  </div>
</template>

<style scoped>
.datahort-config-fields {
  display: grid;
  gap: 20px;
}

.session {
  display: grid;
  gap: 5px;
  padding: 16px 18px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface-muted);
}

.session span {
  color: var(--ink-soft);
  font-size: 13px;
}

.session--active {
  border-color: #9fc5a6;
  background: #edf7ee;
}

label {
  display: grid;
  gap: 8px;
  color: var(--ink);
  font-weight: 700;
}

input {
  width: 100%;
  box-sizing: border-box;
  padding: 13px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  color: var(--ink);
  font: inherit;
  background: white;
}

input:focus {
  border-color: var(--accent);
  outline: 3px solid color-mix(in srgb, var(--accent) 18%, transparent);
}

input:disabled {
  opacity: 0.65;
}

small {
  color: var(--ink-soft);
  font-weight: 400;
  line-height: 1.4;
}

.error {
  margin: 0;
  color: #9b2f2f;
  font-weight: 700;
}

.details {
  padding: 20px;
  border-radius: 14px;
  color: var(--ink);
  background: #ece8dc;
}

.details p {
  margin: 8px 0 0;
  color: var(--ink-soft);
  line-height: 1.5;
}

code {
  color: var(--ink);
}
</style>
