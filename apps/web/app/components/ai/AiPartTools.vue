<script setup lang="ts">
// Partie 04 de la page IA, « outils » (SPEC v7 § 6.2) : un groupe par usage, titre `h4` qui nomme la
// liste de ses outils (« **outil** usage ») ; nom du groupe à gauche et outils sur deux colonnes quand
// la page est large, l'un sous l'autre sinon.
import { useId } from 'vue';

import { type AiToolsView } from '../../composables/ai/ai-view.js';

defineProps<{ tools: AiToolsView }>();

const id = useId();
</script>

<template>
  <div class="ai-tools">
    <div v-for="(group, index) in tools.groups" :key="index" class="ai-tools__group">
      <h4 :id="`${id}-${index}`" class="ai-tools__name">{{ group.name }}</h4>
      <ul class="ai-tools__list" :aria-labelledby="`${id}-${index}`">
        <li v-for="(tool, toolIndex) in group.tools" :key="toolIndex" class="ai-tools__tool">
          <strong class="ai-tools__title">{{ tool.title }}</strong>
          <span class="ai-tools__text">{{ tool.text }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.ai-tools {
  display: flex;
  flex-direction: column;
  border-bottom: var(--border-thin);
}

.ai-tools__group {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 1rem 0;
  border-top: var(--border-thin);
}

.ai-tools__name {
  margin: 0;
  color: var(--ia);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
  line-height: 1.4;
}

.ai-tools__list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ai-tools__tool {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  font-size: var(--font-size-body-mobile);
  line-height: 1.45;
}

.ai-tools__text {
  color: var(--muted);
}

@media (min-width: 1024px) {
  .ai-tools__name {
    font-size: var(--font-size-meta);
  }

  .ai-tools__tool {
    font-size: var(--font-size-body);
  }
}

@container ai-page (min-width: 42rem) {
  .ai-tools__group {
    display: grid;
    grid-template-columns: 10.5rem minmax(0, 1fr);
    align-items: start;
    gap: 1.25rem;
  }

  .ai-tools__name {
    padding-top: 2px;
  }

  .ai-tools__list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.875rem 1.5rem;
  }
}
</style>
