<script setup lang="ts">
// Encadré Statut du Profil (SPEC v8 V8-1, D72) : groupe nommé par un `h2` masqué (« Statut »), bordure et
// fond roses (`--hl-line`, `--hl-bg`), deux sous-groupes à titre `h3` : « ce que je cherche » (format,
// la précision entre parenthèses en retrait, puis lieu et phrase de mission) et « en ce moment », sous un trait
// pointillé. Un champ à blanc n'affiche rien, ni groupe vide (`domain/profile`). Aucun contrôle ici.
import { computed, useId } from 'vue';
import { useI18n } from '#imports';

import { formatSegments, situationFields } from '../../domain/profile.js';
import { type StatusView } from './profile-view.js';

const props = defineProps<{
  status: StatusView;
  /** Phrase qui clôt « ce que je recherche » (`ProfileView.mission`). */
  sentence: string;
}>();

const { t } = useI18n();
const id = useId();

const fields = computed(() => situationFields({ ...props.status, sentence: props.sentence }));
const segments = computed(() => formatSegments(props.status.format));
</script>

<template>
  <div v-if="fields.box" class="situation" role="group" :aria-labelledby="`${id}-title`">
    <h2 :id="`${id}-title`" class="visually-hidden">{{ t('profile.situation.title') }}</h2>
    <div
      v-if="fields.seeking"
      class="situation__group"
      role="group"
      :aria-labelledby="`${id}-seeking`"
    >
      <h3 :id="`${id}-seeking`" class="situation__title">{{ t('profile.situation.seeking') }}</h3>
      <p v-if="fields.format" class="situation__format">
        <span
          v-for="(segment, index) in segments"
          :key="index"
          :class="{ situation__muted: segment.muted }"
          >{{ segment.text }}</span
        >
      </p>
      <p v-if="fields.location" class="situation__location">{{ status.location }}</p>
      <p v-if="fields.sentence" class="situation__sentence">{{ sentence }}</p>
    </div>
    <div
      v-if="fields.currently"
      class="situation__group situation__group--now"
      role="group"
      :aria-labelledby="`${id}-now`"
    >
      <h3 :id="`${id}-now`" class="situation__title">{{ t('profile.situation.now') }}</h3>
      <p class="situation__now">{{ status.currently }}</p>
    </div>
  </div>
</template>

<style scoped>
.situation {
  display: flex;
  flex-direction: column;
  gap: 1.125rem;
  box-sizing: border-box;
  padding: 0.875rem 1rem;
  border: 1.5px solid var(--hl-line);
  border-radius: 12px;
  background: var(--hl-bg);
}

.situation__group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.situation__group--now {
  padding-top: 1rem;
  border-top: 1.5px dashed var(--hl-line);
}

.situation__title {
  margin: 0;
  color: var(--hl);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
}

.situation__format,
.situation__location,
.situation__sentence,
.situation__now {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}

/* Format recherché (« Temps partiel (3 jours par semaine) ou missions courtes ») : 20 px sous 1024 px,
   18 px au-delà (maquette v8, L143). */
.situation__format {
  font-size: var(--font-size-situation-format-mobile);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  line-height: 1.3;
}

.situation__muted {
  color: var(--muted);
  font-weight: var(--font-weight-regular);
}

.situation__location {
  font-size: var(--font-size-lead);
  font-weight: var(--font-weight-semibold);
  line-height: 1.45;
}

.situation__sentence,
.situation__now {
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

/* Au bureau, le texte de l'encadré a la taille de l'intro du Profil (D41) : 16 px (V8-1, planches). */
@media (min-width: 1024px) {
  .situation__format {
    font-size: var(--font-size-lead-mobile);
  }

  .situation__location,
  .situation__sentence,
  .situation__now {
    font-size: var(--font-size-body-mobile);
  }
}
</style>
