import { createRequire } from 'node:module';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, nextTick } from 'vue';

import { cvEn } from '../../data/fixtures/cv.en.js';
import { cvFr } from '../../data/fixtures/cv.fr.js';
import { mapCv } from '../../data/map-cv.js';
import ProjectCard from './ProjectCard.vue';
import ProjectsSection from './ProjectsSection.vue';
import ProjectsTile from './ProjectsTile.vue';

// Contrôle axe (WCAG 2.2 AA) de la section Projets montée seule, dans le DOM de test, même méthode
// que `components/experience/axe.spec.ts` : axe-core vient de `@axe-core/playwright`. Le DOM de test
// n'a ni mise en page ni couleurs : contraste et taille de cible sont contrôlés en navigateur
// (`test/shell.e2e.ts`, `test/mosaic.e2e.ts`, sections et mosaïque) et par `tokens.spec.ts`.
const resolveFromPlaywrightPackage = createRequire(
  createRequire(import.meta.url).resolve('@axe-core/playwright'),
);
interface AxeResults {
  violations: { id: string; help: string; nodes: { html: string }[] }[];
}
const axe = resolveFromPlaywrightPackage('axe-core') as {
  run: (context: Element, options: object) => Promise<AxeResults>;
};

async function violationsIn(root: Element): Promise<string[]> {
  const results = await axe.run(root, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
  });
  return results.violations.map(
    ({ id, help, nodes }) => `${id} : ${help} (${nodes.map((node) => node.html).join(' | ')})`,
  );
}

const labels = {
  present: 'aujourd’hui',
  breakOrganisation: 'Projet personnel',
  workMode: (value: string) => value,
  contractType: (value: string) => value,
};
const views = { '/': mapCv(cvFr, labels), '/en': mapCv(cvEn, labels) } as const;

const mounted: VueWrapper[] = [];
const hosts: HTMLElement[] = [];

/** Monte `component` (props `projects`) dans un `<main>` du DOM de test, et le rend. */
async function mountWithProjects(
  component: Parameters<typeof mountSuspended>[0],
  route: keyof typeof views,
): Promise<HTMLElement> {
  const host = document.createElement('main');
  document.body.append(host);
  hosts.push(host);
  const wrapper = await mountSuspended(component, {
    route,
    attachTo: host,
    props: { projects: views[route].projects },
  });
  mounted.push(wrapper);
  await nextTick();
  return host;
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  for (const host of hosts.splice(0)) host.remove();
});

describe('axe sur la section Projets', () => {
  it('détecte bien une violation (témoin : bouton sans nom accessible)', async () => {
    const host = document.createElement('main');
    document.body.append(host);
    hosts.push(host);
    const wrapper = await mountSuspended({ render: () => h('button') }, { attachTo: host });
    mounted.push(wrapper);

    const violations = await violationsIn(host);

    expect(violations.some((violation) => violation.startsWith('button-name'))).toBe(true);
  });

  for (const route of ['/', '/en'] as const) {
    describe(`langue ${route}`, () => {
      it('tuile en mosaïque : cartes, ligne des terminés, bouton', async () => {
        const host = await mountWithProjects(ProjectsTile, route);

        expect(await violationsIn(host)).toEqual([]);
      });

      it('liste complète : deux groupes, dépliants repliés', async () => {
        const host = await mountWithProjects(ProjectsSection, route);

        expect(await violationsIn(host)).toEqual([]);
      });

      it('liste complète : dépliants ouverts', async () => {
        const host = document.createElement('main');
        document.body.append(host);
        hosts.push(host);
        const wrapper = await mountSuspended(ProjectsSection, {
          route,
          attachTo: host,
          props: { projects: views[route].projects },
        });
        mounted.push(wrapper);
        await nextTick();
        for (const toggle of wrapper.findAll('.accordion__toggle')) {
          await toggle.trigger('click');
        }

        expect(wrapper.findAll('.accordion__toggle[aria-expanded="true"]')).toHaveLength(2);
        expect(await violationsIn(host)).toEqual([]);
      });

      it('carte seule : part de l’IA, pastilles, lien du dépôt, note', async () => {
        const project = views[route].projects.find((view) => view.repoUrl !== null)!;
        const host = document.createElement('main');
        document.body.append(host);
        hosts.push(host);
        const wrapper = await mountSuspended(ProjectCard, {
          route,
          attachTo: host,
          props: { project },
        });
        mounted.push(wrapper);
        await nextTick();

        expect(await violationsIn(host)).toEqual([]);
      });
    });
  }
});
