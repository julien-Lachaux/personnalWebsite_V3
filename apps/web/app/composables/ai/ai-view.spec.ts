import {
  aiOverviewPageV8FrExample,
  aiOverviewTileFrExample,
  type AiOverviewPageV8,
  type AiOverviewTile,
} from '@siteperso/contracts';
import { describe, expect, expectTypeOf, it } from 'vitest';

import { type AiPageV8View, type AiTileView } from './ai-view.js';

// Les vues de la section reprennent la forme du contrat (BF-19) : la tuile et la page reçoivent le
// contenu servi tel quel, sans mapping.
describe('vues de la section IA', () => {
  it('le contrat de la tuile et de la page est assignable aux vues', () => {
    expectTypeOf<AiOverviewTile>().toExtend<AiTileView>();
    expectTypeOf<AiOverviewPageV8>().toExtend<AiPageV8View>();
  });

  it('le contenu FR du contrat se donne tel quel aux vues', () => {
    const tile: AiTileView = aiOverviewTileFrExample;
    const page: AiPageV8View = aiOverviewPageV8FrExample;

    expect(tile.button).toBe('Explorer ma méthode IA');
    expect(page.level.currentLevel).toBeLessThanOrEqual(page.level.levels.length);
  });
});
