<script setup lang="ts">
// Page d'accueil réelle (D93) : le CV de la langue courante, lu au build par `useCv` (API ou fixtures
// selon NUXT_CV_SOURCE), mis en forme par `mapCv` (docs/04), affiché dans la coquille. Composant partagé,
// réservé au lead-architecte ; `pages/index.vue` le rend.
//
// Chaque slot d'`AppShell` reçoit le contenu complet de sa section, sans variante de tuile :
// - Profil : grand titre visible de `ProfileTitle` (balise `div`), `h1` masqué de la coquille, pastille
//   et encadré Statut, parcours et stack, liens de réseaux.
// - Expérience : la section a sa propre zone qui défile (la liste sous le filtre), donnée à la coquille
//   (`scrollers`) pour la barre d'actions et la flèche.
// - Projets : `ProjectsSection`, la liste complète en deux groupes.
// - IA : `AiOverviewPage`, ou `AiPlaceholder` si l'API ne sert pas de section IA. Le bouton « Voir tous
//   les projets » ouvre la section Projets (`openSection` de la coquille), rendu seulement s'il y en a.
// - Colonne latérale (D76) : les slots `<section>-preview` fournissent les aperçus limités ; celui de
//   l'IA garde son bouton « Explorer », qui ouvre la section par `open`.
import { computed, useTemplateRef } from 'vue';
import { useI18n, useLocalePath } from '#imports';

import { type SectionId } from '../../composables/shell/sections.js';
import { usePageSeo } from '../../composables/seo/useSeo.js';
import { useCv } from '../../composables/use-cv.js';
import { mapCv } from '../../data/map-cv.js';
import { RECOMMENDATION_PREVIEW } from '../../data/recommendation-preview.js';
import { inlineTitle } from '../../domain/format.js';
import { experiencePreview, previewQuote } from '../../domain/previews.js';
import AiOverviewPage from '../ai/AiOverviewPage.vue';
import AiPlaceholder from '../ai/AiPlaceholder.vue';
import AiPreview from '../ai/AiPreview.vue';
import ExperiencePreview from '../experience/ExperiencePreview.vue';
import ExperienceSection from '../experience/ExperienceSection.vue';
import ProfilePreview from '../profile/ProfilePreview.vue';
import ProfileSection from '../profile/ProfileSection.vue';
import ProjectsPreview from '../projects/ProjectsPreview.vue';
import ProjectsSection from '../projects/ProjectsSection.vue';
import RecommendationsPreview from '../recommendations/RecommendationsPreview.vue';
import RecommendationsSection from '../recommendations/RecommendationsSection.vue';
import AppShell from '../shell/AppShell.vue';

const { locale, t } = useI18n();
const localePath = useLocalePath();

const cv = await useCv(locale.value);
const view = computed(() =>
  mapCv(cv, {
    present: t('experience.present'),
    breakOrganisation: t('experience.breakOrganisation'),
    workMode: (value) => t(`experience.workMode.${value}`),
    contractType: (value) => t(`experience.contractType.${value}`),
  }),
);

/** Aperçus limités de la colonne latérale (D76), tirés des données. */
const experienceOverview = experiencePreview(cv.experiences);
const recommendationQuote = computed(() =>
  previewQuote(view.value.recommendations, RECOMMENDATION_PREVIEW),
);

/** Ce que la section Expérience expose (`defineExpose`). */
interface ExperienceSectionExposed {
  scroller: HTMLElement | null;
}

const experience = useTemplateRef<ExperienceSectionExposed>('experience');
/** Zone qui défile de la section Expérience (nulle avant le montage). */
const scrollers = computed(() => ({ experience: experience.value?.scroller ?? null }));

/** Ce que la coquille expose (`defineExpose`) : ouvrir une section depuis la page IA. */
interface AppShellExposed {
  openSection(id: SectionId): void;
}

const shell = useTemplateRef<AppShellExposed>('shell');
/** Le bouton « Voir tous les projets » de la page IA ouvre la section Projets. */
function openProjects(): void {
  shell.value?.openSection('projects');
}

// Titre et description de la page, tirés de la vue (nom et intitulé du CV, lot F11, RC-5) : aucun nom
// écrit dans les libellés.
usePageSeo(() => ({
  title: `${view.value.name} · ${view.value.profile.title}`,
  description: t('seo.description', {
    name: view.value.name,
    title: inlineTitle(view.value.profile.title),
  }),
}));
</script>

<template>
  <AppShell
    ref="shell"
    :heading="view.profile.title"
    :cv-path="view.profile.cvPath"
    :declaration-url="localePath('/accessibilite')"
    :scrollers="scrollers"
    :linkedin="view.links.linkedin?.url"
  >
    <template #profile>
      <ProfileSection
        :profile="view.profile"
        :links="view.links"
        :status="view.status"
        :stack="view.stack"
      />
    </template>
    <template #experience>
      <ExperienceSection
        ref="experience"
        class="home-page__experience"
        :experiences="view.experiences"
        :techs="view.techs"
      />
    </template>
    <template #projects>
      <ProjectsSection :projects="view.projects" />
    </template>
    <template #recommendations>
      <RecommendationsSection
        :recommendations="view.recommendations"
        :source="view.links.linkedinRecommendations"
      />
    </template>
    <template #ai>
      <AiPlaceholder v-if="view.ai === null" />
      <AiOverviewPage
        v-else
        :page="view.ai.page"
        :projects-available="view.projects.length > 0"
        @open-projects="openProjects"
      />
    </template>
    <template #profile-preview>
      <ProfilePreview :profile="view.profile" :availability="view.status.availability" />
    </template>
    <template #experience-preview>
      <ExperiencePreview :preview="experienceOverview" />
    </template>
    <template #projects-preview>
      <ProjectsPreview :projects="view.projects" />
    </template>
    <template v-if="view.ai !== null" #ai-preview="{ open }">
      <AiPreview :tile="view.ai.tile" @explore="open" />
    </template>
    <template #recommendations-preview>
      <RecommendationsPreview :quote="recommendationQuote" :count="view.recommendations.length" />
    </template>
  </AppShell>
</template>

<style scoped>
/* Onglet XP (mobile et tablette) : marges de la colonne de l'onglet, fondu sur le fond de la page.
   Au-delà, celles de la tuile (défauts de la section). */
@media (max-width: 1023px) {
  .home-page__experience {
    --experience-gutter: var(--mobile-gutter);
    --experience-bg: var(--bg);
  }
}

@media (min-width: 768px) and (max-width: 1023px) {
  .home-page__experience {
    --experience-gutter: max(2rem, (100% - 40rem) / 2);
  }
}
</style>
