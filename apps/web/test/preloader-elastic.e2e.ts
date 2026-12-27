import { expect, test, type Page } from '@playwright/test';

// Préloader « sauts en une seule masse » (carte 188), mesuré sur la page générée à chaque taille
// d'écran des projets. Méthode de preloader-morph.e2e.ts : horloge simulée (`document.timeline`
// remplacé avant tout script), instant réglé puis une image laissée passer — le composant ne met
// à jour les tracés que dans son unique `requestAnimationFrame`. Les pastilles néon, elles, sont
// des animations Web : on les mesure en posant leur `currentTime` directement.

const CLASS = 'preloading';
/** Sommet du saut 1, table « Après » (230 + 138 + 644 / 2 = 690 ms). */
const APEX1 = 690;
/** Atterrissage du saut 1, forme écrasée (1 012 + 345 × 0,53 ≈ 1 194 ms). */
const LOW1 = 1194;
/** Vol du 2e saut (division), 1 600 ms. */
const SPLIT = 1600;
/** `PRELOADER_ELASTIC_TIMELINE.fadeStart` (carte 188, table « Après »), figé ici comme dans les autres parcours. */
const FADE_START = 3864;
/** Allumage des pastilles (table « Après ») : 4 416 ms (avant 4 428), 4 715 ms, 5 060 ms. */
const NEON_BEFORE = 4416;
const NEON_AVAILABLE = 4715;
const NEON_SENIOR = 5060;

declare global {
  interface Window {
    __setTime?: (ms: number) => void;
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // Le script de tête saute le préloader dans un navigateur piloté (`navigator.webdriver`).
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    // Horloge simulée : `currentTime` réglable, 0 au chargement (origine de la chorégraphie = 0).
    let time = 0;
    Object.defineProperty(document, 'timeline', {
      configurable: true,
      get: () => ({ currentTime: time }),
    });
    window.__setTime = (ms: number) => {
      time = ms;
    };
  });
});

/** Charge la page et attend le premier tracé des formes. */
async function playing(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() =>
    document.querySelector('.site-preloader__shape .site-preloader__shape-fill')?.getAttribute('d'),
  );
}

/** Règle l'horloge simulée à `t` ms et laisse passer une image (le tracé est mis à jour). */
async function seek(page: Page, t: number): Promise<void> {
  await page.evaluate((ms) => window.__setTime!(ms), t);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Boîte de la forme (remplissage élargi de 1,5 px : le contour couvre la cible), à l'instant réglé. */
async function shapeBox(page: Page, selector: string): Promise<Box> {
  return page.evaluate((sel) => {
    const svg = document.querySelector(sel);
    if (svg === null) throw new Error(`forme absente : ${sel}`);
    const path = svg.querySelector<SVGGraphicsElement>('.site-preloader__shape-fill');
    if (path === null) throw new Error('forme sans tracé de remplissage');
    const box = path.getBBox();
    return { x: box.x - 1.5, y: box.y - 1.5, width: box.width + 3, height: box.height + 3 };
  }, selector);
}

test('saut 1 au centre, division au saut 2, arrivée sur les cibles', async ({ page }) => {
  await playing(page);
  const view = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));

  // Sommet du saut 1 puis atterrissage : le vert reste au centre de l'écran.
  for (const t of [APEX1, LOW1]) {
    await seek(page, t);
    const green = await shapeBox(page, '.site-preloader__shape--nav');
    expect(Math.abs(green.x + green.width / 2 - view.width / 2)).toBeLessThan(1);
    expect(green.y).toBeGreaterThan(view.height / 8);
  }

  // Vol du 2e saut (1 600 ms) : les six formes sont tracées et visibles, la fusion les redessine.
  await seek(page, SPLIT);
  const atSplit = await page.evaluate(() => {
    const shapes = [...document.querySelectorAll('.site-preloader__shape')];
    return {
      count: shapes.length,
      opacities: shapes.map((svg) => Number(svg.getAttribute('opacity') ?? '1')),
      fusionFills: document.querySelectorAll('.site-preloader__fusion .site-preloader__shape-fill')
        .length,
    };
  });
  expect(atSplit.count).toBe(6);
  expect(atSplit.opacities).toEqual([1, 1, 1, 1, 1, 1]);
  expect(atSplit.fusionFills).toBe(6);

  // Arrivée (fadeStart) : chaque forme avec cible couvre sa cible, moins de 1 px.
  await seek(page, FADE_START);
  // Une seule évaluation : la page ne peut pas fermer la surcouche entre deux mesures.
  const measured = await page.evaluate(() => {
    const shapes = [...document.querySelectorAll<SVGElement>('.site-preloader__shape')];
    // Formes avec cible : opacité non nulle à l'arrivée.
    const fills = shapes
      .filter((svg) => Number(svg.getAttribute('opacity') ?? '1') > 0)
      .map((svg) => {
        const path = svg.querySelector<SVGGraphicsElement>('.site-preloader__shape-fill');
        if (path === null) throw new Error('forme sans tracé de remplissage');
        const box = path.getBBox();
        // Le contour est le remplissage élargi de 1,5 px : sa boîte couvre la cible.
        return { x: box.x - 1.5, y: box.y - 1.5, width: box.width + 3, height: box.height + 3 };
      });
    // La navigation est la réunion de ses barres (mobile : actions et onglets).
    const bars = [...document.querySelectorAll('.top-bar, .action-bar, .bottom-nav')]
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width > 0 && rect.height > 0);
    const left = Math.min(...bars.map((rect) => rect.left));
    const top = Math.min(...bars.map((rect) => rect.top));
    const nav = {
      x: left,
      y: top,
      width: Math.max(...bars.map((rect) => rect.right)) - left,
      height: Math.max(...bars.map((rect) => rect.bottom)) - top,
    };
    // Lot 156 : navigation en bas, les cibles des formes sont les quatre blocs de l'interface.
    const mobile = nav.y + nav.height / 2 > innerHeight / 2;
    const targets = mobile
      ? ['.mobile-header', '.app-shell__main', '.action-bar', '.bottom-nav'].map((selector) => {
          const element = document.querySelector(selector);
          if (element === null) throw new Error(`bloc absent de la page : ${selector}`);
          const rect = element.getBoundingClientRect();
          return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
        })
      : [
          nav,
          // Les fenêtres du PREMIER sélecteur présent dans la page, comme le composant
          // (`windowsOf`) : `[data-tile]`, sinon `.app-shell__section`, sinon `.annex-page__window`.
          ...[
            ...document.querySelectorAll(
              document.querySelector('[data-tile]') !== null
                ? '[data-tile]'
                : document.querySelector('.app-shell__section') !== null
                  ? '.app-shell__section'
                  : '.annex-page__window',
            ),
          ].map((element) => {
            const rect = element.getBoundingClientRect();
            return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
          }),
        ];
    const windows = targets.flatMap(({ x, y, width, height }) => {
      const right = x + width;
      const bottom = y + height;
      const clipped = {
        x: Math.max(x, 0),
        y: Math.max(y, 0),
        width: Math.min(right, innerWidth) - Math.max(x, 0),
        height: Math.min(bottom, innerHeight) - Math.max(y, 0),
      };
      return [{ x, y, width, height }, clipped];
    });
    return { fills, windows, mobile };
  });

  const { fills, windows, mobile } = measured;
  // Lot 156 : exactement quatre formes avec cible en mobile (titre, actions, section, onglets),
  // six au bureau (barre du haut et les cinq tuiles visibles).
  expect(fills.length).toBe(mobile ? 4 : 6);
  for (const fill of fills) {
    const gap = Math.min(
      ...windows.map((target) =>
        Math.max(
          Math.abs(target.x - fill.x),
          Math.abs(target.y - fill.y),
          Math.abs(target.width - fill.width),
          Math.abs(target.height - fill.height),
        ),
      ),
    );
    expect(gap, JSON.stringify(fill)).toBeLessThan(1);
  }
});

test('« disponible » s’allume puis « senior » 322 ms après, et rien ne reste posé', async ({
  page,
}) => {
  await playing(page);
  const lit = await page.evaluate(
    ([before, available, senior]) => {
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
        before: [...opacities('.status-pill', before), ...opacities('.senior-badge', before)],
        available: opacities('.status-pill', available),
        senior: opacities('.senior-badge', available),
        later: opacities('.senior-badge', senior),
      };
      for (const animation of animations) animation.play();
      return measured;
    },
    [NEON_BEFORE, NEON_AVAILABLE, NEON_SENIOR] as [number, number, number],
  );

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
