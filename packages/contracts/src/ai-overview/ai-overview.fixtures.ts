// Contenu FR de la tuile IA (BF-19), recopié mot pour mot du brief back-007 (section « Contenu FR »),
// espaces insécables compris. Partagé par le paquet pour le front et les tests de l'API ; validé par
// AiOverviewTileSchema (ai-overview.fixtures.spec.ts).
import { type AiOverviewTile } from './ai-overview.tile.js';

export const aiOverviewTileFrExample: AiOverviewTile = {
  tags: ['méthode · outils', 'orchestration multi-agents'],
  hook: {
    lead: 'J’intègre l’IA dans les produits, ',
    emphasis: 'et je code avec une équipe d’agents.',
    tail: '',
  },
  text: 'Ma méthode, mes garde-fous et un exemple concret\u00a0: ce site, construit avec une équipe d’agents.',
  button: 'Explorer ma méthode IA',
};
