/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import { PRELOADER_COMMAND_LENGTH } from '../../domain/preloader.js';
import SitePreloader from './SitePreloader.vue';

// Commande du bas du préloader tapée puis lancée (demande de Julien du 16 déc.) : invite affichée
// d'emblée, commande révélée caractère par caractère (une étape par caractère, sans fondu), curseur
// éteint au lancement (fin de l'introduction). Texte complet dans le DOM dès le départ.

const component = readFileSync(join(import.meta.dirname, 'SitePreloader.vue'), 'utf8');

describe('commande du préloader', () => {
  it('invite, commande et curseur dans une ligne ; texte complet dans le DOM', async () => {
    const wrapper = await mountSuspended(SitePreloader);
    const line = wrapper.get('.site-preloader__caption .site-preloader__line');
    expect(line.text()).toBe('$ npm run julien-lachaux --cv');
    const typed = wrapper.get('.site-preloader__typed');
    expect(typed.text()).toBe('npm run julien-lachaux --cv');
    expect(typed.text()).toHaveLength(PRELOADER_COMMAND_LENGTH);
    expect(line.find('.site-preloader__cursor').exists()).toBe(true);
  });

  it('une étape par caractère, par découpe et non par largeur (décalage nul), sans fondu', () => {
    expect(component).toContain(`steps(${PRELOADER_COMMAND_LENGTH}, end)`);
    expect(component).toMatch(
      /@keyframes site-preloader-type \{\s*from \{\s*clip-path: inset\(0 100% 0 0\);\s*\}\s*to \{\s*clip-path: inset\(0\);/,
    );
    // Le curseur suit la dernière lettre par `transform`, au même pas.
    expect(component).toMatch(
      new RegExp(
        `@keyframes site-preloader-follow \\{\\s*from \\{\\s*transform: translateX\\(-${PRELOADER_COMMAND_LENGTH}ch\\);`,
      ),
    );
    expect(component.match(/steps\(27, end\)\s+var\(--dur-preloader-type-delay\)/g)).toHaveLength(
      2,
    );
    const typed = /\.site-preloader__typed \{([^}]*)\}/.exec(component)?.[1] ?? '';
    expect(typed).not.toContain('opacity');
    expect(typed).toContain('var(--dur-preloader-type)');
  });

  it('ligne de largeur fixe : invite, commande et curseur', () => {
    const line = /\.site-preloader__line \{([^}]*)\}/.exec(component)?.[1] ?? '';
    expect(line).toContain(`width: calc(${PRELOADER_COMMAND_LENGTH + 2}ch + 0.7em);`);
    expect(line).toContain('text-align: left;');
  });

  it('lancée à la fin de l’introduction : le curseur s’éteint', () => {
    expect(component).toContain(
      'site-preloader-enter 1ms var(--dur-preloader-elastic-intro) forwards',
    );
    expect(component).toMatch(/@keyframes site-preloader-enter \{\s*to \{\s*opacity: 0;/);
  });
});
