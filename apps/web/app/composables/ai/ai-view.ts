// Vues de la section IA (L104-01) : forme reçue par la tuile (`AiTile`) et la page (`AiOverviewPage`), calquée
// sur `AiOverviewTile` et `AiOverviewPageV8` du contrat (BF-19, BF-30), en lecture seule. Les composants ne
// reçoivent que des vues, jamais le contrat (docs/04, D37) : les types sont déclarés dans
// `data/cv-view.ts`, que `mapCv` alimente (L105-01), et repris ici pour les composants de la section ;
// `ai-view.spec.ts` vérifie que le contrat leur reste assignable. Aucune valeur ici, des types seulement.
export type { AiEntryView, AiHighlightedTextView, AiTileView } from '../../data/cv-view.js';

// Page IA v8 (SPEC v8 § V8-8, L135) : vues de `AiOverviewPage` et de ses parties.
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
