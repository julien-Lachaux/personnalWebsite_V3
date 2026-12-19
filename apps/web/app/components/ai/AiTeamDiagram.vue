<script setup lang="ts">
// Partie 04 de la page IA v8, « mon équipe d'agents » (SPEC v8 § V8-8) : schéma à trois cases (moi →
// agent principal → agents spécialisés avec leurs activités), puis les principes. Le schéma est un
// groupe nommé par `diagramLabel` (phrase qui le résume en entier) ; son contenu reste du texte lisible
// dans l'ordre, les flèches sont décoratives. En ligne quand la page est large (flèches vers la
// droite), en colonne sinon (flèches vers le bas). Principes : « **titre** texte », texte facultatif.
import { type AiTeamPartView } from '../../composables/ai/ai-view.js';

defineProps<{ team: AiTeamPartView }>();
</script>

<template>
  <div class="ai-crew" role="group" :aria-label="team.diagramLabel">
    <div class="ai-crew__box ai-crew__box--lead">
      <strong class="ai-crew__name">{{ team.lead.title }}</strong>
      <span class="ai-crew__text">{{ team.lead.text }}</span>
    </div>
    <svg class="ai-crew__arrow" aria-hidden="true" focusable="false" viewBox="0 0 28 16">
      <path class="ai-crew__flow" d="M1 8 H19" />
      <path d="M17 3 L25 8 L17 13" />
    </svg>
    <div class="ai-crew__box ai-crew__box--coordinator">
      <strong class="ai-crew__name">{{ team.coordinator.title }}</strong>
      <span class="ai-crew__text">{{ team.coordinator.text }}</span>
    </div>
    <svg class="ai-crew__arrow" aria-hidden="true" focusable="false" viewBox="0 0 28 16">
      <path class="ai-crew__flow" d="M1 8 H19" />
      <path d="M17 3 L25 8 L17 13" />
    </svg>
    <div class="ai-crew__box ai-crew__box--agents">
      <strong class="ai-crew__name">{{ team.agents.title }}</strong>
      <span class="ai-crew__text">{{ team.agents.text }}</span>
      <ul class="ai-crew__tags">
        <li v-for="(tag, index) in team.agents.tags" :key="index" class="ai-crew__tag">
          {{ tag }}
        </li>
      </ul>
    </div>
  </div>
  <ul class="ai-crew__principles">
    <li v-for="(principle, index) in team.principles" :key="index">
      <strong>{{ principle.title }}</strong>{{ principle.text === '' ? '' : ` ${principle.text}` }}
    </li>
  </ul>
</template>

<style scoped>
.ai-crew {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.5rem;
  padding: 0.875rem;
  border: var(--border-strong);
  border-radius: var(--radius-window);
  background-color: var(--card);
}

/* Bordures décoratives (`--line`) : ni une case ni une activité ne sont des contrôles (D12). */
.ai-crew__box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  box-sizing: border-box;
  min-width: 0;
  padding: 0.75rem 0.875rem;
  border: var(--border-strong);
  border-radius: var(--radius-button);
  background-color: var(--bg);
  text-align: center;
}

.ai-crew__box--coordinator {
  border: 2px solid var(--ia);
  background-color: var(--ia-bg);
}

.ai-crew__name {
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
}

.ai-crew__text {
  color: var(--muted);
  font-size: var(--font-size-body);
  line-height: 1.4;
}

.ai-crew__tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.375rem;
  margin: 0;
  padding: 0.125rem 0 0;
  list-style: none;
}

.ai-crew__tag {
  padding: 0.25rem 0.5rem;
  border: var(--border-strong);
  border-radius: var(--radius-chip);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-medium);
}

/* Flèches : vers le bas en colonne (rotation des flèches horizontales), vers la droite en ligne. */
.ai-crew__arrow {
  flex-shrink: 0;
  align-self: center;
  width: 28px;
  height: 16px;
  transform: rotate(90deg);
  fill: none;
  stroke: var(--ia);
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ai-crew__flow {
  stroke-dasharray: 4 8;
  animation: ai-crew-flow var(--dur-ia-flow) linear infinite;
}

@keyframes ai-crew-flow {
  to {
    stroke-dashoffset: -24;
  }
}

:root[data-motion='reduit'] .ai-crew__flow {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  :root:not([data-motion='normal']) .ai-crew__flow {
    animation: none;
  }
}

.ai-crew__principles {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding-left: 1.125rem;
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

/* Tailles de la maquette v8 (décision de Julien du 16 déc. 2026, L143) : planche 390 sous 1024 px,
   planche 1920 au-delà. */
@media (min-width: 1024px) {
  .ai-crew__principles {
    font-size: var(--font-size-body-mobile);
  }
}

@container ai-page (min-width: 42rem) {
  .ai-crew {
    flex-direction: row;
  }

  .ai-crew__box {
    flex: 1;
  }

  .ai-crew__arrow {
    transform: none;
  }
}
</style>
