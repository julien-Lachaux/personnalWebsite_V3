// Script de tête du préloader (carte 184, révision de D83) : un court script en ligne, posé juste après
// le script de thème (D5) dont il lit le résultat, qui décide avant le premier affichage si la surcouche
// du préloader s'affiche. Il pose `PRELOADER_CLASS` sur `<html>` seulement si `data-motion` vaut `normal`
// (animations gardées : ni « Réduire les animations » du panneau, ni `prefers-reduced-motion` sans choix
// contraire) ; sans JavaScript, le marqueur n'est jamais posé et la surcouche, cachée par défaut, ne
// s'affiche pas. Ni dans un navigateur piloté (`navigator.webdriver`, Playwright compris ; décision de
// Julien du 16 déc. 2026) : les parcours ne paient pas la chorégraphie à chaque chargement (fermeture de
// secours à `PRELOADER_ELASTIC_MAX_MS`, 5,485 s, avec 1 000 ms de marge après le fondu) ;
// `preloader.e2e.ts` le rétablit.
//
// Ne jamais bloquer : il retire le marqueur au plus tard après `PRELOADER_ELASTIC_MAX_MS`, même si
// l'application ne se charge pas, et dès la première touche ou le premier appui (souris, toucher, stylet),
// avant comme après le montage. Toute touche passe la surcouche, pas seulement Échap : la première
// tabulation ne doit pas porter le focus sur un élément caché par elle (WCAG 2.4.11). Le composant
// (`SitePreloader.vue`) retire lui-même le marqueur à la fin de l'animation.
//
// CSP : autorisé par son empreinte, `PRELOADER_SCRIPT_SHA256`, que `scripts/deploy/csp-hashes.mjs` relève
// sur les pages générées comme celle du script de thème ; toute modification du texte la change
// (`preloader-script.spec.ts` la recalcule). Les pages d'erreur serveur (`server-error-page.ts`) ne gardent
// que le script de thème : pas de préloader.
import { PRELOADER_CLASS, PRELOADER_ELASTIC_MAX_MS } from './preloader.js';

/** Configuration embarquée (JSON). */
export function preloaderScriptConfig(): Record<string, unknown> {
  return {
    cls: PRELOADER_CLASS,
    max: PRELOADER_ELASTIC_MAX_MS,
    events: ['keydown', 'pointerdown'],
  };
}

// Code du script, en ES5 sans dépendance ; `c` est la configuration. `f` ferme : retire le marqueur, le
// minuteur et les écouteurs (posés en capture sur `window`, avant tout gestionnaire de la page).
const RUNTIME =
  '(function(c){try{' +
  'var r=document.documentElement,t,i,' +
  'f=function(){r.classList.remove(c.cls);clearTimeout(t);' +
  'for(i=0;i!==c.events.length;i++)removeEventListener(c.events[i],f,true)};' +
  'if(r.getAttribute("data-motion")!=="normal"||' +
  '(typeof navigator!=="undefined"&&navigator.webdriver===true))return;' +
  'r.classList.add(c.cls);t=setTimeout(f,c.max);' +
  'for(i=0;i!==c.events.length;i++)addEventListener(c.events[i],f,true)' +
  '}catch(e){}})';

/** Texte du script en ligne, tel qu'il est posé dans `<head>` (nuxt.config.ts). */
export function preloaderScript(): string {
  return `${RUNTIME}(${JSON.stringify(preloaderScriptConfig())})`;
}

/** Empreinte du script pour la CSP : SHA-256 du texte exact, en base64 (recalculée par le test). */
export const PRELOADER_SCRIPT_SHA256 = 'sha256-aYU0BGxVzh+zv5v2YzhpQaicmC0ivw8aAORxOpmCiZA=';
