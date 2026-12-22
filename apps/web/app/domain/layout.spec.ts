import { describe, expect, it } from 'vitest';
import {
  AI_EXTRA_HEIGHT,
  BREAKPOINTS,
  EXPANDED_MAX_WIDTH,
  GAP,
  PAGE_MAX_WIDTH,
  PROJECTS_MAX_SHARE,
  RECOMMENDATIONS_MIN_HEIGHT,
  SIDE_MIN_WIDTH,
  TABLET_COLUMN_WIDTH,
  TILE_CHROME,
  TILE_ORDER,
  computeLayout,
} from './layout.js';
import type { ContentHeight, MosaicLayout, Rect, TileId, TileLayout } from './layout-types.js';

// Géométrie v8 (SPEC v8 § V8-1, § V8-3 et § V8-4, D72, D74) : le Profil seul dans la colonne gauche, à
// la hauteur de son contenu plafonnée à la hauteur utile ; IA en haut à droite (SPEC v7 § 4.3), XP, IA
// et Projets agrandies sur toute la hauteur ; Projets sous XP dans la colonne centrale, au plus 45 % de
// la hauteur utile (SPEC v8 § V8-3) ; ordre des sections de D73 avec Projets (carte 155) ; D68 (colonne
// latérale d'aperçus) et D41 (Profil non réduit) restent appliquées.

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

/**
 * Hauteurs de la mosaïque 2 colonnes (D86) : rangée du bas (44 % de la hauteur utile), colonne
 * centrale (XP + Projets, 56 % moins une gouttière) et plafond de Projets (45 % arrondi de cette
 * colonne). Reprend les mêmes opérations que `layout.ts` : les parts décimales ne sont pas exactes en
 * binaire, comparer des écritures arrondies échouerait.
 */
function twoColumns(height: number): { lower: number; middle: number; cap: number } {
  const lower = height * (1 - 0.56);
  const middle = Math.max(0, height - GAP - lower);
  return { lower, middle, cap: Math.max(0, Math.round(middle * 0.45)) };
}

describe('constantes', () => {
  it('reprennent les valeurs de la spécification et des tokens', () => {
    expect(TILE_ORDER).toEqual(['profile', 'experience', 'projects', 'ai', 'recommendations']);
    expect(GAP).toBe(12);
    expect(PAGE_MAX_WIDTH).toBe(1440);
    expect(EXPANDED_MAX_WIDTH).toBe(868);
    expect(SIDE_MIN_WIDTH).toBe(340);
    expect(TABLET_COLUMN_WIDTH).toBe(640);
    expect(BREAKPOINTS).toEqual({ tablet: 768, portable: 1024, desktop: 1200 });
    expect(TILE_CHROME).toEqual({ width: 3, height: 48 });
    expect(RECOMMENDATIONS_MIN_HEIGHT).toBe(240);
    expect(AI_EXTRA_HEIGHT).toBe(72);
    expect(PROJECTS_MAX_SHARE).toBe(0.45);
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
  it('desktop 1280×844 : Profil seul à gauche, plafonné à la hauteur utile, XP et Projets au milieu, IA puis Recos', () => {
    // Zone sous la barre de 56 px : 1280×788, hauteur utile 764, plafond du Profil (V8-4). Projets non
    // mesurée : son plafond, 45 % de 764 arrondi (344) ; XP prend le reste de la colonne (408).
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
      profile: r(12, 12, 420, 764),
      experience: r(444, 12, 432, 408),
      projects: r(444, 432, 432, 344),
      ai: r(888, 12, 380, 512),
      recommendations: r(888, 536, 380, 240),
    });
    expect(layout.area).toEqual(r(0, 0, 1280, 788));
    expect(layout.expanded).toBeNull();
    expect(layout.columns).toBe(3);
    // Le Profil est mesuré à la largeur intérieure de sa colonne (420 px moins les bordures), l'IA à
    // celle de la sienne (380 px), Projets à celle de la colonne centrale (432 px moins les bordures) ;
    // ni XP ni Recos.
    expect(asked).toEqual([
      ['profile', 417],
      ['ai', 377],
      ['projects', 429],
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

  it('donne au Profil la hauteur de son contenu sur un écran haut, rien dessous', () => {
    // 1280×1056 : zone de 1000 px, contenu du Profil de 700 px, plus 48 px de chrome. Projets non
    // mesurée : plafond de 45 % de 976 arrondi (439), XP le reste (525).
    const layout = mosaic(
      { width: 1280, height: 1000 },
      { contentHeight: heights({ profile: 700 }) },
    );
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 420, 748),
      experience: r(444, 12, 432, 525),
      projects: r(444, 549, 432, 439),
      ai: r(888, 12, 380, 724),
      recommendations: r(888, 748, 380, 240),
    });
  });

  it('donne au Profil son plafond, toute la hauteur utile, quand sa hauteur n’est pas encore mesurée', () => {
    const layout = mosaic({ width: 1280, height: 1000 });
    expect(tile(layout, 'profile').rect).toEqual(r(12, 12, 420, 976));
  });

  it('plafonne la hauteur du Profil à la hauteur utile (V8-4)', () => {
    // Contenu 716 + 48 = 764 = hauteur utile (788 − 2 × 12).
    const profileHeight = (content: number): number =>
      tile(
        mosaic({ width: 1280, height: 788 }, { contentHeight: heights({ profile: content }) }),
        'profile',
      ).rect.height;
    expect(profileHeight(716)).toBe(764);
    expect(profileHeight(715)).toBe(763);
    expect(profileHeight(717)).toBe(764);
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
    // Hauteur utile 676 : plafond de Projets 45 % arrondi (304), XP le reste (360).
    const layout = mosaic({ width: 1200, height: 700 });
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 420, 676),
      experience: r(444, 12, 352, 360),
      projects: r(444, 384, 352, 304),
      ai: r(808, 12, 380, 424),
      recommendations: r(808, 448, 380, 240),
    });
  });

  it('donne son plafond à l’IA non mesurée et remplit une hauteur impaire sans trou ni recouvrement', () => {
    const layout = mosaic({ width: 1280, height: 789 });
    const { ai, recommendations, profile, experience, projects } = rects(layout);
    expect(ai).toEqual(r(888, 12, 380, 513));
    expect(recommendations).toEqual(r(888, 537, 380, 240));
    expect(recommendations.y + recommendations.height).toBe(789 - GAP);
    expect(profile.y + profile.height).toBe(789 - GAP);
    // Colonne centrale : XP, gouttière, Projets (plafond de 45 % de 765 arrondi : 344), marge basse.
    expect(experience.y + experience.height + GAP).toBe(projects.y);
    expect(projects.y + projects.height).toBe(789 - GAP);
  });

  it('grand écran 1440×900 : zone de 1440 px, XP de 592 px', () => {
    // Hauteur utile 820 : plafond de Projets 45 % (369), XP le reste (439).
    const layout = mosaic({ width: 1440, height: 844 });
    expect(layout.area).toEqual(r(0, 0, 1440, 844));
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 420, 820),
      experience: r(444, 12, 592, 439),
      projects: r(444, 463, 592, 369),
      ai: r(1048, 12, 380, 568),
      recommendations: r(1048, 592, 380, 240),
    });
  });

  it('Full HD 1920×1080 : zone plafonnée à 1440 px et centrée', () => {
    // Hauteur utile 1000 : plafond de Projets 45 % (450), XP le reste (538).
    const layout = mosaic({ width: 1920, height: 1024 });
    expect(layout.area).toEqual(r(240, 0, 1440, 1024));
    expect(rects(layout)).toEqual({
      profile: r(252, 12, 420, 1000),
      experience: r(684, 12, 592, 538),
      projects: r(684, 562, 592, 450),
      ai: r(1288, 12, 380, 748),
      recommendations: r(1288, 772, 380, 240),
    });
  });

  it('écran 3440×1440 : même zone de 1440 px, décalée de 1000 px', () => {
    const layout = mosaic({ width: 3440, height: 1384 });
    expect(layout.area).toEqual(r(1000, 0, 1440, 1384));
    expect(tile(layout, 'profile').rect.x).toBe(1012);
    expect(tile(layout, 'ai').rect.x).toBe(2048);
  });

  it('arrondit le décalage de la zone centrée', () => {
    expect(mosaic({ width: 1921, height: 1000 }).area.x).toBe(241);
    expect(mosaic({ width: 1920, height: 1000 }).area.x).toBe(240);
  });

  it('zone très basse : aucune hauteur négative, le Profil garde la hauteur utile', () => {
    // Hauteur utile de 76 px : plafond de l'IA négatif, ramené à 0 ; le Profil plafonné à 76 px ;
    // Projets à son plafond de 45 % arrondi (34), XP sur le reste (30).
    const layout = mosaic(
      { width: 1280, height: 100 },
      { contentHeight: heights({ profile: 300, ai: 300 }) },
    );
    expect(tile(layout, 'profile').rect).toEqual(r(12, 12, 420, 76));
    expect(tile(layout, 'experience').rect).toEqual(r(444, 12, 432, 30));
    expect(tile(layout, 'projects').rect).toEqual(r(444, 54, 432, 34));
    expect(tile(layout, 'ai').rect).toEqual(r(888, 12, 380, 0));
    expect(tile(layout, 'recommendations').rect).toEqual(r(888, 24, 380, 64));
  });

  it('zone très basse : le Profil ne prend jamais une hauteur négative', () => {
    // Hauteur utile de −4 px (zone de 20 px, moins les deux marges) : le Profil ramené à 0.
    const layout = mosaic({ width: 1280, height: 20 });
    expect(tile(layout, 'profile').rect.height).toBe(0);
  });

  it('3 colonnes : Projets à la hauteur de son contenu quand elle tient sous le plafond', () => {
    // Plafond de 344 px (45 % de 764 arrondi) ; contenu de 200 px, plus 48 px de chrome : 248 px,
    // XP prend le reste de la colonne centrale (504 px).
    const layout = mosaic(
      { width: 1280, height: 788 },
      { contentHeight: heights({ projects: 200 }) },
    );
    expect(tile(layout, 'projects').rect).toEqual(r(444, 528, 432, 248));
    expect(tile(layout, 'experience').rect.height).toBe(504);
  });
});

describe('mosaïque 2 colonnes', () => {
  // D86 (taille non dessinée par les planches) : la rangée IA + Recos prend 44 % de la hauteur utile ;
  // la colonne centrale (XP + Projets) les 56 % moins une gouttière, Projets à la hauteur de son
  // contenu plafonnée à 45 % de cette colonne, XP prend le reste. Les parts sont exactes, non
  // arrondies au pixel : les tuiles partagent leurs bords, sans trou ni recouvrement.

  it('portable 1024×768 : Profil seul à gauche (360 px), XP et Projets au centre, IA et Recos dessous', () => {
    // Hauteur utile 688 : rangée du bas 44 % ; colonne centrale 56 % moins une gouttière, plafond de
    // Projets 45 % arrondi (non mesurée), XP le reste.
    const { lower, middle, cap } = twoColumns(688);
    const experience = middle - GAP - cap;
    const layout = mosaic({ width: 1024, height: 712 });
    expect(rects(layout)).toEqual({
      profile: r(12, 12, 360, 688),
      experience: r(384, 12, 628, experience),
      projects: r(384, GAP + experience + GAP, 628, cap),
      ai: r(384, GAP + middle + GAP, 308, lower),
      recommendations: r(704, GAP + middle + GAP, 308, lower),
    });
    expect(layout.area).toEqual(r(0, 0, 1024, 712));
  });

  it('mesure le Profil à 357 px (SPEC v7 § 4.1) et Projets à la colonne, jamais l’IA ni Recos', () => {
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
    // Projets mesurée : 100 + 48 = 148 sous le plafond ; XP le reste, rangée du bas inchangée.
    const { lower, middle, cap } = twoColumns(688);
    const projects = Math.min(cap, 148);
    const experience = middle - GAP - projects;
    expect(tile(layout, 'profile').rect).toEqual(r(12, 12, 360, 148));
    expect(tile(layout, 'projects').rect).toEqual(r(384, GAP + experience + GAP, 628, projects));
    expect(tile(layout, 'ai').rect).toEqual(r(384, GAP + middle + GAP, 308, lower));
    expect(asked).toEqual([
      ['profile', 357],
      ['projects', 625],
    ]);
  });

  it('remplit exactement la zone, au pixel près, pour des hauteurs et largeurs impaires', () => {
    const layout = mosaic({ width: 1101, height: 701 });
    const { experience, projects, ai, recommendations, profile } = rects(layout);
    expect(experience.y + experience.height + GAP).toBe(projects.y);
    expect(projects.y + projects.height + GAP).toBe(ai.y);
    expect(ai.y + ai.height).toBe(701 - GAP);
    expect(ai.x + ai.width + GAP).toBe(recommendations.x);
    expect(recommendations.x + recommendations.width).toBe(1101 - GAP);
    expect(ai.width).toBe(Math.round((1101 - 408) / 2));
    expect(recommendations.width).toBe(1101 - 408 - ai.width);
    expect(profile.y + profile.height).toBe(701 - GAP);
  });

  it('zone très basse : la colonne centrale et Projets ne prennent jamais une hauteur négative', () => {
    // Hauteur utile de 16 px (zone de 40 px) : la rangée du bas mangé toute la colonne centrale,
    // ramenée à 0 ; Projets à son plafond nul, XP aussi.
    const layout = mosaic({ width: 1024, height: 40 });
    expect(tile(layout, 'projects').rect.height).toBe(0);
    expect(tile(layout, 'experience').rect.height).toBe(0);
  });
});

describe('tuile agrandie avec colonne latérale (desktop)', () => {
  it('XP agrandie à 1280×788 : tuile de 868 px à gauche, les quatre autres en aperçus de même hauteur (D68)', () => {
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

  it('accepte la colonne latérale à 340 px exactement, la refuse à 339 px', () => {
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

  it('IA agrandie sur toute la hauteur : Profil, XP, Projets et Recos en aperçus dans cet ordre', () => {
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

  it('chaque tuile agrandie : les quatre autres en aperçus dans l’ordre des sections, sans trou (D68)', () => {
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

  it('XP agrandie : le Profil garde le haut de la colonne, Projets, IA et Recos dessous dans cet ordre', () => {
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

  it('XP, IA et Projets agrandies ignorent la hauteur de leur contenu : toujours pleine hauteur', () => {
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
    // Profil, IA et Projets sont aussi mesurés à leur largeur de mosaïque (leur place si la tuile
    // redevient réduite).
    expect(asked).toEqual([
      ['profile', 417],
      ['ai', 377],
      ['projects', 429],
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

describe('Profil agrandi : les autres dans la colonne latérale (SPEC v7 § 4.4, D68)', () => {
  // Contenu du Profil à 865 px : 250 px, plus 48 px de chrome.
  const profileContent = heights({ profile: 250 });

  it('Profil agrandi à la hauteur de son contenu : XP, Projets, IA et Recos en aperçus dans cet ordre', () => {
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

  it('Profil agrandi trop haut : plafonné à la hauteur utile', () => {
    const layout = mosaic(
      { width: 1280, height: 788 },
      { expanded: 'profile', contentHeight: heights({ profile: 900 }) },
    );
    expect(tile(layout, 'profile')).toMatchObject({
      placement: 'expanded',
      rect: r(12, 12, 868, 764),
    });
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

  it('sans colonne latérale (1024×712) : le Profil agrandi centré, les autres poussées', () => {
    const profile = mosaic(
      { width: 1024, height: 712 },
      { expanded: 'profile', contentHeight: profileContent },
    );
    expect(tile(profile, 'profile')).toMatchObject({
      placement: 'expanded',
      rect: r(78, 12, 868, 298),
    });
    for (const id of ['experience', 'projects', 'ai', 'recommendations'] as const) {
      expect(tile(profile, id), id).toMatchObject({
        placement: 'pushed',
        push: 'right',
        visible: false,
      });
    }
  });
});

describe('tuile agrandie sans place latérale (poussée)', () => {
  it('XP agrandie à 1024×768 : tuile centrée, les autres sortent par la gauche, le bas et la droite', () => {
    // 868 px de large, centrée. Mosaïque 2 colonnes (D86) : XP, Projets au plafond, rangée du bas.
    const { lower, middle, cap } = twoColumns(688);
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'experience' });
    expect(tile(layout, 'experience')).toMatchObject({
      placement: 'expanded',
      visible: true,
      rect: r(78, 12, 868, 688),
    });
    expect(tile(layout, 'profile')).toEqual({
      id: 'profile',
      rect: r(-360, 12, 360, 688),
      visible: false,
      placement: 'pushed',
      push: 'left',
    });
    expect(tile(layout, 'projects')).toEqual({
      id: 'projects',
      rect: r(384, 712, 628, cap),
      visible: false,
      placement: 'pushed',
      push: 'bottom',
    });
    expect(tile(layout, 'ai')).toEqual({
      id: 'ai',
      rect: r(384, 712, 308, lower),
      visible: false,
      placement: 'pushed',
      push: 'bottom',
    });
    expect(tile(layout, 'recommendations')).toEqual({
      id: 'recommendations',
      rect: r(1024, GAP + middle + GAP, 308, lower),
      visible: false,
      placement: 'pushed',
      push: 'right',
    });
  });

  it('IA agrandie à 1024 : XP et Projets sortent par le haut, le Profil par la gauche, Recos par la droite', () => {
    const { middle, cap } = twoColumns(688);
    const experience = middle - GAP - cap;
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'ai' });
    expect(tile(layout, 'experience')).toMatchObject({
      push: 'top',
      rect: r(384, -experience, 628, experience),
    });
    expect(tile(layout, 'projects')).toMatchObject({ push: 'top', rect: r(384, -cap, 628, cap) });
    expect(tile(layout, 'profile').push).toBe('left');
    expect(tile(layout, 'recommendations').push).toBe('right');
    expect(tile(layout, 'ai').rect).toEqual(r(78, 12, 868, 688));
  });

  it('Recos agrandie à 1024 : toutes les autres sortent par la gauche', () => {
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'recommendations' });
    for (const id of ['profile', 'experience', 'projects', 'ai'] as const) {
      expect(tile(layout, id), id).toMatchObject({
        placement: 'pushed',
        visible: false,
        push: 'left',
      });
    }
    expect(tile(layout, 'recommendations').rect).toEqual(r(78, 12, 868, 688));
  });

  it('Profil agrandi à 1024 sans contenu mesuré : XP, Projets, IA et Recos sortent par la droite', () => {
    const layout = mosaic({ width: 1024, height: 712 }, { expanded: 'profile' });
    for (const id of ['experience', 'projects', 'ai', 'recommendations'] as const) {
      expect(tile(layout, id), id).toMatchObject({ placement: 'pushed', push: 'right' });
    }
    expect(tile(layout, 'profile').rect).toEqual(r(78, 12, 868, 688));
  });

  it('3 colonnes sans place latérale (1200 px) : Recos sort sous l’IA, l’IA au-dessus de Recos', () => {
    const iaMax = mosaic({ width: 1200, height: 700 }, { expanded: 'ai' });
    expect(tile(iaMax, 'recommendations')).toMatchObject({
      push: 'bottom',
      rect: r(808, 700, 380, 240),
    });
    expect(tile(iaMax, 'experience').push).toBe('left');
    expect(tile(iaMax, 'projects').push).toBe('left');
    expect(tile(iaMax, 'profile').push).toBe('left');
    const recosMax = mosaic({ width: 1200, height: 700 }, { expanded: 'recommendations' });
    expect(tile(recosMax, 'ai')).toMatchObject({ push: 'top', rect: r(808, -424, 380, 424) });
  });

  it('3 colonnes sans place latérale : XP agrandie, le Profil à gauche, Projets en bas, IA et Recos à droite', () => {
    const layout = mosaic({ width: 1200, height: 700 }, { expanded: 'experience' });
    expect(tile(layout, 'profile')).toMatchObject({ push: 'left', rect: r(-420, 12, 420, 676) });
    expect(tile(layout, 'projects')).toMatchObject({ push: 'bottom', rect: r(444, 700, 352, 304) });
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
