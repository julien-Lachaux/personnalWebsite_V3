// Menu du CV (D44, qui remplace le repli de D22) : le bouton « CV PDF » propose toujours les deux
// versions, française et anglaise. Une version dont le fichier manque dans `public/cv/` (liste relevée
// au build, `runtimeConfig.public.cvFiles`, nuxt.config.ts) reste proposée mais inactive ; elle devient
// un lien dès que le fichier est déposé. Le fichier d'une langue est celui de `public/cv/` dont le nom
// finit par `-<langue>.pdf` (D82, provisoire) ; à défaut, le nom se déduit de l'adresse du CV reçue de
// l'API (même dossier, même radical, suffixe de langue). Aucun nom de personne n'est écrit ici. Module pur.

/** Langues des CV proposés, dans l'ordre du menu. */
export const CV_LANGUAGES = ['fr', 'en'] as const;

export type CvLanguage = (typeof CV_LANGUAGES)[number];

/** Radical d'une adresse : nom du fichier sans `.pdf` ni suffixe de langue. */
function cvStem(href: string): string {
  return href.slice(href.lastIndexOf('/') + 1).replace(/(?:-(?:fr|en))?\.pdf$/i, '');
}

/** Nom du fichier du CV d'une langue dans `public/cv/`, déduit de l'adresse `href` du CV (D82). */
export function cvFileName(href: string, language: string): string {
  return `${cvStem(href)}-${language.toUpperCase()}.pdf`;
}

/**
 * Fichier du CV d'une langue parmi ceux de `public/cv/` (D82) : celui dont le nom finit par
 * `-<langue>.pdf`, casse ignorée ; `undefined` s'il n'y en a pas. Résolution unique du menu, de la
 * déclaration d'accessibilité et des redirections.
 */
export function resolveCvFile(available: readonly string[], language: string): string | undefined {
  return available.find((name) => name.toLowerCase().endsWith(`-${language}.pdf`));
}

/** Le CV anglais est présent dans `public/cv/` (déclaration d'accessibilité, D47). */
export function hasEnglishCv(available: readonly string[]): boolean {
  return resolveCvFile(available, 'en') !== undefined;
}

/**
 * Anciennes adresses `/cv/cv-<langue>.pdf` (avant D82), à rediriger en 301 vers le fichier de la
 * langue présent dans `public/cv/`. Une langue sans fichier n'est pas redirigée.
 */
export function legacyCvRedirects(available: readonly string[]): Record<string, string> {
  const redirects: Record<string, string> = {};
  for (const language of CV_LANGUAGES) {
    const target = resolveCvFile(available, language);
    const legacy = `cv-${language}.pdf`;
    if (target !== undefined && target !== legacy) redirects[`/cv/${legacy}`] = `/cv/${target}`;
  }
  return redirects;
}

export interface CvVersion {
  readonly language: CvLanguage;
  /** Adresse du fichier de cette langue (même dossier que l'adresse du CV reçue de l'API). */
  readonly href: string;
  /** Le fichier est présent : sinon l'entrée est affichée sans lien. */
  readonly available: boolean;
}

/**
 * Versions du CV à proposer, à partir de l'adresse `href` reçue (celle du CV de la page : son dossier,
 * et son radical en repli) et des fichiers présents dans `public/cv/` (`resolveCvFile`).
 */
export function cvVersions(href: string, available: readonly string[]): readonly CvVersion[] {
  const directory = href.slice(0, href.lastIndexOf('/') + 1);
  return CV_LANGUAGES.map((language) => {
    const file = resolveCvFile(available, language);
    return {
      language,
      href: directory + (file ?? cvFileName(href, language)),
      available: file !== undefined,
    };
  });
}
