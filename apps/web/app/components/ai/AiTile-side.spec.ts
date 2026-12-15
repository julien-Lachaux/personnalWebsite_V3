import { aiOverviewTileFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type AiTileView } from '../../composables/ai/ai-view.js';
import AiTile from './AiTile.vue';

// Aperçu de la colonne latérale (D68, maquette « Pastilles animées », planche Desktop 1280) : la tuile IA y
// garde son étiquette, son schéma (D63) et son bouton, sans accroche ni phrase d'appui.

const tile: AiTileView = aiOverviewTileFrExample;

describe('AiTile : aperçu de la colonne latérale (D68)', () => {
  it('ni accroche ni phrase d’appui ; étiquette, schéma et bouton gardés', async () => {
    const wrapper = await mountSuspended(AiTile, { props: { tile, side: true } });

    expect(wrapper.find('h3').exists()).toBe(false);
    expect(wrapper.find('.ai-tile__text').exists()).toBe(false);
    expect(wrapper.text()).not.toContain(tile.text);
    expect(wrapper.get('.ai-tile__tags').text()).toBe(tile.tags.join(''));
    expect(wrapper.find('svg.ai-tile__diagram').exists()).toBe(true);
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('explore')).toHaveLength(1);
  });

  it('hors colonne latérale : accroche et phrase d’appui affichées', async () => {
    const wrapper = await mountSuspended(AiTile, { props: { tile, side: false } });

    expect(wrapper.find('h3').exists()).toBe(true);
    expect(wrapper.get('.ai-tile__text').text()).toBe(tile.text);
  });
});
