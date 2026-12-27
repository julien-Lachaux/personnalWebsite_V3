import { expect, test, type Page } from '@playwright/test';

// Préloader « sauts élastiques » (carte 184), mesuré sur la page générée à chaque taille d'écran des
// projets. Les animations sont arrêtées puis placées aux instants clés : les mesures ne dépendent pas
// de la charge de la machine.

const CLASS = 'preloading';

test.beforeEach(async ({ page }) => {
  // Le script de tête saute le préloader dans un navigateur piloté (`navigator.webdriver`).
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
  });
});

async function playing(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() =>
    document.querySelector('.site-preloader__square--flying')?.getAnimations().at(0),
  );
}

test('saut 1 au centre, formes visibles au saut 2, arrivée sur les fenêtres', async ({ page }) => {
  await playing(page);
  // Une seule évaluation : la page ne peut pas fermer la surcouche entre deux mesures.
  const measured = await page.evaluate(() => {
    const animations = document
      .getAnimations()
      .filter((animation) => !(animation instanceof CSSAnimation));
    const seek = (time: number) => {
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = time;
      }
    };
    const box = (element: Element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return {
        x,
        y,
        width,
        height,
        cx: x + width / 2,
        opacity: Number(getComputedStyle(element).opacity),
      };
    };
    const all = (selector: string) => [...document.querySelectorAll(selector)];
    const green = document.querySelector('.site-preloader__square--origin')!;
    const squares = '.site-preloader__square--row, .site-preloader__square--origin';

    seek(600);
    const apex = box(green);
    seek(1038);
    const low = box(green);
    seek(1600);
    const second = all(squares).map(box);
    seek(3900);
    const flyers = all('.site-preloader__square--flying').map(box);
    // La navigation est la réunion de ses barres (mobile : actions et onglets).
    const bars = all('.top-bar, .action-bar, .bottom-nav')
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width > 0 && rect.height > 0);
    const left = Math.min(...bars.map((rect) => rect.left));
    const top = Math.min(...bars.map((rect) => rect.top));
    const nav = new DOMRect(
      left,
      top,
      Math.max(...bars.map((rect) => rect.right)) - left,
      Math.max(...bars.map((rect) => rect.bottom)) - top,
    );
    // Lot 156 : navigation en bas, les cibles des carrés sont les quatre blocs de l'interface.
    const mobile = nav.y + nav.height / 2 > innerHeight / 2;
    const targets = mobile
      ? ['.mobile-header', '.app-shell__main', '.action-bar', '.bottom-nav'].map((selector) =>
          document.querySelector(selector)!.getBoundingClientRect(),
        )
      : [
          nav,
          ...all('[data-tile], .app-shell__section').map((element) =>
            element.getBoundingClientRect(),
          ),
        ];
    const windows = targets.flatMap(({ left, top, right, bottom }) => {
      const clipped = {
        x: Math.max(left, 0),
        y: Math.max(top, 0),
        width: Math.min(right, innerWidth) - Math.max(left, 0),
        height: Math.min(bottom, innerHeight) - Math.max(top, 0),
      };
      return [{ x: left, y: top, width: right - left, height: bottom - top }, clipped];
    });
    return {
      apex,
      low,
      second,
      flyers,
      windows,
      mobile,
      view: { width: innerWidth, height: innerHeight },
    };
  });

  const { apex, low, second, flyers, windows, mobile, view } = measured;
  for (const green of [apex, low]) {
    expect(Math.abs(green.cx - view.width / 2)).toBeLessThan(1);
    expect(green.y).toBeGreaterThan(view.height / 8);
  }
  expect(second.length).toBeGreaterThan(2);
  expect(second.map((square) => square.opacity)).toEqual(second.map(() => 1));
  // Lot 156 : navigation en bas, exactement quatre éléments de vol (titre, actions, section, onglets).
  if (mobile) expect(flyers.length).toBe(4);
  expect(flyers.length).toBeGreaterThan(0);
  for (const flyer of flyers) {
    expect(flyer.opacity).toBe(1);
    const gap = Math.min(
      ...windows.map((target) =>
        Math.max(
          Math.abs(target.x - flyer.x),
          Math.abs(target.y - flyer.y),
          Math.abs(target.width - flyer.width),
          Math.abs(target.height - flyer.height),
        ),
      ),
    );
    expect(gap, JSON.stringify(flyer)).toBeLessThan(1);
  }
});

test('« disponible » s’allume puis « senior » 0,28 s après, et rien ne reste posé', async ({
  page,
}) => {
  await playing(page);
  const lit = await page.evaluate(() => {
    const animations = document
      .getAnimations()
      .filter((animation) => !(animation instanceof CSSAnimation));
    const opacities = (selector: string, time: number) => {
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = time;
      }
      return [...document.querySelectorAll(selector)].map((element) =>
        Number(getComputedStyle(element).opacity),
      );
    };
    const measured = {
      before: [...opacities('.status-pill', 3840), ...opacities('.senior-badge', 3840)],
      available: opacities('.status-pill', 4100),
      senior: opacities('.senior-badge', 4100),
      later: opacities('.senior-badge', 4400),
    };
    for (const animation of animations) animation.play();
    return measured;
  });

  expect(lit.before.length).toBeGreaterThan(1);
  expect(lit.before).toEqual(lit.before.map(() => 0));
  expect(lit.available.every((opacity) => opacity > 0)).toBe(true);
  expect(lit.senior).toEqual(lit.senior.map(() => 0));
  expect(lit.later.every((opacity) => opacity > 0)).toBe(true);

  await page.waitForFunction(
    (cls) =>
      !document.documentElement.classList.contains(cls) &&
      [...document.querySelectorAll('.status-pill, .senior-badge')].every((pill) =>
        pill.getAnimations().every((animation) => animation instanceof CSSAnimation),
      ),
    CLASS,
  );
  const end = await page.evaluate(() => ({
    root: document.documentElement.className,
    pills: [...document.querySelectorAll('.status-pill, .senior-badge')].map((pill) => {
      const style = getComputedStyle(pill);
      return [style.opacity, style.filter];
    }),
    // La lueur tournante des pastilles.
    turning: document
      .getAnimations()
      .filter((animation) => animation instanceof CSSAnimation)
      .filter((animation) => animation.animationName.includes('-glow'))
      .map((animation) => animation.playState),
  }));
  expect(end.root).not.toContain('preload');
  expect(end.pills).toEqual(end.pills.map(() => ['1', 'none']));
  expect(end.turning.length).toBeGreaterThan(0);
  expect(end.turning).toEqual(end.turning.map(() => 'running'));
});

test('toute touche : pastilles visibles tout de suite', async ({ page }) => {
  await playing(page);
  await page.keyboard.press('Escape');

  const pills = await page
    .locator('.status-pill, .senior-badge')
    .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).opacity));
  expect(pills.length).toBeGreaterThan(1);
  expect(pills).toEqual(pills.map(() => '1'));
});
