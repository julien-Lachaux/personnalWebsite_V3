<script setup lang="ts">
// Pastille « senior » (ticket F1-03) : néon (bordure, lueur) en thème sombre, pleine en thème clair.
// Le thème est porté par les variables `--sen-fg`, `--sen-bg`, `--sen-sh` de tokens.css : aucun
// calcul ici. Texte décoratif du titre : le libellé (« senior ») vient du slot, déjà traduit.
// Lueur tournante (lot 108, docs/05 D64) : arc de lumière autour du contour et halo qui le suit, en
// pseudo-éléments (aucun nœud ajouté au DOM, rien pour les lecteurs d'écran), arrêtés sous mouvement
// réduit.
</script>

<template>
  <span class="senior-badge"><slot /></span>
</template>

<style scoped>
/* Angle de l'arc de la lueur tournante, animable une fois enregistré (L108-02). Sans `@property`,
   l'angle ne s'anime pas : arc fixe, sans erreur. */
@property --glow-a {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

.senior-badge {
  position: relative;
  isolation: isolate;
  display: inline-block;
  padding: 0.4375rem 0.625rem;
  border: var(--border-width) solid var(--neon);
  border-radius: var(--radius-chip);
  background-color: var(--sen-bg);
  box-shadow: var(--sen-sh);
  color: var(--sen-fg);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
  letter-spacing: 0;
  line-height: 1;
  text-shadow: 0 0 8px var(--neon-txt);
  white-space: nowrap;
}

/* Préloader « sauts élastiques » (carte 184) : la pastille « senior » de la page est invisible
   pendant la surcouche (html.preloading), puis s'allume en néon (opacité + filter seulement, aucun
   décalage de mise en page) quand le préloader pose preloader-neon-senior sur <html> (0,28 s après
   « disponible »). Rien sous mouvement réduit (le script de tête ne pose pas preloading). */
html.preloading .senior-badge {
  opacity: 0;
}
html.preloader-neon-senior .senior-badge {
  opacity: 1;
  filter: brightness(1);
}

/* Lueur tournante (L108-02, docs/05 D64) : un tour en 4 s. `::before` : arc de lumière qui fait le tour
   du contour (dégradé conique tourné par `--glow-a`, masqué sur la bordure) ; `::after` : halo flou
   qui le suit, hors de la pastille (jamais sous le texte), flou de 7 px, débord de 4 px, opacité 0,5
   en sombre et 0,3 en clair (`--glow-halo`). Le masque est opaque : sa couleur ne s'affiche pas. */
.senior-badge::before,
.senior-badge::after {
  content: '';
  position: absolute;
  inset: calc(-1 * var(--border-width));
  padding: var(--border-width);
  border-radius: inherit;
  background: conic-gradient(
    from var(--glow-a),
    transparent 0turn 0.7turn,
    var(--neon) 0.84turn,
    var(--glow-spot-neon) 0.9turn,
    var(--neon) 0.96turn,
    transparent 1turn
  );
  mask:
    linear-gradient(#000 0 0) content-box exclude,
    linear-gradient(#000 0 0);
  pointer-events: none;
  animation: senior-badge-glow var(--dur-glow-senior) linear infinite;
}

.senior-badge::after {
  z-index: -1;
  inset: calc(-1 * (var(--border-width) + 4px));
  padding: calc(var(--border-width) + 4px);
  filter: blur(7px);
  opacity: var(--glow-halo);
}

@keyframes senior-badge-glow {
  to {
    --glow-a: 1turn;
  }
}

/* Mouvement réduit (réglage, ou système sauf choix contraire) : la lueur s'arrête. */
:root[data-motion='reduit'] .senior-badge::before,
:root[data-motion='reduit'] .senior-badge::after {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  :root:not([data-motion='normal']) .senior-badge::before,
  :root:not([data-motion='normal']) .senior-badge::after {
    animation: none;
  }
}
</style>
