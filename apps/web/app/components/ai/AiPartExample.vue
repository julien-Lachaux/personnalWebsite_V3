<script setup lang="ts">
// Partie 05 de la page IA, « exemple concret » (SPEC v7 § 6.2) : ce site, chiffres clés tels que servis
// (datés dans leur texte, aucune mise à jour automatique : décision de Julien du 10 déc. 2026), points
// saillants, puis la source et le lien externe vers le dépôt (nouvel onglet, `noopener noreferrer`,
// indication lue aux lecteurs d'écran).
import { useI18n } from '#imports';

import { type AiExampleView } from '../../composables/ai/ai-view.js';
import AiEntryList from './AiEntryList.vue';

defineProps<{ example: AiExampleView }>();

const { t } = useI18n();
</script>

<template>
  <ul class="ai-example__figures">
    <li v-for="(figure, index) in example.figures" :key="index" class="ai-example__figure">
      <strong class="ai-example__value">{{ figure.value }}</strong>
      <span class="ai-example__text">{{ figure.text }}</span>
    </li>
  </ul>
  <AiEntryList :entries="example.highlights" />
  <p class="ai-example__source">
    {{ example.source.note }} ·
    <a class="ai-example__link" :href="example.source.url" target="_blank" rel="noopener noreferrer"
      >{{ example.source.linkLabel
      }}<span class="visually-hidden"> ({{ t('common.opensInNewTab') }})</span></a
    >
  </p>
</template>

<style scoped>
.ai-example__figures {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.625rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ai-example__figure {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.875rem;
  border: var(--border-strong);
  border-radius: var(--radius-button);
  background-color: var(--card);
}

.ai-example__value {
  color: var(--ia);
  font-family: var(--font-mono);
  font-size: 1.75rem;
  line-height: 1.1;
  white-space: nowrap;
}

/* Un mot plus large que sa colonne (320 px, texte agrandi, espacement 1.4.12) se coupe au lieu de déborder
   de la page (RA-3, WCAG 1.4.10). */
.ai-example__text {
  color: var(--muted);
  font-size: var(--font-size-body);
  line-height: 1.45;
  overflow-wrap: break-word;
}

.ai-example__source {
  margin: 0;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
  line-height: 1.6;
}

/* Lien dans la couleur de la section, souligné (WCAG 1.4.1) ; cible de 44 px sur mobile et tablette. */
.ai-example__link {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-target);
  color: var(--ia);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

@media (min-width: 1024px) {
  .ai-example__figure {
    background-color: var(--bg);
  }

  .ai-example__value {
    font-size: var(--font-size-h2-section);
  }

  .ai-example__text {
    font-size: var(--font-size-small);
  }

  .ai-example__link {
    display: inline;
    min-height: 0;
  }
}

/* Page très étroite au regard du texte (320 px, texte agrandi) : une colonne, sans quoi une valeur
   insécable (« 100 % ») déborde de la page (RA-3, WCAG 1.4.10). */
@container ai-page (max-width: 17rem) {
  .ai-example__figures {
    grid-template-columns: minmax(0, 1fr);
  }
}

@container ai-page (min-width: 42rem) {
  .ai-example__figures {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
