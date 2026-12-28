// Tabulation dans la mosaïque quand une section est ouverte (RA-2, WCAG 2.4.3, D93). L'ordre du
// document reste celui des sections (D73) : déplacer les tuiles dans le DOM
// les démonterait ou couperait leur animation. Tab et Maj+Tab suivent donc l'ordre visuel des tuiles
// (`visualTileOrder`) aux seules frontières de tuile ; à l'intérieur d'une tuile, le navigateur garde la
// main.
//
// - Au dernier (premier) arrêt d'une tuile : le focus va au premier (dernier) arrêt de la tuile suivante
//   (précédente) dans l'ordre visuel.
// - Au bout de cet ordre : le focus est posé sur le dernier (premier) arrêt de la mosaïque dans l'ordre du
//   document, sans défilement, et la tabulation du navigateur continue de là, hors de la mosaïque.
// - En entrant dans la mosaïque par Tab (Maj+Tab) depuis l'extérieur : le focus va au premier (dernier)
//   arrêt dans l'ordre visuel. Une entrée par un autre moyen (clic, onglet de la barre du haut) ne change
//   pas.
import { onBeforeUnmount, onMounted, type Ref } from 'vue';

import { nextTile, visualTileOrder, type TabDirection } from '../../domain/focus-order.js';
import type { MosaicLayout, TileId } from '../../domain/layout-types.js';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]',
].join(', ');

/** `checkVisibility` ou, avant Safari 17.4 (D91) : une boîte affichée et `visibility` à `visible`. */
function isShown(element: HTMLElement): boolean {
  // Lu comme une valeur inconnue sur une autre variable : le type de `element` n'est pas réduit.
  const optional = element as { checkVisibility?: unknown };
  if (typeof optional.checkVisibility === 'function') {
    return element.checkVisibility({ visibilityProperty: true });
  }
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
}

/** Arrêts de tabulation de `container`, dans l'ordre du document : affichés, hors zone inerte. */
export function tabStops(container: Element): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => element.tabIndex >= 0 && element.closest('[inert]') === null && isShown(element),
  );
}

export function useTileFocusOrder(
  root: Readonly<Ref<HTMLElement | null>>,
  layout: Readonly<Ref<MosaicLayout | null>>,
): void {
  /** Sens d'une tabulation partie de l'extérieur de la mosaïque, le temps que le navigateur l'applique. */
  let entering: TabDirection | null = null;

  const stopsOf = (id: TileId): HTMLElement[] =>
    tabStops(root.value!.querySelector(`[data-tile="${id}"]`)!);
  const hasStops = (id: TileId): boolean => stopsOf(id).length > 0;
  const edge = (stops: readonly HTMLElement[], direction: TabDirection): HTMLElement =>
    (direction === 1 ? stops[0] : stops.at(-1))!;

  function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const current = layout.value;
    if (current === null) return;
    const direction: TabDirection = event.shiftKey ? -1 : 1;
    const grid = root.value!;
    const active = document.activeElement!;
    // Fenêtre modale : Tab y reste, ce n'est pas une entrée dans la mosaïque (le focus rendu à la
    // fermeture serait détourné).
    if (active.closest('[aria-modal="true"]') !== null) return;
    const from = active.closest('[data-tile]');
    if (from === null) {
      entering = direction;
      setTimeout(() => {
        entering = null;
      });
      return;
    }
    const tile = from.getAttribute('data-tile') as TileId;
    const ahead =
      direction === 1 ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING;
    // Encore un arrêt dans la même tuile, dans ce sens : la tabulation du navigateur y va.
    if (stopsOf(tile).some((stop) => (active.compareDocumentPosition(stop) & ahead) !== 0)) return;

    const target = nextTile(visualTileOrder(current), tile, direction, hasStops);
    if (target === null) {
      // Bout de l'ordre visuel : départ du bord de la mosaïque dans l'ordre du document.
      edge(tabStops(grid), -direction as TabDirection).focus({ preventScroll: true });
      return;
    }
    event.preventDefault();
    edge(stopsOf(target), direction).focus();
  }

  function onFocusin(event: FocusEvent): void {
    const direction = entering;
    entering = null;
    if (direction === null) return;
    const target = nextTile(visualTileOrder(layout.value!), null, direction, hasStops);
    const stop = edge(stopsOf(target!), direction);
    if (stop !== event.target) stop.focus();
  }

  onMounted(() => {
    document.addEventListener('keydown', onKeydown);
    root.value!.addEventListener('focusin', onFocusin);
  });

  onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKeydown);
    root.value!.removeEventListener('focusin', onFocusin);
  });
}
