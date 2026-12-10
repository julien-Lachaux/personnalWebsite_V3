<script setup lang="ts">
// Liste à puces d'éléments titrés de la page IA (principes, points saillants, suite) : « **titre**
// texte », titre en gras, texte à la suite (SPEC v7 § 6.2 ; planche `C-desktop-ia-clair`).
import { type AiEntryView } from '../../composables/ai/ai-view.js';

defineProps<{ entries: readonly AiEntryView[] }>();
</script>

<template>
  <ul class="ai-entry-list">
    <li v-for="(entry, index) in entries" :key="index">
      <strong>{{ entry.title }}</strong> {{ entry.text }}
    </li>
  </ul>
</template>

<style scoped>
.ai-entry-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding-left: 1.125rem;
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

@media (min-width: 1024px) {
  .ai-entry-list {
    font-size: var(--font-size-body-mobile);
  }
}
</style>
