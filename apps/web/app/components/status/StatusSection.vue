<script setup lang="ts">
// Section Statut (COMPOSANTS « StatusSection », SPEC v7 § 4.2, § 5, § 13.2 et § 13.6) : contenu de la
// tuile `statut.md`, du bloc agrandi et de l'onglet Statut. Données : `StatusView` (déjà dans la langue de
// la page), jamais le contrat ; libellés de `status.*`.
//
// - `variant="short"` (tuile de la mosaïque, § 5.1) : la pastille et une seule ligne « format · lieu »,
//   format court en gras puis « · lieu » en `--muted`, rien de coupé (le texte passe à la ligne).
// - `variant="full"` (bloc agrandi et onglet, § 5.2), colonne de 820 px au plus : la pastille, le groupe
//   « ce que je recherche » (liste de définitions `format` et `lieu`, deux étiquettes au même style,
//   § 13.6), puis le groupe « en ce moment » sous un trait pointillé. Le format est servi entier : la
//   précision entre parenthèses n'est pas mise en relief (point ouvert du brief back-007).
// - Titres : la coquille pose le `h2` de la section (tuile et onglet) ; les deux groupes sont des `h3`
//   (comme l'onglet de la planche mobile), chacun nommant son groupe (`role="group"`).
// - Champ vide (COMPOSANTS, « États non dessinés ») : aucun élément vide, ni pastille, ni ligne, ni
//   groupe ; le contrat interdit déjà les chaînes vides, ceci couvre une chaîne d'espaces.
// - Aucun contrôle ici : le bouton agrandir est celui de la tuile, la zone qui défile celle de la tuile
//   ou de l'onglet.
import { computed, useId } from 'vue';
import { useI18n } from '#imports';

import StatusPill from './StatusPill.vue';
import { type StatusVariant, type StatusView } from './status-view.js';

const props = withDefaults(
  defineProps<{
    /** Textes de la section. */
    status: StatusView;
    /** `short` : tuile de la mosaïque ; `full` : bloc agrandi et onglet. */
    variant?: StatusVariant;
  }>(),
  { variant: 'full' },
);

const { t } = useI18n();
const id = useId();

/** Champs renseignés (au moins un caractère visible). */
const filled = computed(() => {
  const { availability, formatShort, format, location, currently } = props.status;
  return {
    availability: availability.trim() !== '',
    formatShort: formatShort.trim() !== '',
    format: format.trim() !== '',
    location: location.trim() !== '',
    currently: currently.trim() !== '',
  };
});
</script>

<template>
  <div class="status-section" :class="`status-section--${variant}`">
    <StatusPill v-if="filled.availability" :availability="status.availability" />
    <p
      v-if="variant === 'short' && (filled.formatShort || filled.location)"
      class="status-section__line"
    >
      <strong v-if="filled.formatShort" class="status-section__format-short">{{
        status.formatShort
      }}</strong>
      <span v-if="filled.location" class="status-section__place">{{
        filled.formatShort ? ` · ${status.location}` : status.location
      }}</span>
    </p>
    <template v-if="variant === 'full'">
      <div
        v-if="filled.format || filled.location"
        class="status-section__group"
        role="group"
        :aria-labelledby="`${id}-seeking`"
      >
        <h3 :id="`${id}-seeking`" class="status-section__title">
          {{ t('status.seeking.title') }}
        </h3>
        <dl class="status-section__list">
          <div v-if="filled.format" class="status-section__row">
            <dt class="status-section__term">{{ t('status.seeking.format') }}</dt>
            <dd class="status-section__format">{{ status.format }}</dd>
          </div>
          <div v-if="filled.location" class="status-section__row">
            <dt class="status-section__term">{{ t('status.seeking.location') }}</dt>
            <dd class="status-section__location">{{ status.location }}</dd>
          </div>
        </dl>
      </div>
      <div
        v-if="filled.currently"
        class="status-section__group status-section__group--now"
        role="group"
        :aria-labelledby="`${id}-now`"
      >
        <h3 :id="`${id}-now`" class="status-section__title">{{ t('status.now.title') }}</h3>
        <p class="status-section__now">{{ status.currently }}</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.status-section {
  display: flex;
  flex-direction: column;
}

/* Tuile courte (§ 5.1, planche C-desktop-mosaique). */
.status-section--short {
  gap: 0.5rem;
}

.status-section__line {
  margin: 0;
  font-size: var(--font-size-status-tile-line);
  line-height: 1.35;
}

.status-section__format-short {
  font-weight: var(--font-weight-bold);
}

.status-section__place {
  color: var(--muted);
}

/* Bloc agrandi et onglet (§ 5.2, planches C-desktop-statut et C-mobile-390-statut-clair). */
.status-section--full {
  gap: 1.375rem;
  max-width: var(--content-max);
  margin-inline: auto;
}

.status-section__group {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.status-section__group--now {
  gap: 0.5rem;
  padding-top: 1.125rem;
  border-top: var(--border-dashed);
}

.status-section__title {
  margin: 0;
  color: var(--hl);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
}

.status-section__list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
}

.status-section__row {
  display: flex;
  align-items: baseline;
  gap: 0.625rem;
}

/* Les deux étiquettes au même style (§ 13.6). */
.status-section__term {
  flex: none;
  min-width: 3.5rem;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
}

.status-section__format,
.status-section__location {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}

.status-section__format {
  font-size: calc(var(--font-size-status-format) + 0.125rem);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  line-height: 1.3;
}

.status-section__location {
  font-size: var(--font-size-lead);
  font-weight: var(--font-weight-semibold);
  line-height: 1.45;
}

.status-section__now {
  margin: 0;
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

/* Bloc agrandi du bureau : tailles et écarts de la planche C-desktop-statut. */
@media (min-width: 1024px) {
  .status-section--full {
    gap: 1.125rem;
  }

  .status-section__group--now {
    gap: 0.375rem;
    padding-top: 1rem;
  }

  .status-section__format {
    font-size: var(--font-size-status-format);
  }

  .status-section__location {
    font-size: var(--font-size-status-place);
    line-height: 1.4;
  }

  .status-section__now {
    font-size: var(--font-size-body-mobile);
  }
}
</style>
