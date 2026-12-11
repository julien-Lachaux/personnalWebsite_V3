<script setup lang="ts">
// Partie 01 de la page IA, « ma méthode » (SPEC v7 § 6.2) : les étapes en liste ordonnée (pastilles
// numérotées décoratives, la liste porte l'ordre), reliées par un trait ; la dernière, la décision, en
// plein. En ligne quand la page est large, en colonne sinon (requête de conteneur de `AiPage`).
import { type AiMethodView } from '../../composables/ai/ai-view.js';

defineProps<{ method: AiMethodView }>();
</script>

<template>
  <div class="ai-method">
    <span class="ai-method__line" aria-hidden="true"></span>
    <ol class="ai-method__steps">
      <li v-for="(step, index) in method.steps" :key="index" class="ai-method__step">
        <span
          class="ai-method__dot"
          :class="{ 'ai-method__dot--last': index === method.steps.length - 1 }"
          aria-hidden="true"
          >{{ index + 1 }}</span
        >
        <span class="ai-method__body">
          <strong class="ai-method__title">{{ step.title }}</strong>
          <span class="ai-method__text">{{ step.text }}</span>
        </span>
      </li>
    </ol>
  </div>
  <p class="ai-method__note">{{ method.note }}</p>
</template>

<style scoped>
.ai-method {
  position: relative;
}

/* Trait qui relie les pastilles : vertical en colonne, horizontal en ligne. */
.ai-method__line {
  position: absolute;
  top: 1rem;
  bottom: 1rem;
  left: 15px;
  width: 2px;
  background-color: var(--ia-line);
}

.ai-method__steps {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 1.125rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ai-method__step {
  display: flex;
  align-items: flex-start;
  gap: 0.875rem;
}

.ai-method__dot {
  position: relative;
  z-index: 1;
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

.ai-method__dot--last {
  background-color: var(--ia);
  color: var(--ia-on);
}

.ai-method__body {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding-top: 0.1875rem;
}

/* Sous 1024 px, 18 px et interligne 1,3 (planches `C-mobile-390-ia-clair`, `V-tablette-834-ia`,
   BUG-F2) ; 16 px au bureau, interligne hérité. */
.ai-method__title {
  font-size: var(--font-size-lead-mobile);
  line-height: 1.3;
}

.ai-method__text,
.ai-method__note {
  color: var(--muted);
  font-size: var(--font-size-body-mobile);
  line-height: 1.45;
}

.ai-method__note {
  margin: 0;
  line-height: 1.5;
}

@media (min-width: 1024px) {
  .ai-method__title {
    font-size: var(--font-size-body-mobile);
    line-height: inherit;
  }

  .ai-method__text,
  .ai-method__note {
    font-size: var(--font-size-body);
  }
}

@container ai-page (min-width: 42rem) {
  .ai-method__line {
    top: 19px;
    right: 1rem;
    bottom: auto;
    left: 1rem;
    width: auto;
    height: 2px;
  }

  .ai-method__steps {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: 1rem;
  }

  .ai-method__step {
    flex-direction: column;
    gap: 0.5rem;
    padding-top: 0.25rem;
  }

  .ai-method__body {
    gap: 0.5rem;
    padding-top: 0;
  }
}
</style>
