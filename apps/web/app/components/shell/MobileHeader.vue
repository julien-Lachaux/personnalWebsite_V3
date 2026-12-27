<script setup lang="ts">
// En-tête du mobile et de la tablette, sous 1024 px (F3-02, SPEC § 3.1) : `>_ <fichier de l'onglet>`
// (fichier en gras, ellipse si trop long), puis accessibilité, langue, thème. Le préfixe `julien-lachaux/`
// n'est plus affiché (correction 4 de la review du 9 déc. 2026, planches C-mobile-390-*) mais reste lu :
// le titre lu garde le nom complet `julien-lachaux/<fichier>`.
// Hauteur 52,5 px bordure comprise (`--mobile-header`) ; les boutons font 44 px.
// Bandeau ton sur ton (SPEC v8 § V8-6, D76) : fond, trait inférieur, invite `>_` et nom du fichier dans
// la couleur de la section ouverte, les valeurs des barres de titre du bureau : violet (`--file-*` de
// control-tokens.css) pour toutes les sections sauf l'IA, mandarine (`--ia-bar`, `--ia-line`, `--ia`)
// pour l'IA. Le changement de section fond d'une couleur à l'autre en `--dur-header-tone` (0,2 s),
// ramenée à 0,01 ms par la réduction des animations (motion.css).
import { useI18n } from '#imports';

import { sectionFile, SITE_HANDLE, type SectionId } from '../../composables/shell/sections.js';
import HeaderControls from './HeaderControls.vue';

defineProps<{
  /** Section affichée : donne le nom du fichier. */
  active: SectionId;
  /** Page de la déclaration d'accessibilité (adresse localisée). */
  declarationUrl: string;
}>();

const { locale } = useI18n();
</script>

<template>
  <header class="mobile-header" :class="{ 'mobile-header--ia': active === 'ai' }">
    <p class="mobile-header__title">
      <span aria-hidden="true" class="mobile-header__prompt">&gt;_</span>{{ ' '
      }}<span class="mobile-header__handle visually-hidden">{{ SITE_HANDLE }}/</span
      ><span>{{ sectionFile(active, locale) }}</span>
    </p>
    <HeaderControls :declaration-url="declarationUrl" />
  </header>
</template>

<style scoped>
.mobile-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: var(--mobile-header);
  padding-block: 0;
  padding-inline: var(--mobile-gutter) 0.5rem;
  border-bottom: var(--border-strong);
  border-bottom-color: var(--file-line);
  background-color: var(--file-bar);
  transition:
    background-color var(--dur-header-tone),
    border-color var(--dur-header-tone);
}

.mobile-header--ia {
  border-bottom-color: var(--ia-line);
  background-color: var(--ia-bar);
}

.mobile-header__title {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: var(--font-weight-bold);
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--file-title);
}

.mobile-header__prompt {
  color: var(--file-prompt);
}

.mobile-header--ia .mobile-header__title,
.mobile-header--ia .mobile-header__prompt {
  color: var(--ia);
}
</style>
