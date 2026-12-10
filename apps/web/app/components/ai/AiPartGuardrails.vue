<script setup lang="ts">
// Partie 03 de la page IA, « garde-fous » (SPEC v7 § 6.2) : ce que l'IA ne fait pas sans moi, en cartes
// (picto « interdit » décoratif), deux colonnes quand la page est large ; puis la note.
import { type AiGuardrailsView } from '../../composables/ai/ai-view.js';

defineProps<{ guardrails: AiGuardrailsView }>();
</script>

<template>
  <ul class="ai-guardrails">
    <li v-for="(item, index) in guardrails.items" :key="index" class="ai-guardrails__item">
      <svg class="ai-guardrails__icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path d="M5.6 5.6l12.8 12.8" />
      </svg>
      <span class="ai-guardrails__body">
        <strong class="ai-guardrails__title">{{ item.title }}</strong>
        <span class="ai-guardrails__text">{{ item.text }}</span>
      </span>
    </li>
  </ul>
  <p class="ai-guardrails__note">{{ guardrails.note }}</p>
</template>

<style scoped>
.ai-guardrails {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.625rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ai-guardrails__item {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  padding: 0.75rem 0.875rem;
  border: var(--border-strong);
  border-radius: var(--radius-button);
  background-color: var(--card);
}

.ai-guardrails__icon {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  margin-top: 2px;
  fill: none;
  stroke: var(--ia);
  stroke-width: 2;
  stroke-linecap: round;
}

.ai-guardrails__body {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.ai-guardrails__title {
  font-size: var(--font-size-lead);
  line-height: 1.3;
}

.ai-guardrails__text {
  color: var(--muted);
  font-size: var(--font-size-body-mobile);
  line-height: 1.5;
}

.ai-guardrails__note {
  margin: 0;
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

@media (min-width: 1024px) {
  .ai-guardrails__item {
    background-color: var(--bg);
  }

  .ai-guardrails__title,
  .ai-guardrails__note {
    font-size: var(--font-size-body-mobile);
  }

  .ai-guardrails__text {
    font-size: var(--font-size-body);
  }
}

@container ai-page (min-width: 42rem) {
  .ai-guardrails {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
