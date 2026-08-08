<script setup lang="ts">
import { RouterView } from 'vue-router'

import { useDatahortBoardSync } from '@/composables/useDatahortBoardSync'

useDatahortBoardSync()
</script>

<template>
  <RouterView />
</template>

<style>
#app {
  min-height: 100vh;
}
</style>
