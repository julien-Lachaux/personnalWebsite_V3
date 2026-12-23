<script setup lang="ts">
// Section Profil (SPEC v8 V8-1 et V8-4, D72, D75, D78), dans cet ordre : pastille de disponibilité, titre
// et pastille « senior » sur une ligne, sous-titre (un point décoratif devant chaque élément, aucun point
// orphelin), intro, encadré Statut (qui porte la mission), puis parcours et stack dans le bloc agrandi et
// l'onglet seulement (en mosaïque, aucun bouton à leur place : D85), enfin les liens de réseaux. Sans
// `status` (cas que la v8 ne définit pas), ni pastille ni encadré : la mission reste un paragraphe, à sa
// place d'avant la v8, entre le sous-titre et l'intro. Contenu : vues de
// `CvView` (jamais le contrat). Le `h2` de la section est celui de la coquille (`AppShell`).
//
// Avant le montage (`premount`, page générée, D49), la largeur est inconnue : la forme courte rend aussi
// parcours et stack, et la CSS choisit (sous 1024 px, la forme de l'onglet ; au-delà, celle de la tuile,
// sauf sans JavaScript, où la tuile ne s'agrandirait pas).
//
// Aucune hypothèse de hauteur : le contenu garde sa taille normale et la tuile défile si besoin (D41).
// Les tailles de texte sont en `rem`, suivent le réglage de taille du texte et reprennent celles de la
// section IA (D41) : texte courant 17 px sous 1024 px, 16 px au-delà.
import { computed } from 'vue';
import { useI18n } from '#imports';

import { type LinksView, type ProfileView } from '../../data/cv-view.js';
import {
  type TitleAccent,
  introParagraphs,
  situationFields,
  visibleTaglines,
} from '../../domain/profile.js';
import StatusPill from '../status/StatusPill.vue';
import ProfileSituation from './ProfileSituation.vue';
import ProfileStack from './ProfileStack.vue';
import ProfileTitle from './ProfileTitle.vue';
import SocialLinks from './SocialLinks.vue';
import { type StackItemView, type StatusView } from './profile-view.js';

const props = withDefaults(
  defineProps<{
    /** `CvView.profile`. */
    profile: ProfileView;
    /** `CvView.links` (GitHub et LinkedIn). */
    links: LinksView;
    /** `h1` si la section porte le titre de la page, `div` si la coquille pose déjà le `h1`. */
    titleTag?: 'h1' | 'div';
    /** `CvView.status` : pastille et encadré Statut. */
    status?: StatusView | undefined;
    /** Faux : tuile de la mosaïque (sans parcours ni stack). */
    expanded?: boolean;
    /** Vrai : coquille pas encore montée, les deux formes sont rendues. */
    premount?: boolean;
    /** Paragraphes du parcours, bloc agrandi et onglet seulement. */
    background?: readonly string[];
    /** Stack, bloc agrandi et onglet seulement. */
    stack?: readonly StackItemView[];
  }>(),
  {
    titleTag: 'div',
    status: undefined,
    expanded: true,
    premount: false,
    background: () => [],
    stack: () => [],
  },
);

const { t } = useI18n();

// Valeur de `profile.titleAccent`, `first` ou `last` selon la langue.
const accent = computed(() => t('profile.titleAccent') as TitleAccent);
const taglines = computed(() => visibleTaglines(props.profile.taglines));
const paragraphs = computed(() => introParagraphs(props.profile.intro));
const hasPill = computed(
  () =>
    props.status !== undefined &&
    situationFields({ ...props.status, sentence: props.profile.mission }).availability,
);
</script>

<template>
  <div class="profile">
    <StatusPill v-if="status && hasPill" :availability="status.availability" />
    <ProfileTitle
      :lines="profile.titleLines"
      :badge="profile.badge"
      :tag="titleTag"
      :accent="accent"
    />
    <div v-if="taglines.length > 0" class="profile__taglines">
      <p v-for="tagline in taglines" :key="tagline" class="profile__tagline">
        <span class="profile__dot" aria-hidden="true"></span>{{ tagline }}
      </p>
    </div>
    <p v-if="!status" class="profile__mission">{{ profile.mission }}</p>
    <div v-if="paragraphs.length > 0" class="profile__intro">
      <p v-for="(paragraph, index) in paragraphs" :key="index" class="profile__paragraph">
        {{ paragraph }}
      </p>
    </div>
    <ProfileSituation v-if="status" :status="status" :sentence="profile.mission" />
    <template v-if="expanded || premount">
      <p
        v-for="(paragraph, index) in background"
        :key="index"
        class="profile__background"
        :class="{ 'profile__premount-full': !expanded }"
      >
        {{ paragraph }}
      </p>
      <ProfileStack :items="stack" :class="{ 'profile__premount-full': !expanded }" />
    </template>
    <SocialLinks :github="links.github" :linkedin="links.linkedin" />
  </div>
</template>

<style scoped>
.profile {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.profile__taglines {
  display: flex;
  flex-flow: row wrap;
  gap: 0.25rem 1rem;
  color: var(--violet);
  font-size: var(--font-size-body-mobile);
  font-weight: var(--font-weight-medium);
  letter-spacing: -0.01em;
  line-height: 1.4;
}

.profile__tagline {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  min-width: 0;
  overflow-wrap: anywhere;
}

.profile__dot {
  flex: none;
  align-self: center;
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 50%;
  background: currentcolor;
}

.profile__tagline,
.profile__mission,
.profile__paragraph,
.profile__background {
  margin: 0;
}

.profile__mission,
.profile__intro,
.profile__background {
  font-size: var(--font-size-lead);
  line-height: 1.5;
}

.profile__mission {
  font-weight: var(--font-weight-semibold);
}

/* Un `<p>` par paragraphe (D88) ; un retour simple reste un retour. */
.profile__intro {
  display: flex;
  flex-direction: column;
  gap: var(--paragraph-gap);
}

.profile__paragraph {
  white-space: pre-line;
}

/* 18 px sous 1024 px, 17 px au-delà, comme la maquette v8 (L143). */
.profile__intro {
  font-size: var(--font-size-lead-mobile);
}

/* Avant le montage : une forme par largeur, au seuil de la mosaïque. */
@media (min-width: 1024px) {
  .profile .profile__premount-full {
    display: none;
  }
}

@media (min-width: 1024px) and (scripting: none) {
  .profile .profile__premount-full {
    display: flex;
  }

  .profile p.profile__premount-full {
    display: block;
  }
}

@media (min-width: 1024px) {
  .profile {
    gap: 1rem;
  }

  .profile__mission,
  .profile__background {
    font-size: var(--font-size-body-mobile);
  }

  .profile__intro {
    font-size: var(--font-size-lead);
  }
}
</style>
