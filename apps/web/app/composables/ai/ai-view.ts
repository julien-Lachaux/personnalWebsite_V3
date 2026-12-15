// Vues de la section IA (L104-01) : forme reçue par la tuile (`AiTile`) et la page (`AiPage`), calquée
// sur `AiOverviewTile` et `AiOverviewPage` du contrat (BF-19), en lecture seule. Les composants ne
// reçoivent que des vues, jamais le contrat (docs/04, D37) : les types sont déclarés dans
// `data/cv-view.ts`, que `mapCv` alimente (L105-01), et repris ici pour les composants de la section ;
// `ai-view.spec.ts` vérifie que le contrat leur reste assignable. Aucune valeur ici, des types seulement.
export type {
  AiEntryView,
  AiExampleView,
  AiGuardrailsView,
  AiHighlightedTextView,
  AiLevelView,
  AiMethodView,
  AiPageView,
  AiPartHeaderView,
  AiProductView,
  AiTeamView,
  AiTileView,
  AiToolsView,
} from '../../data/cv-view.js';

// Page IA v8 (SPEC v8 § V8-8, L135-01) : vues de `AiOverviewPage` et de ses parties, à côté de la v7
// jusqu'à la bascule de `mapAi` sur `pageV8`.
export type {
  AiExamplesPartView,
  AiLevelPartView,
  AiLoopsPartView,
  AiMethodPartView,
  AiPageV8View,
  AiPartTitleView,
  AiPrincipleView,
  AiProductPartView,
  AiTeamPartView,
} from '../../data/cv-view.js';
