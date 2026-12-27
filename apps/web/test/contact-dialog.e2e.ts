import { expect, test, type Page } from '@playwright/test';

import { COPIED_MS } from '../app/domain/contact.js';
import {
  expectAxeClean,
  gotoMounted,
  PALETTES,
  storePreferences,
  tabsMode,
  waitForHydration,
} from './support/e2e.js';

// Fiche « contact.sh » (D87, carte 182) sur le site généré, à chaque taille d'écran des projets :
// ouverture et fermeture au clavier et à la souris, focus rendu ; les cubes mesurés en ligne (ou en
// mosaïque), puis arrivés à 1 px près sur les blocs de la fiche ; ordre, contenu et copie ; mouvement
// réduit ; numéro absent ; sans JavaScript ; axe selon le thème et la langue.

const EMAIL = 'contact@example.org';
const PHONE = '+33 6 00 00 00 00';
/** Icône de copie, au repos. */
const COPY_ICON = 'M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2';
const BUTTON = { '/': 'Me contacter', '/en': 'Contact me' } as const;
const NAME = { '/': 'Me contacter', '/en': 'Contact me' } as const;
/** Jalons de l'animation (ms), `domain/contact-fold.ts`. */
const AT = { leap: 1850, arrive: 3200 };
const ROWS = '.contact-fold [data-fold="row"]';
const LANDING = '.contact-fold [data-fold="to"]';

type Path = keyof typeof BUTTON;

/** Le bouton affiché : barre du haut au bureau, barre d'actions en onglets. */
function contactButton(page: Page, path: Path = '/') {
  const bar = tabsMode(page) ? '.action-bar' : '.top-bar';
  return page.locator(bar).getByRole('link', { name: BUTTON[path] });
}

const dialog = (page: Page, path: Path = '/') => page.getByRole('dialog', { name: NAME[path] });

async function open(page: Page, path: Path = '/'): Promise<void> {
  await contactButton(page, path).click();
  await expect(dialog(page, path)).toBeVisible();
}

/** Attend que la surcouche de l'animation ait disparu. */
async function folded(page: Page): Promise<void> {
  await expect(page.locator('.contact-fold')).toHaveCount(0);
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Fige toutes les animations du repli, une fois les cubes rendus. */
async function frozen(page: Page): Promise<void> {
  await page.locator(LANDING).first().waitFor({ state: 'attached' });
  await page.evaluate(() => document.getAnimations().forEach((animation) => animation.pause()));
}

async function seek(page: Page, ms: number): Promise<void> {
  await page.evaluate((time) => {
    for (const animation of document.getAnimations()) animation.currentTime = time;
  }, ms);
}

async function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.locator(selector).evaluateAll((elements) =>
    elements.map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
}

/** Bloc de la fiche visé par chaque rôle de cube. */
const TARGET: Record<string, string> = {
  bar: '.window--green .window__bar',
  window: '.window--green',
  linkedin: '[data-contact-block="linkedin"]',
  email: '[data-contact-block="email"]',
  phone: '[data-contact-block="phone"]',
};

/** Chaque cube posé recouvre son bloc de la fiche à 1 px près, et tous les blocs sont servis. */
async function expectLanded(page: Page): Promise<void> {
  const roles = await page
    .locator(LANDING)
    .evaluateAll((elements) =>
      elements.map((element) => (element as HTMLElement).dataset['role']!),
    );
  expect([...new Set(roles)].sort()).toEqual(['bar', 'email', 'linkedin', 'phone', 'window']);
  const landed = await boxes(page, LANDING);
  for (const [index, role] of roles.entries()) {
    const [target] = await boxes(page, TARGET[role]!);
    for (const side of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(landed[index]![side] - target![side]), `${role} ${side}`).toBeLessThanOrEqual(
        1,
      );
    }
  }
}

test.describe('animation', () => {
  test('les cubes s’alignent, puis se posent sur les blocs de la fiche à 1 px près', async ({
    page,
  }) => {
    await gotoMounted(page, '/');
    await contactButton(page).click();
    await frozen(page);

    await seek(page, AT.leap);
    const row = await boxes(page, ROWS);
    expect(row.length).toBeGreaterThanOrEqual(5);
    const size = row[0]!.width;
    expect(size).toBeGreaterThanOrEqual(52);
    expect(size).toBeLessThanOrEqual(80);
    for (const [index, cube] of row.entries()) {
      expect(cube.width).toBeCloseTo(size, 0);
      expect(cube.height).toBeCloseTo(size, 0);
      expect(cube.y).toBeCloseTo(row[0]!.y, 0);
      if (index > 0) expect(cube.x).toBeGreaterThan(row[index - 1]!.x + size);
    }
    // Rang centré dans la fenêtre du navigateur.
    const width = page.viewportSize()!.width;
    expect(row[0]!.x).toBeCloseTo(width - row.at(-1)!.x - size, 0);
    await expect(page.locator('.contact-fold [data-fold="caption"]')).toHaveText(
      '$ ./contact.sh --julien▌',
    );
    // Le vert au milieu du rang.
    const tones = await page
      .locator(ROWS)
      .evaluateAll((elements) => elements.map((element) => element.getAttribute('class') ?? ''));
    expect(tones.findIndex((name) => name.includes('--nav'))).toBe(
      Math.floor((tones.length - 1) / 2),
    );

    await seek(page, AT.arrive);
    await expectLanded(page);
  });

  test.describe('à l’étroit', () => {
    test.use({ viewport: { width: 320, height: 640 } });

    test('les cubes forment une mosaïque carrée de ceil(√n) colonnes', async ({ page }) => {
      await gotoMounted(page, '/');
      await contactButton(page).click();
      await frozen(page);

      await seek(page, AT.leap);
      const row = await boxes(page, ROWS);
      const columns = new Set(row.map((cube) => Math.round(cube.x)));
      expect(columns.size).toBe(Math.ceil(Math.sqrt(row.length)));
      expect(new Set(row.map((cube) => Math.round(cube.y))).size).toBe(
        Math.ceil(row.length / columns.size),
      );

      await seek(page, AT.arrive);
      await expectLanded(page);
    });
  });

  test('la fermeture rejoue l’animation à l’envers et rend le focus au bouton', async ({
    page,
  }) => {
    await gotoMounted(page, '/');
    await open(page);
    await folded(page);

    await page.keyboard.press('Escape');
    await expect(page.locator(LANDING).first()).toBeAttached();
    const rates = await page.evaluate(() =>
      document.getAnimations().map((animation) => animation.playbackRate),
    );
    expect(rates.filter((rate) => rate === -1).length).toBeGreaterThan(5);

    await expect(dialog(page)).toHaveCount(0);
    await folded(page);
    await expect(contactButton(page)).toBeFocused();
  });

  test('Échap pendant l’animation montre aussitôt la fiche', async ({ page }) => {
    await gotoMounted(page, '/');
    await contactButton(page).click();
    await frozen(page);

    await page.keyboard.press('Escape');

    await folded(page);
    await expect(dialog(page)).toBeVisible();
  });
});

test.describe('clavier et souris', () => {
  test('Entrée ouvre, focus sur le titre et retenu dans la fiche, Échap rend le focus', async ({
    page,
  }) => {
    await gotoMounted(page, '/');
    await contactButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(dialog(page).getByRole('heading', { name: BUTTON['/'] })).toBeFocused();
    await folded(page);

    for (let turn = 0; turn < 8; turn += 1) {
      await page.keyboard.press('Tab');
      await expect(dialog(page).locator(':focus')).toHaveCount(1);
    }

    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expect(contactButton(page)).toBeFocused();
  });

  test('la croix et un clic hors de la fiche la ferment', async ({ page }) => {
    await gotoMounted(page, '/');

    await open(page);
    await folded(page);
    await dialog(page).getByRole('button', { name: 'Fermer et revenir au CV' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(contactButton(page)).toBeFocused();

    await open(page);
    await folded(page);
    await page.mouse.click(4, 4);
    await expect(dialog(page)).toHaveCount(0);
    await expect(contactButton(page)).toBeFocused();
  });
});

test.describe('contenu', () => {
  test.use({
    contextOptions: { reducedMotion: 'reduce' },
    permissions: ['clipboard-read', 'clipboard-write'],
  });

  test('LinkedIn, e-mail puis téléphone ; Appeler et SMS sur mobile seulement', async ({
    page,
  }) => {
    await gotoMounted(page, '/');
    await open(page);

    const blocks = await page
      .locator('[data-contact-block]')
      .evaluateAll((elements) =>
        elements.map((element) => (element as HTMLElement).dataset['contactBlock']),
      );
    expect(blocks).toEqual(['linkedin', 'email', 'phone']);
    const linkedin = dialog(page).getByRole('link', {
      name: 'LinkedIn : Mon profil LinkedIn, ouvrir (nouvel onglet)',
    });
    await expect(linkedin).toHaveAttribute('target', '_blank');
    await expect(linkedin).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(linkedin).toHaveAttribute('href', /^https:\/\//);

    const call = dialog(page).getByRole('link', { name: `Appeler le ${PHONE}` });
    const sms = dialog(page).getByRole('link', { name: `Envoyer un SMS au ${PHONE}` });
    if (page.viewportSize()!.width < 768) {
      await expect(call).toHaveAttribute('href', 'tel:+33600000000');
      await expect(sms).toHaveAttribute('href', 'sms:+33600000000');
    } else {
      await expect(call).toHaveCount(0);
      await expect(sms).toHaveCount(0);
    }

    // Aucune cible sous 44 px.
    for (const box of await boxes(page, '.window--green :is(a, button)')) {
      if (box.height === 0) continue;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
  });

  for (const [channel, name, value, message] of [
    [
      'email',
      `e-mail ${EMAIL} : Copier l’adresse e-mail`,
      EMAIL,
      '✓ Adresse copiée dans le presse-papiers',
    ],
    [
      'phone',
      `téléphone ${PHONE} : Copier le numéro de téléphone`,
      PHONE,
      '✓ Numéro copié dans le presse-papiers',
    ],
  ] as const) {
    test(`copie « ${value} », l’annonce et revient à l’icône de copie`, async ({ page }) => {
      await gotoMounted(page, '/');
      await open(page);
      const line = dialog(page).locator(`[data-contact-block="${channel}"]`);
      await expect(line).toHaveAccessibleName(name);

      await line.click();

      await expect(dialog(page).getByRole('status')).toHaveText(message);
      await expect(line).toHaveClass(/contact__row--copied/, { timeout: 1 });
      await expect(line).not.toContainText(/Copié|Copier/, { timeout: 1 });
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(value);
      await expect(dialog(page).getByRole('status')).toHaveText('', { timeout: 4000 });
      await expect(line).not.toHaveClass(/contact__row--copied/);
      await expect(line.locator('.contact__hint path')).toHaveAttribute('d', COPY_ICON);
      await expect(line).not.toContainText(/Copié|Copier/, { timeout: 1 });
    });
  }

  test('la page « travaux en cours » ouvre la même fiche', async ({ page }) => {
    await page.goto('/travaux');
    await waitForHydration(page);
    const button = page.getByRole('main').getByRole('link', { name: BUTTON['/'] });
    await button.click();

    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole('link', { name: /LinkedIn/ })).toBeVisible();
  });
});

test.describe('mouvement réduit', () => {
  test('préférence du système : fondu, sans cubes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoMounted(page, '/');
    await open(page);

    await expect(page.locator('.contact-fold')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expect(contactButton(page)).toBeFocused();
  });

  test('« Réduire les animations » du panneau : de même', async ({ page }) => {
    await storePreferences(page, { reduceMotion: true });
    await gotoMounted(page, '/');
    await open(page);

    await expect(page.locator('.contact-fold')).toHaveCount(0);
  });
});

test('sans numéro configuré, ni ligne ni boutons', async ({ page }) => {
  // Le numéro est figé à la génération : on le vide dans la configuration servie avec la page.
  await page.route('**/', async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    expect(body).toContain(PHONE);
    await route.fulfill({ response, body: body.replaceAll(PHONE, '') });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoMounted(page, '/');
  await open(page);

  await expect(dialog(page).getByRole('button', { name: /adresse e-mail/ })).toBeVisible();
  await expect(page.locator('[data-contact-block="phone"]')).toHaveCount(0);
  await expect(page.locator('a[href^="tel:"], a[href^="sms:"]')).toHaveCount(0);
});

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('le bouton reste un lien mailto:', async ({ page }) => {
    await page.goto('/');

    const link = page.getByRole('link', { name: BUTTON['/'] }).first();
    await expect(link).toHaveAttribute('href', new RegExp(`^mailto:${EMAIL}`));
  });
});

test.describe('axe', () => {
  for (const palette of PALETTES) {
    for (const path of ['/', '/en'] as const) {
      test(`${path}, thème ${palette.name}`, async ({ page }) => {
        await storePreferences(page, {
          theme: palette.theme,
          highContrast: palette.highContrast,
          reduceMotion: true,
        });
        await gotoMounted(page, path);
        await open(page, path);

        await expectAxeClean(page, `${path} ${palette.name}`);
      });
    }
  }
});

test.describe('copie refusée : champ de repli', () => {
  for (const viewport of [
    { width: 375, height: 812 },
    { width: 1440, height: 900 },
  ]) {
    test(`${viewport.width} × ${viewport.height} : marge sous le champ, sans débordement`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(() => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('refusé'));
      });
      await storePreferences(page, { theme: 'sombre', highContrast: false, reduceMotion: true });
      await gotoMounted(page, '/');
      await open(page);

      await dialog(page).locator('[data-contact-block="phone"]').click();

      const field = dialog(page).getByRole('textbox', { name: 'Valeur à copier' });
      await expect(field).toHaveValue(PHONE);
      const measure = await field.evaluate((input) => {
        const window_ = input.closest('.window')!;
        const body = input.closest('.window__body')!;
        return {
          below: window_.getBoundingClientRect().bottom - input.getBoundingClientRect().bottom,
          top: window_.getBoundingClientRect().top,
          bottom: window_.getBoundingClientRect().bottom,
          overflow: body.scrollHeight - body.clientHeight,
        };
      });
      expect(measure.below).toBeGreaterThanOrEqual(24);
      expect(measure.top).toBeGreaterThanOrEqual(0);
      expect(measure.bottom).toBeLessThanOrEqual(viewport.height);
      expect(measure.overflow).toBeLessThanOrEqual(0);
    });
  }
});

/** Lignes de la fiche, dans l'ordre de tabulation après le titre. */
const CHANNELS = ['linkedin', 'email', 'phone'] as const;

test.describe('axe : états des lignes', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  for (const palette of PALETTES.filter((entry) => !entry.highContrast)) {
    for (const path of ['/', '/en'] as const) {
      const row = (page: Page, channel: string) =>
        dialog(page, path).locator(`[data-contact-block="${channel}"]`);

      /** Ouvre la fiche dans ce thème et cette langue. */
      const show = async (page: Page): Promise<void> => {
        await storePreferences(page, {
          theme: palette.theme,
          highContrast: false,
          reduceMotion: true,
        });
        await gotoMounted(page, path);
        await open(page, path);
      };

      /** D93 : aucun `.contact__word` sur les trois lignes, au repos, au survol et au focus. */
      const expectNoWord = async (page: Page, channel: string): Promise<void> => {
        await expect(row(page, channel).locator('.contact__word')).toHaveCount(0);
        // L'icône seule reste affichée.
        await expect(row(page, channel).locator('.contact__hint svg')).toHaveCount(1);
      };

      test(`${path}, thème ${palette.name} : ligne survolée`, async ({ page }) => {
        await show(page);
        for (const channel of CHANNELS) {
          await row(page, channel).hover();
          await expectNoWord(page, channel);
          await expectAxeClean(page, `${path} ${palette.name} survol ${channel}`);
        }
      });

      test(`${path}, thème ${palette.name} : ligne au focus clavier`, async ({ page }) => {
        await show(page);
        // La souris restée sur le bouton d'ouverture ne doit pas survoler une ligne.
        await page.mouse.move(0, 0);
        for (const channel of CHANNELS) {
          await page.keyboard.press('Tab');
          await expect(row(page, channel)).toBeFocused();
          await expectNoWord(page, channel);
          await expectAxeClean(page, `${path} ${palette.name} focus ${channel}`);
        }
      });

      test(`${path}, thème ${palette.name} : juste après la copie`, async ({ page }) => {
        // L'état « copié » ne dure que 2 s, moins qu'une analyse axe sur une machine chargée : ce seul
        // délai est allongé pour analyser l'état. Son retour au repos est vérifié par le test de copie.
        await page.addInitScript((held) => {
          const later = window.setTimeout.bind(window);
          window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) =>
            later(handler, delay === held ? 60_000 : delay, ...args)) as typeof window.setTimeout;
        }, COPIED_MS);
        await show(page);
        for (const channel of ['email', 'phone'] as const) {
          await row(page, channel).click();
          const check = row(page, channel).locator(
            '.contact__hint path[d="M5 12.5l4.5 4.5L19 7.5"]',
          );
          await expect(check).toBeAttached();
          await expect(row(page, channel).locator('.contact__word')).toHaveCount(0);
          // D93 : idem sur LinkedIn, même au survol et au focus.
          await expectNoWord(page, 'linkedin');
          await expectAxeClean(page, `${path} ${palette.name} copié ${channel}`);
          // L'analyse a bien porté sur l'état « copié ».
          await expect(check).toBeAttached({ timeout: 1 });
          await expect(row(page, channel)).toHaveClass(/contact__row--copied/, { timeout: 1 });
        }
      });
    }
  }
});
