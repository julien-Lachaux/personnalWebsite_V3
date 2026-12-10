<script setup lang="ts">
// Partie 06 de la page IA, « où j'en suis » (SPEC v7 § 6.2) : échelle ordonnée et nommée
// (`scaleLabel`), niveau marqué par `aria-current="step"`, un contour plein et la marque écrite
// « j'en suis là » ; le niveau suivant, s'il existe, par un contour pointillé et la marque « la suite ».
// La couleur n'est jamais seule à porter l'information (SPEC v7 § 1.2). Puis la suite prévue (titre
// `h4` qui nomme sa liste) et la note.
import { computed, useId } from 'vue';

import { levelMark } from '../../composables/ai/ai-parts.js';
import { type AiLevelView } from '../../composables/ai/ai-view.js';
import AiEntryList from './AiEntryList.vue';

const props = defineProps<{ level: AiLevelView }>();

const id = useId();
/** Marque de chaque niveau, dans l'ordre de l'échelle. */
const marks = computed(() =>
  props.level.levels.map((_, index) => levelMark(index + 1, props.level.currentLevel)),
);
</script>

<template>
  <ol class="ai-level" :aria-label="level.scaleLabel">
    <li
      v-for="(entry, index) in level.levels"
      :key="index"
      class="ai-level__item"
      :class="marks[index] && `ai-level__item--${marks[index]}`"
      :aria-current="marks[index] === 'current' ? 'step' : undefined"
    >
      <span class="ai-level__rank" aria-hidden="true">{{ index + 1 }}</span>
      <span class="ai-level__body">
        <strong class="ai-level__title">{{ entry.title }}</strong>
        <span class="ai-level__text">{{ entry.text }}</span>
      </span>
      <span v-if="marks[index] === 'current'" class="ai-level__mark ai-level__mark--current">{{
        level.currentLabel
      }}</span>
      <span v-else-if="marks[index] === 'next'" class="ai-level__mark ai-level__mark--next">{{
        level.nextLabel
      }}</span>
    </li>
  </ol>
  <h4 :id="`${id}-next`" class="ai-level__next-title">{{ level.nextTitle }}</h4>
  <AiEntryList :entries="level.nextSteps" :aria-labelledby="`${id}-next`" />
  <p class="ai-level__note">{{ level.note }}</p>
</template>

<style scoped>
.ai-level {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ai-level__item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.625rem 0.75rem;
  padding: 0.75rem 0.875rem;
  border: var(--border-strong);
  border-radius: var(--radius-button);
  background-color: var(--card);
}

.ai-level__item--current {
  border: 2px solid var(--ia);
  background-color: var(--ia-bg);
}

.ai-level__item--next {
  border: var(--border-width) dashed var(--ia-line);
}

.ai-level__rank {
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

.ai-level__body {
  display: flex;
  flex: 1 1 12.5rem;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
}

.ai-level__title {
  font-size: var(--font-size-lead);
  line-height: 1.3;
}

.ai-level__text {
  color: var(--muted);
  font-size: var(--font-size-body-mobile);
  line-height: 1.45;
}

.ai-level__mark {
  flex-shrink: 0;
  margin-left: auto;
  padding: 0.25rem 0.5rem;
  border-radius: var(--radius-chip);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
  font-weight: var(--font-weight-bold);
  white-space: nowrap;
}

.ai-level__mark--current {
  background-color: var(--ia);
  color: var(--ia-on);
}

.ai-level__mark--next {
  padding-block: 0.1875rem;
  border: var(--border-width) dashed var(--ia-line);
  color: var(--ia);
}

.ai-level__next-title {
  margin: 0.375rem 0 0;
  color: var(--ia);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
  line-height: 1.4;
}

.ai-level__note {
  margin: 0;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
  line-height: 1.6;
}

@media (min-width: 1024px) {
  .ai-level__item:not(.ai-level__item--current) {
    background-color: var(--bg);
  }

  .ai-level__title {
    font-size: var(--font-size-body-mobile);
  }

  .ai-level__text {
    font-size: var(--font-size-body);
  }
}
</style>
