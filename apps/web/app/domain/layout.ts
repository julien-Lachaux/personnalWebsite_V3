// Mise en page des tuiles (SPEC § 3 et § 4, COMPOSANTS « layoutService ») : fonction pure qui
// transforme la taille de la zone, la tuile agrandie et les hauteurs naturelles mesurées en
// rectangles et en visibilité. Elle ne connaît ni le DOM ni Vue : les mesures arrivent par
// `contentHeight`, le résultat se lit en pixels, l'animation reste en CSS.
//
// Référence de la géométrie : SPEC v7 § 3.3 à § 4.4 et `renderVals()` des planches
// `C-desktop-mosaique` (3 colonnes) et `C-portable-mosaique` (2 colonnes) ; en cas d'écart, la SPEC
// gagne, et les décisions de docs/05 (D41, D42) priment sur les planches (règle provisoire D52). Les tailles sont arrondies au pixel : les parts
// égales ou proportionnelles se répartissent sans trou ni recouvrement.
import type {
  Layout,
  LayoutInput,
  MosaicLayout,
  PushDirection,
  Rect,
  TabsLayout,
  TileId,
  TileLayout,
  Zone,
} from './layout-types.js';

/** Ordre de lecture des tuiles : Profil, Statut, XP, IA, Recos (SPEC v7 § 2.1, D53) ; la colonne latérale le suit. */
export const TILE_ORDER: readonly TileId[] = [
  'profile',
  'status',
  'experience',
  'ai',
  'recommendations',
];

/** Marges de la zone et gouttières entre tuiles (px). */
export const GAP = 12;
/** Largeur maximale de la zone des tuiles, centrée au-delà (SPEC § 3.5). */
export const PAGE_MAX_WIDTH = 1440;
/** Largeur de la tuile agrandie : 820 px de contenu + 2 × 24 px de marge (SPEC § 4.2). */
export const EXPANDED_MAX_WIDTH = 868;
/** Place minimale à droite de la tuile agrandie pour la colonne latérale (SPEC § 4.2). */
export const SIDE_MIN_WIDTH = 340;
/** Colonne du contenu en tablette (SPEC § 3.2). */
export const TABLET_COLUMN_WIDTH = 640;
/** Seuils de largeur (px) : tablette, mosaïque 2 colonnes, mosaïque 3 colonnes (SPEC § 3). */
export const BREAKPOINTS = { tablet: 768, portable: 1024, desktop: 1200 } as const;
/** Bordures (largeur) et barre de titre avec bordures (hauteur) autour du contenu d'une tuile. */
export const TILE_CHROME = { width: 3, height: 48 } as const;
/** Hauteur d'une tuile repliée sur sa barre de titre : décor réel de 48,5 px, arrondi au pixel (D42). */
export const FOLDED_HEIGHT = 49;
/** Hauteur laissée au Statut sous le Profil, au moins (SPEC v7 § 4.1, `statusTileMin`). */
export const STATUS_MIN_HEIGHT = 170;
/** Hauteur laissée à Recos sous l'IA, au moins (SPEC v7 § 4.3). */
export const RECOMMENDATIONS_MIN_HEIGHT = 240;
/** Hauteur du bouton « Explorer » sur une ligne, au pied de la tuile IA (SPEC v7 § 4.3). */
export const AI_BUTTON_HEIGHT = 46;
/** Marges du pied de la tuile IA autour du bouton : 10 px au-dessus, 16 px dessous (SPEC v7 § 4.3). */
export const AI_FOOTER_SPACE = 26;
/**
 * Hauteur ajoutée à la hauteur naturelle de l'IA en mosaïque 3 colonnes avec un bouton sur une ligne
 * (SPEC v7 § 4.3) ; un bouton mesuré plus haut l'agrandit d'autant (L113-01).
 */
export const AI_EXTRA_HEIGHT = AI_BUTTON_HEIGHT + AI_FOOTER_SPACE;

/** Largeur de la colonne du Profil et du Statut, selon le nombre de colonnes (SPEC v7 § 3.3 et § 3.4). */
const PROFILE_WIDTH = { 2: 360, 3: 420 } as const;
/** Colonne de droite de la mosaïque 3 colonnes : IA puis Recos (SPEC § 3.4). */
const RIGHT_COLUMN_WIDTH = 380;
/** Part de la hauteur de XP en mosaïque 2 colonnes ; IA et Recos prennent le reste (SPEC § 3.3). */
const PORTABLE_EXPERIENCE_SHARE = 0.56;

/** Tuile qui peut se poser sous la tuile agrandie : Profil et Statut forment la paire (SPEC v7 § 4.4). */
function stackPartner(target: TileId): TileId | undefined {
  if (target === 'profile') return 'status';
  return target === 'status' ? 'profile' : undefined;
}

/** Tuiles agrandies sur toute la hauteur, quel que soit leur contenu : XP et IA (SPEC v7 § 4.4). */
function fullHeight(target: TileId): boolean {
  return target === 'experience' || target === 'ai';
}

/** Rang `index` d'une division de `total` en `count` parts égales, arrondies sans trou. */
function equalSlice(total: number, count: number, index: number): { offset: number; size: number } {
  const offset = Math.round((total * index) / count);
  return { offset, size: Math.round((total * (index + 1)) / count) - offset };
}

function tilesFrom(build: (id: TileId) => TileLayout): Record<TileId, TileLayout> {
  return {
    profile: build('profile'),
    status: build('status'),
    experience: build('experience'),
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

/** Hauteurs de la mosaïque qui dépendent des contenus mesurés. */
interface MosaicHeights {
  profile: number;
  status: number;
  /** Hauteur de l'IA en 3 colonnes. */
  ai: number;
}

/** Rectangles de la mosaïque (aucune tuile agrandie), dans le repère de la zone. */
function mosaicRects(columns: 2 | 3, area: Rect, heights: MosaicHeights): Record<TileId, Rect> {
  const left = area.x + GAP;
  const right = area.x + area.width - GAP;
  const height = area.height - 2 * GAP;
  const profileWidth = PROFILE_WIDTH[columns];
  const middleX = left + profileWidth + GAP;
  // Colonne gauche : le Profil en haut, le Statut 12 px dessous (SPEC v7 § 4.1 et § 4.2).
  const profile = { x: left, y: GAP, width: profileWidth, height: heights.profile };
  const status = {
    x: left,
    y: GAP + heights.profile + GAP,
    width: profileWidth,
    height: heights.status,
  };

  if (columns === 3) {
    // Colonne droite : l'IA en haut, Recos sur la hauteur restante (SPEC v7 § 4.3).
    const rightX = right - RIGHT_COLUMN_WIDTH;
    const aiHeight = heights.ai;
    return {
      profile,
      status,
      experience: { x: middleX, y: GAP, width: rightX - GAP - middleX, height },
      ai: { x: rightX, y: GAP, width: RIGHT_COLUMN_WIDTH, height: aiHeight },
      recommendations: {
        x: rightX,
        y: GAP + aiHeight + GAP,
        width: RIGHT_COLUMN_WIDTH,
        height: height - GAP - aiHeight,
      },
    };
  }

  // 2 colonnes : XP en haut à droite, IA et Recos dessous, côte à côte (SPEC v7 § 3.3).
  const experienceHeight = Math.round((height - GAP) * PORTABLE_EXPERIENCE_SHARE);
  const lowerY = GAP + experienceHeight + GAP;
  const lowerHeight = height - GAP - experienceHeight;
  const lowerWidth = right - middleX - GAP;
  const ai = equalSlice(lowerWidth, 2, 0);
  const recommendations = equalSlice(lowerWidth, 2, 1);
  return {
    profile,
    status,
    experience: { x: middleX, y: GAP, width: right - middleX, height: experienceHeight },
    ai: { x: middleX, y: lowerY, width: ai.size, height: lowerHeight },
    recommendations: {
      x: middleX + recommendations.offset + GAP,
      y: lowerY,
      width: recommendations.size,
      height: lowerHeight,
    },
  };
}

/** Côté de sortie de `tile` quand `target` est agrandie : selon sa colonne, puis sa rangée. */
function pushDirection(tile: Rect, target: Rect): PushDirection {
  const horizontal = Math.sign(tile.x - target.x);
  if (horizontal === 1) return 'right';
  if (horizontal === -1) return 'left';
  return Math.sign(tile.y - target.y) === -1 ? 'top' : 'bottom';
}

/** La tuile à la même place sur l'autre axe, mais entièrement hors de la zone. */
function pushedOut(rect: Rect, direction: PushDirection, zone: Zone): Rect {
  switch (direction) {
    case 'left':
      return { ...rect, x: -rect.width };
    case 'right':
      return { ...rect, x: zone.width };
    case 'top':
      return { ...rect, y: -rect.height };
    case 'bottom':
      return { ...rect, y: zone.height };
  }
}

interface MosaicContext {
  zone: Zone;
  area: Rect;
  /** Largeur et hauteur disponibles à l'intérieur des marges. */
  innerWidth: number;
  innerHeight: number;
  mosaic: Record<TileId, Rect>;
  /**
   * Hauteur naturelle (contenu + barre de titre et bordures) à la largeur de tuile donnée ;
   * `Infinity` tant que le contenu n'est pas mesuré : la tuile prend alors toute la hauteur et
   * ne tient jamais dans une pile.
   */
  natural: (tile: TileId, tileWidth: number, expanded: boolean) => number;
}

/** Tuile agrandie, tuile empilée dessous, colonne latérale ou tuiles poussées hors zone. */
function expandedTiles(context: MosaicContext, target: TileId): Record<TileId, TileLayout> {
  const { zone, area, innerWidth, innerHeight, mosaic, natural } = context;
  const tileWidth = Math.min(innerWidth, EXPANDED_MAX_WIDTH);
  const sideWidth = innerWidth - tileWidth - GAP;
  const hasSide = sideWidth >= SIDE_MIN_WIDTH;
  const left = area.x + GAP;
  const x = hasSide ? left : left + Math.round((innerWidth - tileWidth) / 2);

  // XP et IA prennent toute la hauteur ; les autres, la hauteur de leur contenu si elle tient.
  const targetNatural = fullHeight(target) ? Infinity : natural(target, tileWidth, true);
  const height = Math.min(innerHeight, targetNatural);

  // Profil et Statut se posent l'un sous l'autre quand les deux tiennent en entier (SPEC v7 § 4.4).
  const stackedPartner = (): { id: TileId; height: number } | undefined => {
    const id = stackPartner(target);
    if (id === undefined) return undefined;
    const partnerNatural = natural(id, tileWidth, false);
    return targetNatural + GAP + partnerNatural <= innerHeight
      ? { id, height: partnerNatural }
      : undefined;
  };
  const stacked = stackedPartner();

  const others = TILE_ORDER.filter((id) => id !== target && id !== stacked?.id);
  const sideX = left + tileWidth + GAP;
  // D42 : une seule tuile reste ouverte en haut de la colonne latérale, sur toute la hauteur libérée :
  // XP, ou le Profil quand XP est elle-même agrandie. Les autres se replient en dessous, sur leur
  // barre de titre, dans l'ordre des sections.
  const sideTop: TileId = target === 'experience' ? 'profile' : 'experience';
  const folded = others.filter((id) => id !== sideTop);
  const foldedBlock = folded.length * (FOLDED_HEIGHT + GAP);
  const sideTopHeight = Math.max(0, innerHeight - foldedBlock);

  const layoutOf = (id: TileId): TileLayout => {
    if (id === target) {
      return {
        id,
        rect: { x, y: GAP, width: tileWidth, height },
        visible: true,
        placement: 'expanded',
        push: null,
      };
    }
    if (id === stacked?.id) {
      const rect = { x, y: GAP + height + GAP, width: tileWidth, height: stacked.height };
      return { id, rect, visible: true, placement: 'stacked', push: null };
    }
    if (hasSide) {
      if (id === sideTop) {
        const rect = { x: sideX, y: GAP, width: sideWidth, height: sideTopHeight };
        return { id, rect, visible: true, placement: 'side', push: null };
      }
      const rect = {
        x: sideX,
        y: GAP + sideTopHeight + GAP + folded.indexOf(id) * (FOLDED_HEIGHT + GAP),
        width: sideWidth,
        height: FOLDED_HEIGHT,
      };
      return { id, rect, visible: true, placement: 'folded', push: null };
    }
    const direction = pushDirection(mosaic[id], mosaic[target]);
    return {
      id,
      rect: pushedOut(mosaic[id], direction, zone),
      visible: false,
      placement: 'pushed',
      push: direction,
    };
  };

  return tilesFrom(layoutOf);
}

function mosaicLayout(input: LayoutInput): MosaicLayout {
  const { zone, expanded, contentHeight, aiButtonHeight } = input;
  const columns = zone.width >= BREAKPOINTS.desktop ? 3 : 2;
  const areaWidth = Math.min(zone.width, PAGE_MAX_WIDTH);
  const area: Rect = {
    x: Math.round((zone.width - areaWidth) / 2),
    y: 0,
    width: areaWidth,
    height: zone.height,
  };
  const innerWidth = areaWidth - 2 * GAP;
  const innerHeight = zone.height - 2 * GAP;
  const natural = (tile: TileId, tileWidth: number, expanded: boolean): number => {
    const content = contentHeight(tile, tileWidth - TILE_CHROME.width, expanded);
    return content === undefined ? Infinity : content + TILE_CHROME.height;
  };

  // SPEC v7 § 4.1 et § 4.2, aux deux tailles de mosaïque : le Profil à la hauteur de son contenu,
  // plafonnée pour laisser 170 px au Statut ; le Statut à la hauteur du sien, plafonnée à la place
  // restante de la colonne. Sans mesure, chacun prend son plafond.
  const columnWidth = PROFILE_WIDTH[columns];
  const profileCap = Math.max(0, innerHeight - GAP - STATUS_MIN_HEIGHT);
  const profileHeight = Math.min(profileCap, natural('profile', columnWidth, false));
  const statusCap = Math.max(0, innerHeight - profileHeight - GAP);
  const statusHeight = Math.min(statusCap, natural('status', columnWidth, false));
  // SPEC v7 § 4.3 (3 colonnes) : l'IA à la hauteur de son contenu plus le pied du bouton « Explorer »
  // (72 px sur une ligne ; sa hauteur mesurée plus 26 px, L113-01), arrondie au pixel supérieur et
  // plafonnée pour laisser 240 px à Recos ; sans mesure du contenu, son plafond (comme le Profil).
  const aiNatural = columns === 3 ? natural('ai', RIGHT_COLUMN_WIDTH, false) : Infinity;
  const aiCap = Math.max(0, innerHeight - GAP - RECOMMENDATIONS_MIN_HEIGHT);
  const aiButton = (): number =>
    aiButtonHeight?.(RIGHT_COLUMN_WIDTH - TILE_CHROME.width) ?? AI_BUTTON_HEIGHT;
  const aiHeight =
    aiNatural === Infinity
      ? aiCap
      : Math.min(aiCap, Math.ceil(aiNatural + aiButton() + AI_FOOTER_SPACE));
  const mosaic = mosaicRects(columns, area, {
    profile: profileHeight,
    status: statusHeight,
    ai: aiHeight,
  });
  const context: MosaicContext = { zone, area, innerWidth, innerHeight, mosaic, natural };

  const tiles =
    expanded === null
      ? tilesFrom((id) => ({
          id,
          rect: mosaic[id],
          visible: true,
          placement: 'mosaic',
          push: null,
        }))
      : expandedTiles(context, expanded);

  return { mode: 'mosaic', columns, area, expanded, tiles };
}

/**
 * Vrai quand la tuile `id` prend la hauteur de son contenu rendu, en CSS, plafonnée à la hauteur
 * disponible, au lieu de la hauteur de son rectangle : le Statut agrandi (L110-01, SPEC v7 § 4.4). Sa
 * hauteur ne dépend ainsi d'aucune mesure (polices chargées après coup, contenu qui change) ; le
 * rectangle calculé reste le point de départ et d'arrivée de l'animation.
 */
export function contentSized(layout: MosaicLayout, id: TileId): boolean {
  return id === 'status' && layout.tiles[id].placement === 'expanded';
}

/**
 * Mise en page pour une zone et un état. En dessous de 1024 px : une section à la fois
 * (`tabs`, mobile < 768 px, tablette ensuite). À partir de 1024 px : mosaïque, 2 colonnes jusqu'à
 * 1199 px, 3 colonnes ensuite, zone plafonnée à 1440 px et centrée.
 */
export function computeLayout(input: LayoutInput): Layout {
  return input.zone.width < BREAKPOINTS.portable
    ? tabsLayout(input.zone.width)
    : mosaicLayout(input);
}
