// Mise en page du bureau (D93) : une section toujours ouverte, le Profil au chargement. Fonction pure
// qui transforme la taille de la zone, la section ouverte et les hauteurs naturelles mesurées en
// rectangles et en visibilité. Elle ne connaît ni le DOM ni Vue : les mesures arrivent par
// `contentHeight`, le résultat se lit en pixels, l'animation reste en CSS.
//
// La géométrie de la section ouverte et de la colonne latérale reprend D68 : 868 px au plus, colonne
// d'au moins 340 px, quatre aperçus égaux, zone plafonnée à 1440 px et centrée. Sans colonne latérale,
// les autres tuiles sont poussées à gauche ou à droite selon leur ordre de section.
import type {
  Layout,
  LayoutInput,
  MosaicLayout,
  Rect,
  TabsLayout,
  TileId,
  TileLayout,
} from './layout-types.js';

/** Ordre de lecture des tuiles : Profil, XP, Projets, IA, Recos (D73, D74) ; la colonne latérale le suit. */
export const TILE_ORDER: readonly TileId[] = [
  'profile',
  'experience',
  'projects',
  'ai',
  'recommendations',
];

/** Marges de la zone et gouttières entre tuiles (px). */
export const GAP = 12;
/** Largeur maximale de la zone des tuiles, centrée au-delà (SPEC § 3.5). */
export const PAGE_MAX_WIDTH = 1440;
/** Largeur maximale de la section ouverte (SPEC § 4.2). */
export const EXPANDED_MAX_WIDTH = 868;
/** Place minimale à droite de la section ouverte pour la colonne latérale (SPEC § 4.2). */
export const SIDE_MIN_WIDTH = 340;
/** Colonne du contenu en tablette (SPEC § 3.2). */
export const TABLET_COLUMN_WIDTH = 640;
/** Seuils de largeur (px) : tablette et bureau (D93 : plus de colonnes de vue d'ensemble). */
export const BREAKPOINTS = { tablet: 768, portable: 1024 } as const;
/** Bordures (largeur) et barre de titre avec bordures (hauteur) autour du contenu d'une tuile. */
export const TILE_CHROME = { width: 3, height: 48 } as const;

/** XP, Projets et IA ouvertes occupent toute la hauteur ; Profil et Recos suivent leur contenu. */
function fullHeight(target: TileId): boolean {
  return target === 'experience' || target === 'ai' || target === 'projects';
}

/** Rang `index` d'une division de `total` en `count` parts égales, arrondies sans trou. */
function equalSlice(total: number, count: number, index: number): { offset: number; size: number } {
  const offset = Math.round((total * index) / count);
  return { offset, size: Math.round((total * (index + 1)) / count) - offset };
}

function tilesFrom(build: (id: TileId) => TileLayout): Record<TileId, TileLayout> {
  return {
    profile: build('profile'),
    experience: build('experience'),
    projects: build('projects'),
    ai: build('ai'),
    recommendations: build('recommendations'),
  };
}

function tabsLayout(width: number): TabsLayout {
  if (width < BREAKPOINTS.tablet) {
    return { mode: 'tabs', device: 'mobile', column: { x: 0, width } };
  }
  return {
    mode: 'tabs',
    device: 'tablet',
    column: { x: Math.round((width - TABLET_COLUMN_WIDTH) / 2), width: TABLET_COLUMN_WIDTH },
  };
}

/** Section ouverte, colonne latérale ou tuiles poussées hors zone (D68, D93). */
function mosaicLayout(input: LayoutInput): MosaicLayout {
  const { zone, expanded, contentHeight } = input;
  const areaWidth = Math.min(zone.width, PAGE_MAX_WIDTH);
  const area: Rect = {
    x: Math.round((zone.width - areaWidth) / 2),
    y: 0,
    width: areaWidth,
    height: zone.height,
  };
  const innerWidth = Math.max(0, areaWidth - 2 * GAP);
  const innerHeight = Math.max(0, zone.height - 2 * GAP);
  const tileWidth = Math.min(innerWidth, EXPANDED_MAX_WIDTH);
  const sideWidth = innerWidth - tileWidth - GAP;
  const hasSide = sideWidth >= SIDE_MIN_WIDTH;
  const left = area.x + GAP;
  const x = hasSide ? left : left + Math.round((innerWidth - tileWidth) / 2);

  const content = fullHeight(expanded)
    ? undefined
    : contentHeight(expanded, tileWidth - TILE_CHROME.width);
  const natural = content === undefined ? innerHeight : content + TILE_CHROME.height;
  const height = Math.min(innerHeight, natural);
  const openRect = { x, y: GAP, width: tileWidth, height };

  const others = TILE_ORDER.filter((id) => id !== expanded);
  const sideX = left + tileWidth + GAP;
  const sideSlot = (id: TileId): Rect => {
    const slice = equalSlice(innerHeight + GAP, others.length, others.indexOf(id));
    return {
      x: sideX,
      y: GAP + slice.offset,
      width: sideWidth,
      height: Math.max(0, slice.size - GAP),
    };
  };

  const layoutOf = (id: TileId): TileLayout => {
    if (id === expanded) {
      return { id, rect: openRect, visible: true, placement: 'expanded', push: null };
    }
    if (hasSide) {
      return { id, rect: sideSlot(id), visible: true, placement: 'side', push: null };
    }
    const before = TILE_ORDER.slice(0, TILE_ORDER.indexOf(expanded)).includes(id);
    const push = before ? ('left' as const) : ('right' as const);
    return {
      id,
      rect: {
        x: before ? -tileWidth : zone.width,
        y: GAP,
        width: tileWidth,
        height: innerHeight,
      },
      visible: false,
      placement: 'pushed',
      push,
    };
  };

  return { mode: 'mosaic', area, expanded, tiles: tilesFrom(layoutOf) };
}

/**
 * Mise en page pour une zone et une section ouverte. En dessous de 1024 px : une section à la fois
 * (`tabs`, mobile < 768 px, tablette ensuite). Au-delà : section ouverte et aperçus ou tuiles poussées.
 */
export function computeLayout(input: LayoutInput): Layout {
  return input.zone.width < BREAKPOINTS.portable
    ? tabsLayout(input.zone.width)
    : mosaicLayout(input);
}
