<script setup lang="ts">
// Partie 07 de la page IA, « dans le produit » (SPEC v7 § 6.2), en dernier : réalisations en cartes
// (contexte, titre, description), trois colonnes quand la page est large ; puis la note. Pas de phrase
// de résultat : aucun champ ne la porte (décision de Julien du 10 déc. 2026).
import { type AiProductView } from '../../composables/ai/ai-view.js';

defineProps<{ product: AiProductView }>();
</script>

<template>
  <ul class="ai-product">
    <li v-for="(item, index) in product.items" :key="index" class="ai-product__item">
      <span class="ai-product__meta">{{ item.meta }}</span>
      <strong class="ai-product__title">{{ item.title }}</strong>
      <span class="ai-product__text">{{ item.text }}</span>
    </li>
  </ul>
  <p class="ai-product__note">{{ product.note }}</p>
</template>

<style scoped>
.ai-product {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ai-product__item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1rem;
  border: var(--border-strong);
  border-radius: var(--radius-button);
  background-color: var(--card);
}

.ai-product__meta {
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: var(--font-size-small);
}

.ai-product__title {
  font-size: var(--font-size-lead-mobile);
  line-height: 1.3;
}

.ai-product__text,
.ai-product__note {
  color: var(--muted);
  font-size: var(--font-size-body-mobile);
  line-height: 1.5;
}

.ai-product__note {
  margin: 0;
}

@media (min-width: 1024px) {
  .ai-product__item {
    background-color: var(--bg);
  }

  .ai-product__meta {
    font-size: var(--font-size-meta);
  }

  .ai-product__title {
    font-size: var(--font-size-lead);
  }

  .ai-product__text,
  .ai-product__note {
    font-size: var(--font-size-body);
  }
}

@container ai-page (min-width: 42rem) {
  .ai-product {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
