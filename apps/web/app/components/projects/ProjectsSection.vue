<script setup lang="ts">
// Section Projets complète (tuile agrandie au bureau, onglet mobile et tablette ; SPEC v8 § V8-3,
// carte 155) : chapeau, puis deux groupes « en cours (N) » et « terminés (N) » titrés en `h3`
// (JetBrains Mono 14 px violet) avec leur effectif, chaque projet en carte (`ProjectCard`). Le titre
// `h2` de la section vient de la coquille (`AppShell`, visible sur mobile comme celui de l'onglet IA).
// Un groupe sans projet ne rend rien.
import { computed, useId } from 'vue';
import { useI18n } from '#imports';

import { type ProjectView } from '../../data/cv-view.js';
import { groupProjects } from '../../domain/projects.js';
import ProjectCard from './ProjectCard.vue';

const props = defineProps<{ projects: readonly ProjectView[] }>();

const { t } = useI18n();
const id = useId();

/** Les deux groupes, avec leur effectif ; les groupes vides sont omis. */
const groups = computed(() => {
  const { inProgress, done } = groupProjects(props.projects);
  return [
    {
      key: 'in-progress',
      title: t('projects.groupInProgress', { count: inProgress.length }),
      projects: inProgress,
    },
    {
      key: 'done',
      title: t('projects.groupDone', { count: done.length }),
      projects: done,
    },
  ].filter((group) => group.projects.length > 0);
});
</script>

<template>
  <div class="projects-section">
    <p class="projects-section__intro">{{ t('projects.intro') }}</p>
    <section
      v-for="group in groups"
      :key="group.key"
      class="projects-section__group"
      :aria-labelledby="`${id}-${group.key}`"
    >
      <h3 :id="`${id}-${group.key}`" class="projects-section__group-title">
        {{ group.title }}
      </h3>
      <ProjectCard v-for="project in group.projects" :key="project.slug" :project="project" />
    </section>
  </div>
</template>

<style scoped>
.projects-section {
  display: flex;
  flex-direction: column;
}

.projects-section__intro {
  margin: 0 0 0.375rem;
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

.projects-section__group {
  display: flex;
  flex-direction: column;
}

.projects-section__group-title {
  margin: 0.875rem 0 0.25rem;
  color: var(--violet);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
}
</style>
