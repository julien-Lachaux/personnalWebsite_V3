import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { tabStops } from './useTileFocusOrder.js';

// D91 : sans `checkVisibility` (avant Safari 17.4), un arrêt est affiché s'il a une boîte et si sa
// `visibility` calculée vaut `visible`. L'environnement de test ne met rien en page : les boîtes sont
// simulées par l'attribut `data-no-box`. Il ne calcule pas non plus la valeur initiale de `visibility`
// (chaîne vide, un navigateur rend `visible`) : les arrêts visibles la déclarent.

const containers: HTMLElement[] = [];
let checkVisibility: PropertyDescriptor | undefined;

beforeEach(() => {
  checkVisibility = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'checkVisibility');
  Object.defineProperty(HTMLElement.prototype, 'checkVisibility', {
    configurable: true,
    value: undefined,
  });
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (
    this: HTMLElement,
  ) {
    return (this.hasAttribute('data-no-box') ? [] : [new DOMRect()]) as unknown as DOMRectList;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  if (checkVisibility) {
    Object.defineProperty(HTMLElement.prototype, 'checkVisibility', checkVisibility);
  } else Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
  for (const container of containers.splice(0)) container.remove();
});

function stops(html: string): string[] {
  const container = document.createElement('div');
  container.innerHTML = html;
  container.style.visibility = 'visible';
  document.body.append(container);
  containers.push(container);
  return tabStops(container).map((element) => element.id);
}

describe('tabStops sans checkVisibility', () => {
  it('garde les arrêts qui ont une boîte et sont visibles', () => {
    expect(stops('<button id="a"></button><a href="#b" id="b"></a>')).toEqual(['a', 'b']);
  });

  it('écarte un arrêt sans boîte (display: none, soi ou un parent)', () => {
    expect(stops('<button id="a" data-no-box></button><button id="b"></button>')).toEqual(['b']);
  });

  it('écarte un arrêt dont la visibilité calculée n’est pas visible', () => {
    expect(
      stops('<button id="a" style="visibility: hidden"></button><button id="b"></button>'),
    ).toEqual(['b']);
  });
});
