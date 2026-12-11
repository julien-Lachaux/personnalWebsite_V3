<script setup lang="ts">
// Page IA (L104-01, SPEC v7 § 6.2 et § 6.3 ; planches `C-desktop-ia-clair`, `C-mobile-390-ia-clair`) :
// bloc IA agrandi au bureau, onglet IA sur mobile et tablette, pas de route dédiée. Dans l'ordre :
// titre `lead + emphasis + tail` (concaténés tels quels, `emphasis` en couleur de section) et schéma
// décoratif, chapeau, sommaire (`<nav>` nommé, sept pastilles-liens vers les parties), les sept
// parties numérotées (« 01 » à « 07 » tirés de la position, `AI_PART_KEYS`), appel final et bouton
// « Lancer l'entretien » aux couleurs de la section (`mailto:` de `NUXT_PUBLIC_CONTACT_EMAIL` ; sans
// adresse valide, pas de lien, comme `ContactButton`). Pas de pastille « à relire » (§ 13.5).
//
// - Rendu au build, lisible sans JavaScript : le sommaire est fait de liens d'ancre (`#<partie>`), que
//   le navigateur suit seul ; les identifiants viennent de `useId` (stables entre build et montage,
//   distincts si la page est rendue deux fois).
// - Niveaux de titre : la coquille pose le `h2` « IA » ; le titre de la page est un `h3`, comme les
//   titres des sept parties (§ 6.2), leurs sous-titres des `h4`. La page n'a pas de `h1`.
// - Mise en page selon la largeur de la page elle-même (requêtes de conteneur `ai-page`, seuil de
//   42 rem : il suit la taille du texte) : colonnes au bureau, une seule colonne dans l'onglet, dans un
//   bloc étroit, au zoom ou en grand texte. Les tailles de texte et de cible suivent les requêtes média
//   de l'écran (1024 px), comme les autres sections.
import { useI18n } from '#imports';
import { useId } from 'vue';

import { AI_PART_KEYS, partNumber } from '../../composables/ai/ai-parts.js';
import { type AiPageView } from '../../composables/ai/ai-view.js';
import { SECTION_FILES } from '../../composables/shell/sections.js';
import { useContactLink } from '../../composables/shell/useContactLink.js';
import LinkButton from '../base/LinkButton.vue';
import AiDiagram from './AiDiagram.vue';
import AiPart from './AiPart.vue';
import AiPartExample from './AiPartExample.vue';
import AiPartGuardrails from './AiPartGuardrails.vue';
import AiPartLevel from './AiPartLevel.vue';
import AiPartMethod from './AiPartMethod.vue';
import AiPartProduct from './AiPartProduct.vue';
import AiPartTeam from './AiPartTeam.vue';
import AiPartTools from './AiPartTools.vue';

defineProps<{ page: AiPageView }>();

const { t } = useI18n();
const id = useId();
const contact = useContactLink();
const file = SECTION_FILES.ai;

/** Identifiant de la région d'une partie (cible du sommaire). */
function partId(key: string): string {
  return `${id}-${key}`;
}
</script>

<template>
  <div class="ai-page">
    <header class="ai-page__header">
      <span class="ai-page__file" aria-hidden="true">{{ file }}</span>
      <div class="ai-page__heading">
        <h3 class="ai-page__title">
          {{ page.title.lead }}<span class="ai-page__emphasis">{{ page.title.emphasis }}</span
          >{{ page.title.tail }}
        </h3>
        <AiDiagram class="ai-page__diagram" />
      </div>
      <p class="ai-page__intro">{{ page.intro }}</p>
      <nav class="ai-page__toc" :aria-label="t('ai.page.toc')">
        <a
          v-for="(key, index) in AI_PART_KEYS"
          :key="key"
          class="ai-page__toc-link"
          :href="`#${partId(key)}`"
        >
          <span class="ai-page__toc-number">{{ partNumber(index) }}</span>
          {{ page[key].navLabel }}
        </a>
      </nav>
    </header>

    <AiPart
      v-for="(key, index) in AI_PART_KEYS"
      :id="partId(key)"
      :key="key"
      :number="partNumber(index)"
      :label="page[key].label"
      :title="page[key].title"
    >
      <AiPartMethod v-if="key === 'method'" :method="page.method" />
      <AiPartTeam v-else-if="key === 'team'" :team="page.team" />
      <AiPartGuardrails v-else-if="key === 'guardrails'" :guardrails="page.guardrails" />
      <AiPartTools v-else-if="key === 'tools'" :tools="page.tools" />
      <AiPartExample v-else-if="key === 'example'" :example="page.example" />
      <AiPartLevel v-else-if="key === 'level'" :level="page.level" />
      <AiPartProduct v-else :product="page.product" />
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

/* Le schéma passe sous le titre quand le mot le plus long du titre et lui ne tiennent plus sur une ligne
   (320 px, texte agrandi, espacement 1.4.12 : RA-3, WCAG 1.4.10) : le titre part d'une base nulle,
   bornée par son contenu minimal, puis prend la place libre. */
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
  color: var(--muted);
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

.ai-page__toc {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

/* Pastilles-liens : 44 px sur mobile et tablette, 36 px au bureau (au-dessus des 24 px de WCAG 2.5.8).
   Le contour identifie le lien comme contrôle : `--ia` plein, au moins 3:1 contre le fond de la
   pastille et contre la carte dans les quatre palettes (D12, RA-1 ; `--ia-line` translucide n'atteint
   que 2,5 à 2,8:1 en sombre). */
.ai-page__toc-link {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  box-sizing: border-box;
  min-height: var(--touch-target);
  padding: 0 0.875rem;
  border: var(--border-width) solid var(--ia);
  border-radius: var(--radius-pill);
  background-color: var(--ia-bg);
  color: var(--text);
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-semibold);
  text-decoration: none;
}

.ai-page__toc-number {
  color: var(--ia);
  font-family: var(--font-mono);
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

/* Bouton aux couleurs de la section : sélecteur plus fort que celui de l'élément de base. Son libellé
   passe à la ligne plutôt que de déborder de l'encadré (320 px, texte agrandi : RA-3). */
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

  .ai-page__intro {
    font-size: var(--font-size-lead-mobile);
    line-height: 1.55;
  }

  .ai-page__toc-link {
    min-height: 36px;
    font-size: var(--font-size-small);
  }

  .ai-page__closing {
    padding: 1.25rem 1.5rem;
  }
}
</style>
