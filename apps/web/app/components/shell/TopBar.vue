<script setup lang="ts">
// Barre du haut du bureau, dès 1024 px (F3-02, SPEC § 3.4 et § 3.5) : nom du site, vue d'ensemble,
// onglets des cinq sections (Profil · Statut · XP · IA · Recos, SPEC v7 § 3.4), « Lancer
// l'entretien », CV PDF, accessibilité, langue, thème. Le contenu s'aligne sur la zone de 1440 px (la
// barre elle-même, fond et bordure, couvre toute la largeur).
// Composant sans état : `active` est la section agrandie (`null` : mosaïque, « vue d'ensemble »), la
// page écoute `select` et `overview`. Hauteur 56 px (`--desktop-header`, bordure comprise) ; elle ne
// grandit que si le texte agrandi ne tient plus sur une ligne.
import { useI18n } from '#imports';

import { SECTION_IDS, SITE_HANDLE, type SectionId } from '../../composables/shell/sections.js';
import ContactButton from './ContactButton.vue';
import CvButton from './CvButton.vue';
import HeaderControls from './HeaderControls.vue';

defineProps<{
  /** Section agrandie ; `null` : vue d'ensemble. */
  active: SectionId | null;
  /** Lien du CV PDF. */
  cvPath: string;
  /** Page de la déclaration d'accessibilité (adresse localisée). */
  declarationUrl: string;
}>();

defineEmits<{ select: [id: SectionId]; overview: [] }>();

const { t } = useI18n();
</script>

<template>
  <header class="top-bar">
    <p class="top-bar__brand">
      <span aria-hidden="true" class="top-bar__prompt">&gt;_</span> {{ SITE_HANDLE }}
    </p>
    <nav :aria-label="t('shell.nav.label')" class="top-bar__nav">
      <button
        type="button"
        class="top-bar__tab top-bar__tab--overview shell-press"
        :aria-label="t('shell.nav.overview')"
        :aria-current="active === null ? 'true' : undefined"
        @click="$emit('overview')"
      >
        <svg
          aria-hidden="true"
          focusable="false"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect x="3" y="3" width="7" height="18" rx="1.5" />
          <rect x="14" y="3" width="7" height="8" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      </button>
      <button
        v-for="id in SECTION_IDS"
        :key="id"
        type="button"
        class="top-bar__tab shell-press"
        :data-section="id"
        :aria-current="active === id ? 'true' : undefined"
        @click="$emit('select', id)"
      >
        {{ t(`shell.sections.${id}`) }}
      </button>
    </nav>
    <div class="top-bar__actions">
      <ContactButton />
      <CvButton :href="cvPath" />
    </div>
    <HeaderControls :declaration-url="declarationUrl" />
  </header>
</template>

<style scoped src="./shell.css"></style>
<style scoped>
.top-bar {
  /* Espacements de la barre ; resserrés de 1024 à 1279 px (voir plus bas, F12-BARRE). */
  --top-bar-gap: 1rem;
  --top-bar-tab-padding: 0.875rem;
  --top-bar-inset-start: 1.5rem;

  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem var(--top-bar-gap);
  min-height: var(--desktop-header);
  /* Contenu aligné sur la zone de 1440 px : marges de 24 px à gauche, 16 px à droite (maquette). */
  padding-block: 0;
  padding-inline-start: max(
    var(--top-bar-inset-start),
    calc((100% - var(--page-max)) / 2 + var(--top-bar-inset-start))
  );
  padding-inline-end: max(1rem, calc((100% - var(--page-max)) / 2 + 1rem));
  border-bottom: var(--border-strong);
  background-color: var(--top);
}

.top-bar__brand {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
  white-space: nowrap;
}

.top-bar__prompt {
  color: var(--accent);
}

.top-bar__nav {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
}

.top-bar__tab {
  height: var(--desktop-control);
  padding: 0 var(--top-bar-tab-padding);
  border: 0;
  border-radius: var(--radius-control);
  background-color: transparent;
  color: var(--muted);
  font-family: var(--font-sans);
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-medium);
}

.top-bar__tab--overview {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--desktop-control);
  padding: 0;
}

.top-bar__tab:hover {
  color: var(--text);
}

/* Onglet actif dans la couleur de sa section (SPEC v7 § 3.4) : rose pour le Statut, mandarine pour l'IA,
   accent pour les autres ; texte, fond léger et trait du bas, plus le gras (l'actif ne tient pas qu'à
   la couleur). */
.top-bar__tab[data-section='status'] {
  --section-color: var(--hl);
  --section-bg: var(--hl-bg);
}

.top-bar__tab[data-section='ai'] {
  --section-color: var(--ia);
  --section-bg: var(--ia-bg);
}

.top-bar__tab[aria-current='true'] {
  background-color: var(--section-bg, var(--accent-bg));
  box-shadow: inset 0 -3px 0 var(--section-color, var(--accent));
  color: var(--section-color, var(--accent));
  font-weight: var(--font-weight-bold);
}

.top-bar__actions {
  display: flex;
  flex-shrink: 0;
  gap: 0.5rem;
}

/* De 1024 à 1279 px, « Start the interview » dépasse son équivalent français : sans resserrement, la
   barre risque de passer sur deux lignes en anglais (onglet « AI » replié, F12-BARRE). Intervalles entre
   blocs 8 px, marges internes des onglets 8 px, marge gauche 16 px ; les cibles restent à 40 px de haut
   et au moins 24 px de large (D17). Vérifié par `test/top-bar-height.e2e.ts`. */
@media (min-width: 1024px) and (max-width: 1279px) {
  .top-bar {
    --top-bar-gap: 0.5rem;
    --top-bar-tab-padding: 0.5rem;
    --top-bar-inset-start: 1rem;
  }
}
</style>
