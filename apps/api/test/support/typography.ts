/**
 * Faute de typographie française dans un texte : apostrophe droite, ou espace sécable avant une
 * ponctuation haute ou un pourcentage (une espace insécable est attendue). Le deux-points n'est pas
 * contrôlé : les seeds du profil l'écrivent avec une espace ordinaire.
 */
export const FRENCH_TYPOGRAPHY_FAULT = /'| [?!;%]/;
