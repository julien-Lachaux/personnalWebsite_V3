// Types de la mise en page du bureau (`layout.ts`). Types seuls : aucun code exécutable.

/**
 * Les sections (SPEC v8 § V8-1 et § V8-2, D72, D73) : Statut n'en est plus une, son contenu passe au
 * Profil ; Projets est la cinquième section (D74, carte 155), entre XP et IA.
 */
export type TileId = 'profile' | 'experience' | 'projects' | 'ai' | 'recommendations';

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
 * hauteur). Depuis D93, le contenu garde toujours la même forme.
 */
export type ContentHeight = (tile: TileId, innerWidth: number) => number | undefined;

export interface LayoutInput {
  zone: Zone;
  /** Section ouverte : il y en a toujours une, le Profil au chargement (D93). */
  expanded: TileId;
  contentHeight: ContentHeight;
}

/**
 * - `expanded` : section ouverte ;
 * - `side` : aperçu dans la colonne latérale à droite de la section ouverte : les quatre autres tuiles,
 *   de même hauteur, dans l'ordre des sections (D68) ;
 * - `pushed` : sortie de la zone (invisible, non focalisable).
 */
export type Placement = 'expanded' | 'side' | 'pushed';

/** Côté de la zone par lequel une tuile est poussée (D93). */
export type PushDirection = 'left' | 'right';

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
  /** Zone des tuiles, plafonnée à 1440 px et centrée ; marges et gouttières comprises. */
  area: Rect;
  expanded: TileId;
  tiles: Record<TileId, TileLayout>;
}

export type Layout = TabsLayout | MosaicLayout;
