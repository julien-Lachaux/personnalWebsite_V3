<script setup lang="ts">
// Section Profil (SPEC v8 V8-1 et V8-4, D72, D75, D78), dans cet ordre : pastille de disponibilité, titre
// et pastille « senior » sur une ligne, sous-titre (un point décoratif devant chaque élément, aucun point
// orphelin), intro, encadré Statut (qui porte la mission), puis parcours et stack dans le bloc agrandi et
// l'onglet, ou le bouton « Lire mon parcours et ma stack » en mosaïque, enfin les liens de réseaux. Sans
// `status` (cas que la v8 ne définit pas), ni pastille ni encadré : la mission reste un paragraphe, à sa
// place d'avant la v8, entre le sous-titre et l'intro. Contenu : vues de
// `CvView` (jamais le contrat). Le `h2` de la section est celui de la coquille (`AppShell`).
//
// Avant le montage (`premount`, page générée, D49), la largeur est inconnue : la forme courte rend aussi
// parcours et stack, et la CSS choisit (sous 1024 px, la forme de l'onglet ; au-delà, celle de la tuile,
// sauf sans JavaScript, où le bouton ne ferait rien).
//
// Aucune hypothèse de hauteur : le contenu garde sa taille normale et la tuile défile si besoin (D41).
// Les tailles de texte sont en `rem`, suivent le réglage de taille du texte et reprennent celles de la
// section IA (D41) : texte courant 17 px sous 1024 px, 16 px au-delà.
import { computed } from 'vue';
import { useI18n } from '#imports';

import { type LinksView, type ProfileView } from '../../data/cv-view.js';
import { type TitleAccent, situationFields, visibleTaglines } from '../../domain/profile.js';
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
    /** Faux : tuile de la mosaïque (bouton à la place du parcours et de la stack). */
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

const emit = defineEmits<{
  /** Bouton « Lire mon parcours et ma stack » : l'appelant agrandit le Profil. */
  open: [];
}>();

const { t } = useI18n();

// Valeur de `profile.titleAccent`, `first` ou `last` selon la langue.
const accent = computed(() => t('profile.titleAccent') as TitleAccent);
const taglines = computed(() => visibleTaglines(props.profile.taglines));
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
    <p class="profile__intro">{{ profile.intro }}</p>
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
    <button
      v-if="!expanded"
      type="button"
      class="profile__more"
      :class="{ 'profile__premount-short': premount }"
      @click="emit('open')"
    >
      {{ t('profile.more') }}
    </button>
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
.profile__intro,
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

/* 18 px sous 1024 px, 17 px au-delà, comme la maquette v8 (L143). */
.profile__intro {
  font-size: var(--font-size-lead-mobile);
}

.profile__more {
  align-self: flex-start;
  box-sizing: border-box;
  min-height: 2.75rem;
  max-width: 100%;
  padding: 0.5rem 1rem;
  border: var(--border-width) solid var(--line-control);
  border-radius: var(--radius-chip);
  background: transparent;
  color: var(--text);
  /* Space Grotesk et 15 px, comme la maquette v8 (L143). */
  font-family: var(--font-sans);
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-bold);
  text-align: start;
  cursor: pointer;
}

/* Avant le montage : une forme par largeur, au seuil de la mosaïque. */
@media (max-width: 1023px) {
  .profile .profile__more.profile__premount-short {
    display: none;
  }
}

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

  .profile .profile__more.profile__premount-short {
    display: none;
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
