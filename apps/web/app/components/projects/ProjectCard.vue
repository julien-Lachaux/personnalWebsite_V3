<script setup lang="ts">
// Carte d'un projet (SPEC v8 § V8-3, carte 155) : nom (`h4`), période, présentation ; s'il a des
// points, détail dépliable (`BaseAccordion` comme les expériences : `aria-expanded` / `aria-controls`,
// 320 ms, nom « Voir le détail de … » / « Masquer le détail de … ») ; puis la part de l'IA (étiquette
// « agents IA » mandarine ou « écrit à la main » neutre, puis la phrase) ; les technologies, en
// pastilles non cliquables (liste nommée, sans rôle de bouton ni focus) ; le lien « Code public sur
// GitHub » quand le dépôt est public (nouvel onglet, annoncée) ; la note éventuelle.
import { computed, ref, useId } from 'vue';
import { useI18n } from '#imports';

import { type ProjectView } from '../../data/cv-view.js';
import BaseAccordion from '../base/Accordion.vue';
import LinkButton from '../base/LinkButton.vue';

const props = defineProps<{ project: ProjectView }>();

const { t } = useI18n();
const titleId = useId();
const open = ref(false);

const toggleLabel = computed(() =>
  open.value
    ? t('projects.detail.hide', { name: props.project.title })
    : t('projects.detail.show', { name: props.project.title }),
);

/** Étiquette de la part de l'IA ; `null` sans étiquette (sites V1 et V2, antérieurs à l'IA). */
const shareLabel = computed(() => {
  if (props.project.aiShare === 'agents') return t('projects.aiShare.agents');
  if (props.project.aiShare === 'hand') return t('projects.aiShare.hand');
  return null;
});
</script>

<template>
  <article class="project-card" :aria-labelledby="titleId">
    <BaseAccordion v-if="project.points.length > 0" v-model="open" :toggle-label="toggleLabel">
      <template #header>
        <div class="project-card__heading">
          <h4 :id="titleId" class="project-card__name">{{ project.title }}</h4>
          <span class="project-card__period">{{ project.period }}</span>
        </div>
      </template>
      <template #intro>
        <p class="project-card__description">{{ project.description }}</p>
      </template>
      <ul class="project-card__points">
        <li v-for="point in project.points" :key="point">
          <span class="project-card__dash" aria-hidden="true">—</span>
          <span>{{ point }}</span>
        </li>
      </ul>
      <template #footer>
        <p v-if="project.how !== null" class="project-card__share">
          <span
            v-if="shareLabel !== null"
            class="project-card__share-label"
            :class="`project-card__share-label--${project.aiShare}`"
          >
            {{ shareLabel }}
          </span>
          <span>{{ project.how }}</span>
        </p>
        <ul class="project-card__techs" :aria-label="t('projects.techs')">
          <li v-for="label in project.stackLabels" :key="label" class="project-card__tech">
            {{ label }}
          </li>
        </ul>
        <LinkButton
          v-if="project.repoUrl !== null"
          class="project-card__repo"
          :href="project.repoUrl"
          variant="link"
          :external-label="t('common.opensInNewTab')"
        >
          {{ t('projects.repoLink') }}
        </LinkButton>
        <p v-if="project.note !== null" class="project-card__note">{{ project.note }}</p>
      </template>
    </BaseAccordion>
    <div v-else class="project-card__plain">
      <div class="project-card__heading">
        <h4 :id="titleId" class="project-card__name">{{ project.title }}</h4>
        <span class="project-card__period">{{ project.period }}</span>
      </div>
      <p class="project-card__description">{{ project.description }}</p>
      <p v-if="project.how !== null" class="project-card__share">
        <span
          v-if="shareLabel !== null"
          class="project-card__share-label"
          :class="`project-card__share-label--${project.aiShare}`"
        >
          {{ shareLabel }}
        </span>
        <span>{{ project.how }}</span>
      </p>
      <ul class="project-card__techs" :aria-label="t('projects.techs')">
        <li v-for="label in project.stackLabels" :key="label" class="project-card__tech">
          {{ label }}
        </li>
      </ul>
      <LinkButton
        v-if="project.repoUrl !== null"
        class="project-card__repo"
        :href="project.repoUrl"
        variant="link"
        :external-label="t('common.opensInNewTab')"
      >
        {{ t('projects.repoLink') }}
      </LinkButton>
      <p v-if="project.note !== null" class="project-card__note">{{ project.note }}</p>
    </div>
  </article>
</template>

<style scoped>
/* Séparateur sous chaque carte, comme les cartes d'expérience. */
.project-card {
  padding: 1.25rem 0;
  border-bottom: var(--border-thin);
}

.project-card__plain {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.project-card__heading {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.project-card__name {
  margin: 0;
  font-size: var(--font-size-project-name);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  line-height: 1.2;
}

.project-card__period {
  color: var(--violet);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-medium);
  line-height: 1.3;
}

.project-card__description {
  margin: 0;
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

.project-card__points {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.project-card__points li {
  display: flex;
  gap: 0.625rem;
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

.project-card__dash {
  flex-shrink: 0;
  color: var(--accent);
}

/* Part de l'IA : étiquette (mandarine pour « agents IA », neutre pour « écrit à la main ») puis la
   phrase ; en colonne sur mobile, sur une ligne au bureau. */
.project-card__share {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.375rem;
  margin: 0;
  font-size: var(--font-size-body-mobile);
  line-height: 1.5;
}

.project-card__share-label {
  flex-shrink: 0;
  margin-top: 0.0625rem;
  padding: 0.1875rem 0.5rem;
  border: var(--border-width) solid var(--line);
  border-radius: var(--radius-chip);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
  font-weight: var(--font-weight-bold);
  line-height: 1.3;
  white-space: nowrap;
}

.project-card__share-label--agents {
  border-color: var(--ia-line);
  background-color: var(--ia-bg);
  color: var(--ia);
}

/* Pastilles de technologie : non cliquables (liste nommée, pas de bouton ni de focus) ; le contour
   atteint 3:1 dans les deux thèmes (carte 155, relevé du 14 déc. 2026, D86). */
.project-card__techs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  margin: 0;
  padding: 0.125rem 0 0;
  list-style: none;
}

.project-card__tech {
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  padding: 0.25rem 0.5rem;
  border: var(--border-width) solid var(--line-control);
  border-radius: var(--radius-chip);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-medium);
  line-height: 1.35;
  overflow-wrap: anywhere;
}

/* Lien du dépôt : texte en `--text` à 15 px gras (planches), souligné comme les liens texte du site ;
   sélecteur plus fort que celui de l'élément de base. */
.project-card .project-card__repo.base-button--link {
  align-self: flex-start;
  color: var(--text);
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-bold);
}

.project-card__note {
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-small);
  line-height: 1.45;
}

/* Bureau (planches S-fullhd-1920) : nom à 20 px, présentation et points à 16 px, part de l'IA à
   15 px sur une ligne, lien à 15 px gras. Sélecteurs plus forts que l'élément de base pour le lien. */
@media (min-width: 1024px) {
  .project-card__name {
    font-size: var(--font-size-project-name-desktop);
  }

  .project-card__description,
  .project-card__points li {
    font-size: var(--font-size-body-mobile);
  }

  .project-card__share {
    flex-direction: row;
    align-items: flex-start;
    gap: 0.625rem;
    font-size: var(--font-size-body);
  }
}
</style>
