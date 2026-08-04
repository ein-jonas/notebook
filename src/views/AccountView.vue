<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import BaseButton from '@/atomics/BaseButton.vue'
import { useDataPodStore } from '@/stores/datapod'

const router = useRouter()
const datapod = useDataPodStore()
const saved = ref(false)

function save() {
  datapod.saveConfig()
  saved.value = true
  window.setTimeout(() => (saved.value = false), 1800)
}
</script>

<template>
  <main class="account-view">
    <section class="account-card">
      <button class="back" type="button" @click="router.push({ name: 'boards' })">← Boards</button>
      <span class="eyebrow">DATAPOD</span>
      <h1>Nutzer &amp; Daten</h1>
      <p class="intro">
        Verbinde dein PrivateDataPod, sichere Boards verschlüsselt und teile einzelne Boards per
        öffentlichem Link.
      </p>

      <div v-if="datapod.isLoggedIn" class="session session--active">
        <span>Verbunden</span>
        <strong>{{ datapod.webId }}</strong>
      </div>
      <div v-else class="session">
        <span>Nicht verbunden</span>
        <strong>Melde dich an, bevor du Daten sicherst oder teilst.</strong>
      </div>

      <form class="config" @submit.prevent="save">
        <label>
          <span>Solid Identity Provider</span>
          <input v-model="datapod.config.issuer" type="url" required />
          <small>Für PrivateDataPod ist die Voreinstellung bereits passend.</small>
        </label>
        <label>
          <span>Pod-URL</span>
          <input
            v-model="datapod.config.podUrl"
            type="url"
            placeholder="https://deinname.privatedatapod.com/"
          />
          <small
            >Wird nach der Anmeldung automatisch aus deiner WebID übernommen und kann korrigiert
            werden.</small
          >
        </label>
        <div class="actions">
          <BaseButton type="submit" variant="secondary">Konfiguration speichern</BaseButton>
          <BaseButton
            v-if="!datapod.isLoggedIn"
            type="button"
            variant="primary"
            @click="datapod.login"
            >Mit PrivateDataPod anmelden</BaseButton
          >
          <BaseButton v-else type="button" variant="secondary" @click="datapod.logout"
            >Abmelden</BaseButton
          >
        </div>
        <p v-if="saved" class="saved">Gespeichert.</p>
      </form>

      <aside class="hint">
        <strong>Vault-Passphrase</strong>
        <p>
          Die Passphrase wird nur beim Sichern abgefragt und nie im Browser gespeichert. Erstellen
          oder zurücksetzen kannst du sie ausschließlich auf deiner PrivateDataPod-Kontoseite.
        </p>
        <a href="https://privatedatapod.com/.account/login/" target="_blank" rel="noreferrer"
          >Vault im Konto verwalten ↗</a
        >
      </aside>
    </section>
  </main>
</template>

<style scoped>
.account-view {
  min-height: 100vh;
  padding: clamp(24px, 6vw, 72px);
  background: var(--page);
}
.account-card {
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
  font: 800 clamp(34px, 7vw, 58px)/1 var(--font-display);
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
.session strong {
  overflow-wrap: anywhere;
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
small {
  color: var(--ink-soft);
  font-weight: 400;
  line-height: 1.4;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.saved {
  margin: -10px 0 0;
  color: var(--accent);
  font-weight: 700;
}
.hint {
  margin-top: 34px;
  padding: 20px;
  border-radius: 14px;
  background: #ece8dc;
}
.hint p {
  color: var(--ink-soft);
  line-height: 1.5;
}
.hint a {
  color: var(--accent);
  font-weight: 700;
}
</style>
