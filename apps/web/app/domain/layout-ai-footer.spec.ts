import { describe, expect, it } from 'vitest';
import {
  AI_BUTTON_HEIGHT,
  AI_EXTRA_HEIGHT,
  AI_FOOTER_SPACE,
  TILE_CHROME,
  computeLayout,
} from './layout.js';
import type { AiButtonHeight, ContentHeight, MosaicLayout, Zone } from './layout-types.js';

// L113-01 : à 3 colonnes, la bande du pied de la tuile IA suit la hauteur réelle du bouton « Explorer »
// (deux lignes avec l'espacement augmenté ou un grand texte), mesurée à la largeur de contenu de la
// colonne de droite ; 46 px (une ligne) tant qu'aucun bouton n'est mesuré. La tuile non plafonnée tient
// tout son contenu : hauteur arrondie au pixel supérieur.

const DESKTOP: Zone = { width: 1280, height: 788 };
const AI_CONTENT: ContentHeight = (tile) => (tile === 'ai' ? 200 : undefined);

function layoutOf(
  zone: Zone,
  aiButtonHeight?: AiButtonHeight,
  contentHeight: ContentHeight = AI_CONTENT,
): MosaicLayout {
  const layout = computeLayout({
    zone,
    expanded: null,
    contentHeight,
    ...(aiButtonHeight === undefined ? {} : { aiButtonHeight }),
  });
  if (layout.mode !== 'mosaic') throw new Error(`mosaïque attendue : ${layout.mode}`);
  return layout;
}

describe('hauteur du pied de la tuile IA à 3 colonnes (L113-01)', () => {
  it('décompose la bande par défaut : 46 px de bouton et 26 px autour (10 au-dessus, 16 dessous)', () => {
    expect(AI_BUTTON_HEIGHT).toBe(46);
    expect(AI_FOOTER_SPACE).toBe(26);
    expect(AI_BUTTON_HEIGHT + AI_FOOTER_SPACE).toBe(AI_EXTRA_HEIGHT);
  });

  it('ajoute la hauteur mesurée du bouton (deux lignes) et 26 px au contenu', () => {
    // 200 + 48 + 80 + 26 = 354 ; Recos dessous sur le reste.
    const layout = layoutOf(DESKTOP, () => 80);
    expect(layout.tiles.ai.rect).toEqual({ x: 888, y: 12, width: 380, height: 354 });
    expect(layout.tiles.recommendations.rect).toEqual({
      x: 888,
      y: 378,
      width: 380,
      height: 398,
    });
  });

  it('arrondit au pixel supérieur une hauteur de bouton fractionnaire', () => {
    expect(layoutOf(DESKTOP, () => 73.2).tiles.ai.rect.height).toBe(348);
    expect(layoutOf(DESKTOP, () => 73.6).tiles.ai.rect.height).toBe(348);
    expect(layoutOf(DESKTOP, () => 74).tiles.ai.rect.height).toBe(348);
  });

  it('mesure le bouton à la largeur de contenu de la colonne de droite (380 px moins les bordures)', () => {
    const widths: number[] = [];
    layoutOf(DESKTOP, (width) => {
      widths.push(width);
      return 46;
    });
    expect(widths).toEqual([380 - TILE_CHROME.width]);
  });

  it('bouton non mesuré : 46 px, la bande de 72 px', () => {
    expect(layoutOf(DESKTOP, () => undefined).tiles.ai.rect.height).toBe(320);
    expect(layoutOf(DESKTOP).tiles.ai.rect.height).toBe(320);
  });

  it('reste plafonnée pour laisser 240 px à Recos, quel que soit le bouton', () => {
    // Plafond : 764 − 12 − 240 = 512.
    const tall: ContentHeight = (tile) => (tile === 'ai' ? 380 : undefined);
    expect(layoutOf(DESKTOP, () => 84, tall).tiles.ai.rect.height).toBe(512);
    expect(layoutOf(DESKTOP, () => 46, tall).tiles.ai.rect.height).toBe(500);
  });

  it('contenu non mesuré : le plafond, sans demander le bouton', () => {
    const asked: number[] = [];
    const layout = layoutOf(
      DESKTOP,
      (width) => {
        asked.push(width);
        return 80;
      },
      () => undefined,
    );
    expect(layout.tiles.ai.rect.height).toBe(512);
    expect(asked).toEqual([]);
  });

  it('2 colonnes : hauteur fixée, le bouton n’est jamais demandé', () => {
    const asked: number[] = [];
    const layout = layoutOf({ width: 1100, height: 700 }, (width) => {
      asked.push(width);
      return 80;
    });
    expect(layout.tiles.ai.rect.height).toBe(
      layoutOf({ width: 1100, height: 700 }).tiles.ai.rect.height,
    );
    expect(asked).toEqual([]);
  });
});
