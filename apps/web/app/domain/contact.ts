// Données de la fiche `contact.sh` (D87) : numéro de téléphone de la configuration publique
// (`NUXT_PUBLIC_CONTACT_PHONE`) et durée de l'état « copié ». Logique pure.

/** Durée (ms) pendant laquelle l'icône cochée reste sur la ligne après une copie. */
export const COPIED_MS = 2000;

/** Numéro admis : « + » facultatif puis chiffres, avec espaces, points ou tirets. */
const PHONE = /^\+?\d[\d .-]{4,}\d$/;

export interface PhoneNumber {
  /** Texte affiché et copié, tel que configuré. */
  readonly display: string;
  /** Liens des boutons Appeler et SMS, sans séparateur. */
  readonly tel: string;
  readonly sms: string;
}

/** Numéro configuré, ou `null` quand il est absent ou n'a pas une forme admise. */
export function phoneNumber(configured: string): PhoneNumber | null {
  const display = configured.trim();
  if (!PHONE.test(display)) return null;
  const digits = display.replace(/[ .-]/g, '');
  return { display, tel: `tel:${digits}`, sms: `sms:${digits}` };
}
