<script setup lang="ts">
// Groupe « stack » du Profil agrandi et de l'onglet (SPEC v8 V8-4) : titre `h2`, puis une liste
// d'étiquettes non cliquables ; une techno en cours d'approfondissement est en contour pointillé, et le
// dit dans son texte (jamais par le seul contour). Sans techno, rien.
import { useId } from 'vue';
import { useI18n } from '#imports';

import { type StackItemView } from './profile-view.js';

defineProps<{ items: readonly StackItemView[] }>();

const { t } = useI18n();
const id = useId();
</script>

<template>
  <div v-if="items.length > 0" class="profile-stack">
    <h2 :id="id" class="profile-stack__title">{{ t('profile.stack.title') }}</h2>
    <ul class="profile-stack__list" :aria-labelledby="id">
      <li
        v-for="item in items"
        :key="item.label"
        class="profile-stack__item"
        :class="{ 'profile-stack__item--deepening': item.deepening }"
      >
        {{ item.deepening ? t('profile.stack.deepening', { tech: item.label }) : item.label }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.profile-stack {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.profile-stack__title {
  margin: 0;
  color: var(--violet);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
}

.profile-stack__list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.profile-stack__item {
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  padding: 0.3125rem 0.625rem;
  border: var(--border-width) solid var(--line);
  border-radius: var(--radius-chip);
  /* Space Grotesk, comme la maquette v8 (L143-05). */
  font-family: var(--font-sans);
  font-size: var(--font-size-small);
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.profile-stack__item--deepening {
  border-style: dashed;
}
</style>
