<script setup lang="ts">
// Partie 01 de la page IA v8, « où j'en suis » (SPEC v8 § V8-8 ; planches `S-fullhd-1920-*`,
// `S-mobile-390-*`) : échelle ordonnée nommée par `scaleLabel`, un libellé par niveau, rangs décoratifs
// (la liste porte l'ordre). Le niveau marqué : `aria-current="step"`, contour plein et marque écrite
// « j'en suis là » ; le suivant, s'il existe : contour pointillé et marque « la suite ». La couleur n'est
// jamais seule à porter l'information. Puis la note (« La suite, je la construis… »).
import { computed } from 'vue';

import { levelMark } from '../../composables/ai/ai-parts.js';
import { type AiLevelPartView } from '../../composables/ai/ai-view.js';

const props = defineProps<{ level: AiLevelPartView }>();

/** Marque de chaque niveau, dans l'ordre de l'échelle. */
const marks = computed(() =>
  props.level.levels.map((_, index) => levelMark(index + 1, props.level.currentLevel)),
);
</script>

<template>
  <ol class="ai-scale" :aria-label="level.scaleLabel">
    <li
      v-for="(label, index) in level.levels"
      :key="index"
      class="ai-scale__item"
      :class="marks[index] && `ai-scale__item--${marks[index]}`"
      :aria-current="marks[index] === 'current' ? 'step' : undefined"
    >
      <span class="ai-scale__rank" aria-hidden="true">{{ index + 1 }}</span>
      <span class="ai-scale__label">{{ label }}</span>
      <span v-if="marks[index] === 'current'" class="ai-scale__mark ai-scale__mark--current">{{
        level.currentLabel
      }}</span>
      <span v-else-if="marks[index] === 'next'" class="ai-scale__mark ai-scale__mark--next">{{
        level.nextLabel
      }}</span>
    </li>
  </ol>
  <p class="ai-scale__note">{{ level.note }}</p>
</template>

<style scoped>
.ai-scale {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Bordure décorative (`--line`) : un niveau n'est pas un contrôle (D12). */
.ai-scale__item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
  padding: 0.625rem 0.875rem;
  border: var(--border-strong);
  border-radius: var(--radius-button);
  background-color: var(--card);
}

.ai-scale__item--current {
  border: 2px solid var(--ia);
  background-color: var(--ia-bg);
}

.ai-scale__item--next {
  border: var(--border-width) dashed var(--ia-line);
}

.ai-scale__rank {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 28px;
  height: 28px;
  border: var(--border-width) solid var(--ia);
  border-radius: 50%;
  color: var(--ia);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
  font-weight: var(--font-weight-bold);
}

.ai-scale__label {
  flex: 1 1 11.25rem;
  min-width: 0;
  font-size: var(--font-size-lead);
  font-weight: var(--font-weight-medium);
  line-height: 1.3;
}

.ai-scale__item--current .ai-scale__label,
.ai-scale__item--next .ai-scale__label {
  font-weight: var(--font-weight-bold);
}

.ai-scale__mark {
  flex-shrink: 0;
  margin-left: auto;
  padding: 0.25rem 0.5rem;
  border-radius: var(--radius-chip);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
  font-weight: var(--font-weight-bold);
  white-space: nowrap;
}

.ai-scale__mark--current {
  background-color: var(--ia);
  color: var(--ia-on);
}

.ai-scale__mark--next {
  padding-block: 0.1875rem;
  border: var(--border-width) dashed var(--ia-line);
  color: var(--ia);
}

.ai-scale__note {
  margin: 0;
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

/* Tailles de la maquette v8 (décision de Julien du 16 déc. 2026, L143) : planche 390 sous 1024 px,
   planche 1920 au-delà. */
@media (min-width: 1024px) {
  .ai-scale__label,
  .ai-scale__note {
    font-size: var(--font-size-body-mobile);
  }
}
</style>
