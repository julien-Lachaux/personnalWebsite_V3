import {
  aiOverviewPageFrExample,
  AiOverviewSchema,
  aiOverviewTileFrExample,
} from '@siteperso/contracts';
import { describe, expect, it } from 'vitest';

import { type AiOverview } from '../../domain/ai-overview/ai-overview.js';
import { FindAiOverviewUseCase } from './find-ai-overview.use-case.js';

/** Section fictive : tuile et titre de page distincts du contenu FR, pour détecter toute inversion. */
const overview: AiOverview = {
  tile: {
    tags: ['Ligne 1', 'Ligne 2'],
    hook: { lead: 'Début ', emphasis: 'relief', tail: ' fin' },
    text: 'Appui',
    button: 'Ouvrir',
  },
  page: {
    ...aiOverviewPageFrExample,
    title: { lead: 'Page, ', emphasis: 'relief', tail: '' },
    intro: 'Chapeau',
    closingQuestion: 'Question ?',
  },
};

const execute = () =>
  new FindAiOverviewUseCase({ findAiOverview: () => Promise.resolve(overview) }).execute('fr');

describe('FindAiOverviewUseCase : tuile et page unique (BF-33)', () => {
  it('reporte la tuile et la page sans transformation : titre, chapeau, six parties, appel final', async () => {
    const result = AiOverviewSchema.parse(await execute());

    expect(result.tile).toStrictEqual({
      tags: ['Ligne 1', 'Ligne 2'],
      hook: { lead: 'Début ', emphasis: 'relief', tail: ' fin' },
      text: 'Appui',
      button: 'Ouvrir',
    });
    expect(result.page).toStrictEqual({
      ...aiOverviewPageFrExample,
      title: { lead: 'Page, ', emphasis: 'relief', tail: '' },
      intro: 'Chapeau',
      closingQuestion: 'Question ?',
    });
  });

  it('ne sert que les clés tile et page', async () => {
    expect(Object.keys((await execute()) ?? {})).toEqual(['tile', 'page']);
  });

  it('renvoie des copies, jamais les objets du dépôt', async () => {
    const result = await execute();

    expect(result?.tile.tags).not.toBe(overview.tile.tags);
    expect(result?.tile.hook).not.toBe(overview.tile.hook);
    expect(result?.page.title).not.toBe(overview.page.title);
    expect(result?.page.method).not.toBe(overview.page.method);
    expect(result?.page.method.steps).not.toBe(overview.page.method.steps);
    expect(result?.page.team.agents.tags).not.toBe(overview.page.team.agents.tags);
  });

  it('sert le même contenu que le contrat pour la page FR complète', async () => {
    const result = await new FindAiOverviewUseCase({
      findAiOverview: () =>
        Promise.resolve({ tile: aiOverviewTileFrExample, page: aiOverviewPageFrExample }),
    }).execute('fr');

    expect(result?.tile).toStrictEqual(aiOverviewTileFrExample);
    expect(result?.page).toStrictEqual(aiOverviewPageFrExample);
  });
});
