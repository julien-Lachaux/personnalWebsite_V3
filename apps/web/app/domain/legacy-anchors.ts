/**
 * Anciennes ancres de la page d'accueil (D72) : le Statut n'est plus une section, son contenu passe
 * au Profil. Un lien partagé vers l'une d'elles mène à l'ancre du Profil.
 */
const LEGACY_ANCHORS: Readonly<Record<string, string>> = {
  '#section-status': '#section-profile',
  '#titre-status': '#section-profile',
};

/** Ancre qui remplace `hash` (`#…`), ou `null` si `hash` n'est pas une ancienne ancre. */
export function legacyAnchorTarget(hash: string): string | null {
  return Object.hasOwn(LEGACY_ANCHORS, hash) ? LEGACY_ANCHORS[hash]! : null;
}
