<script setup lang="ts">
// Aperçu limité de la tuile Projets dans la colonne latérale (D76, SPEC v8 § V8-5, carte 155) : la
// liste « Projets en cours », les cartes « en cours » (étiquette, nom, ligne courte), centrées.
// Aucune interaction (ni lien, ni bouton), comme l'aperçu XP.
import { computed } from 'vue';
import { useI18n } from '#imports';

import { type ProjectView } from '../../data/cv-view.js';
import { groupProjects } from '../../domain/projects.js';

const props = defineProps<{ projects: readonly ProjectView[] }>();

const { t } = useI18n();

const inProgress = computed(() => groupProjects(props.projects).inProgress);
</script>

<template>
  <ul class="projects-preview__list" :aria-label="t('preview.projects.heading')">
    <li v-for="project in inProgress" :key="project.slug" class="projects-preview__card">
      <span class="projects-preview__status">{{ t('projects.statusInProgress') }}</span>
      <span class="projects-preview__name">{{ project.title }}</span>
      <span v-if="project.short !== null" class="projects-preview__short">{{ project.short }}</span>
    </li>
  </ul>
</template>

<style scoped>
/* Cartes côte à côte, chacune au plus 190 px (planches), centrées dans l'aperçu. */
.projects-preview__list {
  display: flex;
  justify-content: center;
  gap: 0.625rem;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

.projects-preview__card {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
  box-sizing: border-box;
  min-width: 0;
  max-width: 11.875rem;
  padding: 0.625rem 0.75rem;
  border: var(--border-thin);
  border-radius: 0.625rem;
  text-align: left;
  overflow-wrap: anywhere;
}

.projects-preview__status {
  color: var(--violet);
  font-family: var(--font-mono);
  font-size: var(--font-size-project-label);
  font-weight: var(--font-weight-bold);
}

.projects-preview__name {
  font-size: var(--font-size-body-mobile);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  line-height: 1.25;
}

.projects-preview__short {
  color: var(--muted);
  font-size: var(--font-size-meta);
  line-height: 1.35;
}

/* D76, D93 : sur les petits portables, la ligne courte est coupée ; le nom et l'étiquette restent. */
@media (max-height: 860px), (max-width: 1439px) {
  :root:not([data-text-size='115']):not([data-text-size='130']):not([data-spacing='augmente'])
    .projects-preview__short {
    display: none;
  }
}
</style>
