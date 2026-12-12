// Types de la mise en page des tuiles (`layout.ts`). Types seuls : aucun code exécutable.

/** Les cinq sections (SPEC v7 § 2.1, D53). */
export type TileId = 'profile' | 'status' | 'experience' | 'ai' | 'recommendations';

/** Rectangle en pixels, dans le repère de la zone des tuiles (origine en haut à gauche). */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Zone disponible : la largeur de la fenêtre et la hauteur sous la barre du haut. */
export interface Zone {
  width: number;
  height: number;
}

/**
 * Hauteur (px) du contenu d'une tuile, hors barre de titre et bordures, composé à la largeur
 * intérieure donnée ; `undefined` tant que la mesure n'est pas faite (la tuile prend alors toute la
 * hauteur et l'empilement est écarté). `expanded` : hauteur de la tuile agrandie elle-même, dont le
 * contenu peut changer de forme (Statut complet, L107-01 et RC106-1) ; faux partout ailleurs (vue
 * d'ensemble, tuile empilée dessous).
 */
export type ContentHeight = (
  tile: TileId,
  innerWidth: number,
  expanded: boolean,
) => number | undefined;

/**
 * Hauteur (px, boîte de bordure) du bouton « Explorer » du pied de la tuile IA quand le contenu est
 * composé à `innerWidth` px ; `undefined` : pas de bouton mesuré (L113-01).
 */
export type AiButtonHeight = (innerWidth: number) => number | undefined;

export interface LayoutInput {
  zone: Zone;
  /** Tuile agrandie, ou `null` pour la mosaïque (ignoré hors mosaïque). */
  expanded: TileId | null;
  contentHeight: ContentHeight;
  /** Bouton du pied de la tuile IA, en mosaïque 3 colonnes ; absent : une ligne (46 px). */
  aiButtonHeight?: AiButtonHeight;
}

/**
 * - `mosaic` : place de la mosaïque ;
 * - `expanded` : tuile agrandie ;
 * - `stacked` : Profil ou Statut posé sous l'autre, à la même largeur (SPEC v7 § 4.4) ;
 * - `side` : colonne latérale à droite de la tuile agrandie (XP, ou le Profil quand XP est agrandie, qui prend la hauteur libérée) ;
 * - `folded` : tuile de la colonne latérale repliée en bas sur sa seule barre de titre (D42) ;
 * - `pushed` : sortie de la zone (invisible, non focalisable).
 */
export type Placement = 'mosaic' | 'expanded' | 'stacked' | 'side' | 'folded' | 'pushed';

/** Côté de la zone par lequel une tuile est poussée. */
export type PushDirection = 'left' | 'right' | 'top' | 'bottom';

export interface TileLayout {
  id: TileId;
  rect: Rect;
  /** Faux pour une tuile poussée hors zone : `visibility: hidden` après l'animation, `inert`. */
  visible: boolean;
  placement: Placement;
  /** Côté de sortie d'une tuile `pushed`, sinon `null`. */
  push: PushDirection | null;
}

/** Une section à la fois (mobile) ou une colonne centrée (tablette). */
export interface TabsLayout {
  mode: 'tabs';
  device: 'mobile' | 'tablet';
  /** Colonne du contenu : toute la largeur (mobile) ou 640 px centrés (tablette). */
  column: { x: number; width: number };
}

export interface MosaicLayout {
  mode: 'mosaic';
  /** 2 colonnes de 1024 à 1199 px, 3 colonnes à partir de 1200 px. */
  columns: 2 | 3;
  /** Zone des tuiles, plafonnée à 1440 px et centrée ; marges et gouttières comprises. */
  area: Rect;
  expanded: TileId | null;
  tiles: Record<TileId, TileLayout>;
}

export type Layout = TabsLayout | MosaicLayout;
