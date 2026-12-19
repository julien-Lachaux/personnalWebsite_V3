import {
  aiOverviewPageFrExample,
  aiOverviewTileFrExample,
  type AiOverviewPage,
  type AiOverviewTile,
} from '@siteperso/contracts';
import { describe, expect, expectTypeOf, it } from 'vitest';

import { type AiPageView, type AiTileView } from './ai-view.js';

// Les vues de la section reprennent la forme du contrat (BF-19) : la tuile et la page reçoivent le
// contenu servi tel quel, sans mapping.
describe('vues de la section IA', () => {
  it('le contrat de la tuile et de la page est assignable aux vues', () => {
    expectTypeOf<AiOverviewTile>().toExtend<AiTileView>();
    expectTypeOf<AiOverviewPage>().toExtend<AiPageView>();
  });

  it('le contenu FR du contrat se donne tel quel aux vues', () => {
    const tile: AiTileView = aiOverviewTileFrExample;
    const page: AiPageView = aiOverviewPageFrExample;

    expect(tile.button).toBe('Explorer ma méthode IA');
    expect(page.level.currentLevel).toBeLessThanOrEqual(page.level.levels.length);
  });
});
