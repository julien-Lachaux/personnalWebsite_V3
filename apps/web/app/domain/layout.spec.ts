import { describe, expect, it } from 'vitest';
import {
  BREAKPOINTS,
  EXPANDED_MAX_WIDTH,
  GAP,
  PAGE_MAX_WIDTH,
  SIDE_MIN_WIDTH,
  TABLET_COLUMN_WIDTH,
  TILE_CHROME,
  TILE_ORDER,
  computeLayout,
} from './layout.js';
import type { ContentHeight, MosaicLayout, Rect, TileId, TileLayout } from './layout-types.js';

// Géométrie v8 (SPEC v8, D72, D74, D68, D41) modifiée par D93 : plus de vue d'ensemble, il y a toujours
// une section ouverte (`expanded` n'est jamais nul). Géométrie de la tuile ouverte et de la colonne
// latérale inchangée au pixel (868 px au plus, `SIDE_MIN_WIDTH` 340, quatre parts égales, plafond de
// 1440 px centré ; XP, Projets et IA sur toute la hauteur, Profil et Recos à la hauteur du contenu
// plafonnée). Tuile poussée (pas de colonne latérale) : même taille que la tuile ouverte sur toute la
// hauteur utile, `y = GAP`, à gauche (`x = -width`) si elle précède la section ouverte dans `TILE_ORDER`,
// à droite (`x = zone.width`) si elle la suit.

type Heights = Partial<Record<TileId, number>>;

/** Hauteur de contenu indépendante de la largeur ; une tuile absente n'est pas mesurée. */
function heights(values: Heights): ContentHeight {
  return (tile) => values[tile];
}

const NOTHING_MEASURED = heights({});

function mosaic(
  zone: { width: number; height: number },
  options: { expanded: TileId; contentHeight?: ContentHeight } = { expanded: 'profile' },
): MosaicLayout {
  const layout = computeLayout({
    zone,
    expanded: options.expanded,
    contentHeight: options.contentHeight ?? NOTHING_MEASURED,
  });
  if (layout.mode !== 'mosaic') throw new Error(`mosaïque attendue : ${layout.mode}`);
  return layout;
}

function rects(layout: MosaicLayout): Record<TileId, Rect> {
  return {
    profile: layout.tiles.profile.rect,
    experience: layout.tiles.experience.rect,
    projects: layout.tiles.projects.rect,
    ai: layout.tiles.ai.rect,
    recommendations: layout.tiles.recommendations.rect,
  };
}

function tile(layout: MosaicLayout, id: TileId): TileLayout {
  return layout.tiles[id];
}

const r = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });

describe('constantes', () => {
  it('reprennent les valeurs de la spécification et des tokens', () => {
    expect(TILE_ORDER).toEqual(['profile', 'experience', 'projects', 'ai', 'recommendations']);
    expect(GAP).toBe(12);
    expect(PAGE_MAX_WIDTH).toBe(1440);
    expect(EXPANDED_MAX_WIDTH).toBe(868);
    expect(SIDE_MIN_WIDTH).toBe(340);
    expect(TABLET_COLUMN_WIDTH).toBe(640);
    // D93 : plus de seuil « desktop » (plus de colonnes de la vue d'ensemble).
    expect(BREAKPOINTS).toEqual({ tablet: 768, portable: 1024 });
    expect(TILE_CHROME).toEqual({ width: 3, height: 48 });
  });
});

describe('mode selon la largeur', () => {
  const tabs = (width: number) =>
    computeLayout({
      zone: { width, height: 700 },
      expanded: 'profile',
      contentHeight: NOTHING_MEASURED,
    });

  it('mobile sous 768 px : onglets sur toute la largeur', () => {
    expect(tabs(390)).toEqual({ mode: 'tabs', device: 'mobile', column: { x: 0, width: 390 } });
    expect(tabs(767)).toEqual({ mode: 'tabs', device: 'mobile', column: { x: 0, width: 767 } });
  });

  it('tablette de 768 à 1023 px : onglets, colonne de 640 px centrée', () => {
    expect(tabs(768)).toEqual({
      mode: 'tabs',
      device: 'tablet',
      column: { x: 64, width: 640 },
    });
    // Capture tablette 834 : marge de 97 px de chaque côté.
    expect(tabs(834)).toEqual({ mode: 'tabs', device: 'tablet', column: { x: 97, width: 640 } });
    // Largeur impaire : la marge à gauche est arrondie.
    expect(tabs(769)).toMatchObject({ column: { x: 65, width: 640 } });
    expect(tabs(1023)).toMatchObject({ device: 'tablet', column: { x: 192, width: 640 } });
  });

  it('mosaïque à partir de 1024 px, avec toujours une section ouverte (D93)', () => {
    expect(mosaic({ width: 1024, height: 712 }, { expanded: 'profile' }).expanded).toBe('profile');
    expect(mosaic({ width: 3440, height: 1384 }, { expanded: 'ai' }).expanded).toBe('ai');
  });
});

describe('section ouverte avec colonne latérale (desktop)', () => {
  it('XP ouverte à 1280×788 : tuile de 868 px à gauche, les quatre autres en aperçus de même hauteur (D68)', () => {
    // Place restante de 376 px (au moins 340) : les quatre autres tuiles se partagent la colonne
    // latérale à parts égales, dans l'ordre des sections : 764 + 12 = 776 px en quatre parts de 194 px
    // (776 = 4 × 194), gouttière ôtée : 182 px chacune.
    const layout = mosaic({ width: 1280, height: 788 }, { expanded: 'experience' });
    expect(rects(layout)).toEqual({
      experience: r(12, 12, 868, 764),
      profile: r(892, 12, 376, 182),
      projects: r(892, 206, 376, 182),
      ai: r(892, 400, 376, 182),
      recommendations: r(892, 594, 376, 182),
    });
    expect(layout.expanded).toBe('experience');
    expect(tile(layout, 'experience')).toMatchObject({
      visible: true,
      placement: 'expanded',
      push: null,
    });
    for (const id of ['profile', 'projects', 'ai', 'recommendations'] as const) {
      expect(tile(layout, id)).toMatchObject({ visible: true, placement: 'side', push: null });
    }
    // La colonne latérale se termine à la marge basse de la zone.
    expect(594 + 182).toBe(788 - GAP);
  });

  it('accepte la colonne latérale à 340 px exactement (1244 px), la refuse à 1243 px', () => {
    // Zone 1244 px : 1244 − 24 − 868 − 12 = 340.
    const withSide = mosaic({ width: 1244, height: 788 }, { expanded: 'experience' });
    expect(tile(withSide, 'profile')).toMatchObject({
      placement: 'side',
      rect: r(892, 12, 340, 182),
    });
    expect(tile(withSide, 'ai')).toMatchObject({
      placement: 'side',
      rect: r(892, 400, 340, 182),
    });
    const without = mosaic({ width: 1243, height: 788 }, { expanded: 'experience' });
    expect(tile(without, 'profile').placement).toBe('pushed');
  });

  it('IA ouverte sur toute la hauteur : Profil, XP, Projets et Recos en aperçus dans cet ordre', () => {
    const layout = mosaic({ width: 1280, height: 788 }, { expanded: 'ai' });
    expect(tile(layout, 'ai')).toMatchObject({ placement: 'expanded', rect: r(12, 12, 868, 764) });
    expect(tile(layout, 'profile')).toMatchObject({
      placement: 'side',
      visible: true,
      push: null,
      rect: r(892, 12, 376, 182),
    });
    expect(tile(layout, 'experience')).toMatchObject({
      placement: 'side',
      rect: r(892, 206, 376, 182),
    });
    expect(tile(layout, 'projects')).toMatchObject({
      placement: 'side',
      rect: r(892, 400, 376, 182),
    });
    expect(tile(layout, 'recommendations')).toMatchObject({
      placement: 'side',
      rect: r(892, 594, 376, 182),
    });
  });

  it('chaque section ouverte : les quatre autres en aperçus dans l’ordre des sections, sans trou (D68)', () => {
    // Parts de 776 px : quatre parts de 194 px sans trou, gouttière ôtée : 182 px chacune.
    const slots = [
      r(892, 12, 376, 182),
      r(892, 206, 376, 182),
      r(892, 400, 376, 182),
      r(892, 594, 376, 182),
    ];
    for (const expanded of TILE_ORDER) {
      const layout = mosaic({ width: 1280, height: 788 }, { expanded });
      const others = TILE_ORDER.filter((id) => id !== expanded);
      expect(others, expanded).toHaveLength(4);
      others.forEach((id, index) => {
        expect(tile(layout, id), `${expanded}/${id}`).toEqual({
          id,
          rect: slots[index],
          visible: true,
          placement: 'side',
          push: null,
        });
      });
      const last = tile(layout, others[3]!).rect;
      expect(last.y + last.height, expanded).toBe(788 - GAP);
      expect(tile(layout, expanded).placement, expanded).toBe('expanded');
    }
  });

  it('XP ouverte : le Profil garde le haut de la colonne, Projets, IA et Recos dessous dans cet ordre', () => {
    const layout = mosaic({ width: 1280, height: 788 }, { expanded: 'experience' });
    const ys = (['profile', 'projects', 'ai', 'recommendations'] as const).map(
      (id) => tile(layout, id).rect.y,
    );
    expect(ys).toEqual([12, 206, 400, 594]);
    // Une gouttière entre le Profil et l'aperçu suivant.
    const profile = tile(layout, 'profile').rect;
    expect(profile.y + profile.height + GAP).toBe(206);
  });

  it('hauteur impaire (1280×701) : bornes arrondies au pixel, la colonne finit sur la marge basse', () => {
    // 677 + 12 = 689 px en quatre parts arrondies : 172, 173, 172 et 172 px, gouttière ôtée.
    const layout = mosaic({ width: 1280, height: 701 }, { expanded: 'experience' });
    expect(rects(layout)).toMatchObject({
      profile: r(892, 12, 376, 160),
      projects: r(892, 184, 376, 161),
      ai: r(892, 357, 376, 160),
      recommendations: r(892, 529, 376, 160),
    });
    expect(529 + 160).toBe(701 - GAP);
  });

  it('les aperçus suivent la hauteur de la zone : 1440×844, 1920×1024 et 3440×1440', () => {
    const cases = [
      {
        zone: { width: 1440, height: 844 },
        x: 892,
        heights: [196, 196, 196, 196],
        ys: [12, 220, 428, 636],
      },
      {
        zone: { width: 1920, height: 1024 },
        x: 1132,
        heights: [241, 241, 241, 241],
        ys: [12, 265, 518, 771],
      },
      {
        zone: { width: 3440, height: 1440 },
        x: 1892,
        heights: [345, 345, 345, 345],
        ys: [12, 369, 726, 1083],
      },
    ];
    for (const { zone, x, heights: sizes, ys } of cases) {
      const layout = mosaic(zone, { expanded: 'ai' });
      const side = (['profile', 'experience', 'projects', 'recommendations'] as const).map(
        (id) => tile(layout, id).rect,
      );
      expect(side, `${zone.width}×${zone.height}`).toEqual(
        ys.map((y, index) => r(x, y, 536, sizes[index]!)),
      );
    }
  });

  it('XP ouverte : le Profil ne prend jamais une hauteur négative quand la zone est trop basse', () => {
    const layout = mosaic({ width: 1280, height: 40 }, { expanded: 'experience' });
    expect(tile(layout, 'profile').rect.height).toBe(0);
  });

  it('ne donne jamais une hauteur négative à une tuile latérale quand la zone est trop basse', () => {
    const layout = mosaic({ width: 1280, height: 40 }, { expanded: 'ai' });
    expect(tile(layout, 'experience').rect.height).toBe(0);
  });

  it('Recos ouverte à la hauteur de son contenu, ou pleine hauteur sans mesure', () => {
    const measured = mosaic(
      { width: 1280, height: 788 },
      { expanded: 'recommendations', contentHeight: heights({ recommendations: 300 }) },
    );
    expect(tile(measured, 'recommendations').rect).toEqual(r(12, 12, 868, 348));
    const unmeasured = mosaic({ width: 1280, height: 788 }, { expanded: 'recommendations' });
    expect(tile(unmeasured, 'recommendations').rect).toEqual(r(12, 12, 868, 764));
  });

  it('plafonne à la zone la tuile dont le contenu est trop haut', () => {
    const layout = mosaic(
      { width: 1280, height: 788 },
      { expanded: 'recommendations', contentHeight: heights({ recommendations: 2000 }) },
    );
    expect(tile(layout, 'recommendations').rect.height).toBe(764);
  });

  it('XP, IA et Projets ouvertes ignorent la hauteur de leur contenu : toujours pleine hauteur', () => {
    for (const expanded of ['experience', 'ai', 'projects'] as const) {
      const asked: [TileId, number][] = [];
      const layout = mosaic(
        { width: 1280, height: 788 },
        {
          expanded,
          contentHeight: (id, width) => {
            asked.push([id, width]);
            return 100;
          },
        },
      );
      expect(tile(layout, expanded).rect.height, expanded).toBe(764);
      expect(asked, expanded).not.toContainEqual([expanded, 865]);
    }
  });

  it('mesure la section ouverte à sa largeur intérieure de 865 px', () => {
    const asked: [TileId, number][] = [];
    mosaic(
      { width: 1280, height: 788 },
      {
        expanded: 'recommendations',
        contentHeight: (id, width) => {
          asked.push([id, width]);
          return 300;
        },
      },
    );
    expect(asked).toEqual([['recommendations', 865]]);
  });

  it('grand écran 1440 : la colonne latérale gagne en largeur, jamais la tuile ouverte', () => {
    const layout = mosaic({ width: 1440, height: 844 }, { expanded: 'experience' });
    expect(tile(layout, 'experience').rect).toEqual(r(12, 12, 868, 820));
    expect(tile(layout, 'profile').rect).toMatchObject({ x: 892, width: 536 });
  });

  it('Full HD : la colonne latérale est décalée avec la zone centrée', () => {
    const layout = mosaic({ width: 1920, height: 1024 }, { expanded: 'experience' });
    expect(tile(layout, 'experience').rect).toEqual(r(252, 12, 868, 1000));
    expect(tile(layout, 'profile').rect).toMatchObject({ x: 1132, width: 536 });
  });
});

describe('Profil ouvert : les autres dans la colonne latérale (SPEC v7 § 4.4, D68)', () => {
  // Contenu du Profil à 865 px : 250 px, plus 48 px de chrome.
  const profileContent = heights({ profile: 250 });

  it('Profil ouvert à la hauteur de son contenu : XP, Projets, IA et Recos en aperçus dans cet ordre', () => {
    const layout = mosaic(
      { width: 1280, height: 788 },
      { expanded: 'profile', contentHeight: profileContent },
    );
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 868, 298),
      experience: r(892, 12, 376, 182),
      projects: r(892, 206, 376, 182),
      ai: r(892, 400, 376, 182),
      recommendations: r(892, 594, 376, 182),
    });
    expect(tile(layout, 'profile')).toMatchObject({ placement: 'expanded', visible: true });
    for (const id of ['experience', 'projects', 'ai', 'recommendations'] as const) {
      expect(tile(layout, id), id).toMatchObject({ placement: 'side', visible: true, push: null });
    }
  });

  it('Profil ouvert trop haut : plafonné à la hauteur utile', () => {
    const layout = mosaic(
      { width: 1280, height: 788 },
      { expanded: 'profile', contentHeight: heights({ profile: 900 }) },
    );
    expect(tile(layout, 'profile')).toMatchObject({
      placement: 'expanded',
      rect: r(12, 12, 868, 764),
    });
  });

  it('aucune autre tuile visible ne partage l’abscisse de la section ouverte, même avec des contenus courts', () => {
    for (const expanded of TILE_ORDER) {
      const layout = mosaic({ width: 1280, height: 788 }, { expanded, contentHeight: () => 100 });
      const x = tile(layout, expanded).rect.x;
      for (const id of TILE_ORDER.filter((other) => other !== expanded)) {
        expect(tile(layout, id).visible, `${expanded}/${id}`).toBe(true);
        expect(tile(layout, id).rect.x, `${expanded}/${id}`).not.toBe(x);
      }
    }
  });
});

describe('section ouverte sans place latérale (poussée, D93)', () => {
  // Pas de colonne latérale sous 1244 px : la tuile poussée a la même taille que la section ouverte sur
  // toute la hauteur utile, `y = GAP`, à gauche (`x = -width`) si elle précède la section ouverte dans
  // `TILE_ORDER`, à droite (`x = zone.width`) si elle la suit.
  it('chaque tuile poussée : même taille que la section ouverte, toute la hauteur utile, gauche ou droite selon TILE_ORDER', () => {
    const zone = { width: 1024, height: 712 };
    const innerHeight = 712 - 2 * GAP;
    for (const expanded of TILE_ORDER) {
      const layout = mosaic(zone, { expanded });
      // Section ouverte centrée (pas de place latérale).
      const open = tile(layout, expanded);
      expect(open).toMatchObject({
        placement: 'expanded',
        visible: true,
        push: null,
        rect: r(78, GAP, 868, innerHeight),
      });
      const expandedIndex = TILE_ORDER.indexOf(expanded);
      for (const id of TILE_ORDER.filter((other) => other !== expanded)) {
        const before = TILE_ORDER.indexOf(id) < expandedIndex;
        expect(tile(layout, id), `${expanded}/${id}`).toEqual({
          id,
          rect: r(before ? -868 : zone.width, GAP, 868, innerHeight),
          visible: false,
          placement: 'pushed',
          push: before ? 'left' : 'right',
        });
      }
    }
  });

  it('XP ouverte à 1024×712 : le Profil poussé à gauche, Projets, IA et Recos à droite', () => {
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'experience' });
    expect(tile(layout, 'experience')).toMatchObject({
      placement: 'expanded',
      visible: true,
      rect: r(78, 12, 868, 688),
    });
    expect(tile(layout, 'profile')).toEqual({
      id: 'profile',
      rect: r(-868, 12, 868, 688),
      visible: false,
      placement: 'pushed',
      push: 'left',
    });
    for (const id of ['projects', 'ai', 'recommendations'] as const) {
      expect(tile(layout, id), id).toEqual({
        id,
        rect: r(1024, 12, 868, 688),
        visible: false,
        placement: 'pushed',
        push: 'right',
      });
    }
  });

  it('Recos ouverte à 1024 : toutes les autres poussées à gauche', () => {
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'recommendations' });
    for (const id of ['profile', 'experience', 'projects', 'ai'] as const) {
      expect(tile(layout, id), id).toMatchObject({
        placement: 'pushed',
        visible: false,
        push: 'left',
        rect: r(-868, 12, 868, 688),
      });
    }
    expect(tile(layout, 'recommendations').rect).toEqual(r(78, 12, 868, 688));
  });

  it('pousse les tuiles entièrement hors de la zone, quelle que soit leur largeur', () => {
    const layout = mosaic({ width: 1243, height: 788 }, { expanded: 'experience' });
    expect(tile(layout, 'profile').rect.x).toBe(-868);
    expect(tile(layout, 'ai').rect.x).toBe(1243);
    expect(tile(layout, 'projects').rect.x).toBe(1243);
  });

  it('centre la section ouverte en arrondissant la marge', () => {
    // Zone 1025 : 1001 − 868 = 133, soit 66,5 px de marge à gauche, arrondis à 67.
    expect(
      tile(mosaic({ width: 1025, height: 700 }, { expanded: 'experience' }), 'experience').rect.x,
    ).toBe(79);
    expect(
      tile(mosaic({ width: 1024, height: 700 }, { expanded: 'experience' }), 'experience').rect.x,
    ).toBe(78);
  });
});

describe('mode onglets', () => {
  it('ignore la section ouverte et les mesures', () => {
    const layout = computeLayout({
      zone: { width: 390, height: 700 },
      expanded: 'profile',
      contentHeight: () => {
        throw new Error('aucune mesure attendue');
      },
    });
    expect(layout.mode).toBe('tabs');
  });
});
