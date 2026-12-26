<script setup lang="ts">
// Aperçu XP de la colonne latérale (D76, SPEC v8 § V8-5) : « Postes récents », trois cartes (années en
// `--violet`, intitulé en gras, employeur en `--accent`), puis « N expériences depuis AAAA » en `--muted`.
// Tout vient des données (`experiencePreview` de `domain/previews.ts`, appelé par la page d'accueil) :
// aucun nombre écrit ici. Aucune interaction : ni filtre, ni lien, ni bouton, rien de focalisable ; la
// section s'ouvre par le bouton de sa barre de titre (D93).
import { useI18n } from '#imports';

import { positionYears, type ExperiencePreview } from '../../domain/previews.js';

defineProps<{
  preview: ExperiencePreview;
}>();

const { t } = useI18n();
</script>

<template>
  <div class="experience-preview">
    <ul class="experience-preview__list" :aria-label="t('preview.experience.heading')">
      <li v-for="(position, index) in preview.recent" :key="index" class="experience-preview__card">
        <span class="experience-preview__years">{{
          positionYears(position, t('experience.present'))
        }}</span>
        <span class="experience-preview__title">{{ position.title }}</span>
        <span v-if="position.organisation !== null" class="experience-preview__organisation"
          >@ {{ position.organisation }}</span
        >
      </li>
    </ul>
    <p v-if="preview.since !== null" class="experience-preview__summary">
      {{
        t('preview.experience.summary', { n: preview.count, year: preview.since }, preview.count)
      }}
    </p>
  </div>
</template>

<style scoped>
.experience-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.625rem;
  width: 100%;
}

.experience-preview__list {
  display: flex;
  justify-content: center;
  gap: 0.625rem;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Carte de 190 px au plus (planches v8) ; un mot trop long se coupe au lieu de déborder. */
.experience-preview__card {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
  box-sizing: border-box;
  min-width: 0;
  max-width: 190px;
  padding: 10px 12px;
  border: var(--border-thin);
  border-radius: var(--radius-button);
  overflow-wrap: anywhere;
  text-align: start;
}

.experience-preview__years {
  color: var(--violet);
  font-family: var(--font-mono);
  font-size: 0.75rem; /* 12 px */
  font-weight: var(--font-weight-bold);
}

.experience-preview__title {
  font-size: var(--font-size-body-mobile);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  line-height: 1.25;
}

.experience-preview__organisation {
  color: var(--accent);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
}

.experience-preview__summary {
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-small);
}

/* D76, D93 : sur les écrans peu hauts, le résumé est coupé ; on le retire et on resserre les cartes.
   Texte agrandi ou espacé : l'aperçu défile, on garde tout le contenu. */
@media (max-height: 950px), (max-width: 1439px) {
  :root:not([data-text-size='115']):not([data-text-size='130']):not([data-spacing='augmente'])
    .experience-preview__summary {
    display: none;
  }
}

@media (max-height: 850px) {
  :root:not([data-text-size='115']):not([data-text-size='130']):not([data-spacing='augmente'])
    .experience-preview__card {
    gap: 0.125rem;
    padding-block: 6px;
  }
}

/* Petits portables (D76, D93) : ces règles plus proches priment sur celle des 850 px. */
@media (max-width: 1439px) and (max-height: 950px) {
  :root:not([data-text-size='115']):not([data-text-size='130']):not([data-spacing='augmente'])
    .experience-preview__list {
    gap: 0.375rem;
  }

  :root:not([data-text-size='115']):not([data-text-size='130']):not([data-spacing='augmente'])
    .experience-preview__card {
    gap: 0.125rem;
    padding: 4px 6px;
  }
}

@media (max-width: 1439px) and (max-height: 850px) {
  :root:not([data-text-size='115']):not([data-text-size='130']):not([data-spacing='augmente'])
    .experience-preview__organisation {
    display: none;
  }
}
</style>
