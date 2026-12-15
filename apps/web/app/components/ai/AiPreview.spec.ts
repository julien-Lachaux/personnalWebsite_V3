import { aiOverviewTileFrExample } from '@siteperso/contracts';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { type AiTileView } from '../../composables/ai/ai-view.js';
import AiPreview from './AiPreview.vue';

// Aperçu IA de la colonne latérale (lot 136, D76) : schéma (D63), accroche de la tuile (`emphasis` en
// `--ia`) et bouton « Explorer », qui demande `explore` comme celui de la tuile.

describe('AiPreview', () => {
  it('schéma, accroche et bouton de la tuile', async () => {
    const tile: AiTileView = aiOverviewTileFrExample;
    const wrapper = await mountSuspended(AiPreview, { props: { tile } });

    expect(wrapper.find('svg.ai-diagram').exists()).toBe(true);
    expect(wrapper.get('.ai-preview__hook').text()).toBe(
      `${tile.hook.lead}${tile.hook.emphasis}${tile.hook.tail}`.trim(),
    );
    expect(wrapper.get('.ai-preview__emphasis').text()).toBe(tile.hook.emphasis);
    expect(wrapper.get('button').text()).toBe(`${tile.button} →`);
    expect(wrapper.get('.ai-preview__arrow').attributes('aria-hidden')).toBe('true');
  });

  it('le bouton demande `explore`', async () => {
    const wrapper = await mountSuspended(AiPreview, { props: { tile: aiOverviewTileFrExample } });

    await wrapper.get('button').trigger('click');

    expect(wrapper.emitted('explore')).toHaveLength(1);
  });
});
