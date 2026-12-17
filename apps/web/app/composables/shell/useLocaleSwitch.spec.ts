import { beforeEach, describe, expect, it } from 'vitest';
import { clearNuxtState } from '#imports';

import { LOCALE_SWITCH_STATE_KEY, useLocaleSwitch } from './useLocaleSwitch.js';

// Changement de langue sans perte de contexte (WCAG 3.2.2, 2.4.3) : la vue de la coquille et le focus du
// sélecteur passent à la page de l'autre langue, une seule fois, et seulement après un changement de langue.

beforeEach(() => {
  clearNuxtState(LOCALE_SWITCH_STATE_KEY);
});

describe('useLocaleSwitch', () => {
  it('sans changement de langue, ni vue à reprendre ni focus, même avec une vue gardée', () => {
    const carry = useLocaleSwitch();
    carry.keepView({ active: 'ai', tab: 'recommendations' });

    expect(carry.takeView()).toBeNull();
    expect(carry.takeFocus()).toBe(false);
  });

  it('après un changement de langue, la nouvelle page reprend la dernière vue gardée, une seule fois', () => {
    const before = useLocaleSwitch();
    before.keepView({ active: 'ai', tab: 'profile' });
    before.keepView({ active: 'experience', tab: 'recommendations' });
    before.start();

    const after = useLocaleSwitch();
    expect(after.takeView()).toEqual({ active: 'experience', tab: 'recommendations' });
    expect(after.takeView()).toBeNull();
  });

  it('après un changement de langue, le focus est repris une seule fois', () => {
    useLocaleSwitch().start();

    const after = useLocaleSwitch();
    expect(after.takeFocus()).toBe(true);
    expect(after.takeFocus()).toBe(false);
  });

  it('la vue gardée est une copie : la modifier ensuite ne change pas ce qui sera repris', () => {
    const carry = useLocaleSwitch();
    const view = { active: 'ai' as const, tab: 'profile' as const };
    carry.keepView(view);
    Object.assign(view, { active: 'experience', tab: 'recommendations' });
    carry.start();

    expect(carry.takeView()).toEqual({ active: 'ai', tab: 'profile' });
  });

  it('changement de langue avant toute vue gardée : rien à reprendre', () => {
    const carry = useLocaleSwitch();
    carry.start();

    expect(carry.takeView()).toBeNull();
  });
});
