<script setup lang="ts">
// Aperçu du Profil dans la colonne latérale (D76, SPEC v8 § V8-5) : pastille de disponibilité, titre et
// pastille « senior » sur une ligne centrée (36 px), puis les accroches en `--violet` sur une ligne. Tout
// vient de la vue (`ProfileView`, `StatusView.availability`) : le titre « Ingénieur en IA » et le
// sous-titre des planches v8 viendront des données (D75), rien n'est écrit ici. Aucun lien : la tuile
// s'ouvre par le bouton de sa barre de titre (D93).
import { computed } from 'vue';

import { type ProfileView } from '../../data/cv-view.js';
import SeniorBadge from '../base/SeniorBadge.vue';
import StatusPill from '../status/StatusPill.vue';

/** Séparateur des accroches sur la ligne du sous-titre. */
const TAGLINE_SEPARATOR = ' · ';

const props = defineProps<{
  /** `CvView.profile`. */
  profile: ProfileView;
  /** Disponibilité de la pastille (`CvView.status.availability`). */
  availability: string;
}>();

const subtitle = computed(() => props.profile.taglines.join(TAGLINE_SEPARATOR));
</script>

<template>
  <div class="profile-preview">
    <StatusPill class="profile-preview__pill" :availability="availability" />
    <p class="profile-preview__title">
      <span class="profile-preview__first">{{ profile.titleLines[0] }}</span>
      <span v-if="profile.titleLines[1]" class="profile-preview__accent">{{
        profile.titleLines[1]
      }}</span>
      <SeniorBadge v-if="profile.badge">{{ profile.badge }}</SeniorBadge>
    </p>
    <p v-if="subtitle" class="profile-preview__subtitle">{{ subtitle }}</p>
  </div>
</template>

<style scoped>
.profile-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  max-width: 100%;
}

/* La pastille se place en début de colonne ailleurs ; centrée ici. */
.profile-preview .profile-preview__pill {
  align-self: center;
}

.profile-preview__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  column-gap: 0.26em;
  row-gap: 0.25rem;
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 2.25rem; /* 36 px */
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.profile-preview__first {
  font-weight: var(--font-weight-bold);
}

.profile-preview__accent {
  color: var(--accent);
  font-weight: var(--font-weight-regular);
}

.profile-preview__title :deep(.senior-badge) {
  letter-spacing: 0;
}

.profile-preview__subtitle {
  margin: 0;
  color: var(--violet);
  font-size: var(--font-size-body-mobile);
  font-weight: var(--font-weight-medium);
  letter-spacing: -0.01em;
  line-height: 1.4;
}

/* D76, D93 : sur les petits portables, le sous-titre est coupé ; on le retire et on resserre la pile.
   Texte agrandi ou espacé : l'aperçu défile, on garde tout le contenu. */
@media (max-height: 780px), (max-width: 1439px) and (max-height: 880px) {
  :root:not([data-text-size='115']):not([data-text-size='130']):not([data-spacing='augmente'])
    .profile-preview__subtitle {
    display: none;
  }
}

@media (max-height: 780px), (max-width: 1439px) {
  :root:not([data-text-size='115']):not([data-text-size='130']):not([data-spacing='augmente'])
    .profile-preview {
    gap: 0.375rem;
  }
}
</style>
