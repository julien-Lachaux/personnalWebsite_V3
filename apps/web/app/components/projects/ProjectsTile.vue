<script setup lang="ts">
// Tuile Projets en mosaïque (SPEC v8 § V8-3, D74, carte 155) : les projets en cours en cartes
// (grille `auto-fit`, 150 px au moins ; étiquette « en cours », nom, ligne courte), puis la ligne des
// projets terminés — « Et N projets terminés : <noms>. », calculée depuis les données (D86) — et le
// bouton « Voir les N projets » qui agrandit la tuile (`open` du slot, comme « Explorer » pour l'IA).
import { computed } from 'vue';
import { useI18n } from '#imports';

import { type ProjectView } from '../../data/cv-view.js';
import { groupProjects, joinNames } from '../../domain/projects.js';

const props = defineProps<{ projects: readonly ProjectView[] }>();

const emit = defineEmits<{ open: [] }>();

const { t, locale } = useI18n();

const groups = computed(() => groupProjects(props.projects));

/** « Et N projets terminés : <noms>. », N et noms calculés depuis les données. */
const completed = computed(() => {
  const done = groups.value.done;
  return t(
    'projects.tile.completed',
    {
      count: done.length,
      names: joinNames(
        done.map((project) => project.title),
        locale.value,
      ),
    },
    done.length,
  );
});

/** « Voir les N projets », N le nombre total de projets. */
const viewAll = computed(() =>
  t('projects.tile.viewAll', { count: props.projects.length }, props.projects.length),
);
</script>

<template>
  <div class="projects-tile">
    <ul class="projects-tile__grid">
      <li v-for="project in groups.inProgress" :key="project.slug" class="projects-tile__card">
        <span class="projects-tile__status">{{ t('projects.statusInProgress') }}</span>
        <span class="projects-tile__name">{{ project.title }}</span>
        <span v-if="project.short !== null" class="projects-tile__short">{{ project.short }}</span>
      </li>
    </ul>
    <div class="projects-tile__footer">
      <span v-if="groups.done.length > 0" class="projects-tile__completed">{{ completed }}</span>
      <button type="button" class="projects-tile__button" @click="emit('open')">
        {{ viewAll }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.projects-tile {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

/* Cartes des projets en cours : grille automatique, 150 px au moins par carte (planches). */
.projects-tile__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 0.625rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.projects-tile__card {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  box-sizing: border-box;
  padding: 0.75rem;
  border: var(--border-thin);
  border-radius: 0.625rem;
}

.projects-tile__status {
  color: var(--violet);
  font-family: var(--font-mono);
  font-size: var(--font-size-project-label);
  font-weight: var(--font-weight-bold);
}

.projects-tile__name {
  font-size: var(--font-size-lead-mobile);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  line-height: 1.2;
}

.projects-tile__short {
  color: var(--muted);
  font-size: var(--font-size-small);
  line-height: 1.4;
}

.projects-tile__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 0.75rem;
}

.projects-tile__completed {
  color: var(--muted);
  font-size: var(--font-size-small);
  line-height: 1.4;
}

.projects-tile__button {
  min-height: 2.5rem;
  padding: 0 0.875rem;
  border: var(--border-width) solid var(--line-control);
  border-radius: 0.5rem;
  background-color: transparent;
  color: var(--text);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
  white-space: nowrap;
}
</style>
