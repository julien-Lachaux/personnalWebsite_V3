<script setup lang="ts">
// Partie 03 de la page IA v8, « deux boucles » (SPEC v8 § V8-8) : deux cartes côte à côte quand la page
// est large, l'une sous l'autre sinon.
// - Boucle de développement (« à chaque tâche ») : schéma des temps (« brief + tests → code → tests
//   ↺ on recommence »), décoratif comme dans les planches (`aria-hidden`) : la phrase qui suit dit la
//   même chose en entier ; flèches et symbole de reprise en contenu généré (`::before`, contenu
//   alternatif vide), hors du texte du DOM : axe ne sait pas mesurer le contraste d'un glyphe seul.
// - Boucle d'amélioration (« chaque semaine ») : liste des actions.
// Titres de boucle en gras (planches), pas de niveau de titre sous le `h3` de la partie.
import { type AiLoopsPartView } from '../../composables/ai/ai-view.js';

defineProps<{ loops: AiLoopsPartView }>();
</script>

<template>
  <div class="ai-loops">
    <div class="ai-loops__card ai-loops__card--development">
      <div class="ai-loops__head">
        <svg class="ai-loops__icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
          <path d="M20 12a8 8 0 1 1-2.3-5.6" />
          <path d="M20 3.5v5h-5" />
        </svg>
        <strong class="ai-loops__title">{{ loops.development.title }}</strong>
        <span class="ai-loops__frequency">{{ loops.development.frequency }}</span>
      </div>
      <p class="ai-loops__stages" aria-hidden="true">
        <template v-for="(stage, index) in loops.development.stages" :key="index">
          <span v-if="index > 0" class="ai-loops__arrow"></span>
          <span class="ai-loops__stage">{{ stage }}</span>
        </template>
        <span class="ai-loops__repeat"
          ><span class="ai-loops__repeat-sign"></span> {{ loops.development.repeatLabel }}</span
        >
      </p>
      <p class="ai-loops__text">{{ loops.development.text }}</p>
    </div>
    <div class="ai-loops__card ai-loops__card--improvement">
      <div class="ai-loops__head">
        <svg class="ai-loops__icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
          <path d="M20 12a8 8 0 1 1-2.3-5.6" />
          <path d="M20 3.5v5h-5" />
        </svg>
        <strong class="ai-loops__title">{{ loops.improvement.title }}</strong>
        <span class="ai-loops__frequency">{{ loops.improvement.frequency }}</span>
      </div>
      <ul class="ai-loops__items">
        <li v-for="(item, index) in loops.improvement.items" :key="index">{{ item }}</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.ai-loops {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
}

/* Bordure décorative (`--line`) : une carte n'est pas un contrôle (D12). */
.ai-loops__card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  border: var(--border-strong);
  border-radius: var(--radius-button);
  background-color: var(--card);
}

.ai-loops__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.625rem;
}

.ai-loops__icon {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  fill: none;
  stroke: var(--ia);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ai-loops__title {
  flex: 1 1 10rem;
  font-size: var(--font-size-lead-mobile);
  line-height: 1.25;
}

.ai-loops__frequency,
.ai-loops__stage,
.ai-loops__repeat {
  color: var(--ia);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
  font-weight: var(--font-weight-bold);
}

.ai-loops__frequency {
  flex-shrink: 0;
  white-space: nowrap;
}

.ai-loops__stages {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem 0.5rem;
  margin: 0;
}

.ai-loops__stage {
  padding: 0.25rem 0.5rem;
  border: var(--border-strong);
  border-radius: var(--radius-chip);
  color: var(--text);
}

.ai-loops__arrow {
  color: var(--ia);
}

/* Glyphes décoratifs : repli sans contenu alternatif d'abord, puis l'alternative vide. */
.ai-loops__arrow::before {
  content: '→';
  content: '→' / '';
}

.ai-loops__repeat-sign::before {
  content: '↺';
  content: '↺' / '';
}

.ai-loops__text,
.ai-loops__items {
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-body-mobile);
  line-height: 1.5;
}

/* Tailles de la maquette v8 (décision de Julien du 16 déc. 2026, L143) : planche 390 sous 1024 px,
   planche 1920 au-delà. */
@media (min-width: 1024px) {
  .ai-loops__text,
  .ai-loops__items {
    font-size: var(--font-size-body);
  }
}

.ai-loops__items {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding-left: 1.125rem;
}

@container ai-page (min-width: 42rem) {
  .ai-loops {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
