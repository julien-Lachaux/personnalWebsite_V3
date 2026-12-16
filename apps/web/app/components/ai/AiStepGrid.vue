<script setup lang="ts">
// Partie 02 de la page IA v8, « ma méthode » (SPEC v8 § V8-8) : les quatre étapes (Cadrer, Déléguer,
// Vérifier, Décider) en liste ordonnée, une phrase chacune, pastilles numérotées décoratives (la liste
// porte l'ordre). Deux colonnes quand la page est large (requête de conteneur de `AiOverviewPage`),
// une sinon. Pas de note : la v8 n'en a plus.
import { type AiMethodPartView } from '../../composables/ai/ai-view.js';

defineProps<{ method: AiMethodPartView }>();
</script>

<template>
  <ol class="ai-steps">
    <li v-for="(step, index) in method.steps" :key="index" class="ai-steps__step">
      <span class="ai-steps__dot" aria-hidden="true">{{ index + 1 }}</span>
      <span class="ai-steps__body">
        <strong class="ai-steps__title">{{ step.title }}</strong>
        <span class="ai-steps__text">{{ step.text }}</span>
      </span>
    </li>
  </ol>
</template>

<style scoped>
.ai-steps {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ai-steps__step {
  display: flex;
  align-items: flex-start;
  gap: 0.875rem;
}

.ai-steps__dot {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 32px;
  height: 32px;
  border: 2px solid var(--ia);
  border-radius: 50%;
  background-color: var(--card);
  color: var(--ia);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
}

.ai-steps__body {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding-top: 0.1875rem;
}

.ai-steps__title {
  font-size: var(--font-size-lead-mobile);
  line-height: 1.3;
}

.ai-steps__text {
  color: var(--muted);
  font-size: var(--font-size-body-mobile);
  line-height: 1.5;
}

/* Tailles de la maquette v8 (décision de Julien du 16 déc. 2026, L143) : planche 390 sous 1024 px,
   planche 1920 au-delà. */
@media (min-width: 1024px) {
  .ai-steps__text {
    font-size: var(--font-size-body);
  }
}

@container ai-page (min-width: 42rem) {
  .ai-steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
