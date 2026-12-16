import { mountSuspended } from '@nuxt/test-utils/runtime';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, shallowRef, type PropType } from 'vue';

import { useActionBar, type UseActionBar } from './useActionBar.js';

// BF-38 : le focus clavier quitte la zone qui défile pour la barre (Tab depuis le dernier élément du
// contenu) pendant qu'un événement de défilement, déclenché par le focus précédent, est encore en
// route. Il est livré une fois le focus dans la barre : la barre ne doit pas se masquer (`inert`) sous
// le focus, sinon il tombe sur `body` et le parcours au clavier repart du haut de la page (WCAG 2.1.1,
// 2.4.3).

const mounted: VueWrapper[] = [];
const elements: HTMLElement[] = [];

type Run = () => void;

const Probe = defineComponent({
  props: { run: { type: Function as PropType<Run>, required: true } },
  setup: (props) => {
    props.run();
    return () => h('div');
  },
});

function element(parent: HTMLElement = document.body): HTMLElement {
  const created = document.createElement('div');
  parent.append(created);
  if (parent === document.body) elements.push(created);
  return created;
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  for (const created of elements.splice(0)) created.remove();
});

async function setup(zone: HTMLElement): Promise<UseActionBar> {
  Object.defineProperty(zone, 'scrollTop', { value: 0, writable: true });
  let result!: UseActionBar;
  mounted.push(
    await mountSuspended(Probe, {
      props: {
        run: () => {
          result = useActionBar(
            shallowRef<HTMLElement | null>(zone),
            shallowRef('profile'),
            () => 1000,
          );
        },
      },
    }),
  );
  await nextTick();
  return result;
}

function scrollTo(zone: HTMLElement, scrollTop: number): void {
  (zone as { scrollTop: number }).scrollTop = scrollTop;
  zone.dispatchEvent(new Event('scroll'));
}

describe('useActionBar : focus dans la barre', () => {
  it('ne masque pas la barre quand le focus est dans la barre à la livraison du défilement', async () => {
    const zone = element();
    const barElement = element();
    barElement.setAttribute('data-action-bar', '');
    const button = document.createElement('button');
    barElement.append(button);
    const bar = await setup(zone);
    button.focus();

    scrollTo(zone, 100);

    expect(bar.hidden.value).toBe(false);
  });

  it('masque la barre au défilement quand le focus est ailleurs que dans la barre', async () => {
    const zone = element();
    const other = document.createElement('button');
    element().append(other);
    const bar = await setup(zone);
    other.focus();

    scrollTo(zone, 100);

    expect(bar.hidden.value).toBe(true);
  });

  it('masque la barre au défilement quand rien n’a le focus', async () => {
    const zone = element();
    const bar = await setup(zone);
    (document.activeElement as HTMLElement | null)?.blur();

    scrollTo(zone, 100);

    expect(bar.hidden.value).toBe(true);
  });
});
