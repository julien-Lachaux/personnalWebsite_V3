import {
  aiOverviewPageFrExample,
  aiOverviewPageV8FrExample,
  AiOverviewSchema,
  aiOverviewTileFrExample,
} from '@siteperso/contracts';
import { describe, expect, it } from 'vitest';

import { type AiOverview } from '../../domain/ai-overview/ai-overview.js';
import { FindAiOverviewUseCase } from './find-ai-overview.use-case.js';

const { title, intro, closingQuestion, ...parts } = aiOverviewPageFrExample;

/** Section fictive : tuile et page distinctes du contenu FR, pour détecter toute inversion. */
const overview: AiOverview = {
  title: 'Titre',
  inProductLabel: 'Produit',
  inProductItems: ['Usage'],
  dailyLabel: 'Quotidien',
  dailyText: 'Texte',
  skills: [],
  tile: {
    tags: ['Ligne 1', 'Ligne 2'],
    hook: { lead: 'Début ', emphasis: 'relief', tail: ' fin' },
    text: 'Appui',
    button: 'Ouvrir',
  },
  page: {
    title: { lead: 'Page, ', emphasis: 'relief', tail: '' },
    intro: 'Chapeau',
    parts,
    closingQuestion: 'Question ?',
  },
  pageV8: aiOverviewPageV8FrExample,
};

async function execute(): Promise<ReturnType<typeof AiOverviewSchema.parse>> {
  const result = await new FindAiOverviewUseCase({
    findAiOverview: () => Promise.resolve(overview),
  }).execute('fr');
  return AiOverviewSchema.parse(result);
}

describe('FindAiOverviewUseCase : tuile et page du handoff v7 (BF-21)', () => {
  it('reporte la tuile et aplatit la page : titre, chapeau, sept parties, appel final', async () => {
    const result = await execute();

    expect(result.tile).toStrictEqual({
      tags: ['Ligne 1', 'Ligne 2'],
      hook: { lead: 'Début ', emphasis: 'relief', tail: ' fin' },
      text: 'Appui',
      button: 'Ouvrir',
    });
    expect(result.page).toStrictEqual({
      title: { lead: 'Page, ', emphasis: 'relief', tail: '' },
      intro: 'Chapeau',
      ...parts,
      closingQuestion: 'Question ?',
    });
    expect(Object.keys(result.page)).toEqual(Object.keys(aiOverviewPageFrExample));
  });

  it('renvoie des copies, jamais les objets du dépôt', async () => {
    const result = await new FindAiOverviewUseCase({
      findAiOverview: () => Promise.resolve(overview),
    }).execute('fr');

    expect(result?.tile.tags).not.toBe(overview.tile.tags);
    expect(result?.tile.hook).not.toBe(overview.tile.hook);
    expect(result?.page.title).not.toBe(overview.page.title);
    expect(result?.page.method).not.toBe(parts.method);
    expect(result?.page.method.steps).not.toBe(parts.method.steps);
    expect(result?.page.team.agents.families[0]?.roles).not.toBe(
      parts.team.agents.families[0]?.roles,
    );
  });

  it('sert le même contenu que le contrat pour la page FR complète', async () => {
    const result = await new FindAiOverviewUseCase({
      findAiOverview: () =>
        Promise.resolve({
          ...overview,
          tile: aiOverviewTileFrExample,
          page: { title, intro, parts, closingQuestion },
        }),
    }).execute('fr');

    expect(result?.tile).toStrictEqual(aiOverviewTileFrExample);
    expect(result?.page).toStrictEqual(aiOverviewPageFrExample);
  });
});
