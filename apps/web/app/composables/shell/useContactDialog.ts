// Ouverture de la fiche `contact.sh` (D87) : le bouton « Lancer l'entretien » reste un lien `mailto:`
// (repli sans JavaScript) ; une fois la page montée, un clic ou Entrée ouvre la fiche à la place.
// L'état est le bouton qui l'a ouverte (`null` : fiche fermée), pour lui rendre le focus.
import { shallowRef, type Ref } from 'vue';
import { useState } from '#imports';

export interface ContactDialogState {
  /** Bouton qui a ouvert la fiche ; `null` quand elle est fermée. */
  readonly opener: Ref<HTMLElement | null>;
  /** Clic sur un bouton de contact. */
  readonly open: (event: MouseEvent) => void;
}

export function useContactDialog(): ContactDialogState {
  // Référence superficielle : un élément du DOM ne doit pas être enveloppé par la réactivité.
  const opener = useState('contact-opener', () => shallowRef<HTMLElement | null>(null));
  return {
    opener,
    open(event) {
      // Clic modifié ou autre bouton de la souris : le navigateur garde la main sur le lien.
      const { button, metaKey, ctrlKey, shiftKey, altKey } = event;
      if (button !== 0 || metaKey || ctrlKey || shiftKey || altKey) return;
      event.preventDefault();
      opener.value = event.currentTarget as HTMLElement;
    },
  };
}
