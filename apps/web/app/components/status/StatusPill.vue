<script setup lang="ts">
// Pastille « disponible · … » de la section Statut (COMPOSANTS « StatusPill », SPEC v7 § 5.1 et § 5.3) :
// JetBrains Mono gras, texte et contour `--hl`, fond `--hl-bg`, coins ronds, point qui pulse ; néon de
// « senior » en rose (lot 108, docs/05 D64) : halo en sombre, pastille pleine en clair.
//
// - Le point est décoratif (`aria-hidden`) : l'information est dans le texte, jamais dans la couleur.
// - Pulsation : halo `--hl-glow` de 0 à 8 px puis effacé, 2,2 s en boucle ; coupée par
//   `prefers-reduced-motion` (sauf choix explicite « normal ») et par le réglage « Réduire les
//   animations » (`data-motion="reduit"`), comme la flèche de défilement.
// - Taille : 14 px dans la tuile et le bloc agrandi, 15 px dans l'onglet (sous 1024 px, § 5.2).
// - Texte agrandi : la pastille passe à la ligne au lieu d'être rognée (WCAG 1.4.4, 1.4.10).
import { useI18n } from '#imports';

defineProps<{
  /** Disponibilité, après « disponible · » (`StatusView.availability`), non vide. */
  availability: string;
}>();

const { t } = useI18n();
</script>

<template>
  <p class="status-pill">
    <span class="status-pill__dot" aria-hidden="true"></span>
    <span class="status-pill__text">{{ t('status.pill', { availability }) }}</span>
  </p>
</template>

<style scoped>
/* Angle de l'arc de la lueur tournante, animable une fois enregistré (L108-02). Sans `@property`,
   l'angle ne s'anime pas : arc fixe, sans erreur. */
@property --glow-a {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 0.625rem;
  max-width: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 0.375rem 0.75rem 0.375rem 0.625rem;
  border: var(--border-width) solid var(--hl);
  border-radius: var(--radius-pill);
  background: var(--hl-bg);
  color: var(--hl);
  font-family: var(--font-mono);
  font-size: var(--font-size-status-pill);
  font-weight: var(--font-weight-bold);
  line-height: 1.35;
}

/* Néon de « senior » en rose (L108-01, docs/05 D64) : les couleurs de section ci-dessus sont celles du
   thème sombre ; les tokens du thème (control-tokens.css) les remplacent : fond teinté et halo en
   sombre, pastille pleine à texte blanc et ombre franche en clair. Pas de lueur sur le texte. */
.status-pill {
  position: relative;
  isolation: isolate;
  background: var(--hl-pill-bg);
  box-shadow: var(--hl-pill-sh);
  color: var(--hl-pill-fg);
}

/* Préloader « sauts élastiques » (carte 184) : la pastille « disponible » de la page est invisible
   pendant la surcouche (html.preloading), puis s'allume en néon (opacité + filter seulement, aucun
   décalage de mise en page) quand le préloader pose preloader-neon-available sur <html>. « senior »
   s'allume 0,28 s après via preloader-neon-senior. Rien sous mouvement réduit (le script de tête ne
   pose pas preloading). */
html.preloading .status-pill {
  opacity: 0;
}
html.preloader-neon-available .status-pill {
  opacity: 1;
  filter: brightness(1);
}

/* Lueur tournante (L108-02, docs/05 D64) : celle de « senior » en rose, un tour en 4,6 s décalé de
   −1,5 s. `::before` : arc sur le contour ; `::after` : halo hors de la pastille (jamais sous le
   texte), opacité 0,35 de celle de « senior », débord de 2 px, flou de 5 px. */
.status-pill::before,
.status-pill::after {
  content: '';
  position: absolute;
  inset: calc(-1 * var(--border-width));
  padding: var(--border-width);
  border-radius: inherit;
  background: conic-gradient(
    from var(--glow-a),
    transparent 0turn 0.7turn,
    var(--hl) 0.84turn,
    var(--glow-spot-hl) 0.9turn,
    var(--hl) 0.96turn,
    transparent 1turn
  );
  mask:
    linear-gradient(#000 0 0) content-box exclude,
    linear-gradient(#000 0 0);
  pointer-events: none;
  animation: status-pill-glow var(--dur-glow-status) linear infinite var(--delay-glow-status);
}

.status-pill::after {
  z-index: -1;
  inset: calc(-1 * (var(--border-width) + 2px));
  padding: calc(var(--border-width) + 2px);
  filter: blur(5px);
  opacity: calc(var(--glow-halo) * 0.35);
}

@keyframes status-pill-glow {
  to {
    --glow-a: 1turn;
  }
}

.status-pill__dot {
  flex: none;
  width: var(--status-pulse-dot);
  height: var(--status-pulse-dot);
  border-radius: 50%;
  background: var(--hl-pill-dot);

  /* Durée du handoff (`motion.statusPulse`, 2,2 s) tant qu'aucun token `--dur-status-pulse` n'existe. */
  animation: status-pill-pulse var(--dur-status-pulse, 2.2s) ease-out infinite;
}

.status-pill__text {
  min-width: 0;
  overflow-wrap: anywhere;
}

@keyframes status-pill-pulse {
  0% {
    box-shadow: 0 0 0 0 var(--hl-glow);
  }

  70% {
    box-shadow: 0 0 0 8px transparent;
  }

  100% {
    box-shadow: 0 0 0 0 transparent;
  }
}

/* Mouvement réduit : le point reste fixe (réglage explicite, ou système sauf choix contraire). */
:root[data-motion='reduit'] .status-pill__dot {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  :root:not([data-motion='normal']) .status-pill__dot {
    animation: none;
  }
}

/* Mouvement réduit : la lueur tournante s'arrête aussi. */
:root[data-motion='reduit'] .status-pill::before,
:root[data-motion='reduit'] .status-pill::after {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  :root:not([data-motion='normal']) .status-pill::before,
  :root:not([data-motion='normal']) .status-pill::after {
    animation: none;
  }
}

/* Onglet Statut (mobile, tablette) : pastille à 15 px, point de 10 px (planche C-mobile-390-statut). */
@media (max-width: 1023px) {
  .status-pill {
    padding: 0.5rem 0.875rem 0.5rem 0.75rem;
    font-size: var(--font-size-body);
  }

  .status-pill__dot {
    width: calc(var(--status-pulse-dot) + 1px);
    height: calc(var(--status-pulse-dot) + 1px);
  }
}
</style>
