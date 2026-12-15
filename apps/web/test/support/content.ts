// Lecture des données des parcours (lot 132, règle P122-1) : dans un parcours, une valeur attendue
// qui vient du contenu (textes, noms, nombres, listes) est lue à sa source, jamais recopiée.
//
// Sources, celles qui alimentent le site généré des parcours (`generate:fixtures`,
// `NUXT_CV_SOURCE=fixtures`) :
// - le CV : fixtures du dépôt `app/data/fixtures/cv.<langue>.ts`, données brutes (contrat `Cv`), lues
//   sans le mapping du front (`data/map-cv.ts`) ni la logique de `domain/` : un oracle ne se calcule
//   pas avec le code qu'il teste ;
// - les libellés d'interface : `i18n/locales/<langue>/*.json`, fusionnés comme @nuxtjs/i18n, mis en
//   forme ici (paramètres `{nom}`, formes « une | plusieurs » avec la règle de vue-i18n et celle du
//   français, zéro au singulier, `domain/plural-rules.ts`), sans passer par vue-i18n.
//
// Les fonctions pures (`formatMessage`, `lookupMessage`, `countWithAll`) prennent leurs données
// en argument : `test/content-support.e2e.ts` les exerce sur des données de témoin. Les autres lisent
// les sources ci-dessus. Une donnée introuvable lève une erreur qui la nomme : un parcours dont le
// scénario suppose une techno ou une expérience disparue des données échoue avec sa cause.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Cv, type Experience } from '@siteperso/contracts';

import { cvEn } from '../../app/data/fixtures/cv.en.js';
import { cvFr } from '../../app/data/fixtures/cv.fr.js';

/** Langues du site. */
export type ContentLocale = 'fr' | 'en';

/** Messages d'une langue : arbre de clés, feuilles en chaînes (ou listes de chaînes). */
export interface MessageTree {
  [key: string]: MessageTree | string | unknown[];
}

/** Paramètres d'un message : `{nom}` remplacé par la valeur. */
export type MessageParams = Readonly<Record<string, string | number>>;

const LOCALES_DIR = join(import.meta.dirname, '../../i18n/locales');

const CVS: Readonly<Record<ContentLocale, Cv>> = { fr: cvFr, en: cvEn };

/** CV brut d'une langue, tel que les fixtures le servent à la génération du site des parcours. */
export function cvData(locale: ContentLocale): Cv {
  return CVS[locale];
}

function isTree(value: unknown): value is MessageTree {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mergeTrees(target: MessageTree, source: MessageTree): MessageTree {
  for (const [key, value] of Object.entries(source)) {
    const current = target[key];
    target[key] = isTree(current) && isTree(value) ? mergeTrees({ ...current }, value) : value;
  }
  return target;
}

const messageCache = new Map<ContentLocale, MessageTree>();

/** Messages d'une langue : tous les fichiers de `i18n/locales/<langue>/`, fusionnés. */
export function messages(locale: ContentLocale): MessageTree {
  const cached = messageCache.get(locale);
  if (cached !== undefined) return cached;
  const directory = join(LOCALES_DIR, locale);
  const merged = readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .reduce<MessageTree>(
      (tree, file) =>
        mergeTrees(tree, JSON.parse(readFileSync(join(directory, file), 'utf8')) as MessageTree),
      {},
    );
  messageCache.set(locale, merged);
  return merged;
}

/** Message brut de la clé pointée (`declaration.title`) ; lève si la clé manque ou n'est pas un texte. */
export function lookupMessage(tree: MessageTree, key: string): string {
  let node: MessageTree | string | unknown[] = tree;
  for (const part of key.split('.')) {
    if (!isTree(node) || !(part in node)) {
      throw new Error(`Message introuvable : « ${key} »`);
    }
    node = node[part]!;
  }
  if (typeof node !== 'string') {
    throw new Error(`Message « ${key} » : un texte est attendu`);
  }
  return node;
}

/**
 * Numéro de la forme à servir parmi `length` formes pour `count` : règle par défaut de vue-i18n
 * (deux formes : un au singulier, zéro au pluriel ; trois formes : zéro, un, plusieurs), sauf en
 * français à deux formes, où zéro et un sont au singulier.
 */
function pluralIndex(locale: ContentLocale, count: number, length: number): number {
  const choice = Math.abs(count);
  if (length === 2) {
    if (locale === 'fr') return choice < 2 ? 0 : 1;
    return choice === 1 ? 0 : 1;
  }
  return Math.min(choice, length - 1, 2);
}

/**
 * Met en forme un message : choisit la forme de `count` s'il est donné (formes séparées par `|`),
 * puis remplace chaque `{nom}` par son paramètre (`{n}` vaut `count` par défaut). Lève s'il reste un
 * paramètre sans valeur.
 */
export function formatMessage(
  locale: ContentLocale,
  template: string,
  params: MessageParams = {},
  count?: number,
): string {
  const forms = template.split('|').map((form) => form.trim());
  const form =
    count === undefined || forms.length === 1
      ? template
      : forms[pluralIndex(locale, count, forms.length)]!;
  const values: MessageParams = count === undefined ? params : { n: count, ...params };
  return form.replace(/\{\s*(\w+)\s*\}/g, (placeholder: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(
        `Paramètre « ${name} » (${placeholder}) absent pour le message « ${template} »`,
      );
    }
    return String(value);
  });
}

/** Libellé d'interface de la langue, mis en forme (paramètres, et forme de `count` s'il est donné). */
export function message(
  locale: ContentLocale,
  key: string,
  params: MessageParams = {},
  count?: number,
): string {
  return formatMessage(locale, lookupMessage(messages(locale), key), params, count);
}

/** Échappe un texte pour l'inclure tel quel dans une expression régulière. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Titre du profil (`profile.title`). */
export function profileTitle(locale: ContentLocale): string {
  return cvData(locale).profile.title;
}

/** Nom d'une techno des groupes de compétences ; lève si le slug n'y est pas. */
export function techName(locale: ContentLocale, slug: string): string {
  for (const group of cvData(locale).skillGroups) {
    const skill = group.skills.find((candidate) => candidate.slug === slug);
    if (skill !== undefined) return skill.name;
  }
  throw new Error(`Techno « ${slug} » absente des groupes de compétences (${locale})`);
}

/** Nombre de technos des groupes de compétences. */
export function techCount(locale: ContentLocale): number {
  return cvData(locale).skillGroups.reduce((total, group) => total + group.skills.length, 0);
}

/** Expériences dont les technos (affichées ou non) comprennent toutes celles de `slugs`. */
export function countWithAll(
  experiences: readonly Pick<Experience, 'skills'>[],
  slugs: readonly string[],
): number {
  return experiences.filter((experience) =>
    slugs.every((slug) => experience.skills.some((skill) => skill.slug === slug)),
  ).length;
}

/** Nombre d'expériences de la langue qui ont toutes les technos de `slugs` (toutes si vide). */
export function experienceCount(locale: ContentLocale, slugs: readonly string[] = []): number {
  return countWithAll(cvData(locale).experiences, slugs);
}

/** Première expérience qui n'est pas une pause (elle a un employeur) ; lève s'il n'y en a pas. */
export function firstEmployment(locale: ContentLocale): Experience & { company: string } {
  const found = cvData(locale).experiences.find(
    (experience): experience is Experience & { company: string } =>
      experience.kind !== 'break' && experience.company !== null,
  );
  if (found === undefined) throw new Error(`Aucune expérience avec employeur (${locale})`);
  return found;
}

/** Libellé de la pile de la première pause (puce de l'easter egg) ; lève s'il n'y en a pas. */
export function breakStackLabel(locale: ContentLocale): string {
  const label = cvData(locale).experiences.find(
    (experience) => experience.kind === 'break',
  )?.stackLabel;
  if (label === undefined || label === null) {
    throw new Error(`Aucune pause avec un libellé de pile (${locale})`);
  }
  return label;
}
