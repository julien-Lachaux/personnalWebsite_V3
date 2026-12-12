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
  background: var(--hl-pill-bg);
  box-shadow: var(--hl-pill-sh);
  color: var(--hl-pill-fg);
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
