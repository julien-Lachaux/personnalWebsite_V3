import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  expectPreviewFits,
  gotoMounted,
  storePreferences,
  waitForSettledAnimations,
} from './support/e2e.js';

// Aperçus de la colonne latérale (D76) sur petits portables : tout le contenu visible tient dans sa
// boîte `[data-preview]` (0,5 px de tolérance). Règles (Chromium, Profil ouvert, fr et en ; le CSS est
// dans les quatre composants d'aperçu, D93) — « étroit » = largeur de fenêtre ≤ 1439 px (1440 × 780 ne
// l'est PAS), actives seulement à texte 100 % et espacement normal :
// - Projets : la ligne courte (`.projects-preview__short`) est masquée si étroit OU hauteur ≤ 860 px ;
// - Recos : le compte (`.recos-preview__count`) est masqué si hauteur ≤ 850 px ;
// - XP : le résumé (`.experience-preview__summary`) est masqué si étroit OU hauteur ≤ 950 px ;
//   l'employeur (`.experience-preview__organisation`) est masqué si étroit ET hauteur ≤ 850 px ;
//   années et intitulé toujours visibles ;
// - IA : seul l'espacement est réduit, rien n'est masqué ;
// - Profil (quand une autre section est ouverte, XP par son onglet) : la ligne des spécialités
//   (`.profile-preview__subtitle`) est masquée si hauteur ≤ 780 px, OU si étroit (largeur ≤ 1439 px) ET
//   hauteur ≤ 880 px ; rien d'autre n'est masqué (pastille, titre et badge « senior » restent visibles) ;
// - texte à 115 ou 130 %, ou espacement augmenté : rien n'est masqué à aucune taille (l'aperçu défile,
//   WCAG 1.4.4 et 1.4.12). Aucune taille de texte ne change.

const LOCALES = { fr: '/', en: '/en' } as const;

/** Tailles des petits portables du constat (1440 × 780 comprise, mais elle n'est pas « étroite »). */
const SMALL = [
  { width: 1280, height: 800 },
  { width: 1366, height: 768 },
  { width: 1440, height: 780 },
  { width: 1280, height: 1024 },
] as const;

/** Les quatre tuiles latérales avec un aperçu (Profil ouvert au chargement, D93). */
const SIDE_TILES = ['experience', 'projects', 'ai', 'recommendations'] as const;

/** Tailles du cas 1 de l'aperçu Profil (ligne des spécialités masquée) et du cas 2 (visible). */
const PROFILE_LOW = [
  { width: 1280, height: 800 },
  { width: 1366, height: 768 },
  { width: 1440, height: 780 },
] as const;
const PROFILE_TALL = [
  { width: 1280, height: 1024 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const;

/** Règle de la ligne des spécialités de l'aperçu Profil : masquée si h ≤ 780, ou étroit (≤ 1439) et h ≤ 880. */
function subtitleHidden(size: { width: number; height: number }): boolean {
  return size.height <= 780 || (size.width <= 1439 && size.height <= 880);
}

/** Aperçu Profil de la colonne latérale, XP ouverte par son onglet de la barre du haut. */
async function profilePreviewWithXpOpen(page: Page, path: string): Promise<Locator> {
  await gotoMounted(page, path);
  await page.locator('.top-bar__nav').getByRole('button', { name: 'XP', exact: true }).click();
  await waitForSettledAnimations(page);
  const tile = page.locator('[data-tile="profile"]');
  await expect(tile).toHaveClass(/tile-grid__tile--side/);
  const preview = tile.locator('[data-preview]');
  await expect(preview).toBeVisible();
  return preview;
}

/** Charge la page et rend les boîtes `[data-preview]` des quatre aperçus de la colonne latérale. */
async function allPreviews(
  page: Page,
  path: string,
): Promise<Record<(typeof SIDE_TILES)[number], Locator>> {
  await gotoMounted(page, path);
  await waitForSettledAnimations(page);
  const previews = {} as Record<(typeof SIDE_TILES)[number], Locator>;
  for (const id of SIDE_TILES) {
    const tile = page.locator(`[data-tile="${id}"]`);
    await expect(tile, `${id} en colonne latérale`).toHaveClass(/tile-grid__tile--side/);
    const preview = tile.locator('[data-preview]');
    await expect(preview, `${id} : aperçu visible`).toBeVisible();
    previews[id] = preview;
  }
  return previews;
}

/** Au moins un élément, et chacun visible. */
async function expectAllVisible(locator: Locator, label: string): Promise<void> {
  expect(await locator.count(), `${label} : au moins un élément`).toBeGreaterThan(0);
  for (const element of await locator.all()) {
    await expect(element, label).toBeVisible();
  }
}

/** Au moins un élément, et chacun masqué. */
async function expectAllHidden(locator: Locator, label: string): Promise<void> {
  expect(await locator.count(), `${label} : au moins un élément`).toBeGreaterThan(0);
  for (const element of await locator.all()) {
    await expect(element, label).toBeHidden();
  }
}

/**
 * Texte secondaire atteignable par défilement dans l'aperçu : l'aperçu défile, le HAUT du texte peut
 * être amené dans la boîte puis le BAS aussi (0,5 px de tolérance), et aucun texte ne dépasse à
 * gauche ni à droite. Un contenu coupé et inatteignable fait échouer (l'aperçu ne défile pas, ou
 * débordement horizontal).
 */
async function expectScrollReachable(
  preview: Locator,
  element: Locator,
  label: string,
): Promise<void> {
  // Mesuré dans le navigateur : scroll manuel de la boîte (haut du texte en haut, puis fond).
  const frame = await preview.elementHandle();
  try {
    const result = await element.evaluate((el, box) => {
      const measure = (): { top: number; bottom: number; left: number; right: number } => {
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
      };
      const frameRect = box.getBoundingClientRect();
      const scrollable = box.scrollHeight > box.clientHeight;
      box.scrollTop += el.getBoundingClientRect().top - frameRect.top;
      const atTop = measure();
      box.scrollTop = box.scrollHeight;
      const atBottom = measure();
      return {
        scrollable,
        frame: {
          top: frameRect.top,
          bottom: frameRect.bottom,
          left: frameRect.left,
          right: frameRect.right,
        },
        atTop,
        atBottom,
      };
    }, frame);
    expect(result.scrollable, `${label} : aperçu défilant`).toBe(true);
    expect(result.atTop.top, `${label} : haut atteint par défilement`).toBeGreaterThanOrEqual(
      result.frame.top - 0.5,
    );
    expect(result.atTop.left, `${label} : pas de débordement à gauche`).toBeGreaterThanOrEqual(
      result.frame.left - 0.5,
    );
    expect(result.atTop.right, `${label} : pas de débordement à droite`).toBeLessThanOrEqual(
      result.frame.right + 0.5,
    );
    expect(result.atBottom.bottom, `${label} : bas atteint par défilement`).toBeLessThanOrEqual(
      result.frame.bottom + 0.5,
    );
    expect(
      result.atBottom.left,
      `${label} : pas de débordement à gauche (fond)`,
    ).toBeGreaterThanOrEqual(result.frame.left - 0.5);
    expect(
      result.atBottom.right,
      `${label} : pas de débordement à droite (fond)`,
    ).toBeLessThanOrEqual(result.frame.right + 0.5);
  } finally {
    await frame.dispose();
  }
}

/** Tous les textes secondaires de `previews`, chacun atteignable par défilement dans sa boîte. */
async function expectSecondariesScrollReachable(
  previews: Record<(typeof SIDE_TILES)[number], Locator>,
): Promise<void> {
  const secondaires: [Locator, Locator, string][] = [
    [
      previews.projects,
      previews.projects.locator('.projects-preview__short'),
      'ligne courte Projets',
    ],
    [
      previews.recommendations,
      previews.recommendations.locator('.recos-preview__count'),
      'compte Recos',
    ],
    [previews.experience, previews.experience.locator('.experience-preview__summary'), 'résumé XP'],
    [
      previews.experience,
      previews.experience.locator('.experience-preview__organisation'),
      'employeur XP',
    ],
  ];
  for (const [preview, locator, name] of secondaires) {
    expect(await locator.count(), `${name} : au moins un élément`).toBeGreaterThan(0);
    for (const element of await locator.all()) {
      await expect(element, name).toBeVisible();
      await expectScrollReachable(preview, element, name);
    }
  }
}

for (const [code, path] of Object.entries(LOCALES)) {
  for (const size of SMALL) {
    test.describe(`${code}, ${size.width} × ${size.height} (petit portable, texte 100 %)`, () => {
      test.use({ viewport: size });
      // « étroit » = largeur ≤ 1439 px : 1440 × 780 ne l'est pas.
      const narrow = size.width <= 1439;
      const low850 = size.height <= 850;

      test('cas 1 : tout le contenu visible des quatre aperçus tient entièrement dans sa boîte', async ({
        page,
      }) => {
        const previews = await allPreviews(page, path);
        for (const id of SIDE_TILES) {
          await expectPreviewFits(previews[id]);
        }
      });

      test('cas 2 : textes secondaires masqués/visibles selon les règles, textes principaux toujours visibles', async ({
        page,
      }) => {
        const previews = await allPreviews(page, path);
        // Projets : la ligne courte est masquée (étroit, ou hauteur ≤ 860 px) ; nom et étiquette de
        // chaque carte toujours visibles.
        await expectAllHidden(
          previews.projects.locator('.projects-preview__short'),
          'ligne courte Projets masquée',
        );
        await expectAllVisible(
          previews.projects.locator('.projects-preview__name'),
          'nom du projet',
        );
        await expectAllVisible(
          previews.projects.locator('.projects-preview__status'),
          'étiquette du projet',
        );
        // Recos : le compte est masqué si hauteur ≤ 850 px ; citation et auteur toujours visibles.
        const count = previews.recommendations.locator('.recos-preview__count');
        if (low850) await expectAllHidden(count, 'compte Recos masqué');
        else await expectAllVisible(count, 'compte Recos visible');
        await expectAllVisible(
          previews.recommendations.locator('.recos-preview__quote'),
          'citation Recos',
        );
        await expectAllVisible(
          previews.recommendations.locator('.recos-preview__author'),
          'auteur Recos',
        );
        // XP : le résumé est masqué (étroit, ou hauteur ≤ 950 px) ; l'employeur est masqué seulement
        // si étroit ET hauteur ≤ 850 px (à 1440 × 780, non étroit, il reste visible) ; années et
        // intitulé de chaque carte toujours visibles.
        await expectAllHidden(
          previews.experience.locator('.experience-preview__summary'),
          'résumé XP masqué',
        );
        const organisation = previews.experience.locator('.experience-preview__organisation');
        if (narrow && low850) await expectAllHidden(organisation, 'employeur XP masqué');
        else await expectAllVisible(organisation, 'employeur XP visible');
        await expectAllVisible(
          previews.experience.locator('.experience-preview__years'),
          'années XP',
        );
        await expectAllVisible(
          previews.experience.locator('.experience-preview__title'),
          'intitulé XP',
        );
        // IA : rien n'est masqué (seul l'espacement est réduit) ; accroche et bouton visibles.
        await expectAllVisible(previews.ai.locator('.ai-preview__hook'), 'accroche IA');
        await expectAllVisible(previews.ai.locator('.ai-preview__button'), 'bouton IA');
      });
    });
  }

  test.describe(`${code}, 1920 × 1080 (ni étroit ni bas)`, () => {
    test.use({ viewport: { width: 1920, height: 1080 } });

    test('cas 3 : tous les textes secondaires sont visibles et tout le contenu tient dans les boîtes', async ({
      page,
    }) => {
      const previews = await allPreviews(page, path);
      for (const id of SIDE_TILES) {
        await expectPreviewFits(previews[id]);
      }
      await expectAllVisible(
        previews.projects.locator('.projects-preview__short'),
        'ligne courte Projets visible',
      );
      await expectAllVisible(
        previews.recommendations.locator('.recos-preview__count'),
        'compte Recos visible',
      );
      await expectAllVisible(
        previews.experience.locator('.experience-preview__summary'),
        'résumé XP visible',
      );
      await expectAllVisible(
        previews.experience.locator('.experience-preview__organisation'),
        'employeur XP visible',
      );
    });
  });

  test.describe(`${code}, 1366 × 768, texte agrandi ou espacement augmenté`, () => {
    test.use({ viewport: { width: 1366, height: 768 } });

    for (const [label, preferences] of [
      ['texte 115 %', { textSize: 115 }],
      ['texte 130 %', { textSize: 130 }],
      ['espacement augmenté', { textSpacing: true }],
    ] as const) {
      test(`cas 4 (${label}) : tous les textes secondaires restent affichés et atteignables par défilement`, async ({
        page,
      }) => {
        await storePreferences(page, preferences);
        const previews = await allPreviews(page, path);
        // Rien n'est masqué : chaque texte secondaire est affiché et atteignable par défilement.
        await expectSecondariesScrollReachable(previews);
      });
    }
  });

  // Aperçu Profil quand une autre section est ouverte (XP par son onglet) : la ligne des spécialités
  // est masquée selon la règle, le reste tient dans la boîte et reste visible.
  for (const size of PROFILE_LOW) {
    test.describe(`${code}, ${size.width} × ${size.height}, XP ouverte (ligne des spécialités masquée)`, () => {
      test.use({ viewport: size });

      test('cas 1 : tout le contenu visible de l’aperçu Profil tient dans sa boîte, la ligne est masquée, pastille/titre/badge visibles', async ({
        page,
      }) => {
        const preview = await profilePreviewWithXpOpen(page, path);
        await expectPreviewFits(preview);
        expect(subtitleHidden(size)).toBe(true);
        await expect(preview.locator('.profile-preview__subtitle')).toBeHidden();
        await expect(preview.locator('.profile-preview__pill')).toBeVisible();
        await expect(preview.locator('.profile-preview__title')).toBeVisible();
        await expect(preview.locator('.senior-badge')).toBeVisible();
      });
    });
  }

  for (const size of PROFILE_TALL) {
    test.describe(`${code}, ${size.width} × ${size.height}, XP ouverte (ligne des spécialités visible)`, () => {
      test.use({ viewport: size });

      test('cas 2 : la ligne est visible et tout le contenu tient dans la boîte', async ({
        page,
      }) => {
        const preview = await profilePreviewWithXpOpen(page, path);
        await expectPreviewFits(preview);
        expect(subtitleHidden(size)).toBe(false);
        await expect(preview.locator('.profile-preview__subtitle')).toBeVisible();
      });
    });
  }

  test.describe(`${code}, 1366 × 768, XP ouverte, texte agrandi ou espacement augmenté`, () => {
    test.use({ viewport: { width: 1366, height: 768 } });

    for (const [label, preferences] of [
      ['texte 115 %', { textSize: 115 }],
      ['texte 130 %', { textSize: 130 }],
      ['espacement augmenté', { textSpacing: true }],
    ] as const) {
      test(`cas 3 (${label}) : la ligne des spécialités reste affichée et atteignable par défilement`, async ({
        page,
      }) => {
        await storePreferences(page, preferences);
        const preview = await profilePreviewWithXpOpen(page, path);
        const subtitle = preview.locator('.profile-preview__subtitle');
        await expect(subtitle).toBeVisible();
        await expectScrollReachable(preview, subtitle, 'ligne des spécialités');
      });
    }
  });
}
