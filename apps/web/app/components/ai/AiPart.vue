<script setup lang="ts">
// Partie numérotée de la page IA (SPEC v7 § 6.2, 3) : région nommée par son titre `h3` (22 px), précédée
// de l'étiquette JetBrains Mono « 01 · ma méthode » (numéro tiré de la position, séparateur du front).
// `id` est la cible du lien du sommaire ; le titre prend `<id>-title`.
defineProps<{
  /** Identifiant de la région (cible du sommaire). */
  id: string;
  /** Numéro affiché (« 01 »). */
  number: string;
  /** Étiquette sans numéro. */
  label: string;
  title: string;
}>();
</script>

<template>
  <section :id="id" class="ai-part" :aria-labelledby="`${id}-title`">
    <p class="ai-part__label">{{ number }} · {{ label }}</p>
    <h3 :id="`${id}-title`" class="ai-part__title">{{ title }}</h3>
    <slot />
  </section>
</template>

<style scoped>
.ai-part {
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  scroll-margin-top: 1rem;
}

.ai-part__label {
  margin: 0;
  color: var(--ia);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-bold);
}

.ai-part__title {
  margin: -0.375rem 0 0;
  /* 24 px sous 1024 px (planches mobile et tablette, L106-09), 26 px au bureau (maquette v8, L143). */
  font-size: var(--font-size-ai-page-part-mobile);
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.01em;
  line-height: 1.25;
}

@media (min-width: 1024px) {
  .ai-part__title {
    font-size: var(--font-size-ai-page-part-desktop);
  }
}
</style>
