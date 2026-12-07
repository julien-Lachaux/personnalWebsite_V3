/// <reference types="node" />
import type { TestProject } from 'vitest/node';
import { describe, expect, it } from 'vitest';

import warmNuxtApp, {
  type WarmEnvironment,
  type WarmTransformResult,
  warmModuleGraph,
} from '../test/support/warm-nuxt-app.js';

// Préchauffage de l'application de test Nuxt (lot 83, L83-01) : le globalSetup du projet `nuxt`
// transforme, avant la création des workers, le graphe que `setupNuxt` importe dans le `beforeAll`
// de chaque fichier. Ces tests vérifient le parcours du graphe sur un environnement Vite simulé :
// dépendances statiques et dynamiques, une transformation par module, identifiants `/@id/`
// déballés, modules natifs et paquets externalisés écartés, échecs laissés aux workers.

interface FakeModule {
  deps?: string[];
  dynamicDeps?: string[];
  fails?: boolean;
}

/** Environnement Vite simulé : modules par identifiant résolu, transformations et résolutions notées. */
function fakeEnvironment(
  modules: Record<string, FakeModule | null>,
  resolutions: Record<string, string> = {},
): WarmEnvironment & { transformed: string[]; resolved: [string, string | undefined][] } {
  const transformed: string[] = [];
  const resolved: [string, string | undefined][] = [];
  return {
    transformed,
    resolved,
    async transformRequest(url: string): Promise<WarmTransformResult | null> {
      transformed.push(url);
      await Promise.resolve();
      const module = modules[url];
      if (module === undefined) throw new Error(`module inconnu : ${url}`);
      if (module === null) return null;
      if (module.fails === true) throw new Error(`transformation impossible : ${url}`);
      return {
        ...(module.deps === undefined ? {} : { deps: module.deps }),
        ...(module.dynamicDeps === undefined ? {} : { dynamicDeps: module.dynamicDeps }),
      };
    },
    pluginContainer: {
      async resolveId(id: string, importer?: string) {
        resolved.push([id, importer]);
        await Promise.resolve();
        const target = resolutions[id];
        return target === undefined ? null : { id: target };
      },
    },
  };
}

const allInlined = (): boolean => true;

describe('warmModuleGraph : parcours du graphe', () => {
  it('transforme les entrées et leurs dépendances statiques et dynamiques, une fois chacune', async () => {
    const environment = fakeEnvironment({
      '/entry.mjs': { deps: ['/a.mjs', '/b.mjs'], dynamicDeps: ['/lazy.mjs'] },
      '/a.mjs': { deps: ['/b.mjs', '/c.mjs'] },
      '/b.mjs': { deps: ['/a.mjs'] },
      '/c.mjs': {},
      '/lazy.mjs': { dynamicDeps: ['/c.mjs'] },
    });

    const count = await warmModuleGraph(environment, ['/entry.mjs'], allInlined);

    expect([...environment.transformed].sort()).toEqual([
      '/a.mjs',
      '/b.mjs',
      '/c.mjs',
      '/entry.mjs',
      '/lazy.mjs',
    ]);
    expect(count).toBe(5);
  });

  it('part de chaque entrée, sans retransformer une entrée déjà atteinte', async () => {
    const environment = fakeEnvironment({
      '/first.mjs': { deps: ['/second.mjs'] },
      '/second.mjs': {},
    });

    await warmModuleGraph(environment, ['/first.mjs', '/second.mjs'], allInlined);

    expect([...environment.transformed].sort()).toEqual(['/first.mjs', '/second.mjs']);
  });

  it('déballe les identifiants `/@id/` et leur octet nul', async () => {
    const environment = fakeEnvironment({
      '/entry.mjs': { deps: ['/@id/virtual:nuxt:app.mjs', '/@id/__x00__virtual:plugins.mjs'] },
      'virtual:nuxt:app.mjs': {},
      '\0virtual:plugins.mjs': {},
    });

    await warmModuleGraph(environment, ['/entry.mjs'], allInlined);

    expect([...environment.transformed].sort()).toEqual([
      '\0virtual:plugins.mjs',
      '/entry.mjs',
      'virtual:nuxt:app.mjs',
    ]);
    expect(environment.resolved).toEqual([]);
  });

  it('écarte les modules natifs de Node, préfixés ou non par `/@id/`', async () => {
    const environment = fakeEnvironment({
      '/entry.mjs': { deps: ['/@id/node:crypto', 'node:events'] },
    });

    const count = await warmModuleGraph(environment, ['/entry.mjs'], allInlined);

    expect(environment.transformed).toEqual(['/entry.mjs']);
    expect(environment.resolved).toEqual([]);
    expect(count).toBe(1);
  });

  it('résout un spécificateur nu depuis son importateur, et passe un spécificateur non résolu', async () => {
    const environment = fakeEnvironment(
      {
        '/entry.mjs': { dynamicDeps: ['#app/entry', 'introuvable'] },
        '/app/entry.mjs': {},
      },
      { '#app/entry': '/app/entry.mjs' },
    );

    const count = await warmModuleGraph(environment, ['/entry.mjs'], allInlined);

    expect(environment.resolved).toEqual([
      ['#app/entry', '/entry.mjs'],
      ['introuvable', '/entry.mjs'],
    ]);
    expect([...environment.transformed].sort()).toEqual(['/app/entry.mjs', '/entry.mjs']);
    expect(count).toBe(2);
  });

  it('transforme une seule fois un module atteint par un chemin et par un alias', async () => {
    const environment = fakeEnvironment(
      {
        '/entry.mjs': { deps: ['/app/entry.mjs', '#app/entry'] },
        '/app/entry.mjs': {},
      },
      { '#app/entry': '/app/entry.mjs' },
    );

    const count = await warmModuleGraph(environment, ['/entry.mjs'], allInlined);

    expect([...environment.transformed].sort()).toEqual(['/app/entry.mjs', '/entry.mjs']);
    expect(count).toBe(2);
  });

  it('ne transforme ni ne parcourt un module que Vitest externalise', async () => {
    const environment = fakeEnvironment({
      '/entry.mjs': { deps: ['/node_modules/vue/index.mjs', '/node_modules/nuxt/app.mjs'] },
      '/node_modules/nuxt/app.mjs': {},
    });
    const inlined = (id: string): boolean => !id.includes('/node_modules/vue/');

    const count = await warmModuleGraph(environment, ['/entry.mjs'], inlined);

    expect([...environment.transformed].sort()).toEqual([
      '/entry.mjs',
      '/node_modules/nuxt/app.mjs',
    ]);
    expect(count).toBe(2);
  });

  it('laisse aux workers un module qui échoue ou ne rend rien, et poursuit le reste', async () => {
    const environment = fakeEnvironment({
      '/entry.mjs': { deps: ['/broken.mjs', '/empty.mjs', '/ok.mjs'] },
      '/broken.mjs': { fails: true, deps: ['/never.mjs'] },
      '/empty.mjs': null,
      '/ok.mjs': { deps: ['/leaf.mjs'] },
      '/leaf.mjs': {},
    });

    const count = await warmModuleGraph(environment, ['/entry.mjs'], allInlined);

    expect([...environment.transformed].sort()).toEqual([
      '/broken.mjs',
      '/empty.mjs',
      '/entry.mjs',
      '/leaf.mjs',
      '/ok.mjs',
    ]);
    expect(count).toBe(5);
  });

  it('ne fait rien sans entrée', async () => {
    const environment = fakeEnvironment({});

    expect(await warmModuleGraph(environment, [], allInlined)).toBe(0);
    expect(environment.transformed).toEqual([]);
  });
});

/** Projet Vitest simulé : environnement `client`, fichiers de préparation, paquets inlinés. */
function fakeProject(
  environment: WarmEnvironment | undefined,
  setupFiles: string[],
  inline: (string | RegExp)[] | true | undefined,
): TestProject {
  return {
    vite: { environments: environment === undefined ? {} : { client: environment } },
    config: { setupFiles, server: { deps: inline === undefined ? {} : { inline } } },
  } as unknown as TestProject;
}

describe('warmNuxtApp : globalSetup du projet nuxt', () => {
  it('part des fichiers de préparation dans l’environnement client', async () => {
    const environment = fakeEnvironment({
      '/setup/entry.mjs': { deps: ['/app/app.vue'] },
      '/setup/other.mjs': {},
      '/app/app.vue': {},
    });

    await warmNuxtApp(fakeProject(environment, ['/setup/entry.mjs', '/setup/other.mjs'], []));

    expect([...environment.transformed].sort()).toEqual([
      '/app/app.vue',
      '/setup/entry.mjs',
      '/setup/other.mjs',
    ]);
  });

  it('ne descend dans node_modules que pour les paquets de server.deps.inline (texte ou motif)', async () => {
    const environment = fakeEnvironment({
      '/setup/entry.mjs': {
        deps: [
          '/root/node_modules/@nuxtjs/i18n/runtime.mjs',
          '/root/node_modules/.pnpm/nuxt@4/node_modules/nuxt/app.mjs',
          '/root/node_modules/vue/index.mjs',
          '/root/app/page.vue',
        ],
      },
      '/root/node_modules/@nuxtjs/i18n/runtime.mjs': {},
      '/root/node_modules/.pnpm/nuxt@4/node_modules/nuxt/app.mjs': {},
      '/root/app/page.vue': {},
    });

    await warmNuxtApp(
      fakeProject(environment, ['/setup/entry.mjs'], ['@nuxtjs/i18n', /\/node_modules\/nuxt\//]),
    );

    expect([...environment.transformed].sort()).toEqual([
      '/root/app/page.vue',
      '/root/node_modules/.pnpm/nuxt@4/node_modules/nuxt/app.mjs',
      '/root/node_modules/@nuxtjs/i18n/runtime.mjs',
      '/setup/entry.mjs',
    ]);
  });

  it('inline tout node_modules quand server.deps.inline vaut true', async () => {
    const environment = fakeEnvironment({
      '/setup/entry.mjs': { deps: ['/root/node_modules/vue/index.mjs'] },
      '/root/node_modules/vue/index.mjs': {},
    });

    await warmNuxtApp(fakeProject(environment, ['/setup/entry.mjs'], true));

    expect([...environment.transformed].sort()).toEqual([
      '/root/node_modules/vue/index.mjs',
      '/setup/entry.mjs',
    ]);
  });

  it('n’inline aucun paquet de node_modules sans server.deps.inline', async () => {
    const environment = fakeEnvironment({
      '/setup/entry.mjs': { deps: ['/root/node_modules/vue/index.mjs', '/root/app/a.ts'] },
      '/root/app/a.ts': {},
    });

    await warmNuxtApp(fakeProject(environment, ['/setup/entry.mjs'], undefined));

    expect([...environment.transformed].sort()).toEqual(['/root/app/a.ts', '/setup/entry.mjs']);
  });

  it('échoue clairement sans environnement Vite client', async () => {
    await expect(warmNuxtApp(fakeProject(undefined, ['/setup/entry.mjs'], []))).rejects.toThrow(
      'environnement Vite « client » absent',
    );
  });
});
