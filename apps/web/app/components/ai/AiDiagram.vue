<script setup lang="ts">
// Petit schéma de la section IA (SPEC v7 § 6.1 et § 6.3) : un nœud qui distribue vers quatre agents,
// flux en pointillés vers un dernier nœud qui pulse. Décoratif (`aria-hidden`), dessiné par la CSS
// (couleurs de section, aucun attribut `style` : CSP stricte). Animations du handoff (flux 4/8 en
// `--dur-ia-flow`, 1,4 s ; pulsation `--dur-ia-pulse`, 2,2 s ; décalages des flux en fractions du cycle
// de flux, soit -0,4 s, -0,8 s, -1,2 s et -0,6 s à 1,4 s), coupées par le réglage « réduire les animations » et `prefers-reduced-motion`.
// La taille vient de la classe posée par le parent (104 × 56 par défaut).
</script>

<template>
  <svg class="ai-diagram" aria-hidden="true" focusable="false" viewBox="0 0 104 56">
    <g class="ai-diagram__links">
      <path class="ai-diagram__flow" d="M22 28 C 40 28, 44 8, 62 8" />
      <path class="ai-diagram__flow ai-diagram__flow--2" d="M22 28 C 40 28, 44 22, 62 22" />
      <path class="ai-diagram__flow ai-diagram__flow--3" d="M22 28 C 40 28, 44 34, 62 34" />
      <path class="ai-diagram__flow ai-diagram__flow--4" d="M22 28 C 40 28, 44 48, 62 48" />
      <path class="ai-diagram__flow ai-diagram__flow--out" d="M70 8 C 84 8, 82 28, 94 28" />
      <path
        class="ai-diagram__flow ai-diagram__flow--out ai-diagram__flow--5"
        d="M70 48 C 84 48, 82 28, 94 28"
      />
    </g>
    <circle class="ai-diagram__hub" cx="14" cy="28" r="8" />
    <circle class="ai-diagram__agent" cx="66" cy="8" r="4" />
    <circle class="ai-diagram__agent" cx="66" cy="22" r="4" />
    <circle class="ai-diagram__agent" cx="66" cy="34" r="4" />
    <circle class="ai-diagram__agent" cx="66" cy="48" r="4" />
    <circle class="ai-diagram__end" cx="96" cy="28" r="5" />
  </svg>
</template>

<style scoped>
.ai-diagram {
  display: block;
  flex-shrink: 0;
  width: 6.5rem;
  height: 3.5rem;
}

.ai-diagram__links {
  fill: none;
  stroke: var(--ia);
  stroke-width: 1.5;
  stroke-linecap: round;
}

.ai-diagram__flow {
  stroke-dasharray: 4 8;
  animation: ai-diagram-flow var(--dur-ia-flow) linear infinite;
}

.ai-diagram__flow--2 {
  animation-delay: calc(var(--dur-ia-flow) * -2 / 7);
}

.ai-diagram__flow--3 {
  animation-delay: calc(var(--dur-ia-flow) * -4 / 7);
}

.ai-diagram__flow--4 {
  animation-delay: calc(var(--dur-ia-flow) * -6 / 7);
}

.ai-diagram__flow--out {
  opacity: 0.5;
}

.ai-diagram__flow--5 {
  animation-delay: calc(var(--dur-ia-flow) * -3 / 7);
}

.ai-diagram__hub {
  fill: var(--ia-bg);
  stroke: var(--ia);
  stroke-width: 2;
}

.ai-diagram__agent,
.ai-diagram__end {
  fill: var(--ia);
}

.ai-diagram__end {
  transform-box: fill-box;
  transform-origin: center;
  animation: ai-diagram-pulse var(--dur-ia-pulse) ease-out infinite;
}

/* Néon (L109-02) : en thème sombre seulement, double halo court aux couleurs de la section (`--ia` à
   90 % puis 45 %) ; thème choisi, ou suivi du système sans attribut (repli sans JS). Rien en clair.
   Le halo est fixe : « réduire les animations » n'a rien à couper ici. */
:root[data-theme='sombre'] .ai-diagram {
  filter: drop-shadow(0 0 1.5px color-mix(in srgb, var(--ia) 90%, transparent))
    drop-shadow(0 0 4px color-mix(in srgb, var(--ia) 45%, transparent));
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .ai-diagram {
    filter: drop-shadow(0 0 1.5px color-mix(in srgb, var(--ia) 90%, transparent))
      drop-shadow(0 0 4px color-mix(in srgb, var(--ia) 45%, transparent));
  }
}

@keyframes ai-diagram-flow {
  to {
    stroke-dashoffset: -24;
  }
}

@keyframes ai-diagram-pulse {
  0%,
  100% {
    opacity: 1;
    transform: none;
  }

  50% {
    opacity: 0.55;
    transform: scale(1.3);
  }
}

/* Mouvement réduit (réglage ou système) : schéma fixe. */
:root[data-motion='reduit'] .ai-diagram__flow,
:root[data-motion='reduit'] .ai-diagram__end {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  :root:not([data-motion='normal']) .ai-diagram__flow,
  :root:not([data-motion='normal']) .ai-diagram__end {
    animation: none;
  }
}
</style>
