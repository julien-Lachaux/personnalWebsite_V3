<script setup lang="ts">
// Aperçu Recos de la colonne latérale (D76, SPEC v8 § V8-5) : une citation courte (18 px, gras),
// sa légende (auteur en gras, fonction), puis « N recommandations publiées sur LinkedIn » en `--violet`.
// La citation est choisie par une donnée (`previewQuote` de `domain/previews.ts`, appelé par la page
// d'accueil) ; elle garde sa langue d'origine (`lang` de la recommandation, `fr` même sur la page `en`).
// Le nombre est celui des recommandations publiées. Aucun lien : la section s'ouvre par le bouton de
// sa barre de titre, et le lien LinkedIn est dans la section.
import { useI18n } from '#imports';

import { type RecommendationView } from '../../data/cv-view.js';
import { type PreviewQuote } from '../../domain/previews.js';

defineProps<{
  /** Citation retenue ; `null` sans recommandation publiée (état vide de la section). */
  quote: PreviewQuote<RecommendationView> | null;
  /** Nombre de recommandations publiées. */
  count: number;
}>();

const { t } = useI18n();
</script>

<template>
  <div class="recos-preview">
    <figure v-if="quote !== null" class="recos-preview__figure">
      <svg
        class="recos-preview__mark"
        aria-hidden="true"
        width="22"
        height="17"
        viewBox="0 0 28 22"
        fill="currentColor"
      >
        <path
          d="M0 22V12C0 5 4 1 11 0v4C8 5 6 7 6 10h5v12H0zm16 0V12c0-7 4-11 11-12v4c-3 1-5 3-5 6h5v12H16z"
        />
      </svg>
      <blockquote class="recos-preview__quote" :lang="quote.recommendation.lang">
        <p>{{ quote.text }}</p>
      </blockquote>
      <figcaption class="recos-preview__caption" :lang="quote.recommendation.lang">
        <span class="recos-preview__author">{{ quote.recommendation.author }}</span> ·
        {{ quote.recommendation.role }}
      </figcaption>
    </figure>
    <p v-if="count > 0" class="recos-preview__count">
      {{ t('preview.recommendations.count', { n: count }, count) }}
    </p>
    <p v-else class="recos-preview__empty">{{ t('recommendations.empty') }}</p>
  </div>
</template>

<style scoped>
.recos-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.625rem;
  max-width: 100%;
}

.recos-preview__figure {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
}

.recos-preview__mark {
  flex-shrink: 0;
  color: var(--accent);
}

.recos-preview__quote {
  max-width: 420px;
  margin: 0;
  overflow-wrap: anywhere;
  font-size: var(--font-size-lead-mobile);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  line-height: 1.3;
}

.recos-preview__quote p {
  margin: 0;
}

.recos-preview__caption {
  color: var(--muted);
  font-size: var(--font-size-small);
}

.recos-preview__author {
  color: var(--text);
  font-weight: var(--font-weight-bold);
}

.recos-preview__count {
  margin: 0;
  color: var(--violet);
  font-size: var(--font-size-small);
}

.recos-preview__empty {
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-small);
}

/* D76, D93 : sur les écrans peu hauts, le compte est coupé ; la citation et l'auteur restent. */
@media (max-height: 850px) {
  :root:not([data-text-size='115']):not([data-text-size='130']):not([data-spacing='augmente'])
    .recos-preview__count {
    display: none;
  }
}
</style>
