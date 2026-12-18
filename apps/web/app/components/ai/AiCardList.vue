<script setup lang="ts">
// Cartes titrées des parties 05 (« exemples ») et 06 (« dans le produit ») de la page IA v8 (SPEC v8
// § V8-8) : liste de cartes « **titre** » puis « texte », trois colonnes quand la page est large
// (requête de conteneur de `AiOverviewPage`), une sinon.
import { type AiEntryView } from '../../composables/ai/ai-view.js';

defineProps<{ items: readonly AiEntryView[] }>();
</script>

<template>
  <ul class="ai-cards">
    <li v-for="(item, index) in items" :key="index" class="ai-cards__card">
      <strong class="ai-cards__title">{{ item.title }}</strong>
      <span class="ai-cards__text">{{ item.text }}</span>
    </li>
  </ul>
</template>

<style scoped>
.ai-cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Bordure décorative (`--line`) : une carte n'est pas un contrôle (D12). */
.ai-cards__card {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 1rem;
  border: var(--border-strong);
  border-radius: var(--radius-button);
  background-color: var(--card);
}

.ai-cards__title {
  font-size: var(--font-size-lead-mobile);
  line-height: 1.3;
}

.ai-cards__text {
  color: var(--muted);
  font-size: var(--font-size-body-mobile);
  line-height: 1.5;
}

/* Tailles de la maquette v8 (décision de Julien du 16 déc. 2026, L143) : planche 390 sous 1024 px,
   planche 1920 au-delà. */
@media (min-width: 1024px) {
  .ai-cards__text {
    font-size: var(--font-size-body);
  }
}

@container ai-page (min-width: 42rem) {
  .ai-cards {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
