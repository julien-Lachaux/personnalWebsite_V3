// Changement de langue sans perte de contexte (WCAG 3.2.2, 2.4.3) : le lien du sélecteur de langue mène à
// la même page dans l'autre langue, que Nuxt monte à neuf (autre route). Sans relais, la coquille
// repartirait de la vue d'ensemble et de l'onglet Profil, et le focus clavier retomberait sur `<body>`.
//
// - La coquille recopie sa vue (tuile agrandie, onglet) dans un état de Nuxt (`useState`, partagé entre
//   les deux pages) à chaque changement ; le lien de langue marque le changement (`start`).
// - La nouvelle coquille reprend cette vue seulement après un changement de langue (`takeView`) : un
//   chargement ou une autre navigation repart de la vue d'ensemble.
// - Le nouveau sélecteur de langue reprend le focus (`takeFocus`), là où il était avant le changement.
import { useState } from '#imports';

import { type SectionId } from './sections.js';

/** Vue de la coquille gardée d'une langue à l'autre. */
export interface ShellView {
  /** Tuile agrandie (bureau) ; `null` : vue d'ensemble. */
  active: SectionId | null;
  /** Onglet affiché (mobile et tablette). */
  tab: SectionId;
}

interface LocaleSwitchState {
  /** Dernière vue de la coquille. */
  view: ShellView | null;
  /** Un changement de langue est en cours : la prochaine coquille reprend `view`. */
  viewPending: boolean;
  /** Le prochain sélecteur de langue monté reprend le focus. */
  focusPending: boolean;
}

export const LOCALE_SWITCH_STATE_KEY = 'shell-locale-switch';

export interface UseLocaleSwitch {
  /** Le lien de langue est activé : la vue et le focus passent à la page de l'autre langue. */
  start: () => void;
  /** Recopie la vue courante de la coquille. */
  keepView: (view: ShellView) => void;
  /** Vue à reprendre après un changement de langue, une seule fois ; `null` sinon. */
  takeView: () => ShellView | null;
  /** Vrai une seule fois après un changement de langue : le sélecteur reprend le focus. */
  takeFocus: () => boolean;
}

export function useLocaleSwitch(): UseLocaleSwitch {
  const state = useState<LocaleSwitchState>(LOCALE_SWITCH_STATE_KEY, () => ({
    view: null,
    viewPending: false,
    focusPending: false,
  }));

  return {
    start: () => {
      state.value.viewPending = true;
      state.value.focusPending = true;
    },
    keepView: (view) => {
      state.value.view = { ...view };
    },
    takeView: () => {
      if (!state.value.viewPending) return null;
      state.value.viewPending = false;
      return state.value.view;
    },
    takeFocus: () => {
      if (!state.value.focusPending) return false;
      state.value.focusPending = false;
      return true;
    },
  };
}
