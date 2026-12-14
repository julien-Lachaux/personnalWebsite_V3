import { describe, expect, it } from 'vitest';
import {
  AI_EXTRA_HEIGHT,
  BREAKPOINTS,
  EXPANDED_MAX_WIDTH,
  GAP,
  PAGE_MAX_WIDTH,
  RECOMMENDATIONS_MIN_HEIGHT,
  SIDE_MIN_WIDTH,
  STATUS_MIN_HEIGHT,
  TABLET_COLUMN_WIDTH,
  TILE_CHROME,
  TILE_ORDER,
  computeLayout,
} from './layout.js';
import type { ContentHeight, MosaicLayout, Rect, TileId, TileLayout } from './layout-types.js';

// Géométrie v7 (SPEC v7 § 3.3 à § 4.4, D55) : Statut sous le Profil dans la colonne gauche, IA en haut
// à droite, Profil ou Statut agrandi seul (L110-02), XP et IA agrandies sur toute la hauteur ; D67
// (colonne latérale d'aperçus) et D41 (Profil non réduit) restent appliquées (règle provisoire D52).

type Heights = Partial<Record<TileId, number>>;

/** Hauteur de contenu indépendante de la largeur ; une tuile absente n'est pas mesurée. */
function heights(values: Heights): ContentHeight {
  return (tile) => values[tile];
}

const NOTHING_MEASURED = heights({});

function mosaic(
  zone: { width: number; height: number },
  options: { expanded?: TileId | null; contentHeight?: ContentHeight } = {},
): MosaicLayout {
  const layout = computeLayout({
    zone,
    expanded: options.expanded ?? null,
    contentHeight: options.contentHeight ?? NOTHING_MEASURED,
  });
  if (layout.mode !== 'mosaic') throw new Error(`mosaïque attendue : ${layout.mode}`);
  return layout;
}

function rects(layout: MosaicLayout): Record<TileId, Rect> {
  return {
    profile: layout.tiles.profile.rect,
    status: layout.tiles.status.rect,
    experience: layout.tiles.experience.rect,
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
    expect(TILE_ORDER).toEqual(['profile', 'status', 'experience', 'ai', 'recommendations']);
    expect(GAP).toBe(12);
    expect(PAGE_MAX_WIDTH).toBe(1440);
    expect(EXPANDED_MAX_WIDTH).toBe(868);
    expect(SIDE_MIN_WIDTH).toBe(340);
    expect(TABLET_COLUMN_WIDTH).toBe(640);
    expect(BREAKPOINTS).toEqual({ tablet: 768, portable: 1024, desktop: 1200 });
    expect(TILE_CHROME).toEqual({ width: 3, height: 48 });
    expect(STATUS_MIN_HEIGHT).toBe(170);
    expect(RECOMMENDATIONS_MIN_HEIGHT).toBe(240);
    expect(AI_EXTRA_HEIGHT).toBe(72);
  });
});

describe('mode selon la largeur', () => {
  const tabs = (width: number) =>
    computeLayout({
      zone: { width, height: 700 },
      expanded: 'experience',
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

  it('mosaïque à 2 colonnes de 1024 à 1199 px', () => {
    expect(mosaic({ width: 1024, height: 712 }).columns).toBe(2);
    expect(mosaic({ width: 1199, height: 712 }).columns).toBe(2);
  });

  it('mosaïque à 3 colonnes à partir de 1200 px', () => {
    expect(mosaic({ width: 1200, height: 712 }).columns).toBe(3);
    expect(mosaic({ width: 3440, height: 1384 }).columns).toBe(3);
  });
});

describe('mosaïque 3 colonnes', () => {
  it('desktop 1280×844 : Profil plafonné (170 px laissés au Statut), Statut dessous, XP, IA puis Recos', () => {
    // Zone sous la barre de 56 px : 1280×788, hauteur utile 764 ; plafond du Profil 764 − 12 − 170.
    const asked: [TileId, number][] = [];
    const layout = mosaic(
      { width: 1280, height: 788 },
      {
        contentHeight: (id, width) => {
          asked.push([id, width]);
          return id === 'profile' ? 900 : undefined;
        },
      },
    );
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 420, 582),
      status: r(12, 606, 420, 170),
      experience: r(444, 12, 432, 764),
      ai: r(888, 12, 380, 512),
      recommendations: r(888, 536, 380, 240),
    });
    expect(layout.area).toEqual(r(0, 0, 1280, 788));
    expect(layout.expanded).toBeNull();
    expect(layout.columns).toBe(3);
    // Profil et Statut sont mesurés à la largeur intérieure de leur colonne (420 px moins les
    // bordures), l'IA à celle de la sienne (380 px) ; ni XP ni Recos.
    expect(asked).toEqual([
      ['profile', 417],
      ['status', 417],
      ['ai', 377],
    ]);
  });

  it('marque toutes les tuiles visibles, en place de mosaïque, sans poussée', () => {
    const layout = mosaic({ width: 1280, height: 788 });
    for (const id of TILE_ORDER) {
      expect(tile(layout, id)).toMatchObject({
        id,
        visible: true,
        placement: 'mosaic',
        push: null,
      });
    }
  });

  it('donne au Profil la hauteur de son contenu sur un écran haut, le Statut prend la place restante', () => {
    // 1280×1056 : zone de 1000 px, contenu du Profil de 700 px, plus 48 px de chrome.
    const layout = mosaic(
      { width: 1280, height: 1000 },
      { contentHeight: heights({ profile: 700 }) },
    );
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 420, 748),
      status: r(12, 772, 420, 216),
      experience: r(444, 12, 432, 976),
      ai: r(888, 12, 380, 724),
      recommendations: r(888, 748, 380, 240),
    });
  });

  it('donne au Profil son plafond quand sa hauteur n’est pas encore mesurée', () => {
    const layout = mosaic({ width: 1280, height: 1000 });
    expect(tile(layout, 'profile').rect).toEqual(r(12, 12, 420, 794));
    expect(tile(layout, 'status').rect).toEqual(r(12, 818, 420, 170));
  });

  it('plafonne la hauteur du Profil pour laisser 170 px au Statut', () => {
    // Contenu 534 + 48 = 582 = plafond (764 − 12 − 170).
    const profileHeight = (content: number): number =>
      tile(
        mosaic({ width: 1280, height: 788 }, { contentHeight: heights({ profile: content }) }),
        'profile',
      ).rect.height;
    expect(profileHeight(534)).toBe(582);
    expect(profileHeight(533)).toBe(581);
    expect(profileHeight(535)).toBe(582);
  });

  it('donne au Statut la hauteur de son contenu, 12 px sous le Profil', () => {
    const layout = mosaic(
      { width: 1280, height: 788 },
      { contentHeight: heights({ profile: 400, status: 100 }) },
    );
    expect(tile(layout, 'profile').rect).toEqual(r(12, 12, 420, 448));
    expect(tile(layout, 'status').rect).toEqual(r(12, 472, 420, 148));
  });

  it('plafonne le Statut à la place restante de la colonne', () => {
    const tall = mosaic(
      { width: 1280, height: 788 },
      { contentHeight: heights({ profile: 400, status: 500 }) },
    );
    expect(tile(tall, 'status').rect).toEqual(r(12, 472, 420, 304));
    expect(tile(tall, 'status').rect.y + tile(tall, 'status').rect.height).toBe(788 - GAP);
    // Le plafond du Profil ne fixe pas la hauteur du Statut : un Statut court reste court.
    const short = mosaic(
      { width: 1280, height: 788 },
      { contentHeight: heights({ profile: 900, status: 50 }) },
    );
    expect(tile(short, 'status').rect).toEqual(r(12, 606, 420, 98));
  });

  it('donne à l’IA la hauteur de son contenu plus 72 px, Recos prend le reste', () => {
    // Contenu de 200 px : 200 + 48 + 72 = 320.
    const layout = mosaic({ width: 1280, height: 788 }, { contentHeight: heights({ ai: 200 }) });
    expect(tile(layout, 'ai').rect).toEqual(r(888, 12, 380, 320));
    expect(tile(layout, 'recommendations').rect).toEqual(r(888, 344, 380, 432));
  });

  it('plafonne l’IA pour laisser 240 px à Recos', () => {
    // Plafond : 764 − 12 − 240 = 512, soit un contenu de 392 px.
    const aiHeight = (content: number): number =>
      tile(mosaic({ width: 1280, height: 788 }, { contentHeight: heights({ ai: content }) }), 'ai')
        .rect.height;
    expect(aiHeight(391)).toBe(511);
    expect(aiHeight(392)).toBe(512);
    expect(aiHeight(393)).toBe(512);
    const tall = mosaic({ width: 1280, height: 788 }, { contentHeight: heights({ ai: 600 }) });
    expect(tile(tall, 'recommendations').rect).toEqual(r(888, 536, 380, 240));
  });

  it('desktop à 1200 px : XP étroite (352 px), colonnes fixes de 420 et 380 px', () => {
    const layout = mosaic({ width: 1200, height: 700 });
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 420, 494),
      status: r(12, 518, 420, 170),
      experience: r(444, 12, 352, 676),
      ai: r(808, 12, 380, 424),
      recommendations: r(808, 448, 380, 240),
    });
  });

  it('donne son plafond à l’IA non mesurée et remplit une hauteur impaire sans trou ni recouvrement', () => {
    const layout = mosaic({ width: 1280, height: 789 });
    const { ai, recommendations, status } = rects(layout);
    expect(ai).toEqual(r(888, 12, 380, 513));
    expect(recommendations).toEqual(r(888, 537, 380, 240));
    expect(recommendations.y + recommendations.height).toBe(789 - GAP);
    expect(status.y + status.height).toBe(789 - GAP);
  });

  it('grand écran 1440×900 : zone de 1440 px, XP de 592 px', () => {
    const layout = mosaic({ width: 1440, height: 844 });
    expect(layout.area).toEqual(r(0, 0, 1440, 844));
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 420, 638),
      status: r(12, 662, 420, 170),
      experience: r(444, 12, 592, 820),
      ai: r(1048, 12, 380, 568),
      recommendations: r(1048, 592, 380, 240),
    });
  });

  it('Full HD 1920×1080 : zone plafonnée à 1440 px et centrée', () => {
    const layout = mosaic({ width: 1920, height: 1024 });
    expect(layout.area).toEqual(r(240, 0, 1440, 1024));
    expect(rects(layout)).toEqual({
      profile: r(252, 12, 420, 818),
      status: r(252, 842, 420, 170),
      experience: r(684, 12, 592, 1000),
      ai: r(1288, 12, 380, 748),
      recommendations: r(1288, 772, 380, 240),
    });
  });

  it('écran 3440×1440 : même zone de 1440 px, décalée de 1000 px', () => {
    const layout = mosaic({ width: 3440, height: 1384 });
    expect(layout.area).toEqual(r(1000, 0, 1440, 1384));
    expect(tile(layout, 'profile').rect.x).toBe(1012);
    expect(tile(layout, 'status').rect.x).toBe(1012);
    expect(tile(layout, 'ai').rect.x).toBe(2048);
  });

  it('arrondit le décalage de la zone centrée', () => {
    expect(mosaic({ width: 1921, height: 1000 }).area.x).toBe(241);
    expect(mosaic({ width: 1920, height: 1000 }).area.x).toBe(240);
  });

  it('zone très basse : aucune hauteur négative, le Statut garde la place restante', () => {
    // Hauteur utile de 76 px : plafonds du Profil et de l'IA négatifs, ramenés à 0.
    const layout = mosaic(
      { width: 1280, height: 100 },
      { contentHeight: heights({ profile: 300, ai: 300 }) },
    );
    expect(tile(layout, 'profile').rect).toEqual(r(12, 12, 420, 0));
    expect(tile(layout, 'status').rect).toEqual(r(12, 24, 420, 64));
    expect(tile(layout, 'ai').rect).toEqual(r(888, 12, 380, 0));
    expect(tile(layout, 'recommendations').rect).toEqual(r(888, 24, 380, 64));
  });

  it('zone très basse : le Statut ne prend jamais une hauteur négative', () => {
    // Hauteur utile de 6 px : le Profil à 0, la place restante (6 − 12) ramenée à 0.
    const layout = mosaic({ width: 1280, height: 30 });
    expect(tile(layout, 'status').rect.height).toBe(0);
  });
});

describe('mosaïque 2 colonnes', () => {
  it('portable 1024×768 : Profil et Statut à gauche (360 px), XP à 56 %, IA et Recos côte à côte', () => {
    const layout = mosaic({ width: 1024, height: 712 });
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 360, 506),
      status: r(12, 530, 360, 170),
      experience: r(384, 12, 628, 379),
      ai: r(384, 403, 308, 297),
      recommendations: r(704, 403, 308, 297),
    });
    expect(layout.area).toEqual(r(0, 0, 1024, 712));
  });

  it('mesure le Profil et le Statut à 357 px (SPEC v7 § 4.1), jamais l’IA ni Recos', () => {
    const asked: [TileId, number][] = [];
    const layout = mosaic(
      { width: 1024, height: 712 },
      {
        contentHeight: (id, width) => {
          asked.push([id, width]);
          return 100;
        },
      },
    );
    expect(tile(layout, 'profile').rect).toEqual(r(12, 12, 360, 148));
    expect(tile(layout, 'status').rect).toEqual(r(12, 172, 360, 148));
    expect(tile(layout, 'ai').rect).toEqual(r(384, 403, 308, 297));
    expect(asked).toEqual([
      ['profile', 357],
      ['status', 357],
    ]);
  });

  it('remplit exactement la zone, au pixel près, pour des hauteurs et largeurs impaires', () => {
    const layout = mosaic({ width: 1101, height: 701 });
    const { experience, ai, recommendations, status } = rects(layout);
    expect(experience.y + experience.height + GAP).toBe(ai.y);
    expect(ai.y + ai.height).toBe(701 - GAP);
    expect(ai.x + ai.width + GAP).toBe(recommendations.x);
    expect(recommendations.x + recommendations.width).toBe(1101 - GAP);
    expect(ai.width).toBe(Math.round((1101 - 408) / 2));
    expect(recommendations.width).toBe(1101 - 408 - ai.width);
    expect(status.y + status.height).toBe(701 - GAP);
  });
});

describe('tuile agrandie avec colonne latérale (desktop)', () => {
  it('XP agrandie à 1280×788 : tuile de 868 px à gauche, Profil, Statut, IA et Recos en aperçus de même hauteur (D67)', () => {
    // Place restante de 376 px (au moins 340) : les quatre autres tuiles se partagent la colonne
    // latérale à parts égales, dans l'ordre des sections : (764 − 3 × 12) / 4 = 182 px.
    const layout = mosaic({ width: 1280, height: 788 }, { expanded: 'experience' });
    expect(rects(layout)).toEqual({
      experience: r(12, 12, 868, 764),
      profile: r(892, 12, 376, 182),
      status: r(892, 206, 376, 182),
      ai: r(892, 400, 376, 182),
      recommendations: r(892, 594, 376, 182),
    });
    expect(layout.expanded).toBe('experience');
    expect(tile(layout, 'experience')).toMatchObject({
      visible: true,
      placement: 'expanded',
      push: null,
    });
    for (const id of ['profile', 'status', 'ai', 'recommendations'] as const) {
      expect(tile(layout, id)).toMatchObject({ visible: true, placement: 'side', push: null });
    }
    // La colonne latérale se termine à la marge basse de la zone.
    expect(594 + 182).toBe(788 - GAP);
  });

  it('accepte la colonne latérale à 340 px exactement, la refuse à 339 px', () => {
    // Zone 1244 px : 1244 − 24 − 868 − 12 = 340.
    const withSide = mosaic({ width: 1244, height: 788 }, { expanded: 'experience' });
    expect(tile(withSide, 'profile')).toMatchObject({
      placement: 'side',
      rect: r(892, 12, 340, 182),
    });
    expect(tile(withSide, 'status')).toMatchObject({
      placement: 'side',
      rect: r(892, 206, 340, 182),
    });
    const without = mosaic({ width: 1243, height: 788 }, { expanded: 'experience' });
    expect(tile(without, 'profile').placement).toBe('pushed');
  });

  it('IA agrandie sur toute la hauteur : Profil, Statut, XP et Recos en aperçus dans cet ordre', () => {
    const layout = mosaic({ width: 1280, height: 788 }, { expanded: 'ai' });
    expect(tile(layout, 'ai')).toMatchObject({ placement: 'expanded', rect: r(12, 12, 868, 764) });
    expect(tile(layout, 'profile')).toMatchObject({
      placement: 'side',
      visible: true,
      push: null,
      rect: r(892, 12, 376, 182),
    });
    expect(tile(layout, 'status')).toMatchObject({
      placement: 'side',
      rect: r(892, 206, 376, 182),
    });
    expect(tile(layout, 'experience')).toMatchObject({
      placement: 'side',
      rect: r(892, 400, 376, 182),
    });
    expect(tile(layout, 'recommendations')).toMatchObject({
      placement: 'side',
      rect: r(892, 594, 376, 182),
    });
  });

  it('chaque tuile agrandie : les quatre autres en aperçus dans l’ordre des sections, hauteurs égales, sans trou (D67)', () => {
    for (const expanded of TILE_ORDER) {
      const layout = mosaic({ width: 1280, height: 788 }, { expanded });
      const others = TILE_ORDER.filter((id) => id !== expanded);
      others.forEach((id, index) => {
        expect(tile(layout, id), `${expanded}/${id}`).toEqual({
          id,
          rect: r(892, 12 + 194 * index, 376, 182),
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

  it('XP agrandie : le Profil garde le haut de la colonne, Statut, IA et Recos dessous dans cet ordre', () => {
    const layout = mosaic({ width: 1280, height: 788 }, { expanded: 'experience' });
    const ys = (['profile', 'status', 'ai', 'recommendations'] as const).map(
      (id) => tile(layout, id).rect.y,
    );
    expect(ys).toEqual([12, 206, 400, 594]);
    // Une gouttière entre le Profil et l'aperçu suivant.
    const profile = tile(layout, 'profile').rect;
    expect(profile.y + profile.height + GAP).toBe(206);
  });

  it('hauteur impaire (1280×701) : bornes arrondies au pixel, la colonne finit sur la marge basse', () => {
    const layout = mosaic({ width: 1280, height: 701 }, { expanded: 'experience' });
    expect(rects(layout)).toMatchObject({
      profile: r(892, 12, 376, 160),
      status: r(892, 184, 376, 161),
      ai: r(892, 357, 376, 160),
      recommendations: r(892, 529, 376, 160),
    });
    expect(529 + 160).toBe(701 - GAP);
  });

  it('les aperçus suivent la hauteur de la zone : 1440×844, 1920×1024 et 3440×1440', () => {
    const cases = [
      { zone: { width: 1440, height: 844 }, x: 892, height: 196, ys: [12, 220, 428, 636] },
      { zone: { width: 1920, height: 1024 }, x: 1132, height: 241, ys: [12, 265, 518, 771] },
      { zone: { width: 3440, height: 1440 }, x: 1892, height: 345, ys: [12, 369, 726, 1083] },
    ];
    for (const { zone, x, height, ys } of cases) {
      const layout = mosaic(zone, { expanded: 'ai' });
      const side = (['profile', 'status', 'experience', 'recommendations'] as const).map(
        (id) => tile(layout, id).rect,
      );
      expect(side, `${zone.width}×${zone.height}`).toEqual(ys.map((y) => r(x, y, 536, height)));
    }
  });

  it('XP agrandie : le Profil ne prend jamais une hauteur négative quand la zone est trop basse', () => {
    const layout = mosaic({ width: 1280, height: 40 }, { expanded: 'experience' });
    expect(tile(layout, 'profile').rect.height).toBe(0);
  });

  it('ne donne jamais une hauteur négative à XP quand la zone est trop basse', () => {
    const layout = mosaic({ width: 1280, height: 40 }, { expanded: 'ai' });
    expect(tile(layout, 'experience').rect.height).toBe(0);
  });

  it('Recos agrandie à la hauteur de son contenu, ou pleine hauteur sans mesure', () => {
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

  it('XP et IA agrandies ignorent la hauteur de leur contenu : toujours pleine hauteur', () => {
    for (const expanded of ['experience', 'ai'] as const) {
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

  it('mesure la tuile agrandie à sa largeur intérieure de 865 px', () => {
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
    // Profil, Statut et IA sont aussi mesurés à leur largeur de mosaïque (leur place si la tuile
    // redevient réduite).
    expect(asked).toEqual([
      ['profile', 417],
      ['status', 417],
      ['ai', 377],
      ['recommendations', 865],
    ]);
  });

  it('grand écran 1440 : la colonne latérale gagne en largeur, jamais la tuile agrandie', () => {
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

describe('Profil et Statut agrandis : l’autre dans la colonne latérale (L110-02, SPEC v7 § 4.4)', () => {
  // Contenus à 865 px : le Profil de 250 px et le Statut de 200 px, plus 48 px de chrome chacun.
  const both = heights({ profile: 250, status: 200 });

  it('Profil agrandi : le Statut en tête de la colonne latérale, puis XP, IA et Recos', () => {
    const layout = mosaic(
      { width: 1280, height: 788 },
      { expanded: 'profile', contentHeight: both },
    );
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 868, 298),
      status: r(892, 12, 376, 182),
      experience: r(892, 206, 376, 182),
      ai: r(892, 400, 376, 182),
      recommendations: r(892, 594, 376, 182),
    });
    expect(tile(layout, 'status')).toMatchObject({
      placement: 'side',
      visible: true,
      push: null,
    });
    expect(tile(layout, 'experience').placement).toBe('side');
    expect(tile(layout, 'ai').placement).toBe('side');
    expect(tile(layout, 'recommendations').placement).toBe('side');
  });

  it('Statut agrandi : le Profil en tête de la colonne latérale', () => {
    const layout = mosaic(
      { width: 1280, height: 788 },
      { expanded: 'status', contentHeight: both },
    );
    expect(tile(layout, 'status')).toMatchObject({
      placement: 'expanded',
      rect: r(12, 12, 868, 248),
    });
    expect(tile(layout, 'profile')).toMatchObject({
      placement: 'side',
      rect: r(892, 12, 376, 182),
    });
  });

  // Zones assez hautes pour poser les deux l'une sous l'autre (cas « zone assez haute » de D42, que
  // L110-02 remplace) : l'autre reste en aperçu en tête de la colonne latérale, au-dessus d'XP (D67).
  for (const [zone, height] of [
    [{ width: 3440, height: 1440 }, 345],
    [{ width: 1920, height: 1024 }, 241],
  ] as const) {
    for (const [target, other] of [
      ['profile', 'status'],
      ['status', 'profile'],
    ] as const) {
      it(`zone assez haute (${zone.width}×${zone.height}), ${target} agrandi : ${other} en aperçu dans la colonne latérale`, () => {
        const layout = mosaic(zone, { expanded: target, contentHeight: both });
        const expanded = tile(layout, target).rect;
        const side = tile(layout, other);
        expect(side).toMatchObject({ placement: 'side', visible: true, push: null });
        expect(side.rect.height).toBe(height);
        expect(side.rect.x).not.toBe(expanded.x);
        expect(side.rect.x).toBe(expanded.x + expanded.width + GAP);
        expect(side.rect.y).toBe(GAP);
        expect(side.rect.y).toBeLessThan(tile(layout, 'experience').rect.y);
      });
    }
  }

  it('n’empile pas quand les deux ne tiennent pas : le Profil est plafonné et le Statut passe à droite', () => {
    const layout = mosaic(
      { width: 1280, height: 788 },
      { expanded: 'profile', contentHeight: heights({ profile: 900, status: 300 }) },
    );
    expect(tile(layout, 'profile')).toMatchObject({
      placement: 'expanded',
      rect: r(12, 12, 868, 764),
    });
    expect(tile(layout, 'status').placement).toBe('side');
  });

  it('n’empile pas tant que l’autre tuile n’est pas mesurée', () => {
    const profileOnly = mosaic(
      { width: 1280, height: 788 },
      { expanded: 'profile', contentHeight: heights({ profile: 250 }) },
    );
    expect(tile(profileOnly, 'status').placement).toBe('side');
    expect(tile(profileOnly, 'profile').rect.height).toBe(298);
    const statusOnly = mosaic(
      { width: 1280, height: 788 },
      { expanded: 'profile', contentHeight: heights({ status: 200 }) },
    );
    expect(tile(statusOnly, 'status').placement).toBe('side');
    expect(tile(statusOnly, 'profile').rect.height).toBe(764);
  });

  it('aucune autre tuile visible ne partage l’abscisse de la tuile agrandie, même avec des contenus courts', () => {
    for (const expanded of TILE_ORDER) {
      const layout = mosaic({ width: 1280, height: 788 }, { expanded, contentHeight: () => 100 });
      const x = tile(layout, expanded).rect.x;
      for (const id of TILE_ORDER.filter((other) => other !== expanded)) {
        expect(tile(layout, id).visible, `${expanded}/${id}`).toBe(true);
        expect(tile(layout, id).rect.x, `${expanded}/${id}`).not.toBe(x);
      }
    }
  });

  it('sans colonne latérale (1024×712) : la tuile agrandie centrée, l’autre poussée', () => {
    const profile = mosaic(
      { width: 1024, height: 712 },
      { expanded: 'profile', contentHeight: both },
    );
    expect(tile(profile, 'profile')).toMatchObject({
      placement: 'expanded',
      rect: r(78, 12, 868, 298),
    });
    expect(tile(profile, 'status')).toMatchObject({
      placement: 'pushed',
      push: 'bottom',
      visible: false,
    });
    for (const id of ['experience', 'ai', 'recommendations'] as const) {
      expect(tile(profile, id), id).toMatchObject({ placement: 'pushed', push: 'right' });
    }

    const status = mosaic(
      { width: 1024, height: 712 },
      { expanded: 'status', contentHeight: both },
    );
    expect(tile(status, 'status')).toMatchObject({
      placement: 'expanded',
      rect: r(78, 12, 868, 248),
    });
    expect(tile(status, 'profile')).toMatchObject({
      placement: 'pushed',
      push: 'top',
      visible: false,
    });
  });
});

describe('tuile agrandie sans place latérale (poussée)', () => {
  it('XP agrandie à 1024×768 : tuile centrée, les autres sortent par la gauche, le bas et la droite', () => {
    // 868 px de large, centrée.
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'experience' });
    expect(tile(layout, 'experience')).toMatchObject({
      placement: 'expanded',
      visible: true,
      rect: r(78, 12, 868, 688),
    });
    expect(tile(layout, 'profile')).toEqual({
      id: 'profile',
      rect: r(-360, 12, 360, 506),
      visible: false,
      placement: 'pushed',
      push: 'left',
    });
    expect(tile(layout, 'status')).toEqual({
      id: 'status',
      rect: r(-360, 530, 360, 170),
      visible: false,
      placement: 'pushed',
      push: 'left',
    });
    expect(tile(layout, 'ai')).toEqual({
      id: 'ai',
      rect: r(384, 712, 308, 297),
      visible: false,
      placement: 'pushed',
      push: 'bottom',
    });
    expect(tile(layout, 'recommendations')).toEqual({
      id: 'recommendations',
      rect: r(1024, 403, 308, 297),
      visible: false,
      placement: 'pushed',
      push: 'right',
    });
  });

  it('IA agrandie à 1024 : XP sort par le haut, Profil et Statut par la gauche, Recos par la droite', () => {
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'ai' });
    expect(tile(layout, 'experience')).toMatchObject({ push: 'top', rect: r(384, -379, 628, 379) });
    expect(tile(layout, 'profile').push).toBe('left');
    expect(tile(layout, 'status').push).toBe('left');
    expect(tile(layout, 'recommendations').push).toBe('right');
    expect(tile(layout, 'ai').rect).toEqual(r(78, 12, 868, 688));
  });

  it('Recos agrandie à 1024 : toutes les autres sortent par la gauche', () => {
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'recommendations' });
    for (const id of ['profile', 'status', 'experience', 'ai'] as const) {
      expect(tile(layout, id), id).toMatchObject({
        placement: 'pushed',
        visible: false,
        push: 'left',
      });
    }
    expect(tile(layout, 'recommendations').rect).toEqual(r(78, 12, 868, 688));
  });

  it('Profil agrandi à 1024 sans contenu mesuré : le Statut sort par le bas, XP, IA et Recos par la droite', () => {
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'profile' });
    expect(tile(layout, 'status')).toMatchObject({
      placement: 'pushed',
      push: 'bottom',
      rect: r(12, 712, 360, 170),
    });
    for (const id of ['experience', 'ai', 'recommendations'] as const) {
      expect(tile(layout, id), id).toMatchObject({ placement: 'pushed', push: 'right' });
    }
    expect(tile(layout, 'profile').rect).toEqual(r(78, 12, 868, 688));
  });

  it('Statut agrandi à 1024 sans contenu mesuré : le Profil sort par le haut, les autres par la droite', () => {
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'status' });
    expect(tile(layout, 'profile')).toMatchObject({
      placement: 'pushed',
      push: 'top',
      rect: r(12, -506, 360, 506),
    });
    for (const id of ['experience', 'ai', 'recommendations'] as const) {
      expect(tile(layout, id), id).toMatchObject({ placement: 'pushed', push: 'right' });
    }
    expect(tile(layout, 'status').rect).toEqual(r(78, 12, 868, 688));
  });

  it('3 colonnes sans place latérale (1200 px) : Recos sort sous l’IA, l’IA au-dessus de Recos', () => {
    const iaMax = mosaic({ width: 1200, height: 700 }, { expanded: 'ai' });
    expect(tile(iaMax, 'recommendations')).toMatchObject({
      push: 'bottom',
      rect: r(808, 700, 380, 240),
    });
    expect(tile(iaMax, 'experience').push).toBe('left');
    expect(tile(iaMax, 'profile').push).toBe('left');
    expect(tile(iaMax, 'status').push).toBe('left');
    const recosMax = mosaic({ width: 1200, height: 700 }, { expanded: 'recommendations' });
    expect(tile(recosMax, 'ai')).toMatchObject({ push: 'top', rect: r(808, -424, 380, 424) });
  });

  it('3 colonnes sans place latérale : XP agrandie, Profil et Statut à gauche, IA et Recos à droite', () => {
    const layout = mosaic({ width: 1200, height: 700 }, { expanded: 'experience' });
    expect(tile(layout, 'profile')).toMatchObject({ push: 'left', rect: r(-420, 12, 420, 494) });
    expect(tile(layout, 'status')).toMatchObject({ push: 'left', rect: r(-420, 518, 420, 170) });
    expect(tile(layout, 'ai')).toMatchObject({ push: 'right', rect: r(1200, 12, 380, 424) });
    expect(tile(layout, 'recommendations')).toMatchObject({
      push: 'right',
      rect: r(1200, 448, 380, 240),
    });
    expect(tile(layout, 'experience').rect).toEqual(r(166, 12, 868, 676));
  });

  it('pousse les tuiles entièrement hors de la zone, quelle que soit leur largeur', () => {
    const layout = mosaic({ width: 1243, height: 788 }, { expanded: 'experience' });
    expect(tile(layout, 'profile').rect.x).toBe(-420);
    expect(tile(layout, 'status').rect.x).toBe(-420);
    expect(tile(layout, 'ai').rect.x).toBe(1243);
  });

  it('centre la tuile agrandie en arrondissant la marge', () => {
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
  it('ignore la tuile agrandie et les mesures', () => {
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
