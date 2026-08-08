<script setup lang="ts">
import { useRouter } from 'vue-router'

import BaseButton from '@/components/atomics/BaseButton.vue'
import { useDatahortStore } from '@/stores/datahort'

const router = useRouter()
const datahort = useDatahortStore()
</script>

<template>
  <main class="datahort-view">
    <section class="config-card">
      <button class="back" type="button" @click="router.push({ name: 'boards' })">← Boards</button>
      <span class="eyebrow">DATAHORT</span>
      <h1>Deinen Datahort verbinden</h1>
      <p class="intro">
        Gib die Adresse deines Datahorts und deinen Namen ein. Notebook prüft die Verbindung und
        richtet seine App beim ersten Verbinden automatisch ein.
      </p>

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

      <form class="config" @submit.prevent="datahort.connect">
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

        <BaseButton type="submit" variant="primary" :disabled="datahort.connecting">
          {{ datahort.connecting ? 'Wird verbunden …' : 'Connect' }}
        </BaseButton>

        <p v-if="datahort.error" class="error" role="alert">
          Verbindung fehlgeschlagen: {{ datahort.error }}
        </p>
      </form>

      <aside class="details">
        <strong>Was wird eingerichtet?</strong>
        <p>
          Notebook prüft zuerst die Verbindung. Danach sucht es nach der App mit dem Slug
          <code>notebook</code> und legt sie nur an, wenn sie noch nicht existiert. Dein Name wird
          dabei als <code>X-Datahort-User</code> gesendet.
        </p>
      </aside>
    </section>
  </main>
</template>

<style scoped>
.datahort-view {
  min-height: 100vh;
  padding: clamp(24px, 6vw, 72px);
  background: var(--page);
}

.config-card {
  max-width: 760px;
  margin: 0 auto;
  padding: clamp(24px, 5vw, 52px);
  border: 1px solid var(--line);
  border-radius: 24px;
  background: var(--surface);
  box-shadow: 0 18px 50px rgba(53, 50, 39, 0.08);
}

.back {
  padding: 0;
  border: 0;
  color: var(--ink-soft);
  background: transparent;
  cursor: pointer;
}

.eyebrow {
  display: block;
  margin-top: 36px;
  color: var(--accent);
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.18em;
}

h1 {
  margin: 8px 0 12px;
  font: 800 clamp(34px, 7vw, 58px) / 1 var(--font-display);
  letter-spacing: -0.04em;
}

.intro {
  max-width: 620px;
  margin: 0 0 32px;
  color: var(--ink-soft);
  font-size: 17px;
  line-height: 1.55;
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

.config {
  display: grid;
  gap: 20px;
  margin-top: 28px;
}

label {
  display: grid;
  gap: 8px;
  font-weight: 700;
}

input {
  width: 100%;
  padding: 13px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  color: var(--ink);
  background: white;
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
  margin-top: 34px;
  padding: 20px;
  border-radius: 14px;
  background: #ece8dc;
}

.details p {
  margin-bottom: 0;
  color: var(--ink-soft);
  line-height: 1.5;
}

code {
  color: var(--ink);
}
</style>
