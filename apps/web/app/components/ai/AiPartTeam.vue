<script setup lang="ts">
// Partie 02 de la page IA, « mon équipe d'agents » (SPEC v7 § 6.2) : schéma de l'organisation, puis les
// principes. Le schéma est un groupe nommé par `diagramLabel` (phrase qui le résume en entier) ; son
// contenu reste du texte lisible dans l'ordre (moi, session principale, agents par famille, contrôles
// avant fusion, conclusion) : c'est l'alternative du schéma, les flèches sont décoratives. En ligne
// quand la page est large (flèches vers la droite), en colonne sinon (flèches vers le bas).
import { type AiTeamView } from '../../composables/ai/ai-view.js';
import AiEntryList from './AiEntryList.vue';

defineProps<{ team: AiTeamView }>();
</script>

<template>
  <div class="ai-team" role="group" :aria-label="team.diagramLabel">
    <div class="ai-team__row">
      <div class="ai-team__box ai-team__box--lead">
        <strong class="ai-team__name">{{ team.lead.title }}</strong>
        <span class="ai-team__text">{{ team.lead.text }}</span>
      </div>
      <svg class="ai-team__arrow" aria-hidden="true" focusable="false" viewBox="0 0 28 16">
        <path class="ai-team__flow" d="M1 8 H19" />
        <path d="M17 3 L25 8 L17 13" />
      </svg>
      <div class="ai-team__box ai-team__box--coordinator">
        <strong class="ai-team__name">{{ team.coordinator.title }}</strong>
        <span class="ai-team__text">{{ team.coordinator.text }}</span>
      </div>
      <svg class="ai-team__arrow" aria-hidden="true" focusable="false" viewBox="0 0 28 16">
        <path class="ai-team__flow" d="M1 8 H19" />
        <path d="M17 3 L25 8 L17 13" />
      </svg>
      <div class="ai-team__box ai-team__box--agents">
        <strong class="ai-team__name">{{ team.agents.title }}</strong>
        <div v-for="(family, index) in team.agents.families" :key="index" class="ai-team__family">
          <span class="ai-team__family-name">{{ family.name }}</span>
          <ul class="ai-team__roles">
            <li v-for="(role, roleIndex) in family.roles" :key="roleIndex" class="ai-team__role">
              {{ role }}
            </li>
          </ul>
        </div>
      </div>
    </div>
    <svg
      class="ai-team__arrow ai-team__arrow--down"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 28"
    >
      <path class="ai-team__flow" d="M8 1 V19" />
      <path d="M3 17 L8 25 L13 17" />
    </svg>
    <div class="ai-team__box ai-team__box--checks">
      <strong class="ai-team__name">{{ team.checks.title }}</strong>
      <ul class="ai-team__roles">
        <li v-for="(item, index) in team.checks.items" :key="index" class="ai-team__role">
          {{ item }}
        </li>
      </ul>
      <p class="ai-team__text ai-team__conclusion">
        {{ team.checks.conclusion.lead
        }}<strong class="ai-team__emphasis">{{ team.checks.conclusion.emphasis }}</strong
        >{{ team.checks.conclusion.tail }}
      </p>
    </div>
  </div>
  <AiEntryList :entries="team.principles" />
</template>

<style scoped>
.ai-team {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1rem;
  border: var(--border-strong);
  border-radius: var(--radius-window);
  background-color: var(--bg);
}

.ai-team__row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.ai-team__box {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.375rem;
  box-sizing: border-box;
  min-width: 0;
  padding: 0.75rem 0.875rem;
  border: var(--border-strong);
  border-radius: var(--radius-button);
  background-color: var(--card);
}

.ai-team__box--coordinator {
  border: 2px solid var(--ia);
  background-color: var(--ia-bg);
}

.ai-team__box--agents,
.ai-team__box--checks {
  justify-content: flex-start;
  gap: 0.75rem;
}

.ai-team__name {
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
}

.ai-team__text {
  color: var(--muted);
  font-size: var(--font-size-body);
  line-height: 1.4;
}

.ai-team__conclusion {
  margin: 0;
}

.ai-team__emphasis {
  color: var(--ia);
}

.ai-team__family {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.ai-team__family-name {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
}

.ai-team__roles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Bordure décorative (`--line`) : un rôle n'est pas un contrôle (D12). Sous 1024 px, 16 px et retrait
   7 px 10 px (planches `C-mobile-390-ia-clair`, `V-tablette-834-ia`, BUG-F1) ; 14 px au bureau. */
.ai-team__role {
  padding: 0.4375rem 0.625rem;
  border: var(--border-strong);
  border-radius: var(--radius-chip);
  font-size: var(--font-size-body-mobile);
  font-weight: var(--font-weight-medium);
}

@media (min-width: 1024px) {
  .ai-team__role {
    padding: 0.3125rem 0.5625rem;
    font-size: var(--font-size-small);
  }
}

/* Flèches : vers le bas en colonne (rotation des flèches horizontales). */
.ai-team__arrow {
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

.ai-team__arrow--down {
  width: 16px;
  height: 28px;
  transform: none;
}

.ai-team__flow {
  stroke-dasharray: 4 8;
  animation: ai-team-flow var(--dur-ia-flow) linear infinite;
}

@keyframes ai-team-flow {
  to {
    stroke-dashoffset: -24;
  }
}

:root[data-motion='reduit'] .ai-team__flow {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  :root:not([data-motion='normal']) .ai-team__flow {
    animation: none;
  }
}

@container ai-page (min-width: 42rem) {
  .ai-team__row {
    flex-direction: row;
    align-items: center;
    gap: 0.625rem;
  }

  .ai-team__row > .ai-team__arrow {
    transform: none;
  }

  .ai-team__box--lead {
    flex: 0 0 8.25rem;
  }

  .ai-team__box--coordinator {
    flex: 0 0 10.75rem;
  }

  .ai-team__box--agents {
    flex: 1;
  }

  .ai-team__text {
    font-size: var(--font-size-small);
  }
}
</style>
