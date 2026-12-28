<script setup lang="ts">
// Sélecteur de langue FR/EN (F3-02, décision D21, modèle GOV.UK) : « FR | EN » toujours dans cet ordre.
// La langue courante est un texte (`aria-current="true"`, `lang` de la page), pas un lien ; l'autre est
// un lien vers la même page (`useSwitchLocalePath`) dont le texte visible est le nom accessible, sans
// `aria-label` (WCAG 2.5.3, commande vocale), avec `lang` et `hreflang` de la cible. Le séparateur est
// décoratif. Le lien garde la cible tactile des contrôles de la barre (44 px sous 1024 px).
// D43 : le texte courant occupe la même boîte que le lien (séparateur fixe d'une langue à l'autre) et
// prend la couleur d'accent (≥ 5,3:1 sur les fonds de barre dans les quatre palettes).
// Changement de langue (WCAG 3.2.2, 2.4.3) : le lien marque le changement (`useLocaleSwitch`) ; la page
// de l'autre langue garde la vue de la coquille et son sélecteur reprend le focus, sur le lien revenu
// à l'autre langue, au lieu de le laisser retomber sur `<body>`.
import { computed, onMounted, ref, type ComponentPublicInstance } from 'vue';
import { useI18n, useSwitchLocalePath } from '#imports';

import { useLocaleSwitch } from '../../composables/shell/useLocaleSwitch.js';

const { locale } = useI18n();
const switchLocalePath = useSwitchLocalePath();
const localeSwitch = useLocaleSwitch();
const link = ref<ComponentPublicInstance | null>(null);

// Avant que la coquille ne choisisse ses en-têtes, les deux sélecteurs (barre du haut et en-tête mobile)
// sont montés et la CSS masque l'un d'eux : seul le sélecteur affiché reprend le focus.
onMounted(() => {
  const element = link.value!.$el as HTMLElement;
  if (element.getClientRects().length > 0 && localeSwitch.takeFocus()) element.focus();
});

// Clic modifié ou autre bouton : l'autre langue s'ouvre ailleurs, cette page ne change pas de langue.
// Entrée au clavier émet un clic du bouton principal. Pas `defaultPrevented` : NuxtLink le pose aussi.
function onClick({ button, metaKey, ctrlKey, shiftKey, altKey }: MouseEvent): void {
  if (button !== 0 || metaKey || ctrlKey || shiftKey || altKey) return;
  localeSwitch.start();
}

const current = computed<'fr' | 'en'>(() => (locale.value === 'fr' ? 'fr' : 'en'));
const target = computed<'fr' | 'en'>(() => (current.value === 'fr' ? 'en' : 'fr'));
</script>

<template>
  <div class="language-switch">
    <template v-if="current === 'fr'">
      <span class="language-switch__current" aria-current="true" lang="fr">FR</span>
      <span class="language-switch__separator" aria-hidden="true">|</span>
      <NuxtLink
        ref="link"
        :to="switchLocalePath(target)"
        :lang="target"
        :hreflang="target"
        class="shell-icon-button shell-press"
        @click="onClick"
        >EN</NuxtLink
      >
    </template>
    <template v-else>
      <NuxtLink
        ref="link"
        :to="switchLocalePath(target)"
        :lang="target"
        :hreflang="target"
        class="shell-icon-button shell-press"
        @click="onClick"
        >FR</NuxtLink
      >
      <span class="language-switch__separator" aria-hidden="true">|</span>
      <span class="language-switch__current" aria-current="true" lang="en">EN</span>
    </template>
  </div>
</template>

<style scoped src="./shell.css"></style>
<style scoped>
.language-switch {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  font-family: var(--font-mono);
  font-size: var(--font-size-meta);
  color: var(--text);
}

.language-switch__current {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--desktop-control);
  height: var(--desktop-control);
  font-weight: var(--font-weight-bold);
  color: var(--accent);
}

@media (max-width: 1023px) {
  .language-switch__current {
    width: var(--touch-target);
    height: var(--touch-target);
  }

  /* En-tête mobile : sélecteur à 12 px, comme le nom de fichier (maquette v8, L143). */
  .language-switch,
  .language-switch .shell-icon-button {
    font-size: var(--font-size-mobile-header-file);
  }
}

.language-switch__separator {
  padding-inline: 2px;
}
</style>
