// Ouverture de la fiche `contact.sh` (D87) : le bouton « Lancer l'entretien » reste un lien `mailto:`
// (repli sans JavaScript) ; une fois la page montée, un clic ou Entrée ouvre la fiche à la place.
// L'état est le bouton qui l'a ouverte (`null` : fiche fermée), pour lui rendre le focus.
// La fiche est hors du JavaScript initial (budget D50) : chargée à la demande, et d'avance au survol, au
// focus ou au contact d'un bouton. Un chargement qui échoue rend la main au lien.
import { shallowRef, type Ref } from 'vue';
import { useState } from '#imports';

export interface ContactDialogState {
  /** Bouton qui a ouvert la fiche ; `null` quand elle est fermée. */
  readonly opener: Ref<HTMLElement | null>;
  /** La fiche, une fois chargée ; `null` avant (`ContactDialogHost` la monte). */
  readonly dialog: Readonly<Ref<object | null>>;
  /** Charge la fiche sans l'ouvrir. */
  readonly preload: () => void;
  /** Clic sur un bouton de contact. */
  readonly open: (event: MouseEvent) => void;
}

export function useContactDialog(): ContactDialogState {
  // Références superficielles : un élément du DOM ou un composant ne doit pas être enveloppé par la
  // réactivité.
  const opener = useState('contact-opener', () => shallowRef<HTMLElement | null>(null));
  const dialog = useState('contact-dialog', () => shallowRef<object | null>(null));
  const unavailable = useState('contact-dialog-unavailable', () => shallowRef(false));

  async function load(): Promise<void> {
    try {
      // Un `.vue` importé depuis un `.ts` n'a pas de type pour ESLint.
      const { default: component } = (await import('../../components/shell/ContactDialog.vue')) as {
        default: object;
      };
      dialog.value = component;
    } catch {
      // Réseau coupé, ou ancien fichier disparu après un déploiement : les liens redeviennent des liens.
      unavailable.value = true;
      // Un clic attendait la fiche : le lien est suivi, une seule fois.
      const waiting = opener.value as HTMLAnchorElement | null;
      opener.value = null;
      if (waiting) window.location.assign(waiting.href);
    }
  }

  return {
    opener,
    dialog,
    preload() {
      void load();
    },
    open(event) {
      // Clic modifié ou autre bouton de la souris : le navigateur garde la main sur le lien.
      const { button, metaKey, ctrlKey, shiftKey, altKey } = event;
      if (unavailable.value || button !== 0 || metaKey || ctrlKey || shiftKey || altKey) return;
      event.preventDefault();
      opener.value = event.currentTarget as HTMLElement;
      void load();
    },
  };
}
