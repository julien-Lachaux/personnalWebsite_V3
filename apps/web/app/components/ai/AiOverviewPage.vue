<script setup lang="ts">
// Page IA v8 (SPEC v8 § V8-8 ; planches `S-fullhd-1920-*`, `S-mobile-390-*`) : bloc IA agrandi au
// bureau, onglet IA sur mobile et tablette. Remplace la page v7 (`AiPage`) : plus de sommaire, plus de
// parties « garde-fous », « outils » ni « exemple concret ». Dans l'ordre :
// - accroche : titre `h2` (décision de Julien du 15 déc. 2026 : la SPEC V8-8 fait foi) `lead +
//   emphasis + tail`, `emphasis` en couleur de section, schéma décoratif, chapeau ;
// - six parties numérotées « 01 » à « 06 » (position dans `AI_OVERVIEW_PART_KEYS`), régions nommées
//   par leur `h3` (`AiPart`) : où j'en suis, méthode, deux boucles, équipe, exemples, dans le produit ;
// - sous les exemples, le bouton « Voir tous les projets » qui ouvre la section Projets (V8-3) :
//   événement `open-projects`, bouton rendu seulement quand le parent a une section à ouvrir
//   (`projectsAvailable`) — jamais de contrôle sans effet. Sa flèche est une icône SVG décorative
//   comme les autres du site : axe ne mesure pas un texte d'un seul caractère (« → » classé emoji,
//   `nonBmp`, le contraste du nœud reste « non mesuré ») ; l'icône hérite de la couleur du bouton
//   (`currentColor`, contraste du texte mesuré par axe) ;
// - appel final et « Lancer l'entretien » aux couleurs de la section (`mailto:` de
//   `NUXT_PUBLIC_CONTACT_EMAIL` ; sans adresse valide, pas de lien, comme `ContactButton`).
// Mise en page selon la largeur de la page (requête de conteneur `ai-page`, seuil 42 rem), tailles de
// texte et de cible selon l'écran (1024 px), comme la page v7.
import { useI18n } from '#imports';
import { computed, useId } from 'vue';

import { AI_OVERVIEW_PART_KEYS, partNumber } from '../../composables/ai/ai-parts.js';
import { type AiPageView } from '../../composables/ai/ai-view.js';
import { sectionFile } from '../../composables/shell/sections.js';
import { useContactLink } from '../../composables/shell/useContactLink.js';
import BaseButton from '../base/Button.vue';
import LinkButton from '../base/LinkButton.vue';
import AiCardList from './AiCardList.vue';
import AiDiagram from './AiDiagram.vue';
import AiLevelScale from './AiLevelScale.vue';
import AiLoops from './AiLoops.vue';
import AiPart from './AiPart.vue';
import AiStepGrid from './AiStepGrid.vue';
import AiTeamDiagram from './AiTeamDiagram.vue';

withDefaults(
  defineProps<{
    page: AiPageView;
    /** Vrai quand une section Projets peut s'ouvrir : le bouton des exemples est alors rendu. */
    projectsAvailable?: boolean;
  }>(),
  { projectsAvailable: false },
);

const emit = defineEmits<{ 'open-projects': [] }>();

const { t, locale } = useI18n();
const id = useId();
const contact = useContactLink();
const file = computed(() => sectionFile('ai', locale.value));
</script>

<template>
  <div class="ai-page ai-overview">
    <header class="ai-page__header">
      <span class="ai-page__file" aria-hidden="true">{{ file }}</span>
      <div class="ai-page__heading">
        <h2 class="ai-page__title">
          {{ page.title.lead }}<span class="ai-page__emphasis">{{ page.title.emphasis }}</span
          >{{ page.title.tail }}
        </h2>
        <AiDiagram class="ai-page__diagram" />
      </div>
      <p class="ai-page__intro">{{ page.intro }}</p>
    </header>

    <AiPart
      v-for="(key, index) in AI_OVERVIEW_PART_KEYS"
      :id="`${id}-${key}`"
      :key="key"
      :number="partNumber(index)"
      :label="page[key].label"
      :title="page[key].title"
    >
      <AiLevelScale v-if="key === 'level'" :level="page.level" />
      <AiStepGrid v-else-if="key === 'method'" :method="page.method" />
      <AiLoops v-else-if="key === 'loops'" :loops="page.loops" />
      <AiTeamDiagram v-else-if="key === 'team'" :team="page.team" />
      <template v-else-if="key === 'examples'">
        <AiCardList :items="page.examples.items" />
        <BaseButton
          v-if="projectsAvailable"
          class="ai-overview__projects"
          variant="outline"
          size="sm"
          @click="emit('open-projects')"
        >
          {{ page.examples.projectsLinkLabel }}
          <template #trailing>
            <svg
              aria-hidden="true"
              focusable="false"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M4 12h16M13 5l7 7-7 7" />
            </svg>
          </template>
        </BaseButton>
      </template>
      <AiCardList v-else :items="page.product.items" />
    </AiPart>

    <div class="ai-page__closing">
      <p class="ai-page__question">{{ page.closingQuestion }}</p>
      <LinkButton v-if="contact" class="ai-page__contact" :href="contact" variant="solid" size="md">
        {{ t('shell.actions.interview') }}
      </LinkButton>
    </div>
  </div>
</template>

<style scoped>
.ai-page {
  container: ai-page / inline-size;
  display: flex;
  flex-direction: column;
  gap: 2.25rem;
  box-sizing: border-box;
  max-width: var(--content-max);
  margin-inline: auto;
  padding-bottom: 0.75rem;
}

.ai-page__header {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

/* Nom du fichier : au bureau seulement (planche), déjà lu dans la barre de titre de la tuile. */
.ai-page__file {
  display: none;
  color: var(--ia);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
}

/* Le schéma passe sous le titre quand le titre et lui ne tiennent plus sur une ligne (320 px, texte
   agrandi, espacement 1.4.12 : WCAG 1.4.10). */
.ai-page__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.ai-page__title {
  flex: 1 1 0;
  margin: 0;
  font-size: var(--font-size-h2-section);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.ai-page__emphasis {
  color: var(--ia);
}

.ai-page__diagram {
  width: 6rem;
  height: 3.25rem;
}

.ai-page__intro {
  margin: 0;
  max-width: 40rem;
  font-size: var(--font-size-lead-mobile);
  line-height: 1.5;
}

/* Bouton vers Projets : contour `--ia` (≥ 3:1 sur la carte dans les quatre palettes, D12), fond de
   section, texte en `--text` ; sélecteur plus fort que celui de l'élément de base. */
.ai-overview .ai-overview__projects.base-button--outline {
  align-self: flex-start;
  max-width: 100%;
  border-color: var(--ia);
  background-color: var(--ia-bg);
  color: var(--text);
  white-space: normal;
}

.ai-page__closing {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem;
  border: var(--border-width) solid var(--ia-line);
  border-radius: var(--radius-window);
  background-color: var(--ia-bg);
}

.ai-page__question {
  margin: 0;
  font-size: var(--font-size-lead-mobile);
  font-weight: var(--font-weight-bold);
  line-height: 1.35;
}

/* Bouton aux couleurs de la section ; son libellé passe à la ligne plutôt que de déborder. */
.ai-page__closing .ai-page__contact.base-button--solid {
  max-width: 100%;
  border-color: var(--ia);
  background-color: var(--ia);
  color: var(--ia-on);
  white-space: normal;
}

@media (min-width: 1024px) {
  .ai-page {
    gap: 2.5rem;
    padding: 1.75rem 2rem 2.25rem;
  }

  .ai-page__file {
    display: block;
  }

  .ai-page__heading {
    gap: 1.5rem;
  }

  .ai-page__title {
    font-size: var(--font-size-ai-page-title);
  }

  .ai-page__diagram {
    width: 9.75rem;
    height: 5.25rem;
  }

  /* Planche 1920 de la maquette v8 (L143) : accroche à 17 px, bouton « Lancer l'entretien » à 15 px. */
  .ai-page__intro {
    font-size: var(--font-size-lead);
    line-height: 1.55;
  }

  .ai-page__closing .ai-page__contact.base-button--solid {
    font-size: var(--font-size-body);
  }

  .ai-page__closing {
    padding: 1.25rem 1.5rem;
  }
}
</style>
