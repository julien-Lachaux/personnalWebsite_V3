<script setup lang="ts">
// Tuile IA de la mosaïque (L104-01, SPEC v7 § 4.3 et § 6.1 ; planche `C-desktop-mosaique`) : étiquette
// en lignes, petit schéma décoratif (jamais masqué par la tuile, docs/05 D63), accroche
// `lead + emphasis + tail` concaténés tels quels (`emphasis` en couleur de section), phrase d'appui,
// bouton néon « Explorer ma méthode IA → » (lot 108) (flèche décorative qui oscille). Aperçu de la
// colonne latérale (`side`, D68, maquette) : étiquette, schéma et bouton, sans accroche ni phrase.
//
// Le bouton demande `explore` : la coquille agrandit alors le bloc IA, comme le bouton de la barre de
// titre (§ 6.1). Sans JavaScript, il reste sans effet, comme ceux de la barre de titre (D49).
// Niveaux de titre : la coquille pose le `h2` « IA » de la tuile ; l'accroche est un `h3`.
import { type AiTileView } from '../../composables/ai/ai-view.js';
import AiDiagram from './AiDiagram.vue';

withDefaults(
  defineProps<{
    tile: AiTileView;
    /** Tuile dans la colonne latérale (une autre tuile est agrandie) : le schéma y reste (D63), l'accroche et la phrase non (D68). */
    side?: boolean;
  }>(),
  { side: false },
);

const emit = defineEmits<{ explore: [] }>();
</script>

<template>
  <div class="ai-tile">
    <div class="ai-tile__top">
      <p class="ai-tile__tags">
        <template v-for="(tag, index) in tile.tags" :key="index">
          <br v-if="index > 0" />{{ tag }}
        </template>
      </p>
      <AiDiagram class="ai-tile__diagram" />
    </div>
    <template v-if="!side">
      <h3 class="ai-tile__hook">
        {{ tile.hook.lead }}<span class="ai-tile__emphasis">{{ tile.hook.emphasis }}</span
        >{{ tile.hook.tail }}
      </h3>
      <p class="ai-tile__text">{{ tile.text }}</p>
    </template>
    <button type="button" class="ai-tile__button" @click="emit('explore')">
      {{ tile.button }}
      <span class="ai-tile__arrow" aria-hidden="true">→</span>
    </button>
  </div>
</template>

<style scoped>
/* Angle de l'arc de la lueur tournante, animable une fois enregistré (L108-02). Sans `@property`,
   l'angle ne s'anime pas : arc fixe, sans erreur. */
@property --glow-a {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

.ai-tile {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
  padding: 0.875rem 1.25rem 1rem;
}

.ai-tile__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.ai-tile__tags {
  margin: 0;
  color: var(--ia);
  font-family: var(--font-mono);
  font-size: var(--font-size-ai-tile-tag);
  font-weight: var(--font-weight-bold);
  line-height: 1.5;
}

.ai-tile__hook {
  margin: 0;
  font-size: var(--font-size-ai-tile-title);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  line-height: 1.25;
}

.ai-tile__emphasis {
  color: var(--ia);
}

.ai-tile__text {
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-body);
  line-height: 1.45;
}

/* Néon de « senior » en mandarine (L108-01, docs/05 D64), 46 px : contour `--ia`, fond teinté et halo
   serré en sombre, bouton plein à texte blanc et ombre franche en clair (tokens de control-tokens.css).
   Pas de lueur sur le texte. */
.ai-tile__button {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.625rem;
  width: 100%;
  min-height: 46px;
  margin-top: 0.625rem;
  padding: 0.5rem 1rem;
  border: var(--border-width) solid var(--ia);
  border-radius: var(--radius-button);
  background-color: var(--ia-neon-bg);
  box-shadow: var(--ia-neon-sh);
  color: var(--ia-neon-fg);
  font-family: var(--font-sans);
  font-size: var(--font-size-body-mobile);
  font-weight: var(--font-weight-bold);
  line-height: 1.2;
  cursor: pointer;
  transition:
    transform var(--dur-press) var(--ease-press),
    filter var(--dur-press);
}

/* Lueur tournante (L108-02, docs/05 D64) : celle de « senior » en mandarine, un tour en 4,2 s décalé
   de −3 s. `::before` : arc sur le contour ; `::after` : halo hors du bouton (jamais sous le texte),
   opacité 0,25 de celle de « senior », sans débord, flou de 2 px ; point clair #ffc891 en sombre. La
   mosaïque peut placer le bouton en `absolute` ou `sticky` : il reste le repère de ses pseudo-éléments. */
.ai-tile__button::before,
.ai-tile__button::after {
  content: '';
  position: absolute;
  inset: calc(-1 * var(--border-width));
  padding: var(--border-width);
  border-radius: inherit;
  background: conic-gradient(
    from var(--glow-a),
    transparent 0turn 0.7turn,
    var(--ia) 0.84turn,
    var(--glow-spot-ia) 0.9turn,
    var(--ia) 0.96turn,
    transparent 1turn
  );
  mask:
    linear-gradient(#000 0 0) content-box exclude,
    linear-gradient(#000 0 0);
  pointer-events: none;
  animation: ai-tile-glow var(--dur-glow-ia) linear infinite var(--delay-glow-ia);
}

.ai-tile__button::after {
  z-index: -1;
  inset: calc(-1 * (var(--border-width) + 0px));
  padding: calc(var(--border-width) + 0px);
  filter: blur(2px);
  opacity: calc(var(--glow-halo) * 0.25);
}

@keyframes ai-tile-glow {
  to {
    --glow-a: 1turn;
  }
}

@media (hover: hover) {
  .ai-tile__button:hover {
    transform: translateY(-1px);
    filter: var(--hov);
  }
}

.ai-tile__button:active {
  transform: scale(0.98);
  filter: var(--hov-a);
}

.ai-tile__arrow {
  display: inline-block;
  animation: ai-tile-nudge var(--dur-ia-nudge) ease-in-out infinite;
}

@keyframes ai-tile-nudge {
  0%,
  100% {
    transform: none;
  }

  50% {
    transform: translateX(4px);
  }
}

/* Mouvement réduit (réglage ou système) : flèche fixe, bouton sans déplacement. */
:root[data-motion='reduit'] .ai-tile__arrow {
  animation: none;
}

:root[data-motion='reduit'] .ai-tile__button:hover,
:root[data-motion='reduit'] .ai-tile__button:active {
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  :root:not([data-motion='normal']) .ai-tile__arrow {
    animation: none;
  }

  :root:not([data-motion='normal']) .ai-tile__button:hover,
  :root:not([data-motion='normal']) .ai-tile__button:active {
    transform: none;
  }
}

/* Mouvement réduit : la lueur tournante s'arrête aussi. */
:root[data-motion='reduit'] .ai-tile__button::before,
:root[data-motion='reduit'] .ai-tile__button::after {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  :root:not([data-motion='normal']) .ai-tile__button::before,
  :root:not([data-motion='normal']) .ai-tile__button::after {
    animation: none;
  }
}
</style>
