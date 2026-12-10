<script setup lang="ts">
// Contenu provisoire de la section Statut (lot 100, D53) : la tuile et l'onglet existent avant leur
// contenu réel, jamais vides. Une ligne de terminal tirée des fichiers de langue (aucun texte en dur),
// le point de statut est décoratif (`aria-hidden`). Couleurs de section (`--hl`) et polices par tokens.
import { useI18n } from '#imports';

const { t } = useI18n();
</script>

<template>
  <div class="status-placeholder">
    <span class="status-placeholder__dot" aria-hidden="true"></span>
    <span class="status-placeholder__line">{{ t('status.placeholder.text') }}</span>
  </div>
</template>

<style scoped>
.status-placeholder {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  max-width: var(--content-max);
  margin-inline: auto;
  padding: 0.75rem 1rem;
  border: var(--border-thin);
  border-radius: var(--radius-window);
  background: var(--hl-bg);
  font-family: var(--font-mono);
  font-size: var(--font-size-status-tile-line);
  line-height: 1.5;
}

.status-placeholder__dot {
  flex: none;
  width: var(--status-pulse-dot);
  height: var(--status-pulse-dot);
  border-radius: 50%;
  background: var(--hl);
}

.status-placeholder__line {
  color: var(--text);
}
</style>
