// Préchauffage de l'application de test Nuxt (lot 83, L83-01) : globalSetup du projet Vitest `nuxt`.
//
// Chaque fichier du projet `nuxt` prépare l'application de test dans un `beforeAll` de
// `@nuxt/test-utils` (`setupNuxt`), soumis au délai des hooks (10 s). À froid (cache disque des
// modules de Vitest vide : worktree neuf, dépendances changées), le processus principal doit d'abord
// transformer les ~350 modules communs de cette application (runtime de Nuxt, i18n, unhead,
// application) : ~5 s sur la machine partagée des agents, ~1 s en CI. Ce coût unique tombait dans le
// `beforeAll` des premiers fichiers lancés ensemble, et dépassait 10 s quand lint, typecheck et tests
// de l'API tournaient en parallèle (premier pre-commit d'un worktree).
//
// Le globalSetup, appelé avant la création des workers, transforme ce graphe une fois dans
// l'environnement Vite `client` (celui de l'environnement `nuxt`) : les workers retrouvent ensuite
// les résultats en mémoire. Même chaîne de transformation que les tests, aucun module exécuté : le
// préchauffage ne change aucun résultat, seulement le moment où la transformation a lieu.
// Parcours : fichiers de préparation du projet (dont l'entrée de `@nuxt/test-utils`), dépendances
// statiques et dynamiques ; dans node_modules, seuls les paquets inlinés (`server.deps.inline`) sont
// suivis, les autres sont chargés par Node sans transformation. Un module en échec est laissé aux
// workers, qui rapportent l'erreur dans le test concerné.
import type { TestProject } from 'vitest/node';

/** Résultat de transformation retenu : imports statiques et dynamiques (URL ou spécificateurs). */
export interface WarmTransformResult {
  deps?: string[];
  dynamicDeps?: string[];
}

/** Partie de l'environnement Vite (`DevEnvironment`) utilisée par le préchauffage. */
export interface WarmEnvironment {
  transformRequest(url: string): Promise<WarmTransformResult | null>;
  pluginContainer: {
    resolveId(id: string, importer?: string): Promise<{ id: string } | null>;
  };
}

const ID_PREFIX = '/@id/';
const NULL_BYTE_PLACEHOLDER = '__x00__';

/** Identifiant à transformer pour une URL d'import, ou null pour un module natif de Node. */
function unwrap(url: string): string | null {
  const id = url.startsWith(ID_PREFIX)
    ? url.slice(ID_PREFIX.length).replace(NULL_BYTE_PLACEHOLDER, '\0')
    : url;
  return id.startsWith('node:') ? null : id;
}

/** Spécificateur à résoudre (nu ou alias), par opposition à un chemin ou à un module virtuel. */
function isBareSpecifier(id: string): boolean {
  return !id.startsWith('/') && !id.startsWith('\0') && !id.startsWith('virtual:');
}

/**
 * Transforme les entrées et tout ce qu'elles importent, une fois par module ; rend le nombre de
 * modules dont la transformation a été demandée.
 */
export async function warmModuleGraph(
  environment: WarmEnvironment,
  entries: readonly string[],
  isInlined: (id: string) => boolean,
): Promise<number> {
  const seen = new Set<string>();
  const transformed = new Set<string>();
  const pending = new Set<Promise<void>>();

  const warm = async (id: string, importer: string | undefined): Promise<void> => {
    let target = id;
    if (isBareSpecifier(id)) {
      const resolved = await environment.pluginContainer.resolveId(id, importer);
      if (resolved === null) return;
      target = resolved.id;
    }
    if (!isInlined(target) || transformed.has(target)) return;
    transformed.add(target);
    const result = await environment.transformRequest(target);
    if (result === null) return;
    for (const dep of [...(result.deps ?? []), ...(result.dynamicDeps ?? [])]) visit(dep, target);
  };

  const visit = (url: string, importer?: string): void => {
    const id = unwrap(url);
    if (id === null || seen.has(id)) return;
    seen.add(id);
    const task = warm(id, importer).catch(() => undefined);
    pending.add(task);
    void task.finally(() => pending.delete(task));
  };

  for (const entry of entries) visit(entry);
  while (pending.size > 0) await Promise.all(pending);
  return transformed.size;
}

/** Vrai si Vitest transforme ce module : hors node_modules, ou paquet de `server.deps.inline`. */
function inlinedBy(inline: (string | RegExp)[] | true | undefined): (id: string) => boolean {
  return (id) =>
    !id.includes('/node_modules/') ||
    inline === true ||
    (inline ?? []).some((pattern) =>
      typeof pattern === 'string' ? id.includes(pattern) : pattern.test(id),
    );
}

export default async function warmNuxtApp(project: TestProject): Promise<void> {
  const environment = project.vite.environments.client;
  if (environment === undefined) {
    throw new Error('Préchauffage de Nuxt : environnement Vite « client » absent.');
  }
  await warmModuleGraph(
    environment,
    project.config.setupFiles,
    inlinedBy(project.config.server.deps?.inline),
  );
}
