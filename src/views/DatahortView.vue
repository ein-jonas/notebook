<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import BaseButton from '@/components/atomics/BaseButton.vue'
import DatahortConfigFields from '@/components/datahort/DatahortConfigFields.vue'
import { useDatahortStore } from '@/stores/datahort'

const router = useRouter()
const route = useRoute()
const datahort = useDatahortStore()

onMounted(async () => {
  if (route.name !== 'datahort-callback') return
  await datahort.completeConnect(new URLSearchParams(window.location.search))
  await router.replace({ name: 'datahort' })
})
</script>

<template>
  <main class="datahort-view">
    <section class="config-card">
      <button class="back" type="button" @click="router.push({ name: 'boards' })">← Boards</button>
      <span class="eyebrow">DATAHORT</span>
      <h1>Deinen Datahort verbinden</h1>
      <p class="intro">
        Gib die Adresse deines Datahorts ein. Du meldest dich anschließend dort an und legst fest,
        welche Daten Notebook lesen oder schreiben darf.
      </p>

      <form class="config" @submit.prevent="datahort.connect">
        <DatahortConfigFields />

        <BaseButton type="submit" variant="primary" :disabled="datahort.connecting">
          {{ datahort.connecting ? 'Wird verbunden …' : 'Connect' }}
        </BaseButton>
      </form>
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

.config {
  display: grid;
  gap: 20px;
  margin-top: 28px;
}
</style>
