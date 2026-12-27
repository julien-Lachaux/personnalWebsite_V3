<script setup lang="ts">
// Aperçu IA de la colonne latérale (D76, SPEC v8 § V8-5) : schéma animé (104 × 56, D63) à gauche de
// l'accroche de la tuile (18 px, `emphasis` en `--ia`), puis le bouton « Explorer ma méthode IA → ».
// Textes de la vue (`AiTileView`) : l'accroche v8 viendra des données (lot de la section IA), rien
// n'est écrit ici. Le bouton demande `explore` et la coquille ouvre la section IA (D93). Néon du bouton
// (L108-01, docs/05 D64), mêmes tokens, même lueur tournante, coupée sous « réduire les animations ».
import { type AiTileView } from '../../composables/ai/ai-view.js';
import AiDiagram from './AiDiagram.vue';

defineProps<{
  tile: AiTileView;
}>();

const emit = defineEmits<{ explore: [] }>();
</script>

<template>
  <div class="ai-preview">
    <div class="ai-preview__top">
      <AiDiagram class="ai-preview__diagram" />
      <p class="ai-preview__hook">
        {{ tile.hook.lead }}<span class="ai-preview__emphasis">{{ tile.hook.emphasis }}</span
        >{{ tile.hook.tail }}
      </p>
    </div>
    <button type="button" class="ai-preview__button" @click="emit('explore')">
      {{ tile.button }}
      <span class="ai-preview__arrow" aria-hidden="true">→</span>
    </button>
  </div>
</template>

<style scoped>
/* Angle de l'arc de la lueur tournante, animable une fois enregistré. */
@property --glow-a {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

.ai-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.875rem;
  max-width: 100%;
}

/* D76, D93 : sur les écrans peu hauts, l'espacement est réduit sans masquer le contenu. */
@media (max-height: 850px) {
  :root:not([data-text-size='115']):not([data-text-size='130']):not([data-spacing='augmente'])
    .ai-preview {
    gap: 0.5rem;
  }
}

.ai-preview__top {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  text-align: start;
}

.ai-preview__hook {
  max-width: 300px;
  margin: 0;
  overflow-wrap: anywhere;
  font-size: var(--font-size-lead-mobile);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  line-height: 1.25;
}

.ai-preview__emphasis {
  color: var(--ia);
}

/* Bouton néon de l'aperçu IA, à la taille de son texte : 44 px de haut au moins, 15 px. */
.ai-preview__button {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.625rem;
  min-height: var(--touch-target);
  padding: 0.25rem 1.25rem;
  border: var(--border-width) solid var(--ia);
  border-radius: var(--radius-button);
  background-color: var(--ia-neon-bg);
  box-shadow: var(--ia-neon-sh);
  color: var(--ia-neon-fg);
  font-family: var(--font-sans);
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-bold);
  line-height: 1.2;
  cursor: pointer;
  transition:
    transform var(--dur-press) var(--ease-press),
    filter var(--dur-press);
}

.ai-preview__button::before,
.ai-preview__button::after {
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
  animation: ai-preview-glow var(--dur-glow-ia) linear infinite var(--delay-glow-ia);
}

.ai-preview__button::after {
  z-index: -1;
  filter: blur(2px);
  opacity: calc(var(--glow-halo) * 0.25);
}

@keyframes ai-preview-glow {
  to {
    --glow-a: 1turn;
  }
}

@media (hover: hover) {
  .ai-preview__button:hover {
    transform: translateY(-1px);
    filter: var(--hov);
  }
}

.ai-preview__button:active {
  transform: scale(0.98);
  filter: var(--hov-a);
}

.ai-preview__arrow {
  display: inline-block;
  animation: ai-preview-nudge var(--dur-ia-nudge) ease-in-out infinite;
}

@keyframes ai-preview-nudge {
  0%,
  100% {
    transform: none;
  }

  50% {
    transform: translateX(4px);
  }
}

/* Mouvement réduit (réglage, ou système sauf choix contraire) : flèche et lueur fixes, bouton immobile. */
:root[data-motion='reduit'] .ai-preview__arrow,
:root[data-motion='reduit'] .ai-preview__button::before,
:root[data-motion='reduit'] .ai-preview__button::after {
  animation: none;
}

:root[data-motion='reduit'] .ai-preview__button:hover,
:root[data-motion='reduit'] .ai-preview__button:active {
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  :root:not([data-motion='normal']) .ai-preview__arrow,
  :root:not([data-motion='normal']) .ai-preview__button::before,
  :root:not([data-motion='normal']) .ai-preview__button::after {
    animation: none;
  }

  :root:not([data-motion='normal']) .ai-preview__button:hover,
  :root:not([data-motion='normal']) .ai-preview__button:active {
    transform: none;
  }
}
</style>
